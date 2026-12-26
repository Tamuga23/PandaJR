"use client";

/**
 * Datos del bebé en el teléfono y compartidos con la pareja (shared_data/baby…, ver pairing.ts).
 *
 * - Con vínculo: se escucha Firestore y se escribe elemento por elemento. Sin vínculo: vive en este teléfono.
 * - De madrugada y sin señal también se anota: cada cambio queda en una bandeja de salida guardada en el teléfono
 *   hasta que el servidor lo confirma. Firestore solo guarda su cola en memoria; sin esto, cerrar la app sin red
 *   perdería la toma de las 3 a. m.
 * - Se escribe solo desde un toque (putItem / patchItem). Las dos excepciones son el reenvío de lo pendiente y el
 *   traspaso único de «solo en este teléfono» a lo compartido al vincularse.
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { usePandaStore } from "@/store/usePandaStore";
import { currentUid, listenToBabyDoc, logActivity, mergeBabyDoc, replayBabyItem, setBabyItem, type BabyItems } from "@/lib/firebase/pairing";
import { linkedFromLocalKey, localToSharedFlag } from "@/lib/seeds";
import { babyAge, dayKey, plusDays, sanitizeBabyProfile, type BabyAge, type BabyProfile } from "./age";
import { sanitizeEntry, type LogEntry, type Med } from "./log";
import type { Measurement } from "./growth";
import type { MilestoneMark } from "./milestones";

export type BabyDoc =
  | "baby" | "baby_vaccines" | "baby_checkups" | "baby_growth" | "baby_milestones" | "baby_tasks" | "baby_supplies" | "baby_meds" | "baby_play"
  | `baby_log_${string}`;

type Item = Record<string, unknown>;
/** loading: aún no se sabe nada. cached: lo último que vio este teléfono. ready: confirmado (o sin vínculo). */
export type DocStatus = "loading" | "cached" | "ready" | "error";
type Entry = { items: BabyItems; status: DocStatus; version: number };

const LOCAL = "local";
const CACHE = "pandajr_baby";
const OP = "pandajr_baby_op";
/** Con vínculo se guardan en el teléfono solo los últimos días del registro (el resto está en la nube). */
const KEEP_LOG_DAYS = 10;

const isObject = (v: unknown): v is Item => typeof v === "object" && v !== null && !Array.isArray(v);
const cacheKey = (space: string, doc: string) => `${CACHE}|${space}|${doc}`;
const opKey = (space: string, doc: string, id: string) => `${OP}|${space}|${doc}|${id}`;

// --- Almacenamiento del teléfono (con copia en memoria si está bloqueado) -----------------------------

function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* modo privado o lleno: sigue en memoria hasta cerrar */
  }
}
function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* sin almacenamiento */
  }
}
function keysWith(prefix: string): string[] {
  try {
    return Object.keys(window.localStorage).filter((k) => k.startsWith(prefix));
  } catch {
    return [];
  }
}
function toItems(v: unknown): BabyItems {
  if (!isObject(v)) return {};
  return Object.fromEntries(Object.entries(v).filter((e): e is [string, Item] => isObject(e[1])));
}

// --- Bandeja de salida --------------------------------------------------------------------------------

type Op = { space: string; doc: string; id: string; value: Item | null; u: number };
/** Escrituras de ESTA sesión que ya tiene Firestore en su cola: no se reenvían. */
const inFlight = new Map<string, number>();

function readOps(space: string): Op[] {
  return keysWith(`${OP}|${space}|`).flatMap((k) => {
    const [, , doc, id] = k.split("|");
    const raw = readJson(k);
    if (!doc || !id || !isObject(raw) || typeof raw.u !== "number") return [];
    return [{ space, doc, id, value: isObject(raw.value) ? raw.value : null, u: raw.u }];
  });
}
function dropOp(op: Pick<Op, "space" | "doc" | "id" | "u">): void {
  const k = opKey(op.space, op.doc, op.id);
  const raw = readJson(k);
  // Si mientras tanto se volvió a tocar el mismo elemento, el pendiente es el nuevo: no se borra.
  if (isObject(raw) && raw.u === op.u) removeKey(k);
  if (inFlight.get(k) === op.u) inFlight.delete(k);
}

// --- Estado en memoria --------------------------------------------------------------------------------

const entries = new Map<string, Entry>();
/** Lo último que dijo el servidor, sin lo pendiente de este teléfono. */
const remote = new Map<string, BabyItems>();
const watchers = new Map<string, Set<() => void>>();
const streams = new Map<string, { users: number; stop: () => void }>();
let tick = 0;

const keyOf = (space: string, doc: string) => `${space}|${doc}`;

function emit(key: string): void {
  watchers.get(key)?.forEach((f) => f());
}

function entryOf(space: string, doc: string): Entry {
  const key = keyOf(space, doc);
  const found = entries.get(key);
  if (found) return found;
  const raw = readJson(cacheKey(space, doc));
  const items = space === LOCAL ? toItems(raw) : overlay(space, doc, toItems(raw));
  // Una copia vacía también es saber algo: la última vez no había nada.
  const status: DocStatus = space === LOCAL ? "ready" : raw !== null || Object.keys(items).length > 0 ? "cached" : "loading";
  const e: Entry = { items, status, version: ++tick };
  entries.set(key, e);
  return e;
}

/** Aplica lo pendiente encima de lo que dice el servidor, salvo que el servidor ya tenga algo más nuevo. */
function overlay(space: string, doc: string, base: BabyItems): BabyItems {
  const ops = readOps(space).filter((o) => o.doc === doc);
  if (ops.length === 0) return base;
  const out = { ...base };
  for (const op of ops) {
    const current = out[op.id];
    if (current && typeof current.u === "number" && current.u > op.u) continue;
    if (op.value === null) delete out[op.id];
    else out[op.id] = op.value;
  }
  return out;
}

function commit(space: string, doc: string, items: BabyItems, status: DocStatus): void {
  const key = keyOf(space, doc);
  entries.set(key, { items, status, version: ++tick });
  writeJson(cacheKey(space, doc), items);
  emit(key);
}

function subscribe(keys: readonly string[], f: () => void): () => void {
  for (const k of keys) {
    const set = watchers.get(k) ?? new Set();
    set.add(f);
    watchers.set(k, set);
  }
  // Otra pestaña abierta en este mismo teléfono (sin vínculo, es la única forma de enterarse).
  const onStorage = (ev: StorageEvent) => {
    if (!ev.key?.startsWith(`${CACHE}|`)) return;
    const [, space, doc] = ev.key.split("|");
    if (space !== LOCAL || !keys.includes(keyOf(space, doc))) return;
    entries.delete(keyOf(space, doc));
    f();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    for (const k of keys) watchers.get(k)?.delete(f);
    window.removeEventListener("storage", onStorage);
  };
}

/** Abre (o comparte) la escucha de un documento. Devuelve cómo soltarla. */
function openStream(space: string, doc: string): () => void {
  const key = keyOf(space, doc);
  const existing = streams.get(key);
  if (existing) existing.users++;
  else {
    // Firestore guarda en memoria solo lo escrito en esta sesión. Hasta la primera respuesta del servidor, lo que
    // entrega está vacío o a medias (solo lo recién anotado) y taparía lo que este teléfono ya tenía: se ignora.
    // Lo anotado ahora ya se ve, porque write() y la bandeja de salida lo ponen encima.
    let answered = false;
    const stop = listenToBabyDoc(
      space,
      doc,
      (items, meta) => {
        if (!meta.fromCache) answered = true;
        if (!answered) return;
        remote.set(key, items);
        const before = entryOf(space, doc);
        commit(space, doc, overlay(space, doc, items), meta.fromCache ? before.status : "ready");
        if (!meta.fromCache) void flush(space);
      },
      () => {
        const e = entryOf(space, doc);
        if (e.status === "ready") return;
        entries.set(key, { ...e, status: "error", version: ++tick });
        emit(key);
      }
    );
    streams.set(key, { users: 1, stop });
  }
  return () => {
    const s = streams.get(key);
    if (!s || --s.users > 0) return;
    s.stop();
    streams.delete(key);
  };
}

// --- Escritura ----------------------------------------------------------------------------------------

type ErrorListener = (retry: () => void) => void;
const errorListeners = new Set<ErrorListener>();

const spaceNow = () => usePandaStore.getState().profile.pregnancyId || LOCAL;

function write(space: string, doc: string, id: string, value: Item | null, u: number): Promise<boolean> {
  const e = entryOf(space, doc);
  const next = { ...e.items };
  if (value === null) delete next[id];
  else next[id] = value;
  if (space === LOCAL) {
    commit(space, doc, next, "ready");
    return Promise.resolve(true);
  }
  const op: Op = { space, doc, id, value, u };
  writeJson(opKey(space, doc, id), { value, u });
  inFlight.set(opKey(space, doc, id), u);
  commit(space, doc, next, e.status === "loading" ? "cached" : e.status);
  return setBabyItem(space, doc, id, value).then(
    () => {
      dropOp(op);
      return true;
    },
    () => {
      // Rechazado por el servidor (no por falta de red: eso queda en cola). Se deshace y se ofrece reintentar.
      dropOp(op);
      commit(space, doc, overlay(space, doc, remote.get(keyOf(space, doc)) ?? e.items), entryOf(space, doc).status);
      errorListeners.forEach((f) => f(() => void write(space, doc, id, value === null ? null : { ...value, u: Date.now() }, Date.now())));
      return false;
    }
  );
}

/** Crea o reemplaza un elemento (null lo borra), firmado por quien usa este teléfono. Solo desde un toque. */
export function putItem(doc: BabyDoc, id: string, value: object | null): Promise<boolean> {
  const u = Date.now();
  const { profile } = usePandaStore.getState();
  const uid = currentUid();
  return write(
    spaceNow(),
    doc,
    id,
    value === null ? null : { ...value, u, ...(uid ? { by: uid } : {}), ...(profile.name ? { byName: profile.name } : {}), byRole: profile.role },
    u
  );
}

/** Cambia campos de un elemento sin quitarle la autoría a quien lo anotó. undefined borra el campo. */
export function patchItem(doc: BabyDoc, id: string, partial: object): Promise<boolean> {
  const space = spaceNow();
  const current = entryOf(space, doc).items[id];
  if (!current) return putItem(doc, id, partial);
  const u = Date.now();
  const next: Item = { ...current, ...partial, u };
  for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
  return write(space, doc, id, next, u);
}

/** Lo que hay ahora mismo en memoria (para «Deshacer»). */
export function readItem(doc: BabyDoc, id: string): object | null {
  return entryOf(spaceNow(), doc).items[id] ?? null;
}

/** Vuelve a poner un elemento tal como estaba (Deshacer), con su autoría. */
export function restoreItem(doc: BabyDoc, id: string, value: object): Promise<boolean> {
  const u = Date.now();
  return write(spaceNow(), doc, id, { ...value, u }, u);
}

/** Deja un aviso en la bandeja de la pareja («anotó las vacunas de los 2 meses»). Solo para lo importante. */
export function tellPartner(text: string): void {
  const { profile } = usePandaStore.getState();
  const uid = currentUid();
  if (profile.pregnancyId && uid) logActivity(profile.pregnancyId, { uid, name: profile.name, role: profile.role }, "baby", text);
}

/** Hora actual para los manejadores de un toque (nunca durante el render). */
export const nowMs = (): number => Date.now();

export function newId(): string {
  try {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }
}

const flushing = new Set<string>();

/** Reenvía lo que quedó sin confirmar de sesiones anteriores. */
async function flush(space: string): Promise<void> {
  if (space === LOCAL || flushing.has(space)) return;
  const ops = readOps(space).filter((o) => !inFlight.has(opKey(o.space, o.doc, o.id)));
  if (ops.length === 0) return;
  flushing.add(space);
  try {
    for (const op of ops) {
      try {
        await replayBabyItem(op.space, op.doc, op.id, op.value, op.u);
        dropOp(op);
      } catch (e) {
        // Sin permiso (dejó de ser miembro): no va a entrar nunca. Cualquier otra cosa se reintenta después.
        if ((e as { code?: string })?.code === "permission-denied") dropOp(op);
        else return;
      }
    }
  } finally {
    flushing.delete(space);
  }
}

/** Cuántas anotaciones de este teléfono siguen esperando señal. */
function pendingCount(space: string): number {
  return space === LOCAL ? 0 : keysWith(`${OP}|${space}|`).length;
}

async function migrateLocal(space: string): Promise<void> {
  const flag = localToSharedFlag("baby", space);
  const read = (k: string) => {
    try {
      return window.localStorage.getItem(k) === "1";
    } catch {
      return false;
    }
  };
  if (read(flag) || !read(linkedFromLocalKey(space))) return;
  try {
    for (const k of keysWith(`${CACHE}|${LOCAL}|`)) {
      const doc = k.split("|")[2];
      const items = toItems(readJson(k));
      if (doc && Object.keys(items).length > 0) await mergeBabyDoc(space, doc, items);
    }
    window.localStorage.setItem(flag, "1");
  } catch {
    /* sin red o sin almacenamiento: próxima apertura */
  }
}

function pruneOldLogs(space: string): void {
  if (space === LOCAL) return;
  const oldest = `baby_log_${dayKey(plusDays(new Date(), -KEEP_LOG_DAYS))}`;
  for (const k of keysWith(`${CACHE}|${space}|baby_log_`)) if ((k.split("|")[2] ?? "") < oldest) removeKey(k);
}

/** Solo para las pruebas (__tests__/store.test.ts): lo mismo que usan los hooks, sin React. */
export const internals = {
  openStream,
  entryOf,
  migrateLocal,
  pendingCount,
  onError: (f: ErrorListener) => void errorListeners.add(f),
};

/** Una sola vez, en la raíz de la app: reenvíos, traspaso al vincular y errores al toast. */
export function useBabySync(onError: ErrorListener): void {
  const pid = usePandaStore((s) => s.profile.pregnancyId);
  useEffect(() => {
    errorListeners.add(onError);
    return () => {
      errorListeners.delete(onError);
    };
  }, [onError]);
  useEffect(() => {
    if (!pid) return;
    pruneOldLogs(pid);
    void migrateLocal(pid).then(() => flush(pid));
    const onOnline = () => void flush(pid);
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [pid]);
}

// --- Lectura ------------------------------------------------------------------------------------------

const EMPTY: Entry = { items: {}, status: "loading", version: 0 };
const STATUS_ORDER: readonly DocStatus[] = ["error", "loading", "cached", "ready"];

/** Escucha uno o varios documentos mientras `active`. */
export function useBabyDocs(docs: readonly BabyDoc[], active = true): { byDoc: Record<string, BabyItems>; status: DocStatus; space: string } {
  const space = usePandaStore((s) => s.profile.pregnancyId) || LOCAL;
  const list = docs.join(" ");
  const keys = useMemo(() => list.split(" ").map((d) => keyOf(space, d)), [space, list]);
  const snapshot = useSyncExternalStore(
    (f) => subscribe(keys, f),
    () => list.split(" ").map((d) => entryOf(space, d).version).join("."),
    () => ""
  );
  useEffect(() => {
    if (space === LOCAL || !active) return;
    const stops = list.split(" ").map((d) => openStream(space, d));
    return () => stops.forEach((s) => s());
  }, [space, list, active]);
  return useMemo(() => {
    const names = list.split(" ");
    const all = names.map((d) => (snapshot === "" ? EMPTY : entryOf(space, d)));
    const worst = Math.min(...all.map((e) => STATUS_ORDER.indexOf(e.status)));
    return { byDoc: Object.fromEntries(names.map((d, i) => [d, all[i].items])), status: STATUS_ORDER[worst], space };
  }, [snapshot, space, list]);
}

export type BabyRecord = { profile: BabyProfile | null; status: DocStatus; age: BabyAge | null };

/** La ficha del bebé y su edad hoy. `profile` null = todavía no nace (o no se ha registrado). */
export function useBabyProfile(today: Date): BabyRecord {
  const { byDoc, status } = useBabyDocs(["baby"]);
  const raw = byDoc.baby?.profile;
  const profile = useMemo(() => sanitizeBabyProfile(raw), [raw]);
  const day = dayKey(today);
  const age = useMemo(() => (profile ? babyAge(profile, new Date(`${day}T12:00:00`)) : null), [profile, day]);
  return { profile, status, age };
}

export const saveBabyProfile = (p: BabyProfile) => putItem("baby", "profile", p);
export const clearBabyProfile = () => putItem("baby", "profile", null);

export const logDoc = (at: number): BabyDoc => `baby_log_${dayKey(new Date(at))}`;

/** El registro de los últimos `days` días (hoy incluido), del más nuevo al más viejo. */
export function useBabyLog(today: Date, days: number, active = true): { entries: LogEntry[]; status: DocStatus; pending: number } {
  const day = dayKey(today);
  const docs = useMemo(() => {
    const base = new Date(`${day}T12:00:00`);
    return Array.from({ length: days }, (_, i) => `baby_log_${dayKey(plusDays(base, -i))}` as BabyDoc);
  }, [day, days]);
  const { byDoc, status, space } = useBabyDocs(docs, active);
  const list = useMemo(
    () =>
      Object.values(byDoc)
        .flatMap((items) => Object.entries(items).map(([id, raw]) => sanitizeEntry(id, raw)))
        .filter((e): e is LogEntry => e !== null)
        .sort((a, b) => b.at - a.at),
    [byDoc]
  );
  return { entries: list, status, pending: typeof window === "undefined" ? 0 : pendingCount(space) };
}

export const addLog = (e: Omit<LogEntry, "id">, id = newId()) => putItem(logDoc(e.at), id, e).then((ok) => (ok ? id : null));

/** Corrige una anotación. Si cambia de día, se mueve de documento. */
export function updateLog(prev: LogEntry, partial: Partial<LogEntry>): Promise<boolean> {
  const from = logDoc(prev.at);
  const to = logDoc(partial.at ?? prev.at);
  if (from === to) return patchItem(from, prev.id, partial);
  const old = readItem(from, prev.id) ?? {};
  void putItem(from, prev.id, null);
  return restoreItem(to, prev.id, Object.fromEntries(Object.entries({ ...old, ...partial }).filter(([, v]) => v !== undefined)));
}

export type Undo = () => void;

/** Borra una anotación y devuelve cómo deshacerlo. */
export function removeLog(e: LogEntry): Undo {
  const doc = logDoc(e.at);
  const old = readItem(doc, e.id);
  void putItem(doc, e.id, null);
  return () => {
    if (old) void restoreItem(doc, e.id, old);
  };
}

// --- Lecturas con forma -------------------------------------------------------------------------------

const text = (v: unknown, max = 200) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const number = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : undefined);
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export type DoneMark = { at: string; note?: string; byName?: string };
/** Vacunas puestas, controles hechos y tareas: id → día y nota. */
export function toDone(items: BabyItems | undefined): Record<string, DoneMark> {
  const out: Record<string, DoneMark> = {};
  for (const [id, v] of Object.entries(items ?? {})) if (isDay(v.at) && !text(v.name)) out[id] = { at: v.at, note: text(v.note), byName: text(v.byName, 60) };
  return out;
}

export type ExtraVaccine = { id: string; name: string; at: string; note?: string };
/** Vacunas que la familia anotó aparte (fuera del esquema, u otro país). */
export function toExtraVaccines(items: BabyItems | undefined): ExtraVaccine[] {
  return Object.entries(items ?? {})
    .flatMap(([id, v]) => {
      const name = text(v.name, 80);
      return name && isDay(v.at) ? [{ id, name, at: v.at, note: text(v.note) }] : [];
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}

export function toMeasurements(items: BabyItems | undefined): Measurement[] {
  return Object.entries(items ?? {})
    .flatMap(([id, v]): Measurement[] => {
      if (!isDay(v.at)) return [];
      const m: Measurement = { id, at: v.at, weightG: number(v.weightG, 300, 40_000), lengthCm: number(v.lengthCm, 20, 140), headCm: number(v.headCm, 15, 65), note: text(v.note) };
      return m.weightG || m.lengthCm || m.headCm ? [m] : [];
    })
    .sort((a, b) => a.at.localeCompare(b.at));
}

export function toMilestoneMarks(items: BabyItems | undefined): Record<string, { mark: MilestoneMark; at?: string }> {
  const out: Record<string, { mark: MilestoneMark; at?: string }> = {};
  for (const [id, v] of Object.entries(items ?? {})) if (v.mark === "si" || v.mark === "todavia" || v.mark === "no-se") out[id] = { mark: v.mark, at: isDay(v.at) ? v.at : undefined };
  return out;
}

export function toMeds(items: BabyItems | undefined): Med[] {
  return Object.entries(items ?? {})
    .flatMap(([id, v]): Med[] => {
      const name = text(v.name, 80);
      const dose = text(v.dose, 120);
      if (!name || !dose) return [];
      return [{ id, name, dose, everyH: number(v.everyH, 1, 168), reason: text(v.reason, 120), until: isDay(v.until) ? v.until : undefined, off: v.off === true || undefined }];
    })
    .sort((a, b) => Number(!!a.off) - Number(!!b.off) || a.name.localeCompare(b.name));
}

export function toPlayed(items: BabyItems | undefined): Record<string, string> {
  return Object.fromEntries(Object.entries(items ?? {}).flatMap(([id, v]) => (isDay(v.at) ? [[id, v.at]] : [])));
}

/** Insumos: id → lo tienen. `stock`: pañales que quedan y cuándo los contaron. */
export function toSupplies(items: BabyItems | undefined): { have: Set<string>; stock?: { count: number; at: number } } {
  const have = new Set(Object.entries(items ?? {}).flatMap(([id, v]) => (v.have === true ? [id] : [])));
  const s = items?.["stock-panales"];
  const count = number(s?.count, 0, 5000);
  return { have, stock: count === undefined ? undefined : { count, at: number(s?.u, 1, 5e12) ?? 0 } };
}

/** Reloj que late cada `ms` mientras se ve la pantalla (para «hace 2 h» y los cronómetros). */
export function useClock(ms: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const beat = () => setNow(new Date());
    const id = setInterval(beat, ms);
    // Al volver a la app, el dato correcto enseguida (los navegadores paran los relojes en segundo plano).
    const onShow = () => document.visibilityState === "visible" && beat();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [ms]);
  return now;
}
