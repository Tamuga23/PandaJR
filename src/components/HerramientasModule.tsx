"use client";

import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { getFontEmbedCSS, toCanvas } from "html-to-image";
import { getWeekData } from "./weekData";
import { getWeek, trimesterOfWeek } from "@/lib/weeks";
import { usePandaStore } from "@/store/usePandaStore";
import {
  listenToKickSessions,
  mutateKickSessions,
  listenToContractions,
  mutateContractions,
  listenToBudget,
  mutateBudgetItems,
  saveBudgetCap,
  listenToBudgetCap,
  listenToBirthPlan,
  saveBirthPlan,
  listenToBabyNamesV2,
  addBabyName,
  voteBabyName,
  migrateLegacyBabyNames,
  isMatch,
  babyNameKey,
  listenToJournal,
  addJournalEntry,
  importJournalEntries,
  deleteJournalEntry,
  listenToGoBag,
  toggleGoBagItem,
  listenToReadings,
  type ReadingReads,
  type BabyName,
  logActivity,
  type ActivityKind,
  type Member,
  type SharedDocMeta,
} from "@/lib/firebase/pairing";
import { formatDateShort, formatMoney, formatRelative, repairMojibake, toDateSafe } from "@/lib/format";
import { LEGACY_SEED_NAMES, isLegacySeedKickSession, isLegacySeedNameItem, linkedFromLocalKey, localToSharedFlag } from "@/lib/seeds";
import { AuthorChip } from "@/components/AuthorChip";
import { CoupleMark, type Seat } from "@/components/CoupleMark";
import { EASE_OUT_EXPO, canAnimate, playEmbrace, playOnce, prefersReducedMotion } from "@/lib/motion";
import { CheckGlyph } from "@/components/ui/CheckGlyph";
import { SyncBadge, useOnline, usePartner } from "@/components/SyncBadge";
import { CallActions, CrisisLineAction, EmergencyCallLink } from "@/components/CallActions";
import { useCallTargets } from "@/lib/useCareTeam";
import { URGENT_SIGNS, CALL_TODAY_SIGNS, clinicalWeek, isPreterm, telHref, type AlarmSign } from "@/lib/urgency";
import { signCopy } from "@/lib/urgencyCopy";
import { ModalPortal } from "@/components/ModalPortal";
import { useModalDialog } from "@/lib/useModalDialog";
import { Z_CLASS } from "@/lib/layers";
import { PandaStoryCard, STORY_H, STORY_W, type StoryCardModel } from "@/components/PandaStoryCard";
import { coupleLine, countdownText, lowerFirst, measuresPhrase, sizePhrase, storyFacts, type StoryComposition, type StoryPerson } from "@/lib/story";
import { addDays, PREGNANCY_DAYS, resolveGestationalAge, type DueDateSource, type GestationalAgeState } from "@/lib/pregnancy";
import { TOOL_LABEL, weekTools, type PregnancyToolId, type ToolId } from "@/lib/tools";
import { BABY_TOOL_IDS, isBabyTool } from "@/lib/baby/tasks";
import { BABY_TOOL_INFO, BabyHubIndex, BabyToolScreen, BeforeBirthGroup } from "@/components/baby/BabyTools";
import type { BabyToolId, BabyToolProps } from "@/components/baby/types";
import { clearJournalDraft, useJournalDraft } from "@/lib/journalDraft";
import {
  ARTICLES, BOOKS, READINGS_CHECKED, articleWeeks, articlesOfTrimester, booksOfTrimester, readingForLabel, weekReadings,
  type Article, type Book, type ReadingFor, type ReadingRole,
} from "@/lib/lecturas";
import { readLocalReadings, useReadings } from "@/lib/useReadings";
import { ReadingRow } from "@/components/ReadingRow";
import { ListGroup, ListRow, RowButton, Section, SectionAction } from "@/components/ui/List";
import {
  Activity, AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, Baby, BookOpen, CalendarClock, Camera, Check, CheckCircle, CheckCircle2,
  ChevronDown, ChevronRight, ChevronUp, CircleAlert, ClipboardList, Clock, CloudOff, Edit3, FileText, Flame, HeartHandshake,
  Heart, HeartPulse, ImageIcon, ImagePlus, Info, Leaf, LoaderCircle, Minus, Moon, Music, Package, Pencil, Phone, PhoneCall, Play,
  Plus, Printer, RefreshCw, RotateCcw, Send, Share2, Siren, Sparkles, Square, Sun, Tag, Timer, Trash2, Undo2, Users, Utensils,
  Wallet, Waves, Wind, X,
} from "lucide-react";
import { BreathingPacer } from "@/components/BreathingPacer";
import { useWakeLock } from "@/lib/useWakeLock";


export interface UserProfile {
  role: "papa" | "mama";
  name: string;
  week: number;
  /** Semana sin confirmar: las reglas clínicas la tratan como desconocida. */
  weekUnknown?: boolean;
  location?: string;
  notes?: string;
  pregnancyId?: string;
  inviteCode?: string;
    comparisonTheme?: "frutas" | "geek";
  /** Fecha probable ("aaaa-mm-dd", manda sobre week) y de dónde salió (la tarjeta cuenta los días con ella). */
  dueDate?: string;
  dueDateSource?: DueDateSource;
}


type SosLinkTool = "patadas" | "contracciones" | "modoparto";

/**
 * Semana gestacional usable (entera y positiva) o undefined si no se conoce o no está
 * confirmada (registro omitido): nunca se aplica una regla clínica a una semana de relleno.
 */
function knownWeek(profile?: UserProfile): number | undefined {
  // Misma regla que el chat y el servidor: sin confirmar o menor de 4 → desconocida.
  return clinicalWeek(profile);
}

/**
 * Emergencias siempre a un toque; obstetra y hospital plegados debajo.
 * Para los contadores, donde las llamadas deben estar a mano sin tapar el cronómetro.
 */
function QuickCallBlock({ context, children }: { context: "patadas" | "contracciones"; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = React.useId();
  return (
    // Sin tarjeta: una banda entre filetes (las llamadas no quedan dentro de otra caja).
    <div className="border-y border-line py-4">
      {children}
      <EmergencyCallLink className="mt-3" withNote />
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className={`mt-1 -ms-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-meta font-bold text-terracotta-ink underline-offset-4 hover:underline ${sosFocusRing}`}
      >
        <Phone size={16} aria-hidden="true" />
        {open ? "Ocultar obstetra y hospital" : "Obstetra y hospital"}
        {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
      </button>
      <div id={panelId} hidden={!open}>
        {open && <CallActions context={context} showEmergency={false} className="mt-2" />}
      </div>
    </div>
  );
}

/** Lee JSON de localStorage sin romper en modo privado o SSR. */
function readStored<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeStored(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sin almacenamiento local: el estado en memoria sigue.
  }
}
function tryWriteStored(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Utilidades compartidas: sincronización honesta con la pareja (fase 2)
// ---------------------------------------------------------------------------

/** Contrato del toast de page.tsx: solo pinta "Deshacer" si llega onUndo (nunca pases () => {}). */
export type ShowToast = (message: string, onUndo?: () => void) => void;
type Role = "mama" | "papa";

const noopSubscribe = () => () => {};
/** true en el cliente y false en el servidor (para portales sin setState en efectos). */
function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** Reloj que se refresca cada `intervalMs` mientras `active` (para "hace 5 minutos" y cronómetros). */
function useNow(intervalMs: number, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [intervalMs, active]);
  return now;
}

/**
 * Marca de tiempo para manejadores de evento. (El linter del compilador de React no distingue
 * algunos manejadores que escriben refs de código de render; aquí nunca se llama al renderizar.)
 */
function nowMs(): number {
  return Date.now();
}

/** Id para ítems nuevos. */
function newId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch {
    // contexto no seguro: seguimos con el respaldo
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
/** Texto limpio (repara mojibake antiguo) o "" si no es texto. */
function cleanStr(v: unknown, max = 200): string {
  return typeof v === "string" ? repairMojibake(v).trim().slice(0, max) : "";
}
function finiteNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
function omitKey<V>(o: Record<string, V>, key: string): Record<string, V> {
  if (!(key in o)) return o;
  const next = { ...o };
  delete next[key];
  return next;
}

/** Quién marcó algo en una lista compartida. */
type Authored = { byUid?: string; byName?: string; byRole?: Role };

function authoredFrom(r: Record<string, unknown>): Authored {
  const byRole = r.byRole === "mama" || r.byRole === "papa" ? r.byRole : undefined;
  return {
    byUid: typeof r.byUid === "string" ? r.byUid : undefined,
    byName: cleanStr(r.byName, 60) || undefined,
    byRole,
  };
}

/** Identidad de este teléfono en el embarazo compartido (sin vínculo: solo nombre y rol). */
function useMe() {
  const pid = usePandaStore((s) => s.profile.pregnancyId);
  const name = usePandaStore((s) => s.profile.name);
  const role = usePandaStore((s) => s.profile.role);
  const partner = usePartner(!!pid);
  return { pid, name, role, partner, myUid: partner.myUid, members: partner.members };
}

type Me = ReturnType<typeof useMe>;

/**
 * Textos de los contadores según quién los lee: la mamá ("recuéstate") o el copiloto, que
 * acompaña ("pídele a Ana que se recueste"). `her` es el nombre de la pareja o "tu pareja".
 */
function companionVoice(me: Me) {
  const isPapa = me.role === "papa";
  const her = me.partner.partnerName?.trim() || "tu pareja";
  const Her = her.charAt(0).toLocaleUpperCase("es") + her.slice(1);
  return { isPapa, her, Her };
}

/** Firma para lo que registra este teléfono (solo con vínculo: sin pareja no hay a quién mostrarlo). */
function authorStamp(me: Me): Authored {
  if (!me.pid) return {};
  return { byUid: me.myUid ?? undefined, byName: me.name?.trim() || undefined, byRole: me.role };
}

/** Aviso para la bandeja de la pareja (solo con vínculo y uid confirmado). Llamar desde manejadores de eventos. */
function notifyPartner(me: Me, kind: ActivityKind, text: string) {
  if (me.pid && me.myUid) logActivity(me.pid, { uid: me.myUid, name: me.name, role: me.role }, kind, text);
}

/** Inicial de quien marcó el ítem. Usa el nombre actual del miembro si sigue en el embarazo. */
function ItemAuthor({ item, members, size = "xs" }: { item: Authored; members: Member[]; size?: "xs" | "sm" }) {
  if (!item.byRole && !item.byName && !item.byUid) return null;
  const member = item.byUid ? members.find((m) => m.uid === item.byUid) : undefined;
  return <AuthorChip name={member?.name ?? item.byName} role={member?.role ?? item.byRole} size={size} />;
}

// --- Aviso de error con "Reintentar" (el toast de page.tsx solo sabe "Deshacer") ---

type RetryState = { message: string; retry: () => void } | null;

function useRetry() {
  const [retryState, setRetryState] = useState<RetryState>(null);
  const fail = useCallback((message: string, retry: () => void) => setRetryState({ message, retry }), []);
  const clearRetry = useCallback(() => setRetryState(null), []);
  return { retryState, fail, clearRetry };
}

function RetryNotice({ state, onDismiss, className = "" }: { state: RetryState; onDismiss?: () => void; className?: string }) {
  if (!state) return null;
  return (
    <div
      role="alert"
      className={`flex items-center gap-2 rounded-2xl bg-terracotta-wash py-1 ps-4 pe-1 ${className}`}
    >
      <CircleAlert size={18} className="shrink-0 text-terracotta-ink" aria-hidden="true" />
      <p className="min-w-0 flex-1 py-2 text-meta text-ink">{state.message}</p>
      <button
        type="button"
        onClick={() => {
          onDismiss?.();
          state.retry();
        }}
        className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-meta font-bold text-terracotta-ink hover:bg-terracotta/15 ${sosFocusRing}`}
      >
        <RefreshCw size={15} aria-hidden="true" />
        Reintentar
      </button>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar aviso"
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-ink-muted hover:bg-terracotta/15 ${sosFocusRing}`}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Aviso cuando no se pudo leer lo compartido (sin permisos o sin red). */
function LoadErrorNotice({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <RetryNotice state={{ message: `No pudimos cargar ${what}. Revisa tu conexión.`, retry: onRetry }} />
  );
}

// --- Listas compartidas (patadas, contracciones, presupuesto) ---

type SharedListSpec<T extends { id: string | number }> = {
  /** Clave de localStorage para el modo sin vínculo. */
  localKey: string;
  listen: (pid: string, cb: (items: unknown[], meta: SharedDocMeta) => void, onError?: (e: Error) => void) => () => void;
  mutate: (pid: string, fn: (items: T[]) => T[]) => Promise<T[]>;
  /** Valida, limpia y ordena lo que llega (sin semillas). Debe ser una función estable (de módulo). */
  sanitize: (raw: unknown[]) => T[];
  /** Semillas antiguas que se purgan UNA vez por embarazo, tras el primer snapshot del servidor. */
  seed?: { name: string; is: (item: unknown) => boolean };
  /**
   * Traspaso único de lo guardado en este teléfono (localKey) al embarazo compartido:
   * - siempre que el teléfono se vincula después de registrar sin vínculo (marca linkedFromLocalKey);
   * - con `upgrade: true`, también para parejas ya vinculadas cuya versión anterior guardaba esta
   *   lista SOLO en el teléfono (patadas y contracciones).
   */
  localMerge: { tool: string; upgrade: boolean };
};

type PendingOp<T> = { key: number; pid: string; fn: (items: T[]) => T[]; committed: boolean };

/** Purga única e idempotente de semillas (marca en localStorage por embarazo). */
function purgeSeedsOnce<T extends { id: string | number }>(pid: string, spec: SharedListSpec<T>, raw: unknown[]) {
  const seed = spec.seed;
  if (!seed) return;
  const flag = `pandajr_mig_${seed.name}_${pid}`;
  if (readStored(flag)) return;
  if (!raw.some(seed.is)) {
    writeStored(flag, true);
    return;
  }
  spec.mutate(pid, (items) => items.filter((item) => !seed.is(item))).then(
    () => writeStored(flag, true),
    () => {
      // Se intentará la próxima vez que se abra la herramienta; mientras, la UI ya las oculta.
    }
  );
}

/**
 * Traspaso único (por herramienta, embarazo y teléfono) de lo que había "Solo en este teléfono"
 * al embarazo compartido. Solo agrega por id lo que falte: nunca pisa ni borra lo remoto.
 */
function mergeLocalOnce<T extends { id: string | number }>(
  pid: string,
  spec: SharedListSpec<T>,
  raw: unknown[],
  stamp: Authored
) {
  const flag = localToSharedFlag(spec.localMerge.tool, pid);
  if (readStored(flag)) return;
  if (!spec.localMerge.upgrade && !readStored(linkedFromLocalKey(pid))) {
    writeStored(flag, true);
    return;
  }
  const remoteIds = new Set(spec.sanitize(raw).map((i) => String(i.id)));
  const missing = spec
    .sanitize(asArray(readStored(spec.localKey)))
    .filter((i) => !remoteIds.has(String(i.id)))
    // Lo registrado sin vínculo no tenía firma: se firma con quien lo sube (sin pisar una firma existente).
    .map((i) => {
      const item = i as T & Authored;
      return {
        ...item,
        byUid: item.byUid ?? stamp.byUid,
        byName: item.byName ?? stamp.byName,
        byRole: item.byRole ?? stamp.byRole,
      } as T;
    });
  if (!missing.length) {
    writeStored(flag, true);
    return;
  }
  spec.mutate(pid, restoreItems(missing)).then(
    () => writeStored(flag, true),
    () => {
      // Se intentará la próxima vez que se abra la herramienta.
    }
  );
}

const outboxKey = (localKey: string, pid: string) => `pandajr_outbox_${localKey}_${pid}`;

// Bandeja de salida en localStorage como "store externo" (texto crudo: estable entre renders).
const outboxListeners = new Set<() => void>();
function subscribeOutbox(cb: () => void) {
  outboxListeners.add(cb);
  return () => {
    outboxListeners.delete(cb);
  };
}
function notifyOutbox() {
  outboxListeners.forEach((l) => l());
}
function readRawStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Lista compartida con UI optimista y sin bucles (PRODUCT.md §2):
 * - Con vínculo: el listener solo actualiza estado; `apply(fn)` escribe con una transacción
 *   (mutate*) desde el manejador y muestra el cambio al instante como operación pendiente.
 *   `fn` debe ser pura e idempotente (agregar/quitar/editar por id), porque se aplica sobre
 *   la versión del servidor y puede volver a aplicarse sobre el siguiente snapshot.
 * - `add(item)`: los registros NUEVOS van además a una bandeja de salida en localStorage
 *   (por embarazo). Si la transacción falla o la app se cierra sin señal, el registro no se
 *   pierde: se sigue viendo ("Sin enviar"), cuenta para las alertas y se reenvía al volver la
 *   conexión o al abrir la herramienta.
 * - "Cargado" = llegó un dato del servidor (un snapshot vacío que viene solo de la caché no
 *   cuenta: sería un estado vacío falso).
 * - Sin vínculo: localStorage (se lee al abrir y se escribe en cada cambio).
 */
function useSharedList<T extends { id: string | number }>(pid: string | undefined, spec: SharedListSpec<T>, stamp?: Authored) {
  const { localKey, listen, mutate, sanitize } = spec;
  const [local, setLocal] = useState<T[]>(() => sanitize(asArray(readStored(localKey))));
  const localRef = useRef(local);
  const [remote, setRemote] = useState<{ pid: string; items: T[]; meta: SharedDocMeta } | null>(null);
  const [errorPid, setErrorPid] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [ops, setOps] = useState<PendingOp<T>[]>([]);
  const opKey = useRef(0);
  const flushingRef = useRef(false);
  // Registros nuevos cuya transacción sigue en curso: con señal no se marcan "Sin enviar" todavía.
  const [inflight, setInflight] = useState<ReadonlySet<string>>(() => new Set());
  const online = useOnline();
  const stampRef = useRef(stamp);
  useEffect(() => {
    stampRef.current = stamp;
  });

  const editOutbox = useCallback(
    (p: string, fn: (items: T[]) => T[]) => {
      const key = outboxKey(localKey, p);
      const next = fn(sanitize(asArray(readStored(key))));
      writeStored(key, next.length ? next : null);
      notifyOutbox();
    },
    [localKey, sanitize]
  );

  /** Reenvía la bandeja de salida (agregar por id: idempotente). */
  const flushOutbox = useCallback(
    (p: string) => {
      const pending = sanitize(asArray(readStored(outboxKey(localKey, p))));
      if (!pending.length || flushingRef.current) return;
      flushingRef.current = true;
      const sent = new Set(pending.map((i) => String(i.id)));
      mutate(p, restoreItems(pending))
        .then(
          () => editOutbox(p, (items) => items.filter((i) => !sent.has(String(i.id)))),
          () => {
            // Sigue en la bandeja: se reintenta con la próxima conexión o al volver a abrir.
          }
        )
        .finally(() => {
          flushingRef.current = false;
        });
    },
    [localKey, mutate, sanitize, editOutbox]
  );

  useEffect(() => {
    if (!pid) return;
    let firstServerSnapshot = true;
    return listen(
      pid,
      (raw, meta) => {
        setRemote({ pid, items: sanitize(raw), meta });
        setErrorPid(null);
        // Las operaciones ya confirmadas vienen incluidas en este snapshot.
        setOps((prev) => (prev.some((o) => o.committed) ? prev.filter((o) => !o.committed) : prev));
        // Migraciones y reenvíos de una vez por apertura, solo con datos del servidor.
        if (firstServerSnapshot && !meta.fromCache) {
          firstServerSnapshot = false;
          purgeSeedsOnce(pid, spec, raw);
          mergeLocalOnce(pid, spec, raw, stampRef.current ?? {});
          flushOutbox(pid);
        }
      },
      () => setErrorPid(pid)
    );
    // `spec` es una constante de módulo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid, attempt]);

  // Al volver la señal se reenvía lo que quedó sin enviar (manejador de evento, no de snapshot).
  useEffect(() => {
    if (!pid) return;
    const onOnline = () => flushOutbox(pid);
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [pid, flushOutbox]);

  const current = pid && remote?.pid === pid ? remote : null;
  // Snapshot vacío que viene solo de la caché (sin señal o el servidor aún no responde): no es "vacío".
  const serverLoaded = !!current && !(current.meta.fromCache && !current.meta.exists);

  const outboxStorageKey = pid ? outboxKey(localKey, pid) : "";
  const outboxRaw = useSyncExternalStore(
    subscribeOutbox,
    () => (outboxStorageKey ? readRawStored(outboxStorageKey) : null),
    () => null
  );
  const outbox = useMemo(() => {
    if (!outboxRaw) return [];
    try {
      return sanitize(asArray(JSON.parse(outboxRaw)));
    } catch {
      return [];
    }
  }, [outboxRaw, sanitize]);

  // Sin useMemo: con la bandeja de salida el compilador de React no puede conservarlo, y la lista
  // es corta (sin operaciones pendientes devuelve el mismo array del snapshot).
  const items = (() => {
    if (!pid) return local;
    const base = current?.items ?? [];
    const mine = ops.filter((o) => o.pid === pid);
    if (!mine.length && !outbox.length) return base;
    const withOps = mine.reduce((list, op) => op.fn(list), base);
    // Lo que sigue en la bandeja de salida y aún no está en la lista (agregar por id).
    const present = new Set(withOps.map((i) => String(i.id)));
    const unsent = outbox.filter((o) => !present.has(String(o.id)));
    return sanitize([...unsent, ...withOps]);
  })();

  /** Ids de registros propios que aún no llegan al servidor (sin contar los que se están enviando con señal). */
  const unsentIds = useMemo(() => {
    if (!pid || !outbox.length) return new Set<string>();
    const onServer = new Set((current?.items ?? []).map((i) => String(i.id)));
    return new Set(
      outbox.map((i) => String(i.id)).filter((id) => !onServer.has(id) && (!online || !inflight.has(id)))
    );
  }, [pid, outbox, current, online, inflight]);

  const apply = useCallback(
    (fn: (items: T[]) => T[]): Promise<boolean> => {
      if (!pid) {
        const next = sanitize(fn(localRef.current.slice()));
        localRef.current = next;
        setLocal(next);
        writeStored(localKey, next);
        return Promise.resolve(true);
      }
      const key = ++opKey.current;
      const opPid = pid;
      // Borrar o editar un registro que sigue en la bandeja también lo cambia ahí (sin agregar otros).
      const inOutbox = new Set(sanitize(asArray(readStored(outboxKey(localKey, opPid)))).map((i) => String(i.id)));
      if (inOutbox.size) editOutbox(opPid, (list) => fn(list).filter((i) => inOutbox.has(String(i.id))));
      setOps((prev) => [...prev, { key, pid: opPid, fn, committed: false }]);
      return mutate(opPid, fn).then(
        () => {
          setOps((prev) => prev.map((o) => (o.key === key ? { ...o, committed: true } : o)));
          return true;
        },
        () => {
          setOps((prev) => prev.filter((o) => o.key !== key));
          return false;
        }
      );
    },
    [pid, localKey, mutate, sanitize, editOutbox]
  );

  /**
   * Registro nuevo. Con vínculo queda en la bandeja de salida hasta que el servidor lo confirma:
   * nunca desaparece por un fallo de red (no hace falta "Reintentar", se reenvía solo).
   */
  const add = useCallback(
    (item: T): Promise<boolean> => {
      if (!pid) return apply(upsertFirst(item));
      const p = pid;
      const id = String(item.id);
      editOutbox(p, (list) => [item, ...list.filter((i) => String(i.id) !== id)]);
      setInflight((prev) => new Set(prev).add(id));
      return apply(upsertFirst(item)).then((ok) => {
        if (ok) editOutbox(p, (list) => list.filter((i) => String(i.id) !== id));
        setInflight((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        return ok;
      });
    },
    [pid, apply, editOutbox]
  );

  return {
    items,
    linked: !!pid,
    loaded: !pid || serverLoaded,
    meta: current?.meta ?? null,
    loadError: !!pid && errorPid === pid && !serverLoaded,
    retryLoad: () => setAttempt((a) => a + 1),
    apply,
    add,
    unsentIds,
    retryUnsent: () => {
      if (pid) flushOutbox(pid);
    },
  };
}

/** Aviso de registros propios que aún no llegan a la pareja (se reenvían solos). */
function UnsentNotice({ count, onRetry, one, many }: { count: number; onRetry: () => void; one: string; many: string }) {
  const online = useOnline();
  if (count === 0) return null;
  return (
    <div role="status" className="flex items-center gap-2 rounded-2xl bg-amber-wash py-1 ps-4 pe-1">
      <CloudOff size={18} className="shrink-0 text-amber-ink" aria-hidden="true" />
      <p className="min-w-0 flex-1 py-2 text-meta text-ink">
        {count === 1 ? `1 ${one} aún sin enviar a tu pareja.` : `${count} ${many} aún sin enviar a tu pareja.`}{" "}
        {online ? "No se pierde: queda en este teléfono y se reenvía." : "No se pierde: queda en este teléfono y se enviará al volver la señal."}
      </p>
      {online && (
        <button
          type="button"
          onClick={onRetry}
          className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-meta font-bold text-amber-ink hover:bg-amber/15 ${sosFocusRing}`}
        >
          <RefreshCw size={15} aria-hidden="true" />
          Reintentar
        </button>
      )}
    </div>
  );
}

/** Carga de lo compartido: distingue "conectando" de "sin señal" (nunca un vacío falso). */
function SharedLoading({ what }: { what: string }) {
  const online = useOnline();
  return (
    <p role="status" className="py-6 text-center text-meta text-ink-muted">
      {online
        ? `Cargando ${what}…`
        : `Sin conexión: no podemos mostrar ${what}. Lo que registres aquí se guarda en este teléfono.`}
    </p>
  );
}

/** Agrega (o reemplaza) por id al principio: idempotente. */
function upsertFirst<T extends { id: string | number }>(item: T) {
  return (items: T[]) => [item, ...items.filter((i) => String(i.id) !== String(item.id))];
}
function removeById<T extends { id: string | number }>(id: string | number) {
  return (items: T[]) => items.filter((i) => String(i.id) !== String(id));
}
function patchById<T extends { id: string | number }>(id: string | number, patch: Partial<T>) {
  return (items: T[]) => items.map((i) => (String(i.id) === String(id) ? { ...i, ...patch } : i));
}
/** Vuelve a poner ítems borrados (deshacer) sin duplicar los que ya estén. */
function restoreItems<T extends { id: string | number }>(restored: T[]) {
  return (items: T[]) => {
    const present = new Set(items.map((i) => String(i.id)));
    return [...restored.filter((r) => !present.has(String(r.id))), ...items];
  };
}

/** "Hoy, 10:30" / "Ayer, 10:30" / "12 oct, 10:30" a partir de un timestamp. */
function formatDayTime(ts: number, now: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  const today = new Date(now);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(today) - startOf(d)) / 86_400_000);
  if (days === 0) return `Hoy, ${time}`;
  if (days === 1) return `Ayer, ${time}`;
  return `${formatDateShort(d)}, ${time}`;
}

/**
 * Atajos de teclado de los contadores: no deben disparar cuando el foco está en un
 * control (botón, enlace, campo) ni dentro de un diálogo como la hoja del equipo de salud.
 */
function isControlTarget(target: EventTarget | null): boolean {
  // Con un diálogo modal abierto (p. ej. el equipo de salud), el contador de fondo no escucha el teclado.
  if (typeof document !== "undefined" && document.querySelector('[aria-modal="true"]')) return true;
  if (typeof Element === "undefined" || !(target instanceof Element)) return false;
  return !!target.closest('input, textarea, select, button, a, [contenteditable="true"], [role="dialog"]');
}

const sosFocusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta-ink";
/** Anillo interior (filas a lo ancho de la columna: el anillo exterior se cortaría en el borde). */
const insetFocusRing =
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-terracotta-ink";
/**
 * Campos de texto: borde line-control (≥3:1 con lo que lo rodea, WCAG 1.4.11: 3.5:1 claro,
 * ≥3.7:1 oscuro) y foco con la tinta, como el resto de controles.
 */
const fieldBorder = "border border-line-control";
const fieldFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta-ink";
// Placeholder: sin utilidad propia, manda ::placeholder de globals.css (--placeholder ≥5.2:1 en claro y oscuro).

// --- Vocabulario visual de las herramientas (fase 6): tokens, Alegreya en títulos, sin tarjetas ---
/** Título de la pantalla de una herramienta (h3 bajo la barra con su nombre). */
const screenTitle = "font-display text-title text-ink";
/** Título de un bloque dentro de la herramienta. */
const blockTitle = "font-display text-subtitle text-ink";
/** Lista plana a lo ancho de la columna (filas hasta el borde, texto alineado con el título). */
const bleedList = "mx-[calc(var(--gutter)*-1)] divide-y divide-line border-y border-line";
const bleedRow = "px-[var(--gutter)]";
/** Botón de icono (44px) sin caja. */
const iconButton = `grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-subtle transition-colors hover:bg-surface-hover hover:text-ink ${sosFocusRing}`;
const iconButtonDanger = `grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-subtle transition-colors hover:bg-terracotta-wash hover:text-terracotta-ink ${sosFocusRing}`;
/** Botones de acción: relleno terracota (principal), sage (guardar/completar), contorno (secundario). */
const btnBase = `inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-body font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${sosFocusRing}`;
const btnPrimary = `${btnBase} bg-terracotta-ink text-on-accent hover:bg-terracotta-ink-hover`;
const btnSage = `${btnBase} bg-sage-ink text-on-accent hover:bg-sage-ink-hover`;
const btnOutline = `${btnBase} border border-line-control text-ink hover:bg-surface-hover`;
/** Chip conmutable (aria-pressed): seleccionado = tinta sage; libre = contorno. */
const chip = (active: boolean) =>
  `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-3.5 text-meta font-bold transition-colors ${sosFocusRing} ${
    active ? "border-transparent bg-sage-ink text-on-accent" : "border-line-control text-ink-muted hover:bg-surface-hover hover:text-ink"
  }`;
/** Control segmentado: pista hundida y opción elegida en sage-ink (como Apariencia en Ajustes; sin sombra). */
const segTrack = "flex rounded-2xl bg-surface-sunken p-1";
const segButton = (active: boolean) =>
  `flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-meta font-bold transition-colors ${sosFocusRing} ${
    active ? "bg-sage-ink text-on-accent hover:bg-sage-ink-hover" : "text-ink-muted hover:bg-surface-hover hover:text-ink"
  }`;
/** Panel de un diálogo (Presupuesto, PandaStory, Panda Audio) y su velo. Sombra: shadow-sheet si sube
 * desde abajo en móvil (Presupuesto, Panda Audio), shadow-dialog si siempre va centrado (PandaStory). */
const dialogScrim = `fixed inset-0 ${Z_CLASS.dialog} flex items-end justify-center bg-scrim p-0 sm:items-center sm:p-4`;
const dialogPanel = "flex w-full flex-col overflow-hidden border border-line bg-surface-raised outline-none";
/** Cerrar un diálogo (44px, pozo neutro como el botón Volver de la cabecera de herramienta). */
const dialogClose = `grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-sunken text-ink-muted transition-colors hover:bg-line hover:text-ink ${sosFocusRing}`;

/** Herramientas que se abren como diálogo modal (tienen su propio título y botón de cerrar). */
const MODAL_TOOLS = ["presupuesto", "story", "reproductor"];

/** Herramientas que HerramientasView puede abrir por `openRequest`. */
const OPENABLE_TOOLS: readonly string[] = [
  "sos", "contracciones", "patadas", "diario", "maleta", "nombres", "parto", "modoparto", "lecturas", "presupuesto", "story", "reproductor",
  ...BABY_TOOL_IDS,
];
/** Con el bebé en casa: lo que siguen usando los dos, y lo que queda guardado del embarazo. */
const COUPLE_TOOLS: readonly PregnancyToolId[] = ["diario", "presupuesto", "reproductor"];
const ARCHIVE_TOOLS: readonly PregnancyToolId[] = ["nombres", "maleta", "parto", "modoparto", "contracciones", "patadas", "lecturas", "story"];

// `tips`/`alarm` hablan a la mamá; `tipsPartner`/`alarmPartner` dicen lo mismo al papá.
const COMMON_DISCOMFORTS: {
  id: string;
  title: string;
  icon: React.ReactNode;
  tips: { lead: string; text: string }[];
  alarm: string;
  tipsPartner: { lead: string; text: string }[];
  alarmPartner: string;
  /** Aviso antes de la semana 20, cuando `alarm` habla de parto pretérmino (ACOG: de la 20+0 a la 36+6). */
  alarmBefore20?: string;
  alarmBefore20Partner?: string;
}[] = [
  {
    id: "nauseas",
    title: "Náuseas y vómitos",
    icon: <Utensils size={20} strokeWidth={1.75} aria-hidden="true" />,
    tips: [
      { lead: "Antes de levantarte:", text: "come unas galletas saladas o pan tostado." },
      { lead: "Líquidos en sorbos:", text: "agua fría en tragos pequeños y frecuentes. A algunas personas les ayuda el jengibre o el limón." },
      { lead: "Consulta a tu obstetra si:", text: "bajas de peso, la orina se ve muy oscura o las náuseas no te dejan comer. Puede indicarte un tratamiento (por ejemplo, vitamina B6 con doxilamina)." },
    ],
    alarm: "Si vomitas todo y no retienes ni el agua, es una señal de alarma: ve a urgencias.",
    tipsPartner: [
      { lead: "Antes de que se levante:", text: "déjale unas galletas saladas o pan tostado junto a la cama." },
      { lead: "Líquidos en sorbos:", text: "agua fría en tragos pequeños y frecuentes. A algunas personas les ayuda el jengibre o el limón." },
      { lead: "Que consulte a su obstetra si:", text: "baja de peso, la orina se ve muy oscura o las náuseas no la dejan comer. Puede indicarle un tratamiento (por ejemplo, vitamina B6 con doxilamina)." },
    ],
    alarmPartner: "Si vomita todo y no retiene ni el agua, es una señal de alarma: vayan a urgencias.",
  },
  {
    id: "acidez",
    title: "Acidez y reflujo",
    icon: <Flame size={20} strokeWidth={1.75} aria-hidden="true" />,
    tips: [
      { lead: "Poco y seguido:", text: "5 o 6 comidas pequeñas al día en lugar de 3 grandes." },
      { lead: "Dale tiempo a la digestión:", text: "espera al menos 2 horas después de cenar para acostarte y eleva la cabecera con una almohada extra." },
      { lead: "Consulta a tu obstetra si:", text: "la acidez no cede, te despierta seguido o te cuesta tragar." },
    ],
    alarm: "Si el dolor es fuerte o está bajo las costillas del lado derecho, sobre todo con dolor de cabeza o visión borrosa, es una señal de alarma: ve a urgencias.",
    tipsPartner: [
      { lead: "Poco y seguido:", text: "5 o 6 comidas pequeñas al día en lugar de 3 grandes." },
      { lead: "Tiempo para la digestión:", text: "que espere al menos 2 horas después de cenar para acostarse. Elevar la cabecera con una almohada extra ayuda." },
      { lead: "Que consulte a su obstetra si:", text: "la acidez no cede, la despierta seguido o le cuesta tragar." },
    ],
    alarmPartner: "Si el dolor es fuerte o está bajo las costillas del lado derecho, sobre todo con dolor de cabeza o visión borrosa, es una señal de alarma: vayan a urgencias.",
  },
  {
    id: "ciatica",
    title: "Dolor pélvico y ciática",
    icon: <Activity size={20} strokeWidth={1.75} aria-hidden="true" />,
    tips: [
      { lead: "Calor local:", text: "compresas tibias en la espalda baja durante 15 a 20 minutos; tu pareja puede preparártelas." },
      { lead: "Postura y soporte:", text: "una faja o cinturón pélvico para embarazo puede ayudar si tu obstetra lo aprueba. Para dormir, acuéstate de lado, de preferencia el izquierdo, con una almohada entre las rodillas." },
      { lead: "Estiramientos suaves:", text: "yoga prenatal o ejercicios guiados por una persona profesional." },
    ],
    alarm: "Si el dolor lumbar va y viene a ritmo o sientes presión en la pelvis antes de la semana 37, puede ser parto pretérmino: llama ya.",
    tipsPartner: [
      { lead: "Calor local:", text: "compresas tibias en la espalda baja durante 15 a 20 minutos; puedes prepararlas tú." },
      { lead: "Postura y soporte:", text: "una faja o cinturón pélvico para embarazo puede ayudar si su obstetra lo aprueba. Para dormir, de lado, de preferencia el izquierdo, con una almohada entre las rodillas." },
      { lead: "Estiramientos suaves:", text: "yoga prenatal o ejercicios guiados por una persona profesional." },
    ],
    alarmPartner: "Si el dolor lumbar le va y viene a ritmo o siente presión en la pelvis antes de la semana 37, puede ser parto pretérmino: llama ya.",
    alarmBefore20: "Si el dolor lumbar va y viene a ritmo, tienes cólicos regulares o sientes presión en la pelvis, llama ya a tu obstetra.",
    alarmBefore20Partner: "Si el dolor lumbar le va y viene a ritmo, tiene cólicos regulares o siente presión en la pelvis, llama ya a su obstetra.",
  },
];

/**
 * SOS Síntomas: ruta de urgencia. Primero las llamadas (Principio 1: a un toque, también con zoom al
 * 200 %) y un índice de la página; después las señales urgentes, una lista estática siempre visible
 * (fuente única: URGENT_SIGNS en src/lib/urgency.ts), la salud emocional (la señal de hacerse daño, con
 * Emergencias y la línea de crisis del país), "llama hoy" y, al final, molestias comunes.
 * Vive en la herramienta de «Juntos» y en la hoja «Síntomas» de la cabecera (SintomasSheet), que ya
 * muestran su título: aquí no se repite.
 */
export function SOSSintomas({ profile, onOpenTool }: { profile?: UserProfile; onOpenTool?: (tool: SosLinkTool) => void }) {
  const [openDiscomfort, setOpenDiscomfort] = React.useState<string | null>(null);
  const baseId = React.useId();
  const obPhone = usePandaStore((s) => s.careTeam?.obPhone?.trim() || "");
  const obName = usePandaStore((s) => s.careTeam?.obName?.trim() || "");
  // Emergencias y línea de crisis: lo escrito a mano manda; si no, lo del país (elegido o detectado).
  const { emergency, crisisLine } = useCallTargets();
  const emergencyNumber = emergency.number;

  const week = knownWeek(profile);
  const preterm = isPreterm(week);
  const highlightMovement = typeof week === "number" && week >= 28;
  // Quien lee: la mamá ("si tienes…") o el papá, que acompaña ("si ella tiene…").
  const isPapa = profile?.role === "papa";

  const callTodaySigns = CALL_TODAY_SIGNS.filter((s) => s.id !== "animo");
  const moodSign = CALL_TODAY_SIGNS.find((s) => s.id === "animo");
  const harmSign = URGENT_SIGNS.find((s) => s.id === "salud-mental");

  const signNote = (sign: AlarmSign): { text: string; tool?: SosLinkTool; toolLabel?: string } | null => {
    if (typeof week !== "number") {
      if (sign.id === "movimientos") {
        return {
          text: isPapa ? "Desde la semana 28, cuenten sus movimientos cada día." : "Desde la semana 28, cuenta sus movimientos cada día.",
          tool: "patadas",
          toolLabel: "Abrir el contador de patadas",
        };
      }
      if (sign.id === "pretermino") {
        return {
          text: isPapa ? "Si ella tiene contracciones, el contador te dice cuándo llamar." : "Si tienes contracciones, el contador te dice cuándo llamar.",
          tool: "contracciones",
          toolLabel: "Abrir el contador de contracciones",
        };
      }
      return null;
    }
    if (sign.id === "movimientos") {
      if (week >= 28) {
        return {
          text: isPapa
            ? `Están en la semana ${week}: cuenten sus movimientos cada día, en un momento tranquilo.`
            : `Estás en la semana ${week}: cuenta sus movimientos cada día, en un momento tranquilo.`,
          tool: "patadas",
          toolLabel: "Abrir el contador de patadas",
        };
      }
      if (week < 20) {
        return {
          text: isPapa
            ? `En la semana ${week} es normal que ella todavía no sienta sus movimientos.`
            : `En la semana ${week} es normal que todavía no sientas sus movimientos.`,
        };
      }
    }
    if (sign.id === "pretermino") {
      // Desde la 36 el cronómetro vive en el modo parto (pantalla encendida, respiración y la maleta).
      const laborLink: { tool: SosLinkTool; toolLabel: string } =
        week >= 36 ? { tool: "modoparto", toolLabel: "Abrir el modo parto" } : { tool: "contracciones", toolLabel: "Abrir el contador de contracciones" };
      return preterm
        ? {
            text: isPapa
              ? `Están en la semana ${week}: si ella tiene 4 o más contracciones en 1 hora, llama ya.`
              : `Estás en la semana ${week}: si cuentas 4 o más contracciones en 1 hora, llama ya.`,
            ...laborLink,
          }
        : {
            text: isPapa
              ? `Ya están en la semana ${week}: las contracciones regulares pueden ser trabajo de parto. El contador te indica cuándo llamar.`
              : `Ya estás en la semana ${week}: las contracciones regulares pueden ser trabajo de parto. El contador te indica cuándo llamar.`,
            ...laborLink,
          };
    }
    return null;
  };

  // Índice: cada quien salta a su sección sin leer antes las diez señales urgentes (la mayoría de las dudas
  // de la noche son molestias comunes). El salto deja el foco en el título de la sección, para que teclado
  // y lector de pantalla sigan desde ahí; con movimiento reducido no se desliza.
  const urgentRef = React.useRef<HTMLHeadingElement>(null);
  const moodRef = React.useRef<HTMLHeadingElement>(null);
  const todayRef = React.useRef<HTMLHeadingElement>(null);
  const discomfortRef = React.useRef<HTMLHeadingElement>(null);
  const jumpTo = (target: React.RefObject<HTMLHeadingElement | null>) => {
    const el = target.current;
    if (!el) return;
    el.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    el.focus({ preventScroll: true });
  };
  // Las descripciones resumen las propias listas de abajo (nada que no esté en la sección); los puntos
  // suspensivos solo cuando la lista sigue.
  const discomfortSample =
    COMMON_DISCOMFORTS.slice(0, 3)
      .map((d, i) => (i === 0 ? d.title : d.title.charAt(0).toLocaleLowerCase("es") + d.title.slice(1)))
      .join(", ") + (COMMON_DISCOMFORTS.length > 3 ? "…" : "");
  const index: { ref: React.RefObject<HTMLHeadingElement | null>; title: string; meta: string; icon: React.ReactNode; tone?: "danger" }[] = [
    {
      ref: urgentRef,
      title: isPapa ? "Vayan a urgencias ya" : "Ve a urgencias ya",
      meta: "Sangrado, dolor fuerte, fiebre, menos movimientos…",
      icon: <Siren size={20} strokeWidth={1.75} />,
      tone: "danger",
    },
    {
      ref: moodRef,
      title: isPapa ? "Su salud emocional" : "Tu salud emocional",
      meta: isPapa
        ? "Tristeza o ansiedad casi todos los días, pensamientos de hacerse daño"
        : "Tristeza o ansiedad casi todos los días, pensamientos de hacerte daño",
      icon: <HeartHandshake size={20} strokeWidth={1.75} />,
    },
    {
      ref: todayRef,
      title: isPapa ? "Llama hoy a su obstetra" : "Llama hoy a tu obstetra",
      // Las cuatro de CALL_TODAY_SIGNS (sin el ánimo, que va en la salud emocional).
      meta: "Cambios en el flujo, ardor al orinar, picazón, cansancio que no mejora",
      icon: <CalendarClock size={20} strokeWidth={1.75} />,
    },
    { ref: discomfortRef, title: "Molestias comunes", meta: discomfortSample, icon: <Leaf size={20} strokeWidth={1.75} /> },
  ];

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-10 pb-8">
      {/* Llamar, a un toque (Principio 1): lo primero, antes de cualquier texto; con zoom al 200 % sigue en
          la primera pantalla. Debajo, el índice de la página. */}
      <div>
        <CallActions context="sos" />
        <nav aria-label="Secciones de Síntomas" className="mt-6">
          <ListGroup>
            {index.map((s) => (
              <ListRow
                key={s.title}
                onClick={() => jumpTo(s.ref)}
                tone={s.tone}
                leading={s.icon}
                title={s.title}
                meta={s.meta}
                trailing={<ArrowDown size={18} strokeWidth={1.75} aria-hidden="true" />}
              />
            ))}
          </ListGroup>
        </nav>
      </div>

      {/* Señales urgentes */}
      <section aria-labelledby={`${baseId}-urgente`}>
        <h3
          ref={urgentRef}
          id={`${baseId}-urgente`}
          tabIndex={-1}
          className="flex scroll-mt-4 items-center gap-2 font-display text-title text-terracotta-ink"
        >
          <Siren size={24} className="shrink-0" aria-hidden="true" />
          {isPapa ? "Vayan a urgencias ya" : "Ve a urgencias ya"}
        </h3>
        <p className="mt-1.5 text-body text-ink">
          {isPapa
            ? "Si ella tiene cualquiera de estas señales, llama a emergencias o llévala al hospital ahora. No esperen a ver si se pasa."
            : "Si tienes cualquiera de estas señales, llama a emergencias o ve al hospital ahora. No esperes a ver si se pasa."}
        </p>

        <ul className={`mt-3 ${bleedList}`}>
          {/* «Pensamientos de hacerte daño» va una sola vez, en «Tu salud emocional» (justo debajo), con
              Emergencias y la línea de crisis del país: aquí no se repite (R2 · paso 4). */}
          {URGENT_SIGNS.filter((sign) => sign.id !== "salud-mental").map((sign) => {
            const note = signNote(sign);
            const emphasized = sign.id === "movimientos" && highlightMovement;
            const copy = signCopy(sign, profile?.role, week);
            return (
              <li key={sign.id} className={`${bleedRow} py-3.5 ${emphasized ? "bg-terracotta-wash" : ""}`}>
                <p className={`text-body font-bold ${emphasized ? "text-terracotta-ink" : "text-ink"}`}>{copy.title}</p>
                <p className="mt-0.5 text-meta text-ink-muted">{copy.detail}</p>
                {note && (
                  <div className="mt-2">
                    <p className="text-meta font-bold text-ink">{note.text}</p>
                    {note.tool && onOpenTool && (
                      <button
                        type="button"
                        onClick={() => onOpenTool(note.tool as SosLinkTool)}
                        className={`mt-0.5 -ms-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-meta font-bold text-terracotta-ink underline-offset-4 hover:underline ${sosFocusRing}`}
                      >
                        {note.toolLabel}
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Salud emocional */}
      <section aria-labelledby={`${baseId}-emocional`}>
        <h3 ref={moodRef} id={`${baseId}-emocional`} tabIndex={-1} className={`flex scroll-mt-4 items-center gap-2 ${blockTitle}`}>
          <HeartHandshake size={22} className="shrink-0 text-sage-ink" aria-hidden="true" />
          {isPapa ? "Su salud emocional" : "Tu salud emocional"}
        </h3>
        <p className="mt-1 text-body text-ink-muted">
          {isPapa
            ? "Lo que ella siente también cuenta. Si notas estas señales, ayúdala a pedir ayuda."
            : "Lo que sientes también cuenta. Hablarlo es parte de cuidarte."}
        </p>
        <div className={`mt-3 ${bleedList}`}>
          {moodSign && (
            <div className={`${bleedRow} py-3.5`}>
              <p className="text-body font-bold text-ink">{signCopy(moodSign, profile?.role).title}</p>
              <p className="mt-0.5 text-meta text-ink-muted">{signCopy(moodSign, profile?.role).detail}</p>
            </div>
          )}
          {harmSign && (
            <div className={`${bleedRow} bg-terracotta-wash py-3.5`}>
              <p className="text-body font-bold text-terracotta-ink">{signCopy(harmSign, profile?.role).title}</p>
              <p className="mt-0.5 text-meta text-ink">{signCopy(harmSign, profile?.role).detail}</p>
              <a
                href={telHref(emergencyNumber)}
                aria-label={`Llamar a emergencias, ${emergencyNumber}`}
                className={`@container mt-3 flex min-h-[56px] w-full items-center gap-3 rounded-2xl bg-terracotta-ink px-3.5 py-2.5 text-on-accent shadow-emergency transition-[background-color,transform] hover:bg-terracotta-ink-hover active:scale-[0.98] motion-reduce:active:scale-100 ${sosFocusRing}`}
              >
                {/* Igual que CallActions: en un botón estrecho los iconos ceden su sitio a "Emergencias". */}
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-on-accent/15 @max-[11rem]:hidden">
                  <Siren size={22} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 break-words hyphens-auto text-lg font-bold leading-tight">
                  Emergencias <span className="whitespace-nowrap">· <span className="tabular-nums">{emergencyNumber}</span></span>
                </span>
                <PhoneCall size={18} className="shrink-0 @max-[15rem]:hidden" aria-hidden="true" />
              </a>
              {/* Línea de crisis del país (o la guardada): secundaria, debajo de Emergencias. Sin línea, nada nuevo. */}
              {crisisLine && <CrisisLineAction line={crisisLine} role={isPapa ? "papa" : "mama"} className="mt-2.5" />}
            </div>
          )}
        </div>
      </section>

      {/* Llama hoy */}
      <section aria-labelledby={`${baseId}-hoy`}>
        <h3 ref={todayRef} id={`${baseId}-hoy`} tabIndex={-1} className={`flex scroll-mt-4 items-center gap-2 ${blockTitle}`}>
          <CalendarClock size={22} className="shrink-0 text-terracotta-ink" aria-hidden="true" />
          {isPapa ? "Llama hoy a su obstetra" : "Llama hoy a tu obstetra"}
        </h3>
        <p className="mt-1 text-body text-ink-muted">
          {isPapa ? "No es una emergencia, pero conviene que la revisen pronto." : "No es una emergencia, pero conviene que te revisen pronto."}
        </p>
        <ul className={`mt-3 ${bleedList}`}>
          {callTodaySigns.map((sign) => {
            const copy = signCopy(sign, profile?.role);
            return (
              <li key={sign.id} className={`${bleedRow} py-3.5`}>
                <p className="text-body font-bold text-ink">{copy.title}</p>
                <p className="mt-0.5 text-meta text-ink-muted">{copy.detail}</p>
              </li>
            );
          })}
        </ul>
        {obPhone && (
          <a
            href={telHref(obPhone)}
            className={`@container mt-4 flex min-h-[56px] w-full items-center gap-3 rounded-2xl border border-line-control bg-surface-raised px-3.5 py-2.5 text-ink transition-colors hover:bg-surface-hover active:scale-[0.98] motion-reduce:active:scale-100 ${sosFocusRing}`}
          >
            {/* Con zoom al 200% el icono cede su sitio y el texto pasa de línea en vez de cortarse (1.4.4). */}
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sage-wash text-sage-ink @max-[11rem]:hidden">
              <Phone size={20} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body font-bold leading-tight">{obName ? `Llamar a ${obName}` : isPapa ? "Llamar a su obstetra" : "Llamar a tu obstetra"}</span>
              <span className="block break-words text-meta tabular-nums text-ink-muted">{obPhone}</span>
            </span>
          </a>
        )}
      </section>

      {/* Molestias comunes (secundario) */}
      <section aria-labelledby={`${baseId}-molestias`}>
        <h3 ref={discomfortRef} id={`${baseId}-molestias`} tabIndex={-1} className={`scroll-mt-4 ${blockTitle}`}>
          Molestias comunes
        </h3>
        <p className="mt-1 text-meta text-ink-muted">
          {isPapa
            ? "Son frecuentes y suelen mejorar con cuidados en casa; en varios puedes ayudar tú. Ante la duda, que lo consulte con su obstetra."
            : "Son frecuentes y suelen mejorar con cuidados en casa. Ante la duda, consulta a tu obstetra."}
        </p>
        <ul className={`mt-3 ${bleedList}`}>
          {COMMON_DISCOMFORTS.map((d) => {
            const open = openDiscomfort === d.id;
            const panelId = `${baseId}-${d.id}`;
            return (
              <li key={d.id}>
                <h4>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setOpenDiscomfort(open ? null : d.id)}
                    className={`flex min-h-12 w-full items-center justify-between gap-3 ${bleedRow} py-2.5 text-left text-body font-bold text-ink transition-colors hover:bg-surface-hover ${insetFocusRing}`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="text-sage-ink">{d.icon}</span>
                      {d.title}
                    </span>
                    <ChevronDown
                      size={20}
                      aria-hidden="true"
                      className={`shrink-0 text-ink-subtle transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                </h4>
                <div id={panelId} hidden={!open} className={`${bleedRow} pb-4 pt-1`}>
                  <ul className="space-y-2 text-meta text-ink-muted">
                    {(isPapa ? d.tipsPartner : d.tips).map((t) => (
                      <li key={t.lead}>
                        <strong className="font-bold text-ink">{t.lead}</strong> {t.text}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-meta font-bold text-terracotta-ink">
                    {typeof week === "number" && week < 20 && d.alarmBefore20
                      ? isPapa ? d.alarmBefore20Partner : d.alarmBefore20
                      : isPapa ? d.alarmPartner : d.alarm}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-meta text-ink-muted">
          {isPapa
            ? "Esta guía no reemplaza la valoración de su obstetra. Si algo les preocupa, llama."
            : "Esta guía no reemplaza la valoración de tu obstetra. Si algo te preocupa, llama."}
        </p>
      </section>
    </div>
  );
}

/**
 * «Síntomas» de la cabecera (y de donde se pida fuera de «Juntos»): la misma ruta de urgencia, como hoja
 * sobre la pestaña en la que estás. Al cerrarla vuelves exactamente a donde estabas; antes te llevaba a
 * «Juntos» y «Volver» no te regresaba. Las llamadas quedan en la primera pantalla de la hoja, también con
 * zoom al 200 %. Abrir un contador cierra la hoja y lleva a «Juntos» (`onOpenTool`).
 */
export function SintomasSheet({
  profile,
  onClose,
  onOpenTool,
}: {
  profile?: UserProfile;
  onClose: () => void;
  onOpenTool?: (tool: SosLinkTool) => void;
}) {
  const titleId = React.useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const { dialogProps } = useModalDialog({ open: true, onClose, labelledBy: titleId, initialFocusRef: panelRef });
  const { ref: dialogRef, ...dialogRest } = dialogProps;
  const setPanel = useCallback(
    (el: HTMLDivElement | null) => {
      panelRef.current = el;
      dialogRef(el);
    },
    [dialogRef]
  );
  return (
    <ModalPortal>
      <div className={`fixed inset-0 ${Z_CLASS.sheet} flex items-end justify-center sm:items-center sm:p-4`}>
        <div className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden="true" />
        <div
          ref={setPanel}
          {...dialogRest}
          className="relative flex max-h-[min(92dvh,var(--sheet-max))] w-full max-w-lg flex-col rounded-t-3xl border border-line bg-surface-raised text-ink shadow-sheet outline-none sm:rounded-3xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 pt-5 pb-4">
            <div className="min-w-0">
              <h2 id={titleId} className="font-display text-title text-ink">Síntomas</h2>
              {/* Con zoom al 200 % cede su sitio a las llamadas (sigue para el lector de pantalla). */}
              <p className="text-meta text-ink-muted max-[300px]:sr-only">Señales de alarma y a quién llamar</p>
            </div>
            <button type="button" onClick={onClose} aria-label="Cerrar Síntomas" className={dialogClose}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="overflow-y-auto overscroll-contain px-5 pt-5 pb-[calc(1.25rem+var(--safe-bottom))] [--gutter:1.25rem]">
            <SOSSintomas profile={profile} onOpenTool={onOpenTool} />
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}


type JournalEntry = {
  id: string;
  authorRole?: string;
  authorName?: string;
  authorUid?: string | null;
  text: string;
  tag?: string | null;
  mood?: string | null;
  photo?: string | null;
  week?: number | null;
  createdAt?: unknown;
};

const LOCAL_JOURNAL_KEY = "pandajr_journal_local";
const MAX_JOURNAL_PHOTO_CHARS = 220_000;
const JOURNAL_TAGS = ["Mensaje al bebé", "Recuerdo", "Hito médico", "Pensamiento"];
const JOURNAL_MOODS: { emoji: string; label: string }[] = [
  { emoji: "🥰", label: "Con mucho amor" },
  { emoji: "😊", label: "Contenta o contento" },
  { emoji: "😭", label: "Sensible" },
  { emoji: "😴", label: "Con sueño" },
  { emoji: "🤢", label: "Con náuseas" },
  { emoji: "🤔", label: "Pensativa o pensativo" },
];

type JournalSeed = { label: string; prompt: string; tag: string };

function getJournalSeeds(week: number | null, role: "mama" | "papa"): JournalSeed[] {
  const isPapa = role === "papa";
  let pool: JournalSeed[];
  if (week === null) {
    pool = [
      { label: "Carta breve al bebé", prompt: "Hoy quería contarte que por acá te esperamos pensando en… ", tag: "Mensaje al bebé" },
      { label: "Pequeño detalle de hoy", prompt: "Algo de este día que no quiero olvidar cuando nazcas: ", tag: "Recuerdo" },
      { label: "Lo que conversamos", prompt: "Hoy hablamos de cómo nos imaginamos cuando llegues: ", tag: "Pensamiento" },
      { label: "Nota de consulta", prompt: "De la última revisión queremos recordar: ", tag: "Hito médico" },
    ];
  } else if (week <= 13) {
    pool = isPapa
      ? [
          { label: "Lo que solo sabemos hoy", prompt: `Semana ${week}: todavía casi nadie lo nota afuera, pero en casa ya cambió… `, tag: "Recuerdo" },
          { label: "Nota para cuando crezcas", prompt: `Hola, peque: estamos en la semana ${week} y hoy pensé en ti cuando… `, tag: "Mensaje al bebé" },
          { label: "De la consulta o eco", prompt: `Semana ${week}: lo que más tranquilidad nos dio escuchar fue… `, tag: "Hito médico" },
          { label: "Cómo la vi hoy", prompt: "Hoy admiré mucho la calma o la fuerza con la que llevó… ", tag: "Pensamiento" },
        ]
      : [
          { label: "Cómo se siente mi cuerpo", prompt: `Semana ${week}: hoy mi cuerpo me pidió bajar el ritmo y noté… `, tag: "Recuerdo" },
          { label: "Nota para cuando crezcas", prompt: `Hola, peque: en esta semana ${week} me ilusiona imaginar… `, tag: "Mensaje al bebé" },
          { label: "De la consulta o eco", prompt: `Semana ${week}: algo que quiero guardar de esta etapa médica es… `, tag: "Hito médico" },
          { label: "Un antojo o sorpresa", prompt: "Lo más curioso que me ha pasado estos días es… ", tag: "Pensamiento" },
        ];
  } else if (week <= 27) {
    pool = isPapa
      ? [
          { label: "Un gesto o movimiento", prompt: `Semana ${week}: hoy te hiciste notar cuando… `, tag: "Recuerdo" },
          { label: "Carta al bebé", prompt: `En esta semana ${week} te pusimos música o te contamos que… `, tag: "Mensaje al bebé" },
          { label: "Ecografía o pancita", prompt: `Guardamos este recuerdo de la semana ${week} porque… `, tag: "Hito médico" },
          { label: "Preparando tu espacio", prompt: "Hoy dimos un pequeño paso preparando tu llegada: ", tag: "Pensamiento" },
        ]
      : [
          { label: "Lo que sentí hoy", prompt: `Semana ${week}: hoy te sentí moverte o reaccionar justo cuando… `, tag: "Recuerdo" },
          { label: "Carta al bebé", prompt: `Hola, amor: estamos a mitad del camino (semana ${week}) y hoy pensé… `, tag: "Mensaje al bebé" },
          { label: "Ecografía o pancita", prompt: `De esta semana ${week} quiero recordar para siempre… `, tag: "Hito médico" },
          { label: "Un momento entre los dos", prompt: "Algo bonito que compartimos hoy esperándote fue… ", tag: "Pensamiento" },
        ];
  } else if (week < 36) {
    pool = isPapa
      ? [
          { label: "Tus horarios de hoy", prompt: `Semana ${week}: ya sabemos que tu hora favorita para moverte es… `, tag: "Recuerdo" },
          { label: "Lo que te prometo", prompt: `Falta cada vez menos (semana ${week}) y hoy quería decirte que… `, tag: "Mensaje al bebé" },
          { label: "Avance en casa", prompt: "Hoy dejamos listo un detalle para recibirte con calma: ", tag: "Pensamiento" },
          { label: "Nota de control", prompt: `Semana ${week}: en el seguimiento de estos días apuntamos… `, tag: "Hito médico" },
        ]
      : [
          { label: "Tus movimientos hoy", prompt: `Semana ${week}: hoy reconocí tu ritmo cuando… `, tag: "Recuerdo" },
          { label: "Carta antes de conocerte", prompt: `En esta semana ${week}, mientras preparo todo, quiero que sepas que… `, tag: "Mensaje al bebé" },
          { label: "Cómo nos cuidamos hoy", prompt: "Hoy hicimos una pausa en el día y nos regaló calma… ", tag: "Pensamiento" },
          { label: "Nota de control", prompt: `Semana ${week}: de la revisión de esta etapa quiero guardar… `, tag: "Hito médico" },
        ];
  } else {
    pool = [
      { label: "En la recta final", prompt: `Semana ${week}: cualquier día nos conocemos, y hoy la casa se siente… `, tag: "Recuerdo" },
      { label: "Carta de bienvenida", prompt: `Todo está casi listo para ti en la semana ${week}. Cuando llegues… `, tag: "Mensaje al bebé" },
      { label: "Últimos preparativos", prompt: "Hoy revisamos juntos antes del gran día: ", tag: "Pensamiento" },
      { label: "Señal o control médico", prompt: `Semana ${week}: lo que nos indicó el equipo médico para estos días fue… `, tag: "Hito médico" },
    ];
  }
  const now = new Date();
  const daySeed = Math.floor((now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate()) % pool.length);
  return [0, 1, 2].map((offset) => pool[(daySeed + offset) % pool.length]);
}

function sanitizeLocalJournalPhoto(v: unknown): string | null {
  return typeof v === "string" && v.startsWith("data:image/jpeg;base64,") && v.length <= MAX_JOURNAL_PHOTO_CHARS
    ? v
    : null;
}

function sanitizeLocalJournalWeek(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 42 ? v : null;
}

/**
 * Comprime una foto o ecografía respetando su proporción original (4:3, vertical o cuadrada)
 * para que quepa con holgura en Firestore (<140 KB) y en localStorage sin recortar detalles.
 */
async function compressJournalPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("journal-photo-load"));
      img.src = url;
    });
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) throw new Error("journal-photo-empty");

    const encodeAt = (maxEdge: number, quality: number): string => {
      const scale = Math.min(1, maxEdge / Math.max(w, h));
      const outW = Math.max(1, Math.round(w * scale));
      const outH = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("journal-photo-canvas");
      ctx.fillStyle = "#faf9f5";
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(img, 0, 0, outW, outH);
      return canvas.toDataURL("image/jpeg", quality);
    };

    let dataUrl = encodeAt(640, 0.78);
    if (dataUrl.length > 140_000) dataUrl = encodeAt(520, 0.72);
    if (dataUrl.length > MAX_JOURNAL_PHOTO_CHARS) dataUrl = encodeAt(420, 0.65);
    if (dataUrl.length > MAX_JOURNAL_PHOTO_CHARS) throw new Error("journal-photo-too-large");
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function sanitizeJournal(raw: unknown[]): JournalEntry[] {
  const out: JournalEntry[] = [];
  for (const r of raw) {
    if (!isRecord(r)) continue;
    const text = typeof r.text === "string" ? repairMojibake(r.text) : "";
    const photo = sanitizeLocalJournalPhoto(r.photo);
    const week = sanitizeLocalJournalWeek(r.week);
    const id = typeof r.id === "string" || typeof r.id === "number" ? String(r.id) : "";
    if ((!text && !photo) || !id) continue;
    out.push({
      id,
      authorRole: typeof r.authorRole === "string" ? r.authorRole : undefined,
      authorName: cleanStr(r.authorName, 60) || undefined,
      authorUid: typeof r.authorUid === "string" ? r.authorUid : null,
      text,
      tag: cleanStr(r.tag, 40) || null,
      mood: typeof r.mood === "string" ? r.mood : null,
      photo,
      week,
      createdAt: r.createdAt,
    });
  }
  return out;
}

function journalDate(v: unknown): Date | null {
  return toDateSafe(v as Parameters<typeof toDateSafe>[0]);
}

/** Traspaso único al vincular: los recuerdos "Solo en este teléfono" pasan al diario compartido. */
function mergeLocalJournalOnce(pid: string) {
  const flag = localToSharedFlag("journal", pid);
  if (readStored(flag)) return;
  const local = sanitizeJournal(asArray(readStored(LOCAL_JOURNAL_KEY)));
  if (!readStored(linkedFromLocalKey(pid)) || !local.length) {
    writeStored(flag, true);
    return;
  }
  importJournalEntries(
    pid,
    local.map((e) => ({
      id: e.id,
      authorRole: e.authorRole,
      authorName: e.authorName,
      text: e.text,
      tag: e.tag,
      mood: e.mood,
      photo: e.photo ?? null,
      week: e.week ?? null,
      createdAt: typeof e.createdAt === "number" ? e.createdAt : undefined,
    }))
  ).then(
    () => writeStored(flag, true),
    () => {
      // Se intentará la próxima vez que se abra el Diario (ids deterministas: no duplica).
    }
  );
}

export function DiarioView({ profile, showToast }: { profile: UserProfile; onClose?: () => void; showToast?: ShowToast }) {
  const me = useMe();
  const pid = me.pid;
  const [localEntries, setLocalEntries] = useState<JournalEntry[]>(() => sanitizeJournal(asArray(readStored(LOCAL_JOURNAL_KEY))));
  const localRef = useRef(localEntries);
  const [remote, setRemote] = useState<{ pid: string; entries: JournalEntry[] } | null>(null);
  const [errorPid, setErrorPid] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [newEntry, setNewEntry] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [moodOpen, setMoodOpen] = useState(false);
  const [moreMoods, setMoreMoods] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null);
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const deleteRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const incomingDraft = useJournalDraft();
  const [handledDraftNonce, setHandledDraftNonce] = useState<number | null>(null);
  const { retryState, fail, clearRetry } = useRetry();
  const baseId = React.useId();

  const confirmedWeek =
    !profile.weekUnknown && typeof profile.week === "number" && Number.isFinite(profile.week) && profile.week >= 1 && profile.week <= 42
      ? Math.round(profile.week)
      : null;
  const seeds = useMemo(() => getJournalSeeds(confirmedWeek, profile.role), [confirmedWeek, profile.role]);

  if (incomingDraft && incomingDraft.nonce !== handledDraftNonce) {
    setHandledDraftNonce(incomingDraft.nonce);
    if (!newEntry.trim()) setNewEntry(incomingDraft.prompt);
    if (incomingDraft.tag && JOURNAL_TAGS.includes(incomingDraft.tag)) {
      setSelectedTag(incomingDraft.tag);
    }
  }

  useEffect(() => {
    if (!incomingDraft) return;
    clearJournalDraft(incomingDraft.nonce);
    textareaRef.current?.focus();
  }, [incomingDraft]);

  useEffect(() => {
    if (!pid) return;
    let merged = false;
    return listenToJournal(
      pid,
      (data) => {
        setRemote({ pid, entries: sanitizeJournal(data) });
        setErrorPid(null);
        // Una sola vez, tras el primer snapshot (nunca como reacción a los siguientes).
        if (!merged) {
          merged = true;
          mergeLocalJournalOnce(pid);
        }
      },
      () => setErrorPid(pid)
    );
  }, [pid, attempt]);

  const linked = !!pid;
  const current = linked && remote?.pid === pid ? remote : null;
  const entries = linked ? current?.entries ?? [] : localEntries;
  const loading = linked && !current && errorPid !== pid;

  const commitLocal = (next: JournalEntry[]): boolean => {
    const saved = tryWriteStored(LOCAL_JOURNAL_KEY, next);
    localRef.current = next;
    setLocalEntries(next);
    return saved;
  };

  const handlePickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError(null);
    setIsCompressingPhoto(true);
    try {
      const compressed = await compressJournalPhoto(file);
      setPendingPhoto(compressed);
    } catch {
      setPhotoError("No pudimos procesar esa imagen. Prueba con otra foto.");
    } finally {
      setIsCompressingPhoto(false);
    }
  };

  const applySeed = (seed: JournalSeed) => {
    setNewEntry((curr) => (curr.trim() ? curr : seed.prompt));
    setSelectedTag(seed.tag);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const end = el.value.length;
      el.setSelectionRange(end, end);
    });
  };

  const post = (text: string, tag: string | null, mood: string | null, photo: string | null) => {
    const entryId = newId();
    if (!linked || !pid) {
      const candidate: JournalEntry = {
        id: entryId,
        authorRole: profile.role,
        authorName: profile.name,
        authorUid: null,
        text,
        tag,
        mood,
        photo,
        week: confirmedWeek,
        createdAt: nowMs(),
      };
      const prev = localRef.current;
      const saved = tryWriteStored(LOCAL_JOURNAL_KEY, [candidate, ...prev]);
      if (photo && !saved) {
        setNewEntry((draft) => draft || text);
        setPendingPhoto((curr) => curr ?? photo);
        setPhotoError("La memoria del navegador está llena para guardar otra foto sin vincular.");
        return;
      }
      localRef.current = [candidate, ...prev];
      setLocalEntries(localRef.current);
      return;
    }
    const entryPid = pid;
    // Firestore muestra la entrada al instante (caché local) y la envía al reconectar.
    function send() {
      addJournalEntry(entryPid, profile.role, profile.name, text, tag || undefined, mood || undefined, {
        id: entryId,
        photo,
        week: confirmedWeek,
      })
        .then(() => {
          notifyPartner(me, "journal", photo ? "compartió una foto en el Diario" : "escribió un recuerdo en el Diario");
        })
        .catch(() => {
          setNewEntry((draft) => draft || text);
          if (photo) setPendingPhoto((curr) => curr ?? photo);
          fail("No se guardó tu recuerdo. Lo dejamos arriba para reintentar.", () => {
            setNewEntry((draft) => (draft === text ? "" : draft));
            if (photo) setPendingPhoto((curr) => (curr === photo ? null : curr));
            send();
          });
        });
    }
    send();
  };

  const canSave = Boolean(newEntry.trim() || pendingPhoto) && !isCompressingPhoto;

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newEntry.trim();
    if (!text && !pendingPhoto) return;
    if (isCompressingPhoto) return;
    clearRetry();
    setPhotoError(null);
    post(text, selectedTag, selectedMood, pendingPhoto);
    setNewEntry("");
    setSelectedTag(null);
    setSelectedMood(null);
    setMoodOpen(false);
    setMoreMoods(false);
    setPendingPhoto(null);
  };

  /** Solo quien escribió puede borrar: por uid; las entradas antiguas sin uid, por nombre y rol. */
  const canDelete = (entry: JournalEntry) => {
    if (!linked) return true;
    if (entry.authorUid) return !!me.myUid && entry.authorUid === me.myUid;
    return !!entry.authorName && entry.authorName === profile.name && entry.authorRole === profile.role;
  };

  const moveFocusAfterDelete = (deletedId: string) => {
    const activeEl = typeof document !== "undefined" ? document.activeElement : null;
    const deletedBtn = deleteRefs.current.get(deletedId);
    if (!activeEl || !deletedBtn || activeEl !== deletedBtn) return;
    const deletableIds = entries.filter(canDelete).map((x) => x.id);
    const pos = deletableIds.indexOf(deletedId);
    const nextId = (pos >= 0 ? deletableIds[pos + 1] ?? deletableIds[pos - 1] : undefined) ?? null;
    requestAnimationFrame(() => {
      if (nextId) {
        const nextBtn = deleteRefs.current.get(nextId);
        if (nextBtn) {
          nextBtn.focus();
          return;
        }
      }
      textareaRef.current?.focus();
    });
  };

  const handleDelete = (entry: JournalEntry) => {
    moveFocusAfterDelete(entry.id);
    if (!linked || !pid) {
      const index = localRef.current.findIndex((x) => x.id === entry.id);
      commitLocal(localRef.current.filter((x) => x.id !== entry.id));
      showToast?.("Recuerdo eliminado", () => {
        if (localRef.current.some((x) => x.id === entry.id)) return;
        const next = [...localRef.current];
        next.splice(Math.max(0, index), 0, entry);
        commitLocal(next);
      });
      return;
    }
    const entryPid = pid;
    const createdMs = journalDate(entry.createdAt)?.getTime() ?? null;
    const restore = () => {
      addJournalEntry(
        entryPid,
        entry.authorRole || profile.role,
        entry.authorName || profile.name,
        entry.text,
        entry.tag || undefined,
        entry.mood || undefined,
        {
          id: entry.id,
          photo: entry.photo ?? null,
          week: entry.week ?? null,
          createdAtMs: createdMs,
          authorUid: entry.authorUid ?? me.myUid ?? null,
        }
      ).catch(() => fail("No se pudo restaurar el recuerdo. Revisa tu conexión.", restore));
    };
    deleteJournalEntry(entryPid, entry.id).catch(() =>
      fail("No se pudo eliminar el recuerdo. Revisa tu conexión.", () => handleDelete(entry))
    );
    showToast?.("Recuerdo eliminado", restore);
  };

  const selectedMoodLabel = selectedMood ? JOURNAL_MOODS.find((m) => m.emoji === selectedMood)?.label : undefined;
  const visibleMoods = moreMoods ? JOURNAL_MOODS : JOURNAL_MOODS.slice(0, 3);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 pb-20">
      <div className="space-y-1">
        <h3 className={screenTitle}>Diario del bebé</h3>
        <p className="text-meta text-ink-muted">
          {linked ? "Recuerdos y fotos que guardan entre los dos." : "Tus recuerdos y fotos de este viaje."}
        </p>
        <SyncBadge />
      </div>

      <RetryNotice state={retryState} onDismiss={clearRetry} />

      {/* Editor: una sola caja, porque se escribe y se guarda como una unidad */}
      <form onSubmit={handlePost} className="rounded-2xl border border-line-strong bg-surface p-4">
        <label htmlFor={`${baseId}-texto`} className="sr-only">Nuevo recuerdo</label>
        <textarea
          ref={textareaRef}
          id={`${baseId}-texto`}
          value={newEntry}
          onChange={(e) => setNewEntry(e.target.value)}
          maxLength={2000}
          placeholder="Escribe un recuerdo, sube la ecografía o déjale una nota al bebé…"
          className={`h-24 w-full resize-none rounded-2xl bg-surface-raised p-3 text-body text-ink ${fieldBorder} ${fieldFocus}`}
        />

        {!newEntry.trim() && !pendingPhoto && (
          <div className="mt-3">
            <p className="mb-1.5 text-micro font-medium text-ink-subtle">Ideas para empezar hoy</p>
            <div className="flex flex-wrap gap-1.5">
              {seeds.map((seed) => (
                <button
                  key={seed.label}
                  type="button"
                  onClick={() => applySeed(seed)}
                  className={`inline-flex min-h-11 items-center rounded-full border border-line-control px-3 text-micro font-bold text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink ${sosFocusRing}`}
                >
                  {seed.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {pendingPhoto && (
          <div className="mt-3 flex flex-wrap items-end gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local en data: URL antes de guardar */}
            <img
              src={pendingPhoto}
              alt="Vista previa de la foto para el Diario"
              className="max-h-44 w-auto max-w-full rounded-xl border border-line object-contain"
            />
            <button
              type="button"
              onClick={() => setPendingPhoto(null)}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-control px-3.5 text-meta font-bold text-ink-muted transition-colors hover:bg-terracotta-wash hover:text-terracotta-ink ${sosFocusRing}`}
            >
              <X size={15} aria-hidden="true" />
              Quitar foto
            </button>
          </div>
        )}

        {photoError && (
          <p role="alert" className="mt-2 text-meta font-bold text-terracotta-ink">
            {photoError}
          </p>
        )}

        <fieldset className="mt-4">
          <legend className="mb-2 text-meta font-bold text-ink-muted">Etiqueta</legend>
          <div className="flex flex-wrap gap-2">
            {JOURNAL_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                aria-pressed={tag === selectedTag}
                onClick={() => setSelectedTag(tag === selectedTag ? null : tag)}
                className={chip(tag === selectedTag)}
              >
                {tag}
              </button>
            ))}
          </div>
        </fieldset>

        {/* Adjuntos opcionales: foto o ecografía + cómo te sientes plegado hasta que se pida */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            id={`${baseId}-foto`}
            type="file"
            accept="image/*"
            onChange={(e) => void handlePickPhoto(e)}
            className="sr-only"
          />
          <button
            type="button"
            disabled={isCompressingPhoto}
            onClick={() => fileInputRef.current?.click()}
            className={chip(Boolean(pendingPhoto))}
          >
            {isCompressingPhoto ? (
              <>
                <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                Preparando foto…
              </>
            ) : (
              <>
                <ImagePlus size={16} aria-hidden="true" />
                {pendingPhoto ? "Cambiar foto" : "Foto o ecografía"}
              </>
            )}
          </button>

          <button
            type="button"
            aria-expanded={moodOpen}
            aria-controls={`${baseId}-animos`}
            onClick={() => setMoodOpen((o) => !o)}
            className={chip(Boolean(selectedMood))}
          >
            <span>{selectedMoodLabel ? `Ánimo: ${selectedMoodLabel}` : "Cómo me siento"}</span>
            {moodOpen ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
          </button>
        </div>

        {/* El ánimo se guarda como antes (su emoji es el identificador); en pantalla va con palabras. */}
        {moodOpen && (
          <fieldset id={`${baseId}-animos`} className="mt-3 border-t border-line pt-3">
            <legend className="sr-only">Cómo te sientes</legend>
            <div className="flex flex-wrap gap-2">
              {visibleMoods.map((mood) => (
                <button
                  key={mood.emoji}
                  type="button"
                  aria-pressed={mood.emoji === selectedMood}
                  onClick={() => {
                    const next = mood.emoji === selectedMood ? null : mood.emoji;
                    setSelectedMood(next);
                    if (next) setMoodOpen(false);
                  }}
                  className={chip(mood.emoji === selectedMood)}
                >
                  {mood.label}
                </button>
              ))}
              {!moreMoods && (
                <button
                  type="button"
                  onClick={() => setMoreMoods(true)}
                  className={chip(false)}
                >
                  Más…
                </button>
              )}
            </div>
          </fieldset>
        )}

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
          {confirmedWeek !== null ? (
            <span className="text-micro font-medium tabular-nums text-ink-subtle">
              Se guardará en la semana {confirmedWeek}
            </span>
          ) : (
            <span />
          )}
          <button type="submit" disabled={!canSave} className={btnPrimary}>
            <Send size={16} aria-hidden="true" /> Guardar
          </button>
        </div>
      </form>

      {errorPid === pid && linked && !current && (
        <LoadErrorNotice what="el diario compartido" onRetry={() => setAttempt((a) => a + 1)} />
      )}

      {/* Línea de tiempo: un filete vertical une los monogramas; cada recuerdo respira sobre el papel, sin tarjeta. */}
      <div className="relative mt-2">
        {entries.length > 0 && <div className="absolute bottom-2 left-[11.5px] top-4 w-px bg-line" aria-hidden="true" />}

        {linked && !current && errorPid === pid ? null : loading ? (
          <p className="py-10 text-center text-meta text-ink-muted" role="status">
            Cargando el diario compartido…
          </p>
        ) : entries.length === 0 ? (
          <div className="py-10 text-center">
            <h4 className="font-display text-subtitle text-ink">El diario aún está en blanco</h4>
            <p className="mx-auto mt-1 max-w-xs text-meta text-ink-muted">
              Elige una idea arriba, sube una foto de la ecografía o escríbele la primera nota al bebé.
            </p>
          </div>
        ) : (
          <ol className="relative flex flex-col gap-7">
            {entries.map((entry) => {
              const date = journalDate(entry.createdAt);
              const entryRole: Role | undefined =
                entry.authorRole === "mama" || entry.authorRole === "papa" ? entry.authorRole : undefined;
              const author = entry.authorName || (entryRole === "mama" ? "Mamá" : entryRole === "papa" ? "Papá" : "Recuerdo");
              const moodLabel = entry.mood ? JOURNAL_MOODS.find((m) => m.emoji === entry.mood)?.label : undefined;
              const dateLabel = date
                ? date.toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
                : "";
              return (
                <li key={entry.id} className="flex gap-3.5">
                  <span className="relative z-10 mt-0.5 inline-flex h-6 w-6 shrink-0 ring-4 ring-ground">
                    <AuthorChip name={author} role={entryRole} size="sm" decorative />
                  </span>

                  <article className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-body font-bold text-ink">
                          <span className="truncate">{author}</span>
                          {moodLabel && <span className="text-meta font-medium text-ink-muted">· {moodLabel}</span>}
                        </p>
                        <p className="text-micro font-medium tabular-nums text-ink-subtle">
                          {dateLabel || "Guardando…"}
                        </p>
                      </div>
                      {canDelete(entry) && (
                        <button
                          ref={(el) => {
                            if (el) deleteRefs.current.set(entry.id, el);
                            else deleteRefs.current.delete(entry.id);
                          }}
                          type="button"
                          onClick={() => handleDelete(entry)}
                          aria-label={`Eliminar recuerdo de ${author}${dateLabel ? ` (${dateLabel})` : ""}`}
                          className={`-me-2 -mt-1.5 ${iconButtonDanger}`}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {(entry.week || entry.tag) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {typeof entry.week === "number" && (
                          <span className="inline-block rounded-md bg-sage-wash px-2 py-0.5 text-micro font-bold tabular-nums text-sage-ink">
                            Semana {entry.week}
                          </span>
                        )}
                        {entry.tag && (
                          <span className="inline-block rounded-md bg-surface-sunken px-2 py-0.5 text-micro font-bold text-ink-muted">
                            {entry.tag}
                          </span>
                        )}
                      </div>
                    )}

                    {entry.photo && (
                      <figure className="mt-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element -- foto guardada en data: URL del Diario */}
                        <img
                          src={entry.photo}
                          alt={`Foto compartida por ${author}${entry.week ? ` en la semana ${entry.week}` : ""}`}
                          loading="lazy"
                          className="max-h-80 w-auto max-w-full rounded-2xl border border-line bg-surface-sunken object-contain"
                        />
                      </figure>
                    )}

                    {entry.text && (
                      <p className="mt-1.5 whitespace-pre-wrap break-words text-body text-ink">{entry.text}</p>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}


const LOCAL_GOBAG_KEY = "pandajr_gobag";

/** Lista de la maleta (también la cuenta «Juntos»: «12 de 17 listos»). */
const GOBAG_ITEMS = {
  mama: [
    { id: 'm1', label: 'Documentos médicos y de identidad' },
    { id: 'm2', label: 'Ropa cómoda y batas (abiertas adelante)' },
    { id: 'm3', label: 'Pantuflas y calcetines gruesos' },
    { id: 'm4', label: 'Artículos de aseo personal' },
    { id: 'm5', label: 'Ropa interior desechable o grande' },
    { id: 'm6', label: 'Ropa para salir del hospital' }
  ],
  bebe: [
    { id: 'b1', label: 'Pañales de recién nacido' },
    { id: 'b2', label: 'Toallitas húmedas' },
    { id: 'b3', label: 'Bodys y pijamas (3-4 mudas)' },
    { id: 'b4', label: 'Manta de algodón o lana' },
    { id: 'b5', label: 'Gorrito y calcetines' },
    { id: 'b6', label: 'Asiento de auto (instalado)' }
  ],
  papa: [
    { id: 'p1', label: 'Algo de comer y botellas de agua' },
    { id: 'p2', label: 'Cargador de celular (cable largo)' },
    { id: 'p3', label: 'Ropa de cambio cómoda' },
    { id: 'p4', label: 'Artículos de aseo personal' },
    { id: 'p5', label: 'Cámara o espacio en celular' }
  ]
};

type GoBagCategory = keyof typeof GOBAG_ITEMS;
const GOBAG_TITLE: Record<GoBagCategory, string> = { mama: "Para mamá", bebe: "Para el bebé", papa: "Para papá" };

/**
 * La maleta: compartida con vínculo (cada casilla se escribe sola, en el manejador del toque) y en este
 * teléfono sin él. La usan la Maleta y «Tu maleta» del modo parto. `loaded`: con vínculo, ya llegó el dato
 * (antes no se afirma que algo falta).
 */
function useGoBag(profile?: UserProfile) {
  const pid = profile?.pregnancyId;
  const [localBag, setLocalBag] = useState<Record<string, boolean>>(() => {
    const saved = readStored<unknown>(LOCAL_GOBAG_KEY);
    return isRecord(saved) ? (saved as Record<string, boolean>) : {};
  });
  const [remote, setRemote] = useState<{ pid: string; bag: Record<string, boolean> } | null>(null);
  const [overlay, setOverlay] = useState<Record<string, boolean>>({});
  const { retryState, fail, clearRetry } = useRetry();
  // Lectura que falló (sin acceso, reglas): se dice y se puede reintentar; nunca «Cargando…» sin fin.
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState<{ pid: string; attempt: number } | null>(null);

  useEffect(() => {
    if (!pid) return;
    return listenToGoBag(
      pid,
      (data, meta) => {
        // Sin red y sin nada en caché no es «vacía»: es «no se sabe» (se espera al servidor).
        if (meta?.fromCache && meta.empty) return;
        setRemote({ pid, bag: isRecord(data) ? (data as Record<string, boolean>) : {} });
      },
      () => setLoadError({ pid, attempt })
    );
  }, [pid, attempt]);

  const bag: Record<string, boolean> = pid ? { ...(remote?.pid === pid ? remote.bag : {}), ...overlay } : localBag;

  const toggleItem = (id: string) => {
    const next = !bag[id];
    if (!pid) {
      const updated = { ...localBag, [id]: next };
      setLocalBag(updated);
      writeStored(LOCAL_GOBAG_KEY, updated);
      return;
    }
    setOverlay((o) => ({ ...o, [id]: next }));
    toggleGoBagItem(pid, id, next).then(
      () => setOverlay((o) => omitKey(o, id)),
      () => {
        setOverlay((o) => omitKey(o, id));
        fail("No se guardó el cambio en la maleta.", () => toggleItem(id));
      }
    );
  };

  const loaded = !pid || remote?.pid === pid;
  const failed = !loaded && !!pid && loadError?.pid === pid && loadError.attempt === attempt;
  return { bag, toggleItem, loaded, failed, retryLoad: () => setAttempt((a) => a + 1), retryState, clearRetry };
}

/** Una lista de la maleta: cada fila marca y desmarca su cosa. */
function GoBagList({ category, bag, onToggle }: { category: GoBagCategory; bag: Record<string, boolean>; onToggle: (id: string) => void }) {
  return (
    <ListGroup>
      {GOBAG_ITEMS[category].map((item) => (
        <ListRow
          key={item.id}
          onClick={() => onToggle(item.id)}
          aria-pressed={!!bag[item.id]}
          weight="medium"
          leading={<CheckGlyph tone="filled" checked={!!bag[item.id]} />}
          title={item.label}
          titleClassName={bag[item.id] ? "text-ink-subtle! line-through" : undefined}
        />
      ))}
    </ListGroup>
  );
}

export function MaletaView({ profile }: { profile: UserProfile; onClose?: () => void }) {
  const { bag, toggleItem, retryState, clearRetry } = useGoBag(profile);
  // Lo de quien lee primero: el copiloto ve «Para papá» arriba (crítica 2026-10-13: iba al final).
  const order: GoBagCategory[] = profile.role === "papa" ? ["papa", "mama", "bebe"] : ["mama", "bebe", "papa"];

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8 pb-20">
      <div className="flex flex-col gap-3">
        <SyncBadge />
        <RetryNotice state={retryState} onDismiss={clearRetry} />
      </div>

      {order.map((category) => {
        const list = GOBAG_ITEMS[category];
        const done = list.filter((item) => bag[item.id]).length;
        return (
          <Section
            key={category}
            as="h3"
            size="md"
            title={GOBAG_TITLE[category]}
            action={<span className="text-micro font-medium tabular-nums text-ink-subtle">{done} de {list.length}</span>}
          >
            <GoBagList category={category} bag={bag} onToggle={toggleItem} />
          </Section>
        );
      })}
    </div>
  );
}

/**
 * «Tu maleta» del modo parto: lo de quien lee («Para papá» o «Para mamá»), a mano el día del parto. Lo demás
 * (lo de la pareja y lo del bebé) se despliega aquí mismo: no se sale del modo parto (la pantalla seguiría
 * encendida y la respiración en marcha). Con vínculo, sin el dato no hay conteo ni casillas.
 */
function TuMaleta({ profile, isPapa }: { profile?: UserProfile; isPapa: boolean }) {
  const { bag, toggleItem, loaded, failed, retryLoad, retryState, clearRetry } = useGoBag(profile);
  const online = useOnline();
  const [showAll, setShowAll] = useState(false);
  const panelId = React.useId();
  const mine: GoBagCategory = isPapa ? "papa" : "mama";
  const others: GoBagCategory[] = isPapa ? ["mama", "bebe"] : ["bebe", "papa"];
  const count = (c: GoBagCategory) => `${GOBAG_ITEMS[c].filter((item) => bag[item.id]).length} de ${GOBAG_ITEMS[c].length}`;
  return (
    <Section
      as="h3"
      size="md"
      title="Tu maleta"
      action={loaded ? <span className="text-micro font-medium tabular-nums text-ink-subtle">{count(mine)}</span> : undefined}
    >
      <RetryNotice state={retryState} onDismiss={clearRetry} />
      {loaded ? (
        <>
          <GoBagList category={mine} bag={bag} onToggle={toggleItem} />
          <button
            type="button"
            aria-expanded={showAll}
            aria-controls={panelId}
            onClick={() => setShowAll((v) => !v)}
            className={`mt-1 -ms-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-meta font-bold text-terracotta-ink underline-offset-4 hover:underline ${sosFocusRing}`}
          >
            {showAll ? "Ocultar lo demás" : isPapa ? "Ver lo de ella y lo del bebé" : "Ver lo del bebé y lo de tu acompañante"}
            <ChevronDown size={16} aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${showAll ? "rotate-180" : ""}`} />
          </button>
          <div id={panelId} hidden={!showAll}>
            {showAll &&
              others.map((c) => (
                <div key={c} className="mt-4">
                  <h4 className="flex items-baseline justify-between gap-3 text-body font-bold text-ink">
                    {GOBAG_TITLE[c]}
                    <span className="sr-only">, </span>
                    <span className="text-micro font-medium tabular-nums text-ink-subtle">{count(c)}</span>
                  </h4>
                  <GoBagList category={c} bag={bag} onToggle={toggleItem} />
                </div>
              ))}
          </div>
        </>
      ) : failed ? (
        <LoadErrorNotice what="la maleta compartida" onRetry={retryLoad} />
      ) : (
        <p className="text-meta text-ink-muted" aria-live="polite">
          {online ? "Cargando la maleta compartida…" : "Sin conexión: no podemos mostrar la maleta compartida ahora."}
        </p>
      )}
    </Section>
  );
}


// =====================================================================================
// Lecturas: artículos según la semana y libros por trimestre (el contenido y sus criterios, en
// src/lib/lecturas.ts). «Hoy» muestra el de la semana; aquí está todo, por trimestre.
// =====================================================================================

/**
 * La semana para las lecturas: la confirmada, también la 1–3 (knownWeek empieza en la 4 porque es la de
 * las reglas clínicas; el ácido fólico de la semana 1 no es una regla clínica).
 */
function readingWeek(profile?: UserProfile): number | undefined {
  const clinical = knownWeek(profile);
  if (clinical !== undefined) return clinical;
  if (!profile || profile.weekUnknown || typeof profile.week !== "number" || !Number.isFinite(profile.week)) return undefined;
  return profile.week >= 1 && profile.week < 4 ? Math.floor(profile.week) : undefined;
}

const TRIMESTER_ORDINAL = { 1: "1.er", 2: "2.º", 3: "3.er" } as const;

/** Título de un artículo o libro por su id (para el aviso si «Leído» no se guardó). */
function readingTitle(id: string): string {
  return [...ARTICLES, ...BOOKS].find((r) => r.id === id)?.title ?? "la lectura";
}

export function LecturasView({ profile }: { profile?: UserProfile; onClose?: () => void; showToast?: ShowToast }) {
  const me = useMe();
  const online = useOnline();
  const reader: ReadingRole = profile?.role === "papa" ? "papa" : "mama";
  const partnerName = me.partner.partnerName?.trim() || undefined;
  const week = readingWeek(profile);
  const currentTrimester = week !== undefined ? trimesterOfWeek(week) : undefined;
  const [selectedTri, setSelectedTri] = useState<1 | 2 | 3>(currentTrimester ?? 1);

  // «Esta semana» solo en el trimestre en curso (lo de quien lee o de los dos, con el de «Hoy» primero). Lo
  // demás del trimestre va debajo, sin repetir: primero lo que vale ahora o viene, al final lo que ya pasó.
  const thisWeek = selectedTri === currentTrimester ? weekReadings(week, reader) : [];
  const shown = new Set(thisWeek.map((a) => a.id));
  const articles = articlesOfTrimester(selectedTri, week).filter((a) => !shown.has(a.id));
  const books = booksOfTrimester(selectedTri);
  const forLabel = (f: ReadingFor) => readingForLabel(f, reader, partnerName);

  // «Leído»: cada uno lo suyo; con vínculo, la pareja ve el de quien lo leyó (Parte 2).
  const pid = profile?.pregnancyId || undefined;
  const { retryState, fail, clearRetry } = useRetry();
  const readings = useReadings({
    pid,
    myUid: me.myUid,
    name: profile?.name,
    role: reader,
    onWriteError: (id, retry) => fail(`No se guardó «${readingTitle(id)}» como leído.`, retry),
  });
  /** «Ana lo leyó» (su nombre, el de la pareja o su rol). */
  const partnerFact = (id: string): string[] => {
    const mark = readings.partnerRead(id);
    if (!mark) return [];
    const who = mark.name?.trim() || partnerName || (reader === "mama" ? "Papá" : "Mamá");
    return [`${who} lo leyó`];
  };

  const articleRow = (a: Article) => (
    <ReadingRow
      key={a.id}
      title={a.title}
      href={a.url}
      why={a.why}
      facts={[a.source, articleWeeks(a), forLabel(a.for), ...partnerFact(a.id)]}
      read={readings.readByMe(a.id)}
      onToggleRead={() => readings.toggle(a.id)}
    />
  );

  // Sin enlace de compra: el libro se busca en la librería o la biblioteca.
  const bookRow = (b: Book) => (
    <ReadingRow
      key={b.id}
      title={b.title}
      why={b.why}
      facts={[b.author, b.edition, forLabel(b.for), ...partnerFact(b.id)]}
      read={readings.readByMe(b.id)}
      onToggleRead={() => readings.toggle(b.id)}
    />
  );

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-5 pb-12">
      {/* Lo que es verdad: fuentes públicas y nadie del área de salud revisó la selección. */}
      <p className="text-meta text-ink-muted">
        Artículos de fuentes públicas de salud (MedlinePlus, la Academia Americana de Pediatría y la FDA) y libros en español.{" "}
        {reader === "papa" ? "No reemplazan lo que les diga su obstetra." : "No reemplazan lo que te diga tu obstetra."}
      </p>

      {/* Dónde vive lo marcado como leído: solo aquí o compartido con la pareja (y, sin el dato, no se afirma). */}
      <div className="flex flex-col gap-3">
        <SyncBadge waiting={!readings.loaded} />
        <RetryNotice state={retryState} onDismiss={clearRetry} />
        {!readings.loaded &&
          (readings.failed ? (
            <LoadErrorNotice what="lo que ya leyeron" onRetry={readings.retryLoad} />
          ) : (
            <p className="text-meta text-ink-muted" aria-live="polite">
              {online ? "Cargando lo que ya leyeron…" : "Sin conexión: todavía no podemos mostrar qué leyeron."}
            </p>
          ))}
      </div>

      {!online && (
        <p role="status" className="flex items-start gap-2 text-meta text-ink-muted">
          <CloudOff size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          Sin conexión: los artículos se abren cuando vuelva la señal.
        </p>
      )}

      {/* Con zoom al 200 % (menos de 360px) «Trimestre 3» no cabe: el ordinal basta a la vista; el lector oye «trimestre». */}
      <div className={segTrack} role="group" aria-label="Trimestre">
        {([1, 2, 3] as const).map((t) => (
          <button key={t} type="button" aria-pressed={selectedTri === t} onClick={() => setSelectedTri(t)} className={segButton(selectedTri === t)}>
            <span className="max-[359px]:hidden">Trimestre {t}</span>
            <span className="hidden max-[359px]:inline">
              {TRIMESTER_ORDINAL[t]}
              <span className="sr-only"> trimestre</span>
            </span>
            {currentTrimester === t && <span className="sr-only"> (trimestre actual)</span>}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-col gap-8">
        {thisWeek.length > 0 && (
          <Section as="h3" size="md" title="Esta semana" description={`Semana ${week}`}>
            <ListGroup>{thisWeek.map(articleRow)}</ListGroup>
          </Section>
        )}

        {articles.length > 0 && (
          <Section
            as="h3"
            size="md"
            title={thisWeek.length > 0 ? "Otros artículos del trimestre" : "Artículos del trimestre"}
            description={
              week === undefined
                ? reader === "papa"
                  ? "Cuando confirmen la fecha, aquí verás cuáles tocan esta semana."
                  : "Cuando confirmes tu fecha, aquí verás cuáles tocan esta semana."
                : undefined
            }
          >
            <ListGroup>{articles.map(articleRow)}</ListGroup>
          </Section>
        )}

        <Section as="h3" size="md" title="Libros del trimestre" description="Búscalos en tu librería o biblioteca.">
          <ListGroup>{books.map(bookRow)}</ListGroup>
        </Section>

        <p className="text-micro font-medium text-ink-subtle">Enlaces revisados en {READINGS_CHECKED}.</p>
      </div>
    </div>
  );
}


// =====================================================================================
// «Juntos»: estado real de cada herramienta (solo lectura)
// =====================================================================================
// En el índice cada herramienta dice lo que la pareja ya tiene dentro («12 de 17 listos», «2 coincidencias ·
// Mayela votó 6») en vez de una descripción fija. Solo LEE: con vínculo escucha los mismos documentos que
// la herramienta (y solo mientras el índice está a la vista); sin vínculo lee la copia de este teléfono.
// Nunca escribe ni hace traspasos: eso sigue siendo cosa de cada herramienta al abrirla.

type StatusData = {
  bag: Record<string, boolean> | null;
  planMarked: number | null;
  names: BabyName[] | LocalName[] | null;
  budget: { total: number; count: number } | null;
  cap: number | null;
  journal: JournalEntry[] | null;
  kick: KickSessionItem | null;
  kicksLoaded: boolean;
  contraction: ContractionItem | null;
  contractionsLoaded: boolean;
  /** Lecturas leídas: con vínculo, por uid; sin vínculo, las de este teléfono. null = aún no se sabe. */
  reads: ReadingReads | null;
};

const EMPTY_STATUS: StatusData = { bag: null, planMarked: null, names: null, budget: null, cap: null, journal: null, kick: null, kicksLoaded: false, contraction: null, contractionsLoaded: false, reads: null };

const GOBAG_TOTAL = Object.values(GOBAG_ITEMS).reduce((n, list) => n + list.length, 0);
const GOBAG_IDS = new Set(Object.values(GOBAG_ITEMS).flat().map((i) => i.id));
/** Opciones del plan de parto (PLAN_SECTIONS se define más abajo: se cuenta al usarlo). */
const planOptionTotal = () => PLAN_SECTIONS.reduce((n, s) => n + s.options.length, 0);

function bagDone(bag: Record<string, boolean> | null): number {
  return bag ? Object.entries(bag).filter(([id, v]) => v === true && GOBAG_IDS.has(id)).length : 0;
}

function budgetSummary(items: BudgetItem[]) {
  return { total: items.reduce((n, i) => n + (Number.isFinite(i.amount) ? i.amount : 0), 0), count: items.length };
}

function journalSummary(entries: JournalEntry[], myUid: string | null) {
  let last: Date | null = null;
  let lastBy: string | undefined;
  for (const e of entries) {
    const d = toDateSafe(e.createdAt as Parameters<typeof toDateSafe>[0]);
    if (d && (!last || d > last)) {
      last = d;
      lastBy = e.authorUid && myUid && e.authorUid !== myUid ? e.authorName || undefined : undefined;
    }
  }
  return { count: entries.length, last, lastBy };
}

/** Lo que dice cada fila de «Juntos», según los datos de la pareja (o de este teléfono). */
function useToolStatuses(profile: UserProfile | undefined, active: boolean): Partial<Record<ToolId, string>> {
  const me = useMe();
  const pid = profile?.pregnancyId || undefined;
  const isClient = useIsClient();
  const now = useNow(60_000, active);
  const [shared, setShared] = useState<{ pid: string; data: StatusData } | null>(null);

  // Con vínculo: los mismos listeners que usa cada herramienta, solo mientras «Juntos» está a la vista.
  useEffect(() => {
    if (!pid || !active) return;
    const patch = (p: Partial<StatusData>) =>
      setShared((s) => ({ pid, data: { ...(s?.pid === pid ? s.data : EMPTY_STATUS), ...p } }));
    const offs = [
      listenToGoBag(pid, (data, meta) => { if (meta?.fromCache && meta.empty) return; patch({ bag: isRecord(data) ? (data as Record<string, boolean>) : {} }); }, () => undefined),
      listenToBirthPlan(pid, (data, meta) => { if (meta.fromCache && !meta.exists) return; patch({ planMarked: meta.exists ? Object.keys(parsePlanSections(asArray(data.sections))).length : 0 }); }, () => undefined),
      listenToBudget(pid, (items, meta) => { if (meta.fromCache && !meta.exists) return; patch({ budget: budgetSummary(sanitizeBudget(asArray(items))) }); }, () => undefined),
      listenToBudgetCap(pid, (cap, meta) => { if (meta.fromCache && !meta.exists) return; patch({ cap }); }, () => undefined),
      listenToJournal(pid, (entries) => patch({ journal: sanitizeJournal(asArray(entries)) }), () => undefined),
      listenToKickSessions(pid, (items, meta) => { if (meta.fromCache && !meta.exists) return; patch({ kick: sanitizeKickSessions(asArray(items))[0] ?? null, kicksLoaded: true }); }, () => undefined),
      listenToContractions(pid, (items, meta) => { if (meta.fromCache && !meta.exists) return; patch({ contraction: sanitizeContractions(asArray(items))[0] ?? null, contractionsLoaded: true }); }, () => undefined),
      listenToBabyNamesV2(pid, (names) => patch({ names }), () => undefined),
      listenToReadings(pid, (reads, meta) => { if (meta.fromCache && !meta.exists) return; patch({ reads }); }, () => undefined),
    ];
    return () => offs.forEach((off) => off());
  }, [pid, active]);

  // Sin vínculo: la copia de este teléfono (se relee al volver al índice; solo en el navegador).
  let data: StatusData = EMPTY_STATUS;
  if (pid) {
    data = shared?.pid === pid ? shared.data : EMPTY_STATUS;
  } else if (isClient && active) {
    const savedBag = readStored<unknown>(LOCAL_GOBAG_KEY);
    const savedPlan = readStored<unknown>(LOCAL_PLAN_KEY);
    const localNames = loadLocalNames();
    const kicks = sanitizeKickSessions(asArray(readStored(KICK_SESSIONS_KEY)));
    const contractions = sanitizeContractions(asArray(readStored(CONTRACTIONS_KEY)));
    const cap = finiteNum(readStored<unknown>(LOCAL_BUDGET_CAP_KEY));
    data = {
      bag: isRecord(savedBag) ? (savedBag as Record<string, boolean>) : {},
      planMarked: isRecord(savedPlan) ? Object.keys(parsePlanSections(asArray(savedPlan.sections))).length : 0,
      names: localNames,
      budget: budgetSummary(sanitizeBudget(asArray(readStored(LOCAL_BUDGET_KEY)))),
      cap,
      journal: sanitizeJournal(asArray(readStored(LOCAL_JOURNAL_KEY))),
      kick: kicks[0] ?? null,
      kicksLoaded: true,
      contraction: contractions[0] ?? null,
      contractionsLoaded: true,
      // Sin vínculo no hay uid: las de este teléfono van bajo la clave "local".
      reads: Object.fromEntries(Object.keys(readLocalReadings()).map((id) => [id, { local: {} }])),
    };
  }

  const week = knownWeek(profile);
  const partnerName = me.partner.partnerName?.trim() || (me.role === "papa" ? "mamá" : "tu pareja");
  const linkedPartner = !!pid && me.members.length >= 2;
  const nowDate = new Date(now);
  const rel = (d: Date | number) => formatRelative(d, nowDate);
  const out: Partial<Record<ToolId, string>> = {
    sos: "Cuándo ir a urgencias y a quién llamar",
    reproductor: "Música para dormir y ruido suave",
    story: typeof week === "number" && week >= 4 ? `La tarjeta de la semana ${week}` : "Tarjeta de la semana",
  };
  if (data.bag) {
    const done = bagDone(data.bag);
    out.maleta = done === 0 ? `Sin empezar · ${GOBAG_TOTAL} cosas en la lista` : done >= GOBAG_TOTAL ? "Lista completa" : `${done} de ${GOBAG_TOTAL} cosas listas`;
  }
  if (data.planMarked !== null) {
    out.parto = data.planMarked === 0 ? "Sin empezar" : `${data.planMarked} de ${planOptionTotal()} preferencias elegidas`;
  }
  if (data.names) {
    const myUid = me.myUid;
    const partnerUid = me.members.find((m) => m.uid !== myUid)?.uid;
    const list = data.names;
    const shared = pid ? (list as BabyName[]) : [];
    const n = {
      total: list.length,
      mine: pid ? (myUid ? shared.filter((x) => !!x.votes[myUid]).length : 0) : (list as LocalName[]).filter((x) => !!x.vote).length,
      partner: pid && partnerUid ? shared.filter((x) => !!x.votes[partnerUid]).length : 0,
      matches: pid ? shared.filter((x) => isMatch(x, me.members)).length : 0,
    };
    const unvoted = Math.max(0, n.total - n.mine);
    if (n.total === 0) out.nombres = "Sin nombres todavía: agreguen sus favoritos";
    else if (linkedPartner) {
      const m = `${n.matches} ${n.matches === 1 ? "coincidencia" : "coincidencias"}`;
      out.nombres =
        unvoted > 0
          ? `${m} · te ${unvoted === 1 ? "queda 1" : `quedan ${unvoted}`} por votar`
          : n.partner > 0
            ? `${m} · ${partnerName} votó ${n.partner}`
            : `${m} · ${partnerName} aún no vota`;
    } else {
      out.nombres =
        unvoted > 0
          ? `${n.total} ${n.total === 1 ? "nombre" : "nombres"} · te ${unvoted === 1 ? "queda 1" : `quedan ${unvoted}`} por votar`
          : `${n.total} ${n.total === 1 ? "nombre" : "nombres"} · ya votaste todos`;
    }
  }
  if (data.budget) {
    const b = data.budget;
    out.presupuesto = data.cap
      ? `${formatMoney(b.total)} de ${formatMoney(data.cap)}`
      : b.count === 0
        ? "Sin gastos anotados todavía"
        : `${formatMoney(b.total)} anotados`;
  }
  if (data.journal) {
    const j = journalSummary(data.journal, pid ? me.myUid : null);
    out.diario = j.count === 0
      ? "Sin recuerdos todavía"
      : j.count === 1
        ? `1 recuerdo${j.last ? ` · ${rel(j.last)}${j.lastBy ? `, de ${j.lastBy}` : ""}` : ""}`
        : `${j.count} recuerdos${j.last ? ` · el último ${rel(j.last)}${j.lastBy ? `, de ${j.lastBy}` : ""}` : ""}`;
  }
  if (data.kicksLoaded) {
    out.patadas = data.kick
      ? `Última: ${data.kick.count} en ${data.kick.durationFormatted} · ${rel(data.kick.timestamp)}`
      : typeof week === "number" && week < 28 ? "Para contar movimientos desde la semana 28" : "Sin conteos todavía";
  }
  if (data.contractionsLoaded) {
    out.contracciones = data.contraction ? `Última ${rel(data.contraction.start)}` : "Sin contracciones registradas";
    // El modo parto lleva el cronómetro: su fila dice cuándo fue la última (sin ninguna, su descripción).
    if (data.contraction) out.modoparto = `Última contracción ${rel(data.contraction.start)}`;
  }
  // Los mismos de «Esta semana» en Lecturas (para quien lee o para los dos), y cuántos ya leyó quien lee;
  // sin el dato de lo leído, solo cuántos son (nunca «sin leer» sin saberlo). Sin semana, su descripción.
  const reader: ReadingRole = me.role === "papa" ? "papa" : "mama";
  const thisWeek = weekReadings(readingWeek(profile), reader);
  const meKey = pid ? me.myUid : "local";
  const done = data.reads && meKey ? thisWeek.filter((a) => !!data.reads?.[a.id]?.[meKey]).length : 0;
  if (thisWeek.length > 0) {
    const n = thisWeek.length;
    out.lecturas =
      done === n
        ? n === 1 ? "Leíste el de esta semana" : `Leíste los ${n} de esta semana`
        : done > 0
          ? `${done} de ${n} leídos esta semana`
          : n === 1 ? "1 artículo para esta semana" : `${n} artículos para esta semana`;
  }
  return out;
}

export function HerramientasView({ showToast, profile, openRequest, active = true, onRequestLink, onOpenWeekList, ga, dueDateNeedsReview, baby }: { /** Lo del bebé (primer año). Con ficha, «Juntos» pasa a la etapa de crianza; sin ella, solo se ofrece para leer. */ baby: Omit<BabyToolProps, "open" | "active" | "showToast">; showToast: ShowToast, profile?: UserProfile, openRequest?: { tool: string; nonce: number; section?: string }; /** La pestaña está a la vista (el índice solo escucha datos entonces). */ active?: boolean; /** Abre la vinculación (botón de la cabecera cuando este teléfono no está vinculado). */ onRequestLink?: () => void; /** Lleva a «Lo que toca esta semana» en la Guía (la lista única; aquí no se repite). */ onOpenWeekList?: () => void; /** La edad gestacional de la app (PandaStory cuenta los días con ella). */ ga?: GestationalAgeState; /** La fecha probable compartida quedó fuera de rango. */ dueDateNeedsReview?: boolean }) {
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const toolHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusedRequestRef = useRef<number | null>(null);
  const tileRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  // Al cambiar de vista el botón pulsado desaparece: el foco va al título de la herramienta al abrirla
  // y a su tarjeta del hub al volver (también al cerrar Presupuesto, PandaStory o Panda Audio).
  // Una herramienta es una página nueva: abre arriba (antes heredaba el scroll del hub y Contracciones
  // aparecía con «Iniciar contracción» cortado). Al volver, el hub regresa a donde lo dejaste (`restore`).
  const pendingFocusRef = useRef<{ to: "heading" } | { to: "tile"; id: string; restore: boolean } | null>(null);
  const hubScrollRef = useRef(0);

  const requestedTool = openRequest?.tool;
  const requestNonce = openRequest?.nonce;

  // Apertura externa (p. ej. el acceso a SOS del header): cada nonce nuevo abre esa herramienta.
  // Se ajusta el estado durante el render al cambiar el nonce (patrón de React para derivar
  // estado de props) en lugar de un setState dentro de un efecto.
  const [handledNonce, setHandledNonce] = useState<number | undefined>(undefined);
  if (requestNonce !== undefined && requestNonce !== handledNonce) {
    setHandledNonce(requestNonce);
    if (requestedTool && OPENABLE_TOOLS.includes(requestedTool)) setActiveTool(requestedTool);
  }

  // Ya abierta: vuelve arriba y lleva el foco al título de la herramienta (una vez por petición). Si la
  // petición nombra una sección (la guía del acompañante desde la misión del papá), lleva ahí.
  const requestedSection = openRequest?.section;
  useEffect(() => {
    if (requestNonce === undefined || focusedRequestRef.current === requestNonce) return;
    if (!requestedTool || activeTool !== requestedTool) return;
    focusedRequestRef.current = requestNonce;
    const section = requestedSection ? document.getElementById(requestedSection) : null;
    if (section) {
      section.scrollIntoView({ block: "start" });
      section.focus({ preventScroll: true });
      return;
    }
    window.scrollTo({ top: 0 });
    toolHeadingRef.current?.focus({ preventScroll: true });
  }, [activeTool, requestNonce, requestedTool, requestedSection]);

  // Antes del primer pintado de la vista nueva: así no se ve ni un cuadro a media página.
  useLayoutEffect(() => {
    const want = pendingFocusRef.current;
    if (!want) return;
    pendingFocusRef.current = null;
    if (want.to === "heading") {
      window.scrollTo(0, 0);
      toolHeadingRef.current?.focus({ preventScroll: true });
      return;
    }
    if (want.restore) window.scrollTo(0, hubScrollRef.current);
    tileRefs.current[want.id]?.focus({ preventScroll: want.restore });
  }, [activeTool]);

  const openTool = (id: string) => {
    // Los diálogos (Presupuesto, PandaStory, Panda Audio) llevan el foco dentro por su cuenta y no
    // mueven el hub.
    const modal = MODAL_TOOLS.includes(id);
    if (!modal) hubScrollRef.current = window.scrollY;
    pendingFocusRef.current = modal ? null : { to: "heading" };
    setActiveTool(id);
  };

  const closeTool = () => {
    if (activeTool) pendingFocusRef.current = { to: "tile", id: activeTool, restore: !MODAL_TOOLS.includes(activeTool) };
    setActiveTool(null);
  };

  // De una herramienta a otra (SOS → contadores, la guía del acompañante → Maleta): abre arriba y no toca
  // la posición guardada del hub, que sigue siendo la de antes de entrar.
  const jumpToTool = (tool: ToolId) => {
    pendingFocusRef.current = { to: "heading" };
    setActiveTool(tool);
  };

  // `desc` acompaña al nombre en la barra de la herramienta; en «Juntos» cada fila dice su estado real.
  const born = !!baby.baby;
  const tools: { id: PregnancyToolId; desc: string; icon: React.ReactNode; group: ToolGroup | "sos" }[] = [
    { id: "sos", desc: "Señales de alarma y a quién llamar", icon: <HeartPulse size={20} strokeWidth={1.75} />, group: "sos" },
    { id: "nombres", desc: "Voten por separado", icon: <Users size={20} strokeWidth={1.75} />, group: "pareja" },
    { id: "presupuesto", desc: "Control de gastos", icon: <Wallet size={20} strokeWidth={1.75} />, group: "pareja" },
    { id: "diario", desc: "Recuerdos del embarazo", icon: <FileText size={20} strokeWidth={1.75} />, group: "pareja" },
    { id: "maleta", desc: "Para el hospital", icon: <Package size={20} strokeWidth={1.75} />, group: "preparacion" },
    { id: "parto", desc: "Preferencias para el hospital", icon: <ClipboardList size={20} strokeWidth={1.75} />, group: "preparacion" },
    // A mano desde la semana 36 (weekTools); antes, en «Preparación», para conocerlo y practicar la respiración.
    { id: "modoparto", desc: "Cronómetro, llamadas, respiración y tu maleta", icon: <HeartHandshake size={20} strokeWidth={1.75} />, group: "preparacion" },
    { id: "lecturas", desc: "Artículos de la semana y libros del trimestre", icon: <BookOpen size={20} strokeWidth={1.75} />, group: "preparacion" },
    { id: "patadas", desc: "Conteo desde la semana 28", icon: <Baby size={20} strokeWidth={1.75} />, group: "contadores" },
    { id: "contracciones", desc: "Frecuencia y duración", icon: <Timer size={20} strokeWidth={1.75} />, group: "contadores" },
    { id: "reproductor", desc: "Música para relajarte", icon: <Music size={20} strokeWidth={1.75} />, group: "calma" },
    { id: "story", desc: "Tarjeta de la semana", icon: <Camera size={20} strokeWidth={1.75} />, group: "calma" },
  ];
  const toolById = (id: PregnancyToolId) => tools.find((t) => t.id === id)!;

  // «A mano esta semana» (la semana manda): la herramienta que pide la misión de quien lee y las propias de la
  // semana. Lo que toca (misiones y tareas, con su casilla) vive en la Guía: aquí se enlaza, no se repite.
  const hubWeek = knownWeek(profile);
  const reader = profile?.role === "mama" ? "mama" : "papa";
  const missionText = hubWeek !== undefined ? (reader === "mama" ? getWeek(hubWeek).forMom : getWeek(hubWeek).forDad) : null;
  const featured = weekTools(hubWeek, missionText);
  const statuses = useToolStatuses(profile, active && !activeTool);
  const hubMe = useMe();
  // La pareja de la cabecera: su asiento se llena con la misma prueba que usan las filas (vínculo y dos
  // miembros), y nunca si este teléfono perdió el acceso (el SyncBadge diría «Sin acceso a lo compartido»).
  const partnerSeat: Seat = hubMe.pid && !hubMe.partner.removed && hubMe.members.length >= 2
    ? { name: hubMe.partner.partnerName, role: hubMe.partner.partnerRole ?? (reader === "mama" ? "papa" : "mama") }
    : null;
  const mySeat: Seat = { name: profile?.name, role: reader };
  // Mamá a la izquierda y papá a la derecha: el papá sin pareja ve vacío el asiento de la izquierda.
  const seats: [Seat, Seat] = reader === "papa" && partnerSeat?.role !== "papa" ? [partnerSeat, mySeat] : [mySeat, partnerSeat];
  const toolsIn = (group: ToolGroup) => tools.filter((t) => t.group === group && !featured.includes(t.id));
  const babyRowRef = (id: BabyToolId) => (el: HTMLButtonElement | null) => { tileRefs.current[id] = el; };

  if (activeTool) {
    const tool = isBabyTool(activeTool) ? { id: activeTool, desc: BABY_TOOL_INFO[activeTool].desc } : tools.find(t => t.id === activeTool);
    const toolLabel = tool ? TOOL_LABEL[tool.id] : "";
    return (
      <div className="flex h-full w-full flex-col bg-ground">

        {/* Cabecera genérica (los diálogos Presupuesto, PandaStory y Panda Audio traen la suya). Fondo sólido, sin desenfoque. */}
        {!MODAL_TOOLS.includes(activeTool) && (
          <div data-tool-header className="sticky top-[var(--header-h)] z-20 flex items-center gap-3 border-b border-line bg-ground px-4 py-3 lg:px-8 [@media(max-height:500px)]:static">
            <button
              type="button"
              onClick={closeTool}
              aria-label="Volver a Juntos"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-sunken text-ink-muted transition-colors hover:bg-line hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta-ink"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h2 ref={toolHeadingRef} tabIndex={-1} className="font-display text-subtitle text-ink outline-none">{toolLabel}</h2>
              <p className="text-micro font-medium text-ink-subtle">{tool?.desc}</p>
            </div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-[var(--gutter)] py-4 lg:px-8">
          {activeTool === 'diario' && profile && <DiarioView profile={profile} showToast={showToast} />}
          {activeTool === 'maleta' && profile && <MaletaView profile={profile} />}
          {activeTool === 'sos' && <SOSSintomas profile={profile} onOpenTool={jumpToTool} />}
          {activeTool === 'patadas' && <ContadorPatadas showToast={showToast} profile={profile} />}
          {activeTool === 'contracciones' && <ContadorContracciones showToast={showToast} profile={profile} onOpenTool={jumpToTool} />}
          {activeTool === 'modoparto' && <ModoParto showToast={showToast} profile={profile} onOpenTool={jumpToTool} active={active} />}
          {activeTool === 'nombres' && <VotadorNombres showToast={showToast} />}
          {activeTool === 'parto' && <PlanParto profile={profile} showToast={showToast} />}
          {activeTool === 'lecturas' && <LecturasView profile={profile} />}
          {activeTool === 'presupuesto' && <CalculadoraPresupuesto profile={profile} onClose={closeTool} showToast={showToast} />}
          {activeTool === 'story' && (
            <PandaStoryGenerator
              profile={profile}
              onClose={closeTool}
              ga={ga}
              dueDateNeedsReview={dueDateNeedsReview}
              people={{
                pid: hubMe.pid || undefined,
                removed: hubMe.partner.removed,
                memberCount: hubMe.members.length,
                partnerName: hubMe.partner.partnerName,
                partnerRole: hubMe.partner.partnerRole,
              }}
            />
          )}
          {activeTool === 'reproductor' && <ReproductorView onClose={closeTool} />}
          {isBabyTool(activeTool) && <BabyToolScreen key={activeTool} id={activeTool} {...baby} showToast={showToast} open={jumpToTool} active={active} />}

        </div>
      </div>
    );
  }

  const sos = toolById("sos");
  const toolRow = (id: PregnancyToolId) => {
    const t = toolById(id);
    return {
      id,
      node: (
        <ListRow
          buttonRef={(el) => { tileRefs.current[id] = el; }}
          onClick={() => openTool(id)}
          aria-haspopup={MODAL_TOOLS.includes(id) ? "dialog" : undefined}
          leading={t.icon}
          title={TOOL_LABEL[id]}
          meta={statuses[id] ?? t.desc}
          trailing="chevron"
        />
      ),
    };
  };
  return (
    <div className="flex h-full w-full flex-col bg-ground px-[var(--gutter)] pb-24 pt-6 lg:px-8 lg:pt-10">
      {/* Cabecera: la pareja, el título y dónde vive lo que ven (SyncBadge solo dice lo que es verdad: solo en
          este teléfono, conectando, compartido…). Con el texto por debajo de 10rem (zoom del 200%) la pareja
          queda arriba, como la planta en la Guía. */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <CoupleMark seats={seats} />
          <div className="min-w-[10rem] flex-1">
            {/* h2: el h1 de la página es "PandaJr" (una vista, un encabezado principal). */}
            <h2 className="font-display text-display text-ink">Juntos</h2>
            <SyncBadge className="mt-1" />
          </div>
        </div>
        {!hubMe.pid && onRequestLink && (
          <RowButton onClick={onRequestLink} aria-haspopup="dialog" className="mt-4">
            <Users size={16} strokeWidth={1.75} className="text-sage-ink" aria-hidden="true" />
            Vincular con mi pareja
          </RowButton>
        )}
      </div>

      {born ? (
        <BabyHubIndex
          baby={baby.baby}
          age={baby.age}
          care={baby.care}
          month={baby.month}
          bookings={baby.bookings}
          active={active && !activeTool}
          onOpen={openTool}
          rowRef={babyRowRef}
          couple={COUPLE_TOOLS.map(toolRow)}
          archive={ARCHIVE_TOOLS.map(toolRow)}
        />
      ) : (
      <>
      {/* SOS siempre arriba, a un toque (además de «Síntomas» en la cabecera). */}
      <ListGroup>
        <ListRow
          buttonRef={(el) => { tileRefs.current.sos = el; }}
          onClick={() => openTool("sos")}
          tone="danger"
          leading={sos.icon}
          title={TOOL_LABEL.sos}
          meta={statuses.sos ?? sos.desc}
          trailing="chevron"
        />
      </ListGroup>

      <div className="mt-8 flex flex-col gap-8">
        {/* A mano esta semana: cada fila dice su estado y toda la fila abre la herramienta. Lo que toca está en
            la Guía, a un toque. */}
        <Section
          as="h3"
          size="md"
          title={hubWeek !== undefined ? "A mano esta semana" : "Para empezar"}
          action={hubWeek !== undefined && onOpenWeekList ? <SectionAction onClick={onOpenWeekList}>Ver lo que toca</SectionAction> : undefined}
        >
          <ListGroup>
            {featured.map((id) => {
              const t = toolById(id);
              return (
                <ListRow
                  key={id}
                  buttonRef={(el) => { tileRefs.current[id] = el; }}
                  onClick={() => openTool(id)}
                  aria-haspopup={MODAL_TOOLS.includes(id) ? "dialog" : undefined}
                  leading={t.icon}
                  title={TOOL_LABEL[id]}
                  meta={statuses[id] ?? t.desc}
                  trailing="chevron"
                />
              );
            })}
          </ListGroup>
        </Section>

        {/* El resto, por tema y sin repetir lo de «A mano esta semana»: cada fila dice lo que ya tienen dentro. */}
        {TOOL_GROUPS.map((group) => {
          const list = toolsIn(group.id);
          return (
            <React.Fragment key={group.id}>
            {list.length > 0 && (
            <Section as="h3" size="md" title={group.title}>
              <ListGroup>
                {list.map((tool) => (
                  <ListRow
                    key={tool.id}
                    buttonRef={(el) => { tileRefs.current[tool.id] = el; }}
                    onClick={() => openTool(tool.id)}
                    aria-haspopup={MODAL_TOOLS.includes(tool.id) ? "dialog" : undefined}
                    leading={tool.icon}
                    title={TOOL_LABEL[tool.id]}
                    meta={statuses[tool.id] ?? tool.desc}
                    trailing="chevron"
                  />
                ))}
              </ListGroup>
            </Section>
            )}
            {/* El primer año va con la preparación: se lee antes de que nazca. */}
            {group.id === "preparacion" && <BeforeBirthGroup onOpen={openTool} rowRef={babyRowRef} onBorn={baby.onEditBaby} />}
            </React.Fragment>
          );
        })}
      </div>
      </>
      )}
    </div>
  );
}

type ToolGroup = "pareja" | "preparacion" | "contadores" | "calma";
/** Grupos de «Juntos» (SOS va aparte, arriba del todo; lo de «A mano esta semana» no se repite aquí). */
const TOOL_GROUPS: { id: ToolGroup; title: string }[] = [
  { id: "pareja", title: "En pareja" },
  { id: "preparacion", title: "Preparación" },
  { id: "contadores", title: "Contadores" },
  { id: "calma", title: "Calma" },
];



interface KickRecord {
  id: number;
  timeStr: string;
  intervalSecs: number | null;
}

type KickSessionItem = {
  id: number;
  timestamp: number;
  dateFormatted: string;
  count: number;
  durationSeconds: number;
  durationFormatted: string;
  note?: string;
} & Authored;

const KICK_SESSIONS_KEY = "pandajr_kick_sessions";
const ACTIVE_KICK_KEY = "pandajr_kick_active";
// Más allá de 3 horas, una sesión abierta es un registro olvidado: no se restaura.
const ACTIVE_KICK_MAX_MS = 3 * 60 * 60 * 1000;
type ActiveKickSession = { startTime: number; kicks: KickRecord[] };

/** Sesión de conteo en curso guardada en el teléfono (sobrevive a cambiar de herramienta). */
function loadActiveKickSession(): ActiveKickSession | null {
  const s = readStored<ActiveKickSession>(ACTIVE_KICK_KEY);
  if (!s || typeof s.startTime !== "number" || !Array.isArray(s.kicks)) return null;
  const age = Date.now() - s.startTime;
  if (age < 0 || age > ACTIVE_KICK_MAX_MS || s.kicks.length >= 10) return null;
  return s;
}

/** Historial válido, sin las sesiones de ejemplo que versiones anteriores guardaban como reales. */
function sanitizeKickSessions(raw: unknown[]): KickSessionItem[] {
  const out: KickSessionItem[] = [];
  const seen = new Set<number>();
  for (const r of raw) {
    if (!isRecord(r) || isLegacySeedKickSession(r)) continue;
    const id = finiteNum(r.id);
    if (id === null || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      timestamp: finiteNum(r.timestamp) ?? (id > 1e11 ? id : 0),
      dateFormatted: cleanStr(r.dateFormatted, 60) || cleanStr(r.date, 60),
      count: finiteNum(r.count) ?? 10,
      durationSeconds: finiteNum(r.durationSeconds) ?? 0,
      durationFormatted: cleanStr(r.durationFormatted, 30) || cleanStr(r.duration, 30),
      note: cleanStr(r.note, 60) || undefined,
      ...authoredFrom(r),
    });
  }
  return out.sort((a, b) => b.timestamp - a.timestamp);
}

const KICK_LIST: SharedListSpec<KickSessionItem> = {
  localKey: KICK_SESSIONS_KEY,
  listen: listenToKickSessions,
  mutate: mutateKickSessions,
  sanitize: sanitizeKickSessions,
  seed: { name: "kickseeds", is: (item) => isRecord(item) && isLegacySeedKickSession(item) },
  // La versión anterior guardaba las patadas solo en el teléfono, aun con vínculo.
  localMerge: { tool: "kicks", upgrade: true },
};

export function ContadorPatadas({ showToast, profile }: { showToast: ShowToast, profile?: UserProfile }) {
  const week = knownWeek(profile);
  const me = useMe();
  const { isPapa, her, Her } = companionVoice(me);
  const callPanelId = React.useId();
  // Sesión en curso restaurada: abrir Síntomas u otra herramienta no la pierde.
  const [restored] = useState(loadActiveKickSession);
  const [count, setCount] = useState(restored ? restored.kicks.length : 0);
  const [startTime, setStartTime] = useState<number | null>(restored ? restored.startTime : null);
  const [elapsedSeconds, setElapsedSeconds] = useState(() => (restored ? Math.floor((Date.now() - restored.startTime) / 1000) : 0));
  const [kicks, setKicks] = useState<KickRecord[]>(restored ? restored.kicks : []);
  const [showGuide, setShowGuide] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  const [completedSession, setCompletedSession] = useState<KickSessionItem | null>(null);
  const [selectedNote, setSelectedNote] = useState<string>("");

  // Historial: solo conteos reales. Con vínculo se comparte (y se ven los de la pareja);
  // sin vínculo vive en este teléfono.
  const history = useSharedList(me.pid, KICK_LIST, authorStamp(me));
  const sessions = history.items;
  const { retryState, fail, clearRetry } = useRetry();
  const listNow = useNow(60_000);

  // Mutación deliberada (PRODUCT.md §2): el historial se guarda solo desde manejadores de
  // evento, nunca como efecto de que cambie `sessions`.
  const commitSessions = (fn: (items: KickSessionItem[]) => KickSessionItem[], failMessage: string) => {
    function run() {
      history.apply(fn).then((ok) => {
        if (!ok) fail(failMessage, run);
      });
    }
    run();
  };

  // Sesión en curso en el teléfono (o se borra al terminar / reiniciar).
  const persistActive = (start: number | null, list: KickRecord[]) => {
    writeStored(ACTIVE_KICK_KEY, start !== null && list.length < 10 ? { startTime: start, kicks: list } : null);
  };

  // Cronómetro activo durante la sesión
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (startTime && count < 10) {
      interval = setInterval(() => {
        setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [startTime, count]);

  const formatTimer = (totalSecs: number) => {
    const m = Math.floor(totalSecs / 60).toString().padStart(2, '0');
    const s = (totalSecs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const formatDurationText = (totalSecs: number) => {
    if (totalSecs < 60) return `${totalSecs} seg`;
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    if (secs === 0) return `${mins} min`;
    return `${mins} min ${secs} seg`;
  };

  const formatCurrentDate = () => {
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `Hoy, ${time}`;
  };

  // La patada se ve: una onda sale del botón y el paso de la sesión se llena (src/lib/motion.ts).
  const rippleRef = useRef<HTMLSpanElement>(null);
  const stepsRef = useRef<HTMLDivElement>(null);

  const handleKick = () => {
    const now = Date.now();
    const newCount = count + 1;
    let actualStart = startTime;

    // El tiempo arranca con la primera patada, salvo que la sesión ya se haya iniciado sin movimientos.
    if (!startTime) {
      actualStart = now;
      setStartTime(now);
      setElapsedSeconds(0);
    }

    // Vibración táctil si el dispositivo lo soporta (iPhone/Android)
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      try {
        navigator.vibrate(35);
      } catch {
        // sin vibración
      }
    }

    // Toques seguidos reinician la onda; la décima, la que completa el conteo, llega más lejos.
    const ripple = rippleRef.current;
    if (canAnimate(ripple)) {
      ripple.getAnimations?.().forEach((a) => a.cancel());
      ripple.animate(
        [{ transform: "scale(1.06)", opacity: 0.5 }, { transform: `scale(${newCount === 10 ? 1.45 : 1.3})`, opacity: 0 }],
        { duration: newCount === 10 ? 900 : 650, easing: EASE_OUT_EXPO }
      );
    }
    const step = stepsRef.current?.children[count];
    if (canAnimate(step)) step.animate([{ transform: "scale(0.7)" }, { transform: "scale(1)" }], { duration: 280, easing: EASE_OUT_EXPO });

    const timeStr = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const intervalSecs = kicks.length > 0 && actualStart 
      ? Math.floor((now - (kicks[kicks.length - 1]?.id || actualStart)) / 1000) 
      : null;

    const nextKicks = [...kicks, { id: now, timeStr, intervalSecs }];
    setKicks(nextKicks);
    setCount(newCount);
    persistActive(newCount >= 10 ? null : actualStart, nextKicks);

    if (newCount === 10) {
      const durSecs = Math.floor((now - (actualStart || now)) / 1000);
      const newSessionItem: KickSessionItem = {
        id: now,
        timestamp: now,
        dateFormatted: formatCurrentDate(),
        count: 10,
        durationSeconds: durSecs,
        durationFormatted: formatDurationText(durSecs),
        note: "",
        ...authorStamp(me),
      };
      setCompletedSession(newSessionItem);
      // Registro nuevo: si no llega al servidor queda "Sin enviar" en este teléfono y se reenvía solo.
      void history.add(newSessionItem);
      notifyPartner(me, "kicks", `contó 10 movimientos en ${formatDurationText(durSecs)}`);
      setStartTime(null);
      showToast("Listo: 10 movimientos contados");
    }
  };

  const handleUndo = () => {
    if (count <= 0) return;
    const nextKicks = kicks.slice(0, -1);
    setCount(nextKicks.length);
    setKicks(nextKicks);
    // Si el tiempo empezó con esa patada se vuelve al inicio; si la sesión se inició sin
    // movimientos, el tiempo sigue corriendo.
    const startedWithKick = kicks[0]?.id === startTime;
    const nextStart = nextKicks.length === 0 && startedWithKick ? null : startTime;
    if (nextStart === null) {
      setStartTime(null);
      setElapsedSeconds(0);
    }
    persistActive(nextStart, nextKicks);
    showToast("Quitamos el último movimiento");
  };

  // Empezar a medir sin haber sentido ningún movimiento: así los avisos de 90 min y 2 h
  // también funcionan cuando el bebé no se mueve, que es el caso que más importa.
  const startEmptySession = () => {
    if (startTime) return;
    const now = Date.now();
    setStartTime(now);
    setElapsedSeconds(0);
    persistActive(now, kicks);
  };

  // Atajo de teclado: Barra espaciadora para registrar patada. El listener se registra una
  // vez y llama siempre al manejador del último render (sin cierres con estado viejo).
  const kickKeyRef = useRef<{ count: number; handleKick: () => void }>({ count, handleKick });
  useEffect(() => {
    kickKeyRef.current = { count, handleKick };
  });
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Sobre un botón o enlace, Espacio activa ese control (el botón grande ya registra
      // con su propio clic); dentro de la hoja del equipo de salud no debe contar.
      if (isControlTarget(e.target)) return;

      if ((e.code === "Space" || e.key === " ") && kickKeyRef.current.count < 10) {
        e.preventDefault();
        kickKeyRef.current.handleKick();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const reset = () => {
    setCount(0);
    setStartTime(null);
    setElapsedSeconds(0);
    setKicks([]);
    persistActive(null, []);
    setSelectedNote("");
    setCompletedSession(null);
    setShowTimeline(false);
  };

  // "Descartar conteo" borra la sesión en curso, que aún no está en el historial. "Deshacer" la
  // devuelve tal cual (mismos movimientos y el tiempo desde su inicio real), salvo que ya haya
  // empezado otro conteo: entonces no se pisa el nuevo y se dice.
  const liveSessionRef = useRef({ count, startTime });
  useEffect(() => {
    liveSessionRef.current = { count, startTime };
  });
  // El botón pulsado desaparece al reiniciar: el foco pasa al botón grande (o a «Nueva sesión»).
  const kickButtonRef = useRef<HTMLButtonElement>(null);
  const focusSoon = (target: () => HTMLElement | null | undefined) => requestAnimationFrame(() => target()?.focus());
  const startNewSession = () => {
    reset();
    focusSoon(() => kickButtonRef.current);
  };
  const discardSession = () => {
    if (count === 0 && startTime === null) return;
    const snapshot = { count, startTime, kicks, showTimeline };
    reset();
    focusSoon(() => kickButtonRef.current);
    showToast("Descartamos el conteo en curso", () => {
      const live = liveSessionRef.current;
      if (live.count > 0 || live.startTime !== null || loadActiveKickSession()) {
        showToast("Ya empezaste otro conteo: el anterior no se puede recuperar.");
        return;
      }
      setCount(snapshot.count);
      setKicks(snapshot.kicks);
      setStartTime(snapshot.startTime);
      setElapsedSeconds(snapshot.startTime !== null ? Math.max(0, Math.floor((Date.now() - snapshot.startTime) / 1000)) : 0);
      setShowTimeline(snapshot.showTimeline);
      persistActive(snapshot.startTime, snapshot.kicks);
      focusSoon(() => kickButtonRef.current);
    });
  };

  const deleteSession = (session: KickSessionItem) => {
    commitSessions(removeById<KickSessionItem>(session.id), "No se pudo eliminar la sesión.");
    showToast("Sesión eliminada del historial", () =>
      commitSessions(restoreItems([session]), "No se pudo recuperar la sesión.")
    );
  };

  const saveSessionNote = (noteText: string) => {
    if (!completedSession) return;
    commitSessions(patchById<KickSessionItem>(completedSession.id, { note: noteText }), "No se guardó la nota de la sesión.");
    setSelectedNote(noteText);
  };

  // Estadísticas inteligentes
  const validSessions = sessions.filter(s => s.count === 10);
  const avgDurationMinutes = validSessions.length > 0
    ? Math.round(validSessions.reduce((acc, s) => acc + (s.durationSeconds / 60), 0) / validSessions.length)
    : null;

  // Sesión recién terminada frente a lo habitual de ESTE bebé (su promedio sin contarla a ella).
  // "Lenta": más de 60 minutos, o más del doble del promedio (desde 10 minutos, para no avisar
  // por diferencias de segundos).
  const priorSessions = completedSession ? validSessions.filter(s => s.id !== completedSession.id) : [];
  const priorAvgRaw = priorSessions.length > 0
    ? priorSessions.reduce((acc, s) => acc + (s.durationSeconds / 60), 0) / priorSessions.length
    : null;
  const completedMinutes = completedSession ? completedSession.durationSeconds / 60 : 0;
  const slowSession = !!completedSession && (
    completedMinutes > 60 || (priorAvgRaw !== null && completedMinutes >= 10 && completedMinutes > 2 * priorAvgRaw)
  );
  const slowLead = priorAvgRaw !== null && completedMinutes > priorAvgRaw
    ? `Hoy tardó más que ${isPapa ? "su" : "tu"} promedio (~${Math.max(1, Math.round(priorAvgRaw))} min).`
    : "Hoy tardó más de 1 hora.";

  // Alerta de más de 90 min (Cardiff timeout warning) y, a las 2 horas, indicación de llamar.
  const isOvertime = startTime !== null && elapsedSeconds >= 5400 && count < 10;
  const isTwoHours = isOvertime && elapsedSeconds >= 7200;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 py-2">

      {/* Encabezado: método Cardiff y guía */}
      <div className="text-center">
        <h3 className={screenTitle}>Cuenta sus movimientos</h3>
        <p className="mx-auto mt-1 max-w-xs text-meta text-ink-muted">
          {isPapa
            ? `Con el método Cardiff se cuentan 10 movimientos del bebé: cada vez que ${her} sienta un movimiento, regístralo aquí. Lo habitual es llegar a 10 en menos de 2 horas.`
            : "Con el método Cardiff cuentas 10 movimientos del bebé. Lo habitual es llegar a 10 en menos de 2 horas."}
        </p>
        {typeof week === "number" && week < 28 && (
          <p className="mx-auto mt-2 inline-flex max-w-xs items-start gap-1.5 text-left text-meta text-ink-muted">
            <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>El conteo de movimientos suele empezar en la semana 28. {isPapa ? `${Her} está en la semana ${week}.` : `Estás en la semana ${week}.`}</span>
          </p>
        )}

        {/* Botón para desplegar la guía */}
        <button
          type="button"
          onClick={() => setShowGuide(!showGuide)}
          aria-expanded={showGuide}
          aria-controls={`${callPanelId}-guia`}
          className={`mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-control px-3.5 text-meta font-bold text-sage-ink transition-colors hover:bg-surface-hover ${sosFocusRing}`}
        >
          <Info size={15} aria-hidden="true" />
          <span>{showGuide ? "Ocultar la guía" : "¿Cómo y cuándo contar patadas?"}</span>
          {showGuide ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
        </button>
      </div>

      {/* GUÍA DESPLEGABLE (alineada con guías públicas; no sustituye al obstetra) */}
      {showGuide && (
        <div id={`${callPanelId}-guia`} className="border-y border-line py-4 text-left">
          <h4 className="flex items-center gap-2 font-display text-body font-bold text-sage-ink">
            <ClipboardList size={18} className="shrink-0" aria-hidden="true" /> Cómo contar movimientos (método Cardiff)
          </h4>
          <ul className="mt-3 space-y-2.5 text-meta text-ink-muted">
            <li className="flex items-start gap-2.5">
              <span className="w-4 shrink-0 font-bold tabular-nums text-terracotta-ink">1.</span>
              <span><strong className="font-bold text-ink">¿Cuándo empezar?</strong> Lo habitual es desde la semana 28, o antes si {isPapa ? "su obstetra" : "tu obstetra"} lo indica.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-4 shrink-0 font-bold tabular-nums text-terracotta-ink">2.</span>
              <span><strong className="font-bold text-ink">Mejor momento:</strong> 30 a 60 minutos después de comer o por la noche, cuando el bebé recibe más glucosa y {isPapa ? `${her} está` : "estás"} en reposo.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-4 shrink-0 font-bold tabular-nums text-terracotta-ink">3.</span>
              <span><strong className="font-bold text-ink">Postura recomendada:</strong> {isPapa ? `Pídele a ${her} que se recueste de lado (izquierdo o derecho) y que evite estar boca arriba.` : "Recuéstate de lado (izquierdo o derecho) y evita estar boca arriba."}</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-4 shrink-0 font-bold tabular-nums text-terracotta-ink">4.</span>
              <span><strong className="font-bold text-ink">¿Qué cuenta como movimiento?</strong> Patadas, aleteos, giros o presiones claras. El hipo rítmico no se cuenta como patada voluntaria.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-4 shrink-0 font-bold tabular-nums text-terracotta-ink">5.</span>
              <span><strong className="font-bold text-ink">Meta:</strong> {isPapa ? `que ${her} sienta 10 movimientos en menos de 2 horas.` : "sentir 10 movimientos en menos de 2 horas."} Lo importante es notar si tarda mucho más de lo habitual para {isPapa ? "su" : "tu"} bebé.</span>
            </li>
          </ul>
        </div>
      )}

      {/* ALERTA CARDIFF: A LOS 90 MIN SIN 10 MOVIMIENTOS; A LAS 2 H, LLAMAR */}
      {isOvertime && (
        <section aria-labelledby={`${callPanelId}-alerta`} className="rounded-2xl bg-terracotta-wash p-4 text-left">
          <div role="alert" aria-live="assertive" className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-terracotta-ink" size={22} aria-hidden="true" />
            <div className="min-w-0">
              <h4 id={`${callPanelId}-alerta`} className="text-body font-bold text-terracotta-ink">
                {isTwoHours ? "Pasaron 2 horas sin llegar a 10 movimientos" : "Van 90 minutos sin llegar a 10 movimientos"}
              </h4>
              <p className="mt-1 text-meta text-ink">
                {isTwoHours
                  ? isPapa
                    ? "Llama ahora a su obstetra o vayan a urgencias para que revisen al bebé."
                    : "Llama ahora a tu obstetra o ve a urgencias para que revisen al bebé."
                  : isPapa
                    ? `Pídele a ${her} que se recueste de lado y sigan contando con calma. Si a las 2 horas no llegan a 10 movimientos, llama a su obstetra o vayan a urgencias.`
                    : "Recuéstate de lado y sigue contando con calma. Si a las 2 horas no llegas a 10 movimientos, llama a tu obstetra o ve a urgencias."}
              </p>
              <p className="mt-2 text-meta font-bold text-ink">
                {isPapa
                  ? `Si ${her} nota que se mueve menos de lo habitual, no esperen a completar el conteo: llama.`
                  : "Si notas que se mueve menos de lo habitual, no esperes a completar el conteo: llama."}
              </p>
            </div>
          </div>
          <CallActions context="patadas" className="mt-4" />
        </section>
      )}

      {/* PROGRESO DE LA SESIÓN: 10 pasos */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-3 text-meta font-bold">
          <span className="text-ink">Progreso de la sesión</span>
          {/* Región viva: cada toque se anuncia ("3 de 10 movimientos") sin mover el foco del botón grande. */}
          <span className="tabular-nums text-sage-ink" aria-live="polite" aria-atomic="true">{count} de 10 movimientos</span>
        </div>

        {/* 10 pasos (decorativos: el conteo ya se dice en texto) */}
        <div ref={stepsRef} className="grid grid-cols-10 gap-1.5" aria-hidden="true">
          {Array.from({ length: 10 }).map((_, idx) => {
            const isDone = idx < count;
            const isCurrent = idx === count && startTime !== null;
            return (
              <div
                key={idx}
                className={`grid aspect-square place-items-center rounded-full text-micro font-bold tabular-nums transition-colors ${
                  isDone
                    ? "bg-sage-ink text-on-accent"
                    : isCurrent
                    ? "border-2 border-terracotta-ink bg-terracotta-wash text-terracotta-ink"
                    : "border border-line-strong text-ink-subtle"
                }`}
              >
                {isDone ? <Check size={14} strokeWidth={2.5} /> : idx + 1}
              </div>
            );
          })}
        </div>
      </div>

      {/* BOTÓN PRINCIPAL DE CONTEO ERGONÓMICO (240px) */}
      <div className="relative flex flex-col items-center justify-center py-2">
        {/* Onda de cada patada (handleKick): nace en el borde del anillo y se desvanece. Quieta e invisible por defecto. */}
        <span
          ref={rippleRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-1/2 size-60 -translate-x-1/2 rounded-full border-2 border-sage-ink opacity-0"
        />
        <button
          ref={kickButtonRef}
          type="button"
          onClick={handleKick}
          disabled={count >= 10}
          aria-label={count >= 10 ? "Conteo completo: 10 de 10 movimientos" : "Registrar movimiento del bebé"}
          className={`relative z-10 flex h-60 w-60 select-none flex-col items-center justify-center rounded-full bg-sage-ink text-on-accent shadow-tool ring-8 ring-sage-wash transition-[background-color,transform] duration-200 active:scale-95 motion-reduce:active:scale-100 ${sosFocusRing} ${
            count >= 10 ? "cursor-default" : "hover:bg-sage-ink-hover"
          }`}
        >
          {count < 10 ? (
            <>
              <span className="font-display text-[6rem] font-bold leading-none tabular-nums">{count}</span>
              <span className="mt-2 rounded-full bg-sage-ink-hover px-3 py-1 text-meta font-bold">
                {count === 0 && !startTime ? (isPapa ? "Toca cuando lo sienta" : "Toca en cada movimiento") : "Registrar movimiento"}
              </span>
              <span className="mt-1.5 text-micro font-medium">
                {count === 0 ? (startTime ? "El tiempo ya corre" : "El primero inicia el tiempo") : `Faltan ${10 - count} para la meta`}
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 size={40} className="mb-1" aria-hidden="true" />
              <span className="font-display text-[2.5rem] font-bold leading-tight tabular-nums">10 de 10</span>
              <span className="mt-1 text-micro font-bold">Conteo completo</span>
            </>
          )}
        </button>

        {/* Deshacer (-1) cuando hay conteo activo */}
        {count > 0 && count < 10 && (
          <RowButton onClick={handleUndo} className="mt-5">
            <Undo2 size={14} aria-hidden="true" /> Deshacer último movimiento
          </RowButton>
        )}

        {count === 0 && !startTime && (
          <RowButton onClick={startEmptySession} className="mt-5">
            <Clock size={16} aria-hidden="true" />
            {isPapa ? "Aún no lo siente: iniciar el tiempo" : "Aún no lo siento: iniciar el tiempo"}
          </RowButton>
        )}

        {/* Atajo de teclado accesible */}
        {count < 10 && (
          <div className="mt-3 hidden select-none items-center gap-1.5 text-micro font-medium text-ink-subtle pointer-fine:flex">
            <span>Con teclado, pulsa</span>
            <kbd className="rounded border border-line-strong bg-surface-sunken px-1.5 py-0.5 font-mono text-micro font-bold text-ink">
              Espacio
            </kbd>
            <span>para registrar un movimiento</span>
          </div>
        )}
      </div>

      {/* LLAMAR SIN ESPERAR AL CONTEO (la alerta de 90 min ya trae sus propias llamadas) */}
      {!isOvertime && (
        <QuickCallBlock context="patadas">
          <p className="text-meta text-ink-muted">
            {isPapa ? (
              <><strong className="font-bold text-ink">Si {her} nota que se mueve menos de lo habitual,</strong> no esperen a completar el conteo: llama.</>
            ) : (
              <><strong className="font-bold text-ink">Si notas que se mueve menos de lo habitual,</strong> no esperes a completar el conteo: llama.</>
            )}
          </p>
        </QuickCallBlock>
      )}

      {/* TIEMPO DE LA SESIÓN Y RITMO */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Clock size={22} strokeWidth={1.75} className="shrink-0 text-sage-ink" aria-hidden="true" />
            <div>
              <p className="text-micro font-bold text-sage-ink">Tiempo de la sesión</p>
              <p className="text-title font-extrabold tabular-nums text-ink">{formatTimer(elapsedSeconds)}</p>
            </div>
          </div>

          {/* Solo con algo que descartar; al completar, la sesión ya está guardada y se empieza otra. */}
          {count >= 10 ? (
            !completedSession && (
              <RowButton id={`${callPanelId}-nueva`} onClick={startNewSession}>
                <RotateCcw size={14} aria-hidden="true" /> Nueva sesión
              </RowButton>
            )
          ) : (count > 0 || startTime !== null) && (
            <RowButton tone="danger" onClick={discardSession} title="Borra los movimientos y el tiempo de esta sesión">
              <RotateCcw size={14} aria-hidden="true" /> Descartar conteo
            </RowButton>
          )}
        </div>

        {/* Desplegable del ritmo de los movimientos registrados */}
        {kicks.length > 0 && (
          <div className="mt-3 border-t border-line pt-1">
            <button
              type="button"
              onClick={() => setShowTimeline(!showTimeline)}
              aria-expanded={showTimeline}
              aria-controls={`${callPanelId}-ritmo`}
              className={`flex min-h-11 w-full items-center justify-between rounded-lg text-meta font-bold text-ink-muted transition-colors hover:text-ink ${sosFocusRing}`}
            >
              <span className="flex items-center gap-1.5">
                <Activity size={15} className="text-sage-ink" aria-hidden="true" />
                <span>Ver ritmo de movimientos ({kicks.length} registrados)</span>
              </span>
              {showTimeline ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
            </button>

            {showTimeline && (
              <ol id={`${callPanelId}-ritmo`} className="no-scrollbar max-h-48 divide-y divide-line overflow-y-auto">
                {kicks.map((k, idx) => (
                  <li key={k.id} className="grid grid-cols-3 items-center gap-2 py-2 text-micro">
                    <span className="font-bold text-ink">Movimiento {idx + 1}</span>
                    <span className="text-center tabular-nums text-ink-subtle">{k.timeStr}</span>
                    <span className="text-right font-bold tabular-nums text-sage-ink">
                      {k.intervalSecs !== null ? `+${formatDurationText(k.intervalSecs)}` : "Inicio"}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>

      {/* SESIÓN COMPLETADA: nota y nueva sesión (una sola caja en lavado sage) */}
      {completedSession && (
        <div className="space-y-4 rounded-2xl bg-sage-wash p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 size={28} className="shrink-0 text-sage-ink" aria-hidden="true" />
              <div>
                <h4 className="font-display text-subtitle text-ink">Sesión guardada</h4>
                <p className="text-meta text-ink-muted">10 movimientos completados en {completedSession.durationFormatted}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setCompletedSession(null);
                focusSoon(() => document.getElementById(`${callPanelId}-nueva`));
              }}
              className={`-me-2 -mt-2 ${iconButton}`}
              aria-label="Cerrar aviso de sesión completada"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <p className={`text-meta ${slowSession ? "font-bold text-ink" : "text-ink-muted"}`}>
            {slowSession
              ? isPapa
                ? `${slowLead} Si ${her} siente que se mueve menos de lo habitual, llama hoy a su obstetra.`
                : `${slowLead} Si sientes que se mueve menos de lo habitual, llama hoy a tu obstetra.`
              : isPapa
                ? `Si algún día ${her} nota que tarda mucho más de lo habitual o se mueve menos, llama a su obstetra ese mismo día.`
                : "Si algún día notas que tarda mucho más de lo habitual o se mueve menos, llama a tu obstetra ese mismo día."}
          </p>

          {/* El aviso dice "llama hoy": la llamada tiene que estar aquí mismo, a un toque. */}
          {slowSession && <CallActions context="patadas" />}

          <div>
            <p className="mb-2 text-meta font-bold text-ink">Agrega una nota a la sesión:</p>
            <div className="flex flex-wrap gap-2">
              {[
                "Después de comer",
                "En reposo",
                "Con música",
                "Por la noche",
                "En la mañana",
                "Tras caminar"
              ].map(note => (
                <button
                  key={note}
                  type="button"
                  onClick={() => saveSessionNote(note)}
                  aria-pressed={selectedNote === note}
                  className={chip(selectedNote === note)}
                >
                  {note}
                </button>
              ))}
            </div>
          </div>

          <button type="button" onClick={startNewSession} className={`w-full ${btnSage}`}>
            <RotateCcw size={16} aria-hidden="true" /> Iniciar una sesión nueva
          </button>
        </div>
      )}

      {/* PROMEDIO PERSONAL (sin juicios clínicos: solo tu referencia) */}
      {avgDurationMinutes !== null && (
        <div className="flex items-center justify-between gap-3 border-y border-line py-3">
          <div>
            <p className="text-meta font-bold text-ink">{isPapa ? "Su promedio para llegar a 10" : "Tu promedio para llegar a 10"}</p>
            <p className="font-display text-subtitle tabular-nums text-sage-ink">~{avgDurationMinutes} minutos</p>
          </div>
          <span className="text-micro font-medium tabular-nums text-ink-subtle">
            {validSessions.length} {validSessions.length === 1 ? "sesión" : "sesiones"}
          </span>
        </div>
      )}

      {/* HISTORIAL DE SESIONES */}
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h4 className={blockTitle}>
            Historial <span className="font-sans text-meta font-bold tabular-nums text-ink-subtle">({sessions.length})</span>
          </h4>
          <SyncBadge lastSyncedAt={history.meta?.updatedAt ?? null} waiting={!history.loaded} />
        </div>

        <RetryNotice state={retryState} onDismiss={clearRetry} className="mb-3" />
        {history.unsentIds.size > 0 && (
          <div className="mb-3">
            <UnsentNotice count={history.unsentIds.size} onRetry={history.retryUnsent} one="sesión" many="sesiones" />
          </div>
        )}
        {history.loadError && (
          <div className="mb-3">
            <LoadErrorNotice what="el historial compartido" onRetry={history.retryLoad} />
          </div>
        )}

        {history.loadError ? null : !history.loaded && sessions.length === 0 ? (
          <SharedLoading what="el historial compartido" />
        ) : sessions.length === 0 ? (
          <div className="py-8 text-center">
            <Baby className="mx-auto text-ink-subtle" size={28} strokeWidth={1.75} aria-hidden="true" />
            <p className="mx-auto mt-2 max-w-xs text-meta text-ink-muted">Aún no hay sesiones guardadas. Completa 10 movimientos para guardar la primera.</p>
          </div>
        ) : (
          <ListGroup>
            {sessions.map((s) => {
              const when = s.timestamp > 0 ? formatDayTime(s.timestamp, listNow) : s.dateFormatted;
              return (
                <ListRow
                  key={s.id}
                  leading={<CheckCircle size={20} strokeWidth={1.75} className="text-sage-ink" />}
                  title={
                    <span className="flex items-center gap-1.5">
                      {when}
                      {history.linked && <ItemAuthor item={s} members={me.members} />}
                    </span>
                  }
                  meta={
                    <>
                      <span className="tabular-nums">{s.count} movimientos en {s.durationFormatted}</span>
                      {history.unsentIds.has(String(s.id)) && (
                        <span className="mt-0.5 flex items-center gap-1 text-micro font-bold text-amber-ink">
                          <CloudOff size={12} aria-hidden="true" /> Sin enviar
                        </span>
                      )}
                      {s.note && (
                        <span className="mt-1 block w-fit rounded-md bg-sage-wash px-2 py-0.5 text-micro font-bold text-sage-ink">{s.note}</span>
                      )}
                    </>
                  }
                  trailing={
                    <button
                      type="button"
                      onClick={() => deleteSession(s)}
                      aria-label={`Eliminar sesión de ${when}`}
                      className={iconButtonDanger}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  }
                />
              );
            })}
          </ListGroup>
        )}
      </div>

    </div>
  );
}


type ContractionItem = { id: number; start: number; duration: number; interval: number | null } & Authored;

/** Ventana móvil sobre la que se evalúan las reglas: los últimos 60 minutos. */
const CONTRACTION_WINDOW_MS = 60 * 60 * 1000;
/**
 * Tolerancia en los bordes de la ventana para decir que el registro "cubre la hora":
 * la primera contracción de la ventana debe caer en sus primeros 7,5 min (1,5 × 5 min)
 * y la última no puede tener más de 7,5 min (el patrón sigue activo).
 */
const CONTRACTION_EDGE_MS = 7.5 * 60 * 1000;

/**
 * Reglas de contracciones sobre la ventana móvil de 60 min.
 * - Antes de la semana 37: 4 o más en la última hora → posible parto pretérmino (llamar ya).
 * - Semana 37 o más: 5-1-1 → intervalo medio ≤ 5 min, duración media ≥ 60 s y el registro
 *   cubre la hora completa.
 * - Semana desconocida: se vigilan las dos (ante la duda, avisar).
 */
function analyzeContractions(history: ContractionItem[], now: number, week?: number) {
  const windowStart = now - CONTRACTION_WINDOW_MS;
  // Con vínculo, mamá y copiloto pueden cronometrar la MISMA contracción en dos teléfonos:
  // las que se solapan en el tiempo cuentan una sola vez (no inflan el conteo de la alerta).
  const recent: ContractionItem[] = [];
  for (const h of history.filter((x) => x.start >= windowStart).sort((a, b) => a.start - b.start)) {
    const prev = recent[recent.length - 1];
    if (prev && h.start <= prev.start + prev.duration * 1000) continue;
    recent.push(h);
  }
  const count = recent.length;
  const avgDuration = count > 0 ? Math.round(recent.reduce((acc, h) => acc + h.duration, 0) / count) : 0;
  const avgInterval = count > 1 ? Math.round((recent[count - 1].start - recent[0].start) / 1000 / (count - 1)) : 0;
  const weekKnown = typeof week === "number";
  const preterm = isPreterm(week);
  const pretermAlert = (preterm || !weekKnown) && count >= 4;
  const coversHour =
    count >= 3 &&
    recent[0].start - windowStart <= CONTRACTION_EDGE_MS &&
    now - recent[count - 1].start <= CONTRACTION_EDGE_MS;
  const activeLabor = !preterm && coversHour && avgInterval > 0 && avgInterval <= 300 && avgDuration >= 60;
  return { count, avgDuration, avgInterval, preterm, weekKnown, pretermAlert, activeLabor };
}

const ACTIVE_CONTRACTION_KEY = "pandajr_contraction_active";
// Una contracción dura 1 o 2 minutos: más de 10 minutos abierta es un registro olvidado.
const ACTIVE_CONTRACTION_MAX_MS = 10 * 60 * 1000;

const CONTRACTIONS_KEY = "pandajr_contractions_history";

function sanitizeContractions(raw: unknown[]): ContractionItem[] {
  const out: ContractionItem[] = [];
  const seen = new Set<number>();
  for (const r of raw) {
    if (!isRecord(r)) continue;
    const id = finiteNum(r.id);
    const start = finiteNum(r.start);
    const duration = finiteNum(r.duration);
    if (id === null || start === null || duration === null || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, start, duration, interval: finiteNum(r.interval), ...authoredFrom(r) });
  }
  return out.sort((a, b) => b.start - a.start);
}

const CONTRACTION_LIST: SharedListSpec<ContractionItem> = {
  localKey: CONTRACTIONS_KEY,
  listen: listenToContractions,
  mutate: mutateContractions,
  sanitize: sanitizeContractions,
  // La versión anterior guardaba las contracciones solo en el teléfono, aun con vínculo.
  localMerge: { tool: "contractions", upgrade: true },
};

/** Inicio de la contracción que se estaba cronometrando (sobrevive a cambiar de herramienta). */
function loadActiveContraction(): number | null {
  const s = readStored<{ startTime?: unknown }>(ACTIVE_CONTRACTION_KEY);
  const t = s && typeof s.startTime === "number" ? s.startTime : null;
  if (t === null) return null;
  const age = Date.now() - t;
  return age >= 0 && age <= ACTIVE_CONTRACTION_MAX_MS ? t : null;
}

/**
 * «Guía del acompañante»: qué tener listo, cómo acompañar durante y entre contracciones, y cuándo llamar o
 * ir ya. Siempre a la vista para el copiloto (su misión de la semana 37 lo manda aquí; antes solo existía
 * tras registrar una contracción) y plegada para la mamá, en su voz, para enseñársela o pasarle el teléfono.
 * Los criterios son los mismos que dice el resto de la app («¿Es la hora?», las alertas del contador).
 */
function CompanionGuide({ isPapa, her, onOpenMaleta }: { isPapa: boolean; her: string; onOpenMaleta?: () => void }) {
  // Solo la versión plegada de la mamá se abre y se cierra; la del copiloto siempre está abierta.
  const [open, setOpen] = useState(false);
  const baseId = React.useId();
  const blocks: { title: string; items: string[]; maleta?: boolean }[] = isPapa
    ? [
        {
          title: "Antes de salir",
          items: [
            `Ten el teléfono cargado y con sonido, y los números de su obstetra y del hospital a mano.`,
            "Conozcan la ruta al hospital y cuánto tardan a distintas horas del día.",
            "La maleta, lista junto a la puerta.",
          ],
          maleta: true,
        },
        {
          title: "Durante la contracción",
          items: [
            `Toca el botón al empezar y al terminar: tú llevas el tiempo para que ${her} no tenga que mirar el teléfono.`,
            "Acompáñala con tu presencia: respiren juntos y háblale poco, con calma.",
            "Si te lo pide, contrapresión firme con el talón de la mano en el sacro (espalda baja).",
          ],
        },
        {
          title: "Entre contracciones",
          items: [
            "Ofrece un sorbo pequeño de agua fresca o bálsamo labial.",
            "Recuérdale soltar la mandíbula y los hombros.",
            "Con voz serena: «Respira profundo, lo estás haciendo genial».",
          ],
        },
        {
          title: "Cuándo llamar o ir ya",
          items: [
            "Antes de la semana 37: si tiene 4 o más contracciones en una hora, llama a su obstetra.",
            "Desde la semana 37: si las contracciones llegan cada 5 minutos, duran 1 minuto y siguen así durante 1 hora (la regla 5-1-1), llama a su obstetra o vayan al hospital.",
            `Si a ${her} se le rompe la fuente, tiene sangrado o el bebé se mueve menos, no esperen a contar: llama ya.`,
          ],
        },
      ]
    : [
        {
          title: "Antes de salir",
          items: [
            "Tener el teléfono cargado y con sonido, y los números de tu obstetra y del hospital a mano.",
            "Conocer la ruta al hospital y cuánto tardan a distintas horas del día.",
            "Dejar la maleta lista junto a la puerta.",
          ],
          maleta: true,
        },
        {
          title: "Durante la contracción",
          items: [
            "Llevar el tiempo con el botón, para que no tengas que mirar el teléfono.",
            "Acompañarte con su presencia: respirar contigo y hablarte poco, con calma.",
            "Si se lo pides, hacer contrapresión firme con el talón de la mano en tu sacro (espalda baja).",
          ],
        },
        {
          title: "Entre contracciones",
          items: [
            "Ofrecerte un sorbo pequeño de agua fresca o bálsamo labial.",
            "Recordarte soltar la mandíbula y los hombros.",
            "Decirte con voz serena: «Respira profundo, lo estás haciendo genial».",
          ],
        },
        {
          title: "Cuándo llamar o ir ya",
          items: [
            "Antes de la semana 37: si tienes 4 o más contracciones en una hora, llama a tu obstetra.",
            "Desde la semana 37: si las contracciones llegan cada 5 minutos, duran 1 minuto y siguen así durante 1 hora (la regla 5-1-1), llama a tu obstetra o ve al hospital.",
            "Si se rompe la fuente, tienes sangrado o el bebé se mueve menos, no esperes a contar: llama ya.",
          ],
        },
      ];

  const body = (
    <div className="mt-4 space-y-5">
      {blocks.map((b) => (
        <div key={b.title}>
          <h4 className="text-body font-bold text-ink">{b.title}</h4>
          <ul className="mt-1.5 list-disc space-y-1 ps-5 text-meta text-ink-muted marker:text-sage-ink">
            {b.items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {b.maleta && onOpenMaleta && (
            <button
              type="button"
              onClick={onOpenMaleta}
              className={`mt-1 -ms-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-meta font-bold text-terracotta-ink underline-offset-4 hover:underline ${sosFocusRing}`}
            >
              Revisar la maleta
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      ))}
    </div>
  );

  if (isPapa) {
    return (
      <section aria-labelledby="guia-acompanante">
        {/* id fijo: la misión de la semana 37 abre el contador directamente aquí (openRequest.section). */}
        <h3 id="guia-acompanante" tabIndex={-1} className={`flex scroll-mt-4 items-center gap-2 ${blockTitle}`}>
          <HeartHandshake size={22} className="shrink-0 text-sage-ink" aria-hidden="true" />
          Guía del acompañante
        </h3>
        <p className="mt-1 text-meta text-ink-muted">Para repasar antes del parto y tener a mano durante.</p>
        {body}
      </section>
    );
  }
  return (
    <section aria-labelledby={`${baseId}-t`}>
      <h3 id={`${baseId}-t`} className={blockTitle}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${baseId}-panel`}
          onClick={() => setOpen((v) => !v)}
          className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg text-left ${sosFocusRing}`}
        >
          <span className="flex items-center gap-2">
            <HeartHandshake size={22} className="shrink-0 text-sage-ink" aria-hidden="true" />
            Lo que puede hacer tu acompañante
          </span>
          <ChevronDown
            size={20}
            aria-hidden="true"
            className={`shrink-0 text-ink-subtle transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          />
        </button>
      </h3>
      <div id={`${baseId}-panel`} hidden={!open}>
        <p className="mt-1 text-meta text-ink-muted">Enséñale esta lista o pásale el teléfono: así sabe cómo ayudarte.</p>
        {body}
      </div>
    </section>
  );
}

export function ContadorContracciones({
  showToast,
  profile,
  onOpenTool,
  pacer,
  after,
}: {
  showToast: ShowToast;
  profile?: UserProfile;
  /** Otra herramienta de «Juntos» desde aquí (la Maleta, desde la guía del acompañante). */
  onOpenTool?: (tool: ToolId) => void;
  /**
   * Modo parto: la respiración guiada, justo después de la regla y las llamadas. Con ella, el descanso entre
   * contracciones no repite la frase de respirar.
   */
  pacer?: React.ReactNode;
  /** Modo parto: lo que va tras el descanso entre contracciones (la maleta de quien lee). */
  after?: React.ReactNode;
}) {
  const week = knownWeek(profile);
  const me = useMe();
  const { isPapa, her, Her } = companionVoice(me);
  const companionGuide = <CompanionGuide isPapa={isPapa} her={her} onOpenMaleta={onOpenTool ? () => onOpenTool("maleta") : undefined} />;
  const alertId = React.useId();
  // Contracción en curso restaurada: abrir Síntomas u otra herramienta no la pierde.
  const [restoredStart] = useState(loadActiveContraction);
  const [isRecording, setIsRecording] = useState(restoredStart !== null);
  const [startTime, setStartTime] = useState<number | null>(restoredStart);
  const [currentDuration, setCurrentDuration] = useState(() => (restoredStart ? Math.floor((Date.now() - restoredStart) / 1000) : 0));
  // Reloj de la ventana móvil: se refresca cada 15 s y al registrar/quitar contracciones.
  const [now, setNow] = useState(() => Date.now());

  // Historial: con vínculo se comparte (el listener trae las de la pareja); sin vínculo, en este teléfono.
  const shared = useSharedList(me.pid, CONTRACTION_LIST, authorStamp(me));
  const history = shared.items;
  const { retryState, fail, clearRetry } = useRetry();

  // El descanso cuenta desde la última contracción registrada por cualquiera (id = fin de la contracción).
  const latestEnd = history.reduce((max, h) => Math.max(max, h.id), 0);
  const lastEndedAt = latestEnd > 0 && now - latestEnd < CONTRACTION_WINDOW_MS ? latestEnd : null;
  const restClock = useNow(1000, !isRecording && lastEndedAt !== null);
  const restSeconds = lastEndedAt ? Math.max(0, Math.floor((restClock - lastEndedAt) / 1000)) : 0;

  // Mutación deliberada (PRODUCT.md §2): guardar solo desde manejadores de evento,
  // nunca como efecto secundario de que cambie `history`.
  const commitHistory = (fn: (items: ContractionItem[]) => ContractionItem[], failMessage: string) => {
    setNow(Date.now());
    function run() {
      shared.apply(fn).then((ok) => {
        if (!ok) fail(failMessage, run);
      });
    }
    run();
  };

  useEffect(() => {
    if (history.length === 0) return;
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, [history.length]);

  // Cronómetro de contracción activa
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRecording && startTime) {
      interval = setInterval(() => {
        setCurrentDuration(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording, startTime]);

  const toggleRecording = () => {
    const now = Date.now();
    if (!isRecording) {
      setStartTime(now);
      setCurrentDuration(0);
      setIsRecording(true);
      writeStored(ACTIVE_CONTRACTION_KEY, { startTime: now });
    } else {
      writeStored(ACTIVE_CONTRACTION_KEY, null);
      if (startTime) {
        const durationSecs = Math.max(1, Math.floor((now - startTime) / 1000));
        let intervalSecs: number | null = null;
        if (history.length > 0) {
          const lastStart = history[0].start;
          intervalSecs = Math.floor((startTime - lastStart) / 1000);
        }
        // Registro nuevo: si no llega al servidor queda "Sin enviar" en este teléfono, sigue contando
        // para las alertas y se reenvía solo (nunca se pierde por un fallo de red).
        setNow(Date.now());
        void shared.add({ id: now, start: startTime, duration: durationSecs, interval: intervalSecs, ...authorStamp(me) });
      }
      setIsRecording(false);
      setStartTime(null);
    }
  };

  // Atajo de teclado: Barra espaciadora para iniciar/detener (siempre con el manejador del último render).
  const toggleKeyRef = useRef(toggleRecording);
  useEffect(() => {
    toggleKeyRef.current = toggleRecording;
  });
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Sobre un botón o enlace, Espacio activa ese control (el botón grande ya alterna
      // con su propio clic); dentro de la hoja del equipo de salud no debe contar.
      if ((e.code === "Space" || e.key === " ") && !isControlTarget(e.target)) {
        e.preventDefault();
        toggleKeyRef.current();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const formatTime = (secs: number) => {
    if (secs < 60) return `${secs}s`;
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s}s`;
  };

  const clearHistory = () => {
    if (history.length === 0) return;
    const backup = [...history];
    const ids = new Set(backup.map((h) => h.id));
    // Quita solo lo que se veía (si la pareja registra otra en ese instante, se conserva).
    commitHistory((items) => items.filter((h) => !ids.has(h.id)), "No se pudo borrar el historial.");
    showToast("Historial de contracciones borrado", () =>
      commitHistory(restoreItems(backup), "No se pudo recuperar el historial.")
    );
  };

  const deleteItem = (item: ContractionItem) => {
    commitHistory(removeById<ContractionItem>(item.id), "No se pudo eliminar la contracción.");
    showToast("Contracción eliminada", () => commitHistory(restoreItems([item]), "No se pudo recuperar la contracción."));
  };

  // Promedios y reglas sobre la ventana móvil de los últimos 60 minutos
  const { count: recentCount, avgDuration, avgInterval, preterm, weekKnown, pretermAlert, activeLabor } = analyzeContractions(history, now, week);
  // Con semana desconocida y 5-1-1 cumplido, basta la alerta de trabajo de parto (también pide llamar).
  const showPretermAlert = pretermAlert && !activeLabor;
  // El pretérmino (ACOG) va de la 20+0 a la 36+6. Antes de la 20 el mismo disparador pide llamar ya,
  // pero sin llamarlo parto pretérmino.
  const beforeWeek20 = typeof week === "number" && week < 20;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 py-2">

      {/* Alerta: 4 o más contracciones en 1 hora antes de la semana 37 (posible parto pretérmino desde
          la 20; antes, contracciones o cólicos regulares) */}
      {showPretermAlert && (
        <section aria-labelledby={`${alertId}-pretermino`} className="rounded-2xl bg-terracotta-wash p-4">
          <div role="alert" aria-live="assertive" className="flex gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-terracotta-ink text-on-accent">
              <AlertTriangle size={22} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 id={`${alertId}-pretermino`} className="text-body font-bold text-terracotta-ink">
                {beforeWeek20
                  ? `Contracciones o cólicos regulares antes de la semana 20: llama ya a ${isPapa ? "su" : "tu"} obstetra`
                  : weekKnown ? "Posible parto pretérmino" : "4 o más contracciones en la última hora"}
              </h3>
              {beforeWeek20 ? (
                <p className="mt-1 text-meta text-ink">
                  {isPapa
                    ? `Registraron ${recentCount} contracciones o cólicos en la última hora y ${her} está en la semana ${week}.`
                    : `Registraste ${recentCount} contracciones o cólicos en la última hora y estás en la semana ${week}.`}{" "}
                  <strong className="font-bold">{isPapa ? "Si no localizan a su obstetra, llama a emergencias." : "Si no localizas a tu obstetra, llama a emergencias."}</strong>{" "}
                  {isPapa ? "No esperen a que se detengan." : "No esperes a que se detengan."}
                </p>
              ) : weekKnown ? (
                <p className="mt-1 text-meta text-ink">
                  {isPapa
                    ? `Registraron ${recentCount} contracciones en la última hora y ${her} está en la semana ${week}.`
                    : `Registraste ${recentCount} contracciones en la última hora y estás en la semana ${week}.`}{" "}
                  <strong className="font-bold">{isPapa ? "Llama ya a su obstetra o a emergencias." : "Llama ya a tu obstetra o a emergencias."}</strong>{" "}
                  {isPapa ? "No esperen a que se detengan." : "No esperes a que se detengan."}
                </p>
              ) : (
                <p className="mt-1 text-meta text-ink">
                  {isPapa ? `Registraron ${recentCount} contracciones en la última hora.` : `Registraste ${recentCount} contracciones en la última hora.`}{" "}
                  <strong className="font-bold">
                    {isPapa ? `Si ${her} está antes de la semana 37, llama ya a su obstetra o a emergencias:` : "Si estás antes de la semana 37, llama ya a tu obstetra o a emergencias:"}
                  </strong>{" "}
                  puede ser parto pretérmino. {isPapa ? "Indiquen la semana en Ajustes para que el aviso sea exacto." : "Indica tu semana en Ajustes para que el aviso sea exacto."}
                </p>
              )}
            </div>
          </div>
          <CallActions context="pretermino" className="mt-4" />
        </section>
      )}

      {/* Alerta: posible trabajo de parto activo (regla 5-1-1, semana 37 o más) */}
      {activeLabor && (
        <section aria-labelledby={`${alertId}-511`} className="rounded-2xl bg-terracotta-wash p-4">
          <div role="alert" aria-live="assertive" className="flex gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-terracotta-ink text-on-accent">
              <AlertTriangle size={22} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 id={`${alertId}-511`} className="text-body font-bold text-terracotta-ink">
                Posible trabajo de parto activo
              </h3>
              <p className="mt-1 text-meta text-ink">
                En la última hora {isPapa ? "sus" : "tus"} contracciones llegaron cada {formatTime(avgInterval)} en promedio y duraron unos {formatTime(avgDuration)}.{" "}
                <strong className="font-bold">{isPapa ? "Es momento de llamar a su obstetra o ir al hospital." : "Es momento de llamar a tu obstetra o ir al hospital."}</strong>
              </p>
            </div>
          </div>
          <CallActions context="contracciones" className="mt-4" />
        </section>
      )}

      {/* Promedios de la última hora: dos cifras entre filetes, sin tarjetas */}
      <dl className="grid grid-cols-2 divide-x divide-line border-y border-line">
        <div className="py-3 pe-3 text-center">
          <dt className="text-micro font-bold text-ink-muted">Duración media</dt>
          <dd className="font-display text-display tabular-nums text-ink">{recentCount > 0 ? formatTime(avgDuration) : "—"}</dd>
          <dd className="text-micro font-medium text-ink-subtle">última hora</dd>
        </div>
        <div className="py-3 ps-3 text-center">
          <dt className="text-micro font-bold text-ink-muted">Frecuencia media</dt>
          <dd className="font-display text-display tabular-nums text-ink">{avgInterval ? formatTime(avgInterval) : "—"}</dd>
          <dd className="text-micro font-medium text-ink-subtle">última hora</dd>
        </div>
      </dl>

      {/* Botón principal del cronómetro (ancho completo, ergonomía de la fase 1). Sage como el de Patadas:
          la terracota es de la alarma y de Emergencias, que no deben competir con el contador. */}
      <button
        type="button"
        onClick={toggleRecording}
        className={`flex w-full flex-col items-center justify-center gap-2 rounded-3xl py-7 text-on-accent shadow-tool transition-[background-color,transform] duration-300 active:scale-95 motion-reduce:active:scale-100 ${sosFocusRing} ${
          isRecording
            ? "bg-sage-ink-hover ring-4 ring-sage/40"
            : "bg-sage-ink hover:bg-sage-ink-hover"
        }`}
        aria-label={isRecording ? "Detener registro de contracción" : "Iniciar registro de contracción"}
      >
        <span className="flex items-center gap-2">
          {isRecording ? <Square size={30} aria-hidden="true" /> : <Play size={30} aria-hidden="true" />}
          <span className="text-title font-extrabold tabular-nums">
            {isRecording ? formatTime(currentDuration) : "Iniciar contracción"}
          </span>
        </span>
        <span className="text-micro font-medium">
          {isRecording
            ? isPapa ? `Toca cuando ${her} te diga que terminó` : <>Toca<span className="hidden pointer-fine:inline"> o presiona Espacio</span> al terminar</>
            : isPapa ? `Toca cuando ${her} te diga que empieza` : <>Toca<span className="hidden pointer-fine:inline"> o presiona Espacio</span> al sentir que inicia</>}
        </span>
      </button>

      {/* La regla que aplica y las llamadas, siempre a un toque (las alertas traen las suyas) */}
      {!showPretermAlert && !activeLabor && (
        <QuickCallBlock context="contracciones">
          <div className="flex gap-3">
            <Info size={20} className="mt-0.5 shrink-0 text-terracotta-ink" aria-hidden="true" />
            {preterm ? (
              <p className="text-meta text-ink-muted">
                {isPapa ? `${Her} está en la semana ${week}.` : `Estás en la semana ${week}.`}{" "}
                {beforeWeek20 ? (
                  <><strong className="font-bold text-ink">Contracciones o cólicos regulares (4 o más en 1 hora)</strong>, presión en la pelvis o dolor lumbar que va y viene son motivo para llamar ya.</>
                ) : (
                  <>Antes de la semana 37, <strong className="font-bold text-ink">4 o más contracciones en 1 hora</strong>, presión en la pelvis o dolor lumbar que va y viene son motivo para llamar ya.</>
                )}
                {recentCount > 0 && ` En la última hora ${isPapa ? "llevan" : "llevas"} ${recentCount} ${recentCount === 1 ? "contracción" : "contracciones"}.`}
              </p>
            ) : !weekKnown ? (
              <p className="text-meta text-ink-muted">
                {isPapa ? "No tenemos confirmada la semana" : "No tenemos confirmada tu semana"}, así que vigilamos las dos reglas. <strong className="font-bold text-ink">Antes de la semana 37:</strong> 4 o más contracciones en 1 hora son motivo para llamar ya. <strong className="font-bold text-ink">Desde la semana 37:</strong> cada 5 minutos o menos, de 1 minuto, durante 1 hora (5-1-1).
                {recentCount > 0 && ` En la última hora ${isPapa ? "llevan" : "llevas"} ${recentCount} ${recentCount === 1 ? "contracción" : "contracciones"}.`}
              </p>
            ) : (
              <p className="text-meta text-ink-muted">
                {isPapa ? (
                  <><strong className="font-bold text-ink">Si se rompe la fuente, {her} tiene sangrado o el bebé se mueve menos,</strong> no esperen a la regla 5-1-1 (contracciones cada 5 minutos, de 1 minuto, durante 1 hora): llama.</>
                ) : (
                  <><strong className="font-bold text-ink">Si se rompe la fuente, tienes sangrado o el bebé se mueve menos,</strong> no esperes a la regla 5-1-1 (contracciones cada 5 minutos, de 1 minuto, durante 1 hora): llama.</>
                )}
              </p>
            )}
          </div>
        </QuickCallBlock>
      )}

      {pacer}

      {/* DESCANSO Y RESPIRACIÓN ENTRE CONTRACCIONES (una caja en lavado sage, quieta) */}
      {!isRecording && history.length > 0 && (
        <div className="rounded-2xl bg-sage-wash p-5">
          <div className="flex items-center justify-between gap-3 border-b border-sage/30 pb-3">
            <h3 className="font-display text-body font-bold text-ink">Descanso entre contracciones</h3>
            <span className="text-meta font-bold tabular-nums text-sage-ink">
              Descanso: {formatTime(restSeconds)}
            </span>
          </div>

          <div className="flex flex-col items-center py-4 text-center">
            {/* En el modo parto la respiración guiada va justo arriba: aquí no se repite. */}
            {!pacer && (
              <>
                <span className="grid h-16 w-16 place-items-center rounded-full border-2 border-sage-ink/40 text-sage-ink" aria-hidden="true">
                  <Wind size={28} strokeWidth={1.75} />
                </span>
                <p className="mt-3 text-body font-bold text-ink">
                  {isPapa ? "Respiren juntos: inhalen lento en 4 s… exhalen suave en 6 s" : "Inhala lento en 4 s… exhala suave en 6 s"}
                </p>
              </>
            )}
            <p className="mt-0.5 max-w-xs text-meta text-ink-muted">
              {isPapa ? `Recuérdale a ${her} soltar la mandíbula y los hombros: la ayuda a relajarse entre contracciones.` : "Suelta la mandíbula y los hombros: ayuda a relajarte entre contracciones."}
            </p>
          </div>

          {/* Guía rápida para el acompañante */}
          <div className="border-t border-sage/30 pt-4">
            <p className="flex items-center gap-1.5 text-meta font-bold text-sage-ink">
              <HeartHandshake size={15} className="shrink-0" aria-hidden="true" />
              <span>{isPapa ? "Tú, entre contracciones:" : "Para tu acompañante:"}</span>
            </p>
            <ul className="mt-1.5 list-disc space-y-1 ps-5 text-meta text-ink-muted marker:text-sage-ink">
              <li>Ofrece un sorbo pequeño de agua fresca o bálsamo labial.</li>
              <li>Aplica contrapresión firme con el talón de la mano en el sacro (espalda baja).</li>
              <li>Recuérdale con voz serena: “Respira profundo, lo estás haciendo genial.”</li>
            </ul>
          </div>
        </div>
      )}

      {after}

      {/* Antes del parto (sin historial), la guía va aquí, para repasarla; con contracciones registradas
          baja tras el historial: entonces importa el patrón, y la caja de descanso ya trae lo del momento. */}
      {history.length === 0 && companionGuide}

      {/* Dónde vive el historial y avisos de guardado */}
      <div className="flex flex-col gap-2">
        <SyncBadge lastSyncedAt={shared.meta?.updatedAt ?? null} waiting={!shared.loaded} />
        <RetryNotice state={retryState} onDismiss={clearRetry} />
        <UnsentNotice count={shared.unsentIds.size} onRetry={shared.retryUnsent} one="contracción" many="contracciones" />
        {shared.loadError && <LoadErrorNotice what="el historial compartido" onRetry={shared.retryLoad} />}
      </div>

      {/* Historial o estado inicial */}
      {shared.loadError ? null : !shared.loaded && history.length === 0 ? (
        <SharedLoading what="el historial compartido" />
      ) : history.length === 0 ? (
        <div className="py-4 text-center">
          <Timer size={28} strokeWidth={1.75} className="mx-auto text-sage-ink" aria-hidden="true" />
          <h3 className="mt-2 font-display text-body font-bold text-ink">Sin contracciones registradas</h3>
          <p className="mx-auto mt-1 max-w-xs text-meta text-ink-muted">
            {isPapa
              ? preterm || !weekKnown
                ? `Cuando ${her} sienta que su vientre se endurece, toca el botón grande al empezar y otra vez al terminar. Les avisamos si registran 4 o más contracciones en 1 hora (antes de la semana 37) o si se cumple la regla 5-1-1.`
                : `Cuando ${her} sienta que su vientre se endurece, toca el botón grande al empezar y otra vez al terminar. Medimos la última hora y les avisamos cuando se cumpla la regla 5-1-1: cada 5 minutos o menos, de 1 minuto o más, durante 1 hora.`
              : preterm || !weekKnown
                ? "Cuando sientas que tu vientre se endurece, toca el botón grande al empezar y otra vez al terminar. Te avisamos si registras 4 o más contracciones en 1 hora (antes de la semana 37) o si se cumple la regla 5-1-1."
                : "Cuando sientas que tu vientre se endurece, toca el botón grande al empezar y otra vez al terminar. Medimos la última hora y te avisamos cuando se cumpla la regla 5-1-1: cada 5 minutos o menos, de 1 minuto o más, durante 1 hora."}
          </p>
          {!preterm && (
            <p className="mx-auto mt-2 max-w-xs text-meta text-ink-muted">
              Las contracciones de práctica (Braxton Hicks) suelen ser irregulares y se calman al descansar; las de trabajo de parto se vuelven regulares, más largas y más seguidas.
            </p>
          )}
        </div>
      ) : (
        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 id={`${alertId}-historial`} className={blockTitle}>
              Historial <span className="font-sans text-meta font-bold tabular-nums text-ink-subtle">({history.length})</span>
            </h3>
            <SectionAction onClick={clearHistory}>Borrar historial</SectionAction>
          </div>

          {/* Tabla con semántica ARIA: el lector anuncia la columna (Hora, Duración…) de cada dato. Plana, entre filetes. */}
          <div role="table" aria-labelledby={`${alertId}-historial`} className="mx-[calc(var(--gutter)*-1)] border-y border-line">
            <div role="rowgroup">
              <div role="row" className={`grid grid-cols-4 items-center border-b border-line py-2 text-center text-micro font-bold text-ink-subtle ${bleedRow}`}>
                <div role="columnheader">Hora</div>
                <div role="columnheader">Duración</div>
                <div role="columnheader">Frecuencia</div>
                <div role="columnheader">Eliminar</div>
              </div>
            </div>
            <div role="rowgroup" className="divide-y divide-line text-center text-meta">
              {history.map((item) => (
                <div key={item.id} role="row" className={`grid grid-cols-4 items-center py-0.5 transition-colors hover:bg-surface-hover ${bleedRow}`}>
                  <div role="cell" className="flex items-center justify-center gap-1.5 font-medium tabular-nums text-ink-muted">
                    {shared.linked && <ItemAuthor item={item} members={me.members} />}
                    {new Date(item.start).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
                    {shared.unsentIds.has(String(item.id)) && (
                      <span role="img" aria-label="Sin enviar" title="Sin enviar a tu pareja" className="text-amber-ink">
                        <CloudOff size={12} aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <div role="cell" className="font-bold tabular-nums text-ink">
                    {formatTime(item.duration)}
                  </div>
                  <div role="cell" className="tabular-nums text-ink">
                    {item.interval ? formatTime(item.interval) : "—"}
                  </div>
                  <div role="cell">
                    <button
                      type="button"
                      onClick={() => deleteItem(item)}
                      aria-label={`Eliminar la contracción de las ${new Date(item.start).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}`}
                      className={`mx-auto ${iconButtonDanger}`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {history.length > 0 && companionGuide}
    </div>
  );
}

/**
 * «Modo parto» (crítica 2026-10-13: «¿qué pantalla existe solo para Luis el día del parto?»). La pantalla
 * del día del parto, para los dos y cada uno en su voz: el cronómetro con la regla que aplica y las llamadas
 * a un toque, la respiración guiada entre contracciones y la guía del acompañante, sin salir de aquí. A mano
 * desde la semana 36 (Guía y «Juntos»). Mientras está abierta, la pantalla se queda encendida.
 */
function ModoParto({
  showToast,
  profile,
  onOpenTool,
  active,
}: {
  showToast: ShowToast;
  profile?: UserProfile;
  onOpenTool?: (tool: ToolId) => void;
  /** La pestaña está a la vista: si se pasa a otra, la pantalla vuelve a apagarse sola. */
  active: boolean;
}) {
  const me = useMe();
  const { isPapa } = companionVoice(me);
  const wake = useWakeLock(active);
  const bagId = React.useId();
  // «Revisar la maleta» de la guía del acompañante: aquí la maleta está en la misma pantalla (salir apagaría la
  // pantalla y pararía la respiración); a otra herramienta, como siempre.
  const openTool = (tool: ToolId) => {
    if (tool !== "maleta") return onOpenTool?.(tool);
    const el = document.getElementById(bagId);
    el?.scrollIntoView({ block: "start" });
    el?.focus({ preventScroll: true });
  };
  return (
    <>
      <ContadorContracciones
        showToast={showToast}
        profile={profile}
        onOpenTool={openTool}
        pacer={<BreathingPacer together={isPapa} />}
        after={
          <div id={bagId} tabIndex={-1} className="scroll-mt-4 outline-none">
            <TuMaleta profile={profile} isPapa={isPapa} />
          </div>
        }
      />
      {/* Al final, no arriba: si apareciera sobre el cronómetro lo empujaría al volver de una llamada. Solo si el
          teléfono lo concedió (nunca se afirma lo que no pasa). */}
      {wake === "on" && (
        <p className="mx-auto mt-6 flex w-full max-w-lg items-center gap-2 text-micro font-medium text-ink-subtle">
          <Sun size={14} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
          La pantalla se queda encendida mientras estés en esta pantalla.
        </p>
      )}
    </>
  );
}


// --- NOMBRES: votos por persona (subcolección baby_names) ---

type NameGender = NonNullable<BabyName["gender"]>;
type NameFilter = "todos" | NameGender;
type NameVote = "like" | "nope";

const NAME_FILTERS: { id: NameFilter; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "nina", label: "Niña" },
  { id: "nino", label: "Niño" },
  { id: "unisex", label: "Unisex" },
];
const GENDER_LABEL: Record<NameGender, string> = { nina: "Niña", nino: "Niño", unisex: "Unisex" };
/** Lo que entiende /api/names. */
const API_GENDER: Record<NameFilter, string> = { todos: "todos", nina: "niña", nino: "niño", unisex: "neutro" };

/** Nombre en este teléfono (modo sin vínculo): solo MI voto. */
type LocalName = {
  id: string;
  name: string;
  gender?: NameGender;
  origin?: string;
  meaning?: string;
  source?: BabyName["source"];
  vote?: NameVote;
  createdAt: number;
};

const LOCAL_NAMES_KEY = "pandajr_baby_names_v2";
const LEGACY_LOCAL_NAMES_KEY = "pandajr_baby_names";
/** Mi voto optimista mientras Firestore lo confirma (se retira con el siguiente snapshot). */
type VoteOverlay = { vote: NameVote | null; confirmed: boolean };
const EMPTY_VOTES: Record<string, VoteOverlay> = {};

function toGender(g: unknown): NameGender | undefined {
  if (typeof g !== "string") return undefined;
  const k = babyNameKey(g);
  if (k === "nina" || k === "f" || k === "femenino") return "nina";
  if (k === "nino" || k === "m" || k === "masculino") return "nino";
  if (k === "unisex" || k === "neutro") return "unisex";
  return undefined;
}

function sanitizeLocalNames(raw: unknown[]): LocalName[] {
  const seen = new Set<string>();
  const out: LocalName[] = [];
  raw.forEach((r, index) => {
    if (!isRecord(r)) return;
    const name = cleanStr(r.name ?? r.text, 60);
    const key = babyNameKey(name);
    if (!name || !key || seen.has(key)) return;
    seen.add(key);
    const source = r.source === "user" || r.source === "ai" || r.source === "suggestion" ? r.source : undefined;
    out.push({
      id: typeof r.id === "string" && r.id ? r.id : `local-${key}`,
      name,
      gender: toGender(r.gender),
      origin: cleanStr(r.origin) || undefined,
      meaning: cleanStr(r.meaning, 400) || undefined,
      source,
      vote: r.vote === "like" || r.vote === "nope" ? r.vote : undefined,
      createdAt: finiteNum(r.createdAt) ?? index,
    });
  });
  return out;
}

/**
 * Nombres de este teléfono. La primera vez convierte el formato antiguo: quita los 6 nombres
 * de ejemplo (traían "votos de la pareja" inventados) y conserva el `status` como voto propio,
 * porque sin vínculo solo votaba quien usa este teléfono.
 */
function loadLocalNames(): LocalName[] {
  const v2 = readStored<unknown>(LOCAL_NAMES_KEY);
  if (Array.isArray(v2)) return sanitizeLocalNames(v2);
  const legacy = readStored<unknown>(LEGACY_LOCAL_NAMES_KEY);
  if (!Array.isArray(legacy)) return [];
  return sanitizeLocalNames(
    legacy
      .filter((item) => isRecord(item) && !isLegacySeedNameItem(item))
      .map((item) => {
        const r = item as Record<string, unknown>;
        return {
          ...r,
          id: undefined,
          source: "ai",
          vote: r.status === "liked" ? "like" : r.status === "disliked" ? "nope" : undefined,
        };
      })
  );
}

/** Migración única por embarazo del formato antiguo compartido (sin semillas y sin votos). */
function migrateNamesOnce(pid: string) {
  const flag = `pandajr_mig_babynames_${pid}`;
  if (readStored(flag)) return;
  migrateLegacyBabyNames(pid, LEGACY_SEED_NAMES).then(
    () => writeStored(flag, true),
    () => {
      // Sin conexión o sin permisos: se intentará la próxima vez que se abra Nombres.
    }
  );
}

/**
 * Traspaso único al vincular: los nombres que había solo en este teléfono pasan al embarazo
 * compartido con MI voto (nunca votos de la pareja). addBabyName usa id estable por nombre:
 * si ya existe no duplica ni borra votos. Idempotente.
 */
function mergeLocalNamesOnce(pid: string, uid: string, myName?: string) {
  const flag = localToSharedFlag("names", pid);
  if (readStored(flag)) return;
  if (!readStored(linkedFromLocalKey(pid))) {
    writeStored(flag, true);
    return;
  }
  const local = loadLocalNames();
  if (!local.length) {
    writeStored(flag, true);
    return;
  }
  Promise.all(
    local.map(async (n) => {
      const id = await addBabyName(pid, {
        name: n.name,
        gender: n.gender,
        origin: n.origin,
        meaning: n.meaning,
        source: n.source ?? "user",
        addedBy: uid,
        addedByName: myName?.trim() || undefined,
      });
      if (n.vote) await voteBabyName(pid, id, uid, n.vote);
    })
  ).then(
    () => writeStored(flag, true),
    () => {
      // Se intentará la próxima vez que se abra Nombres (idempotente).
    }
  );
}

type NameCard = {
  id: string;
  name: string;
  gender?: NameGender;
  origin?: string;
  meaning?: string;
  source?: BabyName["source"];
  addedByName?: string;
  votes: Record<string, NameVote>;
  myVote?: NameVote;
};

function sourceLabel(card: NameCard): string {
  if (card.source === "ai") return "Sugerencia de PandaIA";
  if (card.source === "suggestion") return "De la lista de ideas de PandaJr";
  if (card.addedByName) return `Lo agregó ${card.addedByName}`;
  return "Agregado a mano";
}

/**
 * Los monogramas de quienes eligieron un nombre (en «¡Coincidieron!»). Si la coincidencia llega con la lista
 * ya a la vista, se juntan con el mismo abrazo que el aviso (src/lib/motion.ts › playEmbrace); las que ya
 * estaban al abrir Nombres no se mueven (`readyAt`: cuándo llegó el primer dato de la lista).
 */
function MatchChips({ likers, readyAt }: { likers: Member[]; readyAt: React.RefObject<number> }) {
  const firstRef = useRef<HTMLSpanElement>(null);
  const secondRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!readyAt.current || performance.now() - readyAt.current < 400) return;
    const running = playEmbrace(firstRef.current, secondRef.current, { distance: 6 });
    return () => running.forEach((a) => a.cancel());
  }, [readyAt]);
  return (
    <span className="flex -space-x-1">
      {likers.map((liker, i) => (
        <span key={liker.uid} ref={i === 0 ? firstRef : i === 1 ? secondRef : undefined} className="flex">
          <AuthorChip name={liker.name} role={liker.role} title={`A ${liker.name ?? "esta persona"} le gusta`} />
        </span>
      ))}
    </span>
  );
}

export function VotadorNombres({ showToast }: { showToast: ShowToast }) {
  const me = useMe();
  const { pid, myUid, members } = me;
  const linked = !!pid;
  const online = useOnline();
  const baseId = React.useId();
  const { retryState, fail, clearRetry } = useRetry();

  // Sin vínculo: localStorage con solo mis votos.
  const [localNames, setLocalNames] = useState<LocalName[]>(loadLocalNames);
  const localRef = useRef(localNames);
  const commitLocal = (next: LocalName[]) => {
    localRef.current = next;
    setLocalNames(next);
    writeStored(LOCAL_NAMES_KEY, next);
  };

  // Con vínculo: subcolección compartida; mis votos optimistas encima mientras se confirman.
  const [remote, setRemote] = useState<{ pid: string; names: BabyName[] } | null>(null);
  const [errorPid, setErrorPid] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [overlay, setOverlay] = useState<{ pid: string; votes: Record<string, VoteOverlay> }>({ pid: "", votes: {} });

  useEffect(() => {
    if (!pid) return;
    let migrationChecked = false;
    return listenToBabyNamesV2(
      pid,
      (names) => {
        setRemote({ pid, names });
        setErrorPid(null);
        // Los votos ya confirmados vienen incluidos en este snapshot.
        setOverlay((o) => {
          if (o.pid !== pid) return o;
          const pending = Object.entries(o.votes).filter(([, v]) => !v.confirmed);
          return pending.length === Object.keys(o.votes).length ? o : { pid, votes: Object.fromEntries(pending) };
        });
        // Una sola vez por embarazo, tras el primer snapshot (nunca como reacción a los siguientes).
        if (!migrationChecked) {
          migrationChecked = true;
          migrateNamesOnce(pid);
        }
      },
      () => setErrorPid(pid)
    );
  }, [pid, attempt]);

  const [filter, setFilter] = useState<NameFilter>("todos");
  const [lastVote, setLastVote] = useState<{ id: string; name: string; prev?: NameVote } | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState<string[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [roundState, setRoundState] = useState<{ active: boolean; done: number; matched: string[] }>({
    active: false,
    done: 0,
    matched: [],
  });

  const current = linked && remote?.pid === pid ? remote : null;
  const overlayVotes = overlay.pid === pid ? overlay.votes : EMPTY_VOTES;

  // Traspaso único de los nombres "Solo en este teléfono" al vincular: después del primer snapshot
  // y con el uid ya conocido (para firmar mi voto). La bandera evita que se repita.
  const namesReady = !!current;
  const myNameRef = useRef(me.name);
  useEffect(() => {
    myNameRef.current = me.name;
  });
  useEffect(() => {
    if (!pid || !myUid || !namesReady) return;
    mergeLocalNamesOnce(pid, myUid, myNameRef.current);
  }, [pid, myUid, namesReady]);
  const loaded = !linked || (!!current && !!myUid);
  const loadError = linked && errorPid === pid && !current;

  const cards: NameCard[] = useMemo(() => {
    if (!linked) {
      return localNames.map((n) => ({ ...n, votes: {}, myVote: n.vote }));
    }
    if (!current) return [];
    return current.names.map((n) => {
      const votes = { ...n.votes };
      if (myUid && n.id in overlayVotes) {
        const v = overlayVotes[n.id].vote;
        if (v) votes[myUid] = v;
        else delete votes[myUid];
      }
      return {
        id: n.id,
        name: n.name,
        gender: n.gender,
        origin: n.origin,
        meaning: n.meaning,
        source: n.source,
        addedByName: n.addedByName,
        votes,
        myVote: myUid ? votes[myUid] : undefined,
      };
    });
  }, [linked, localNames, current, myUid, overlayVotes]);

  const memberUids = useMemo(() => members.map((m) => m.uid), [members]);
  const others = members.filter((m) => m.uid !== myUid);
  const partnerMember = others.length > 0 ? others[others.length - 1] : undefined;
  const partnerName = partnerMember?.name || (partnerMember ? (partnerMember.role === "mama" ? "mamá" : "papá") : undefined);
  const PartnerName = partnerName ? partnerName.charAt(0).toLocaleUpperCase("es") + partnerName.slice(1) : "Tu pareja";
  const canMatch = linked && !!myUid && memberUids.length >= 2 && !!partnerMember;

  // Con roles: hace falta el "me gusta" de la mamá y el del copiloto (dos uids de la misma persona no bastan).
  const matches = canMatch ? cards.filter((c) => isMatch(c, members)) : [];
  const matchIds = new Set(matches.map((m) => m.id));
  const favorites = cards.filter((c) => c.myVote === "like" && !matchIds.has(c.id));
  const discarded = cards.filter((c) => c.myVote === "nope");
  const pending = cards.filter((c) => !c.myVote && (filter === "todos" || c.gender === filter));
  // Los filtros solo tienen sentido si queda algún nombre por votar (R2 · paso 5: no sobre una lista vacía).
  const showFilters = loaded && !loadError && cards.some((c) => !c.myVote);
  const card = pending[0];

  const setVote = (target: { id: string; name: string }, vote: NameVote | null) => {
    if (!linked) {
      commitLocal(localRef.current.map((n) => (n.id === target.id ? { ...n, vote: vote ?? undefined } : n)));
      return;
    }
    if (!pid || !myUid) return;
    const votePid = pid;
    const entry: VoteOverlay = { vote, confirmed: false };
    setOverlay((o) => ({ pid: votePid, votes: { ...(o.pid === votePid ? o.votes : {}), [target.id]: entry } }));
    const isMine = (o: { pid: string; votes: Record<string, VoteOverlay> }) => o.pid === votePid && o.votes[target.id] === entry;
    voteBabyName(votePid, target.id, myUid, vote).then(
      () => setOverlay((o) => (isMine(o) ? { pid: votePid, votes: { ...o.votes, [target.id]: { vote, confirmed: true } } } : o)),
      () => {
        setOverlay((o) => (isMine(o) ? { pid: votePid, votes: omitKey(o.votes, target.id) } : o));
        fail(`No se guardó tu voto por ${target.name}.`, () => setVote(target, vote));
      }
    );
  };

  const vote = (target: NameCard, v: NameVote) => {
    const becameMatch =
      v === "like" &&
      canMatch &&
      !!myUid &&
      !isMatch(target, members) &&
      isMatch({ votes: { ...target.votes, [myUid]: "like" } }, members);
    setLastVote({ id: target.id, name: target.name, prev: target.myVote });
    setVote(target, v);
    setRoundState((r) =>
      r.active && r.done < 3
        ? { active: true, done: r.done + 1, matched: becameMatch ? [...r.matched, target.name] : r.matched }
        : r
    );
    // Aviso solo cuando MI «me gusta» convierte el nombre en coincidencia (no lo era antes).
    if (becameMatch) {
      notifyPartner(me, "match", `también eligió «${target.name}»: ¡coinciden!`);
      // La lista de coincidencias suele quedar fuera de la vista bajo la tarjeta: el momento se dice aquí.
      showToast(`¡Coinciden! A ti y a ${partnerName ?? "tu pareja"} les gusta «${target.name}».`);
    }
  };

  const unlike = (target: NameCard) => {
    const prev = target.myVote ?? "like";
    setLastVote({ id: target.id, name: target.name, prev });
    setVote(target, null);
    showToast(`Quitaste «${target.name}» de tus favoritos`, () => setVote(target, prev));
  };

  const undoLastVote = () => {
    if (!lastVote) return;
    const undoneName = lastVote.name;
    setVote(lastVote, lastVote.prev ?? null);
    setLastVote(null);
    setRoundState((r) =>
      r.active && r.done > 0
        ? { active: true, done: r.done - 1, matched: r.matched.filter((m) => m !== undoneName) }
        : r
    );
  };

  /** Solo quita MIS "no": los votos de la pareja no se tocan. */
  const revoteDiscarded = () => {
    const targets = discarded.map((c) => ({ id: c.id, name: c.name }));
    if (targets.length === 0) return;
    targets.forEach((t) => setVote(t, null));
    setLastVote(null);
    showToast(
      targets.length === 1 ? "Volvió 1 nombre que habías descartado" : `Volvieron ${targets.length} nombres que habías descartado`,
      () => targets.forEach((t) => setVote(t, "nope"))
    );
  };

  const submitName = (name: string) => {
    if (!linked || !pid) {
      commitLocal([...localRef.current, { id: newId(), name, source: "user", createdAt: nowMs() }]);
      return;
    }
    const namePid = pid;
    const data = { name, source: "user" as const, addedBy: myUid ?? undefined, addedByName: me.name?.trim() || undefined };
    function send() {
      setAdding((a) => [...a, name]);
      addBabyName(namePid, data)
        .then(() => {
          notifyPartner(me, "name", `agregó «${name}» a Nombres`);
        })
        .catch(() => fail(`No se pudo agregar ${name}.`, send))
        .finally(() => setAdding((a) => a.filter((x) => x !== name)));
    }
    send();
  };

  const addName = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draft.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!name) return;
    const key = babyNameKey(name);
    setDraft("");
    if (cards.some((c) => babyNameKey(c.name) === key) || adding.some((a) => babyNameKey(a) === key)) {
      showToast(`${name} ya está en la lista`);
      return;
    }
    submitName(name);
  };

  const requestMoreNames = async (requestedCount = 6): Promise<number> => {
    if (isLoadingMore) return 0;
    setIsLoadingMore(true);
    clearRetry();
    try {
      const res = await fetch("/api/names", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gender: API_GENDER[filter], existingNames: cards.map((c) => c.name), count: requestedCount }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: unknown = await res.json();
      const incoming = isRecord(data) ? asArray(data.names) : [];
      const source: BabyName["source"] = isRecord(data) && data.source === "gemini" ? "ai" : "suggestion";
      const seen = new Set(cards.map((c) => babyNameKey(c.name)));
      const fresh: Omit<LocalName, "id" | "createdAt">[] = [];
      for (const item of incoming) {
        if (!isRecord(item)) continue;
        const name = cleanStr(item.text ?? item.name, 60);
        const key = babyNameKey(name);
        if (!name || !key || seen.has(key)) continue;
        seen.add(key);
        fresh.push({ name, gender: toGender(item.gender), origin: cleanStr(item.origin) || undefined, meaning: cleanStr(item.meaning, 400) || undefined, source });
      }
      if (fresh.length === 0) {
        showToast("No encontramos nombres nuevos para este filtro. Prueba con otro.");
        return 0;
      }
      if (!linked || !pid) {
        const now = nowMs();
        commitLocal([...localRef.current, ...fresh.map((f, i) => ({ ...f, id: newId(), createdAt: now + i }))]);
      } else {
        const results = await Promise.allSettled(
          fresh.map((f) => addBabyName(pid, { ...f, addedBy: myUid ?? undefined, addedByName: me.name?.trim() || undefined }))
        );
        const failed = results.filter((r) => r.status === "rejected").length;
        if (failed === fresh.length) throw new Error("add failed");
        if (failed > 0) {
          showToast(`No se pudieron agregar ${failed} de los nombres sugeridos. Vuelve a pedir ideas en un momento.`);
          return fresh.length - failed;
        }
      }
      const n = fresh.length;
      showToast(
        source === "ai"
          ? `PandaIA sugirió ${n} ${n === 1 ? "nombre nuevo" : "nombres nuevos"}`
          : `Agregamos ${n} ${n === 1 ? "idea" : "ideas"} de nuestra lista`
      );
      return n;
    } catch {
      showToast("No pudimos traer más nombres. Revisa tu conexión e inténtalo de nuevo.");
      return 0;
    } finally {
      setIsLoadingMore(false);
    }
  };

  const startQuickRoundWithIdeas = async () => {
    const added = await requestMoreNames(3);
    if (added > 0) {
      setRoundState({ active: true, done: 0, matched: [] });
    }
  };

  // Deslizar: derecha = me gusta, izquierda = no.
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);
  // El voto se ve: la tarjeta sale hacia su lado (me gusta a la derecha, no a la izquierda) y el nombre
  // siguiente se asienta en su sitio. El voto se guarda al terminar la salida (220 ms); mientras, otro toque
  // no vota dos veces. La tarjeta es el mismo elemento (el foco se queda en el botón). Sin animación
  // (movimiento reducido), se vota al instante.
  const cardRef = useRef<HTMLElement>(null);
  const throwRef = useRef<Animation | null>(null);
  const settleRef = useRef(false);
  const throwCard = (target: NameCard, v: NameVote, fromX = 0) => {
    const el = cardRef.current;
    if (throwRef.current) return;
    if (!canAnimate(el)) {
      vote(target, v);
      return;
    }
    const side = v === "like" ? 1 : -1;
    const out = el.animate(
      [
        { transform: `translateX(${fromX}px) rotate(${fromX * 0.05}deg)`, opacity: 1 },
        { transform: `translateX(${side * (el.offsetWidth + 48)}px) rotate(${side * 12}deg)`, opacity: 0 },
      ],
      { duration: 220, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" }
    );
    throwRef.current = out;
    out.onfinish = () => {
      settleRef.current = true;
      vote(target, v);
    };
  };
  // Tras el render del voto: la tarjeta vuelve a su sitio, ya con el nombre siguiente, y se asienta.
  useLayoutEffect(() => {
    if (!settleRef.current) return;
    settleRef.current = false;
    throwRef.current?.cancel();
    throwRef.current = null;
    const el = cardRef.current;
    if (canAnimate(el)) el.animate([{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: EASE_OUT_EXPO });
  });

  const onTouchEnd = () => {
    const offset = swipeOffset;
    setTouchStart(null);
    setSwipeOffset(0);
    if (card && offset > 80) throwCard(card, "like", offset);
    else if (card && offset < -80) throwCard(card, "nope", offset);
    else if (offset !== 0 && canAnimate(cardRef.current)) {
      // No llegó a votar: vuelve al centro.
      cardRef.current.animate([{ transform: `translateX(${offset}px) rotate(${offset * 0.05}deg)` }, { transform: "none" }], {
        duration: 300,
        easing: EASE_OUT_EXPO,
      });
    }
  };

  // Coincidencias que llegan con la lista ya a la vista (mi voto o el de la pareja): sus monogramas se
  // juntan. Las que había al abrir Nombres no se mueven.
  const matchesReadyAt = useRef(0);
  useEffect(() => {
    if (loaded && !matchesReadyAt.current) matchesReadyAt.current = performance.now();
  }, [loaded]);

  const likersOf = (c: NameCard) => members.filter((m) => c.votes[m.uid] === "like");

  const intro = !linked
    ? "Vota los nombres que te gusten. Invita a tu pareja para votar por separado y ver en qué coinciden."
    : partnerMember
      ? `Voten por separado. Cuando a ti y a ${partnerName} les guste el mismo nombre, aparece en Coincidieron.`
      : "Vota los nombres que te gusten. Cuando tu pareja se una, verán en qué coinciden.";

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-6 pb-12">
      <div className="space-y-1">
        <h3 className={screenTitle}>Nombres del bebé</h3>
        <p className="text-meta text-ink-muted">{intro}</p>
        <SyncBadge />
      </div>

      <RetryNotice state={retryState} onDismiss={clearRetry} />
      {loadError && <LoadErrorNotice what="los nombres compartidos" onRetry={() => setAttempt((a) => a + 1)} />}

      {(showFilters || lastVote) && (
      <div className="flex items-center justify-between gap-2">
        {showFilters && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto py-1" role="group" aria-label="Filtrar por género">
          {NAME_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`${chip(filter === f.id)} whitespace-nowrap`}
            >
              {f.label}
            </button>
          ))}
        </div>
        )}

        {lastVote && (
          <RowButton onClick={undoLastVote} aria-label={`Deshacer tu voto por ${lastVote.name}`} className="ms-auto shrink-0">
            <Undo2 size={15} aria-hidden="true" /> Deshacer
          </RowButton>
        )}
      </div>
      )}

      {loadError ? null : !loaded ? (
        <p role="status" className="py-10 text-center text-meta text-ink-muted">
          Cargando los nombres compartidos…
        </p>
      ) : roundState.active && (roundState.done >= 3 || (roundState.done > 0 && !card)) ? (
        <div className="flex w-full flex-col items-center border-y border-line py-8 text-center" role="status">
          <CheckCircle2 size={28} strokeWidth={1.75} className="text-sage-ink" aria-hidden="true" />
          <h4 className="mt-3 font-display text-subtitle text-ink tabular-nums">
            Ronda de {roundState.done} completada
          </h4>
          <p className="mt-1 max-w-xs text-meta text-ink-muted">
            {roundState.matched.length > 0
              ? `¡Coincidieron en ${roundState.matched.join(", ")}! Buen momento para celebrarlo o jugar otra tanda corta.`
              : pending.length > 0
                ? `Tres votos pensados con calma valen más que treinta con prisa. Quedan ${pending.length} para cuando quieras.`
                : "Completaste los últimos nombres pendientes de esta lista."}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {pending.length >= 3 ? (
              <button
                type="button"
                onClick={() => setRoundState({ active: true, done: 0, matched: [] })}
                className={btnSage}
              >
                Otra ronda de 3
              </button>
            ) : (
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={() => void startQuickRoundWithIdeas()}
                className={btnSage}
              >
                {isLoadingMore ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    Trayendo 3 ideas…
                  </>
                ) : (
                  <>
                    <Sparkles size={16} aria-hidden="true" />
                    Traer 3 ideas nuevas
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setRoundState({ active: false, done: 0, matched: [] })}
              className={btnOutline}
            >
              {pending.length > 0 ? "Seguir libremente" : "Listo por hoy"}
            </button>
          </div>
        </div>
      ) : card ? (
        <>
          {!roundState.active && pending.length > 3 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-y border-line py-2.5">
              <p className="text-meta text-ink-muted">¿Solo tienes un minuto hoy?</p>
              <button
                type="button"
                onClick={() => setRoundState({ active: true, done: 0, matched: [] })}
                className={chip(false)}
              >
                Ronda rápida de 3
              </button>
            </div>
          )}

          {/* La única caja de la pantalla: el nombre se toca y se desliza como una unidad. */}
          <article
            ref={cardRef}
            aria-labelledby={`${baseId}-nombre`}
            onTouchStart={(e) => setTouchStart(e.targetTouches[0].clientX)}
            onTouchMove={(e) => {
              if (touchStart !== null) setSwipeOffset(e.targetTouches[0].clientX - touchStart);
            }}
            onTouchEnd={onTouchEnd}
            // Sigue al dedo; la vuelta al centro y la salida del voto son Web Animations (throwCard, onTouchEnd).
            style={{ transform: touchStart !== null ? `translateX(${swipeOffset}px) rotate(${swipeOffset * 0.05}deg)` : undefined }}
            className="w-full touch-pan-y select-none rounded-3xl border border-line-strong bg-surface px-6 pb-6 pt-9 text-center shadow-tool"
          >
            {roundState.active && (
              <p className="mb-3 inline-flex items-center rounded-full bg-sage-wash px-3 py-1 text-micro font-bold tabular-nums text-sage-ink">
                Ronda rápida · {roundState.done + 1} de 3
              </p>
            )}
            <h4 id={`${baseId}-nombre`} className="break-words font-display text-[2.5rem] font-bold leading-[1.1] text-ink">
              {card.name}
            </h4>
            {(card.origin || card.gender) && (
              <p className="mt-2 text-meta font-bold text-sage-ink">
                {[card.origin, card.gender ? GENDER_LABEL[card.gender] : ""].filter(Boolean).join(" · ")}
              </p>
            )}
            {card.meaning && (
              <p className="mx-auto mt-3 max-w-xs font-display text-body text-ink-muted">“{card.meaning}”</p>
            )}
            <p className="mt-3 text-micro font-medium text-ink-subtle">{sourceLabel(card)}</p>

            <div className="mt-7 flex justify-center gap-6">
              <button
                type="button"
                onClick={() => throwCard(card, "nope")}
                aria-label={`No me gusta ${card.name}`}
                className={`grid h-16 w-16 place-items-center rounded-full border border-line-control bg-surface-raised text-ink-muted transition-[background-color,transform] hover:bg-surface-hover hover:text-ink active:scale-90 motion-reduce:active:scale-100 ${sosFocusRing}`}
              >
                <X size={28} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => throwCard(card, "like")}
                aria-label={`Me gusta ${card.name}`}
                className={`grid h-16 w-16 place-items-center rounded-full bg-terracotta-ink text-on-accent transition-[background-color,transform] hover:bg-terracotta-ink-hover active:scale-90 motion-reduce:active:scale-100 ${sosFocusRing}`}
              >
                <Heart size={28} fill="currentColor" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-5 text-micro font-medium tabular-nums text-ink-subtle">
              {pending.length === 1 ? "Es el último por votar" : `Quedan ${pending.length} por votar`}
              {filter !== "todos" && ` en ${NAME_FILTERS.find((f) => f.id === filter)?.label.toLowerCase()}`}
            </p>
            {roundState.active && (
              <button
                type="button"
                onClick={() => setRoundState({ active: false, done: 0, matched: [] })}
                className={`mt-1 inline-flex min-h-11 items-center rounded-lg px-2 text-micro font-bold text-ink-muted underline-offset-4 hover:text-ink hover:underline ${sosFocusRing}`}
              >
                Salir de la ronda rápida
              </button>
            )}
          </article>
        </>
      ) : (
        <div className="flex w-full flex-col items-center border-y border-line py-8 text-center">
          <Heart size={28} strokeWidth={1.75} className="text-sage-ink" aria-hidden="true" />
          <h4 className="mt-3 font-display text-subtitle text-ink">
            {cards.length === 0 ? "Aún no hay nombres en la lista" : "No quedan nombres por votar"}
          </h4>
          <p className="mt-1 max-w-xs text-meta text-ink-muted">
            {cards.length === 0
              ? "Escribe uno que te guste, inicia una ronda rápida de 3 o pide más ideas a PandaIA."
              : filter !== "todos"
                ? "Prueba con otro filtro, escribe un nombre o pide más ideas."
                : matches.length > 0
                  ? `Coinciden en ${matches.length} ${matches.length === 1 ? "nombre" : "nombres"}. Puedes iniciar una ronda rápida de 3.`
                  : "Escribe un nombre o juega una ronda rápida de 3 ideas nuevas."}
          </p>
          <button
            type="button"
            disabled={isLoadingMore}
            onClick={() => void startQuickRoundWithIdeas()}
            className={`mt-4 ${chip(false)}`}
          >
            {isLoadingMore ? (
              <>
                <LoaderCircle size={15} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                Trayendo 3 ideas…
              </>
            ) : (
              <>
                <Sparkles size={15} className="text-terracotta-ink" aria-hidden="true" />
                Ronda rápida: traer 3 ideas
              </>
            )}
          </button>
          {discarded.length > 0 && (
            <button
              type="button"
              onClick={revoteDiscarded}
              className={`mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-meta font-bold text-terracotta-ink underline-offset-4 hover:underline ${sosFocusRing}`}
            >
              <RotateCcw size={15} aria-hidden="true" />
              Volver a votar los que descartaste ({discarded.length})
            </button>
          )}
        </div>
      )}

      {/* Agregar nombres: a mano o con ideas de PandaIA */}
      <div className="space-y-3">
        <form onSubmit={addName} className="flex gap-2">
          <label htmlFor={`${baseId}-nuevo`} className="sr-only">Agregar un nombre</label>
          <input
            id={`${baseId}-nuevo`}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={60}
            placeholder="Escribe un nombre que te guste"
            autoComplete="off"
            className={`min-h-12 min-w-0 flex-1 rounded-2xl bg-surface-raised px-4 text-body text-ink ${fieldBorder} ${fieldFocus}`}
          />
          <button type="submit" disabled={!draft.trim()} className={`shrink-0 px-4! ${btnSage}`}>
            <Plus size={16} aria-hidden="true" /> Agregar
          </button>
        </form>
        {adding.length > 0 && (
          <p role="status" className="text-micro font-medium text-ink-subtle">
            {online ? `Agregando ${adding.join(", ")}…` : `Sin conexión: ${adding.join(", ")} se agregará al reconectar.`}
          </p>
        )}
        <button type="button" onClick={() => void requestMoreNames()} disabled={isLoadingMore} className={`w-full ${btnOutline}`}>
          {isLoadingMore ? (
            <>
              <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
              Buscando nombres…
            </>
          ) : (
            <>
              <Sparkles size={18} className="text-terracotta-ink" aria-hidden="true" />
              Pedir ideas a PandaIA
            </>
          )}
        </button>
      </div>

      {matches.length > 0 && (
        <section aria-labelledby={`${baseId}-coinciden`} className="mt-2">
          <h4 id={`${baseId}-coinciden`} className={`flex items-center gap-2 ${blockTitle}`}>
            <Heart size={20} className="shrink-0 text-terracotta-ink" fill="currentColor" aria-hidden="true" />
            ¡Coincidieron!
          </h4>
          <p className="mt-0.5 text-meta text-ink-muted">
            {partnerName ? `A ti y a ${partnerName} les gustan estos nombres.` : "A los dos les gustan estos nombres."}
          </p>
          <ListGroup className="mt-2">
            {matches.map((m) => (
              <ListRow
                key={m.id}
                title={<span className="font-display text-subtitle">{m.name}</span>}
                trailing={
                  <span className="flex items-center gap-1">
                    <MatchChips likers={likersOf(m)} readyAt={matchesReadyAt} />
                    <button
                      type="button"
                      onClick={() => unlike(m)}
                      aria-label={`Quitar ${m.name} de tus favoritos`}
                      className={`-me-2 ${iconButton}`}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </span>
                }
              />
            ))}
          </ListGroup>
        </section>
      )}

      {favorites.length > 0 && (
        <section aria-labelledby={`${baseId}-favoritos`} className="mt-2">
          <h4 id={`${baseId}-favoritos`} className={blockTitle}>Tus favoritos</h4>
          <p className="mt-0.5 text-meta text-ink-muted">
            {!linked
              ? "Invita a tu pareja para ver en qué coinciden."
              : !partnerMember
                ? "Cuando tu pareja se una, verán en qué coinciden."
                : "Los nombres que te gustan y aún no coinciden."}
          </p>
          <ListGroup className="mt-2">
            {favorites.map((f) => {
              const partnerVote = partnerMember ? f.votes[partnerMember.uid] : undefined;
              return (
                <ListRow
                  key={f.id}
                  title={f.name}
                  meta={canMatch ? (partnerVote === "nope" ? `A ${partnerName} no le convenció` : `${PartnerName} aún no lo vota`) : undefined}
                  trailing={
                    <button
                      type="button"
                      onClick={() => unlike(f)}
                      aria-label={`Quitar ${f.name} de tus favoritos`}
                      className={iconButton}
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  }
                />
              );
            })}
          </ListGroup>
        </section>
      )}
    </div>
  );
}

// --- PLAN DE PARTO: tres estados por opción, sin nada marcado de antemano ---

type PlanPref = "want" | "avoid" | "discuss";
type PlanPrefs = Record<string, PlanPref>;
type PlanPatient = { motherName: string; partnerName: string; hospital: string; doctor: string; notes: string };

const PLAN_PREFS: { id: PlanPref; label: string }[] = [
  { id: "want", label: "Lo deseo" },
  { id: "avoid", label: "Prefiero evitarlo" },
  { id: "discuss", label: "Lo hablaré con mi obstetra" },
];
const PLAN_PRINT_GROUP: Record<PlanPref, string> = {
  want: "Deseo",
  avoid: "Prefiero evitar",
  discuss: "Lo hablaré con mi obstetra",
};

interface PlanOption {
  id: string;
  label: string;
  desc: string;
}

interface PlanSection {
  id: number;
  category: string;
  title: string;
  subtitle: string;
  options: PlanOption[];
}

const PLAN_SECTIONS: PlanSection[] = [
  {
    id: 1,
    category: "Ambiente",
    title: "Acompañamiento y ambiente",
    subtitle: "El entorno y la compañía durante el trabajo de parto.",
    options: [
      { id: "a1", label: "Acompañante en todo momento", desc: "Que mi pareja o acompañante esté presente en la dilatación, el expulsivo y la recuperación." },
      { id: "a2", label: "Luz tenue y silencio", desc: "Reducir la luz y el ruido en la sala para favorecer un ambiente tranquilo." },
      { id: "a3", label: "Música propia y ropa cómoda", desc: "Llevar mi propia música y ropa personal en lugar de la bata del hospital." },
      { id: "a4", label: "Libertad de movimiento", desc: "Poder caminar, cambiar de postura y usar una pelota durante la dilatación." },
      { id: "a5", label: "Beber líquidos claros", desc: "Poder tomar agua, infusiones o caldos ligeros durante el trabajo de parto." },
      { id: "a6", label: "Ducha o agua tibia", desc: "Usar la ducha o el agua tibia para aliviar el dolor de las contracciones." },
    ],
  },
  {
    id: 2,
    category: "Dolor y procedimientos",
    title: "Manejo del dolor y procedimientos",
    subtitle: "Alivio del dolor y procedimientos médicos durante el trabajo de parto.",
    options: [
      { id: "d1", label: "Alivio sin medicamentos primero", desc: "Masajes, respiración guiada, compresas y cambios de postura antes que otros métodos." },
      { id: "d2", label: "Anestesia epidural cuando la pida", desc: "Que la epidural esté disponible y se aplique cuando yo la solicite." },
      { id: "d3", label: "Rotura espontánea de la fuente", desc: "Dejar que la fuente se rompa sola, sin romperla de rutina (amniotomía)." },
      { id: "d4", label: "Oxitocina solo si hace falta", desc: "No usar goteo de oxitocina de rutina para acelerar el parto, salvo indicación médica." },
      { id: "d5", label: "Pocos tactos vaginales", desc: "Hacer exploraciones vaginales solo cuando sean necesarias y avisándome antes." },
    ],
  },
  {
    id: 3,
    category: "Expulsivo",
    title: "Expulsivo y nacimiento",
    subtitle: "La etapa de pujar (expulsivo) y el momento del nacimiento.",
    options: [
      { id: "e1", label: "Elegir la postura para pujar", desc: "Parir en la postura más cómoda para mí (semisentada, en cuclillas, de lado o en cuatro apoyos)." },
      { id: "e2", label: "Pujos espontáneos", desc: "Pujar cuando mi cuerpo lo pida, en lugar de pujos dirigidos." },
      { id: "e3", label: "Episiotomía solo si es necesaria", desc: "Proteger el periné con compresas tibias y masaje; episiotomía (un corte en el periné) solo si hay un motivo médico." },
      { id: "e4", label: "Que mi acompañante corte el cordón", desc: "Que mi acompañante pueda cortar el cordón umbilical con la guía del equipo." },
      { id: "e5", label: "Ver o tocar al bebé al coronar", desc: "Poder ver con un espejo o tocar la cabeza de mi bebé cuando empiece a asomar." },
    ],
  },
  {
    id: 4,
    category: "Recién nacido",
    title: "Primeros cuidados del recién nacido",
    subtitle: "Apego, cordón y alimentación en la primera hora de vida.",
    options: [
      { id: "n1", label: "Corte tardío del cordón", desc: "Esperar al menos 1 a 3 minutos, o hasta que el cordón deje de latir, antes de cortarlo." },
      { id: "n2", label: "Contacto piel con piel inmediato", desc: "Poner a mi bebé sobre mi pecho al nacer durante la primera hora." },
      { id: "n3", label: "Retrasar lo que no sea urgente", desc: "Pesar, medir y bañar a mi bebé después de la primera hora de contacto." },
      { id: "n4", label: "Lactancia en la primera hora", desc: "Recibir apoyo para el primer agarre al pecho durante la primera hora." },
      { id: "n5", label: "Sin fórmula ni chupete salvo indicación", desc: "Lactancia exclusiva salvo indicación médica, hablada antes con nosotros." },
    ],
  },
  {
    id: 5,
    category: "Cesárea",
    title: "Si hay cesárea",
    subtitle: "Preferencias por si el parto termina en cesárea.",
    options: [
      { id: "c1", label: "Acompañante en el quirófano", desc: "Que mi pareja esté a mi lado durante la cesárea y en la recuperación." },
      { id: "c2", label: "Piel con piel en el quirófano o con mi pareja", desc: "Si yo no puedo, que mi pareja haga el contacto piel con piel sin separarse del bebé." },
      { id: "c3", label: "Bajar la pantalla al nacer", desc: "Poder ver el momento en que nace mi bebé si las condiciones lo permiten." },
      { id: "c4", label: "Alojamiento conjunto", desc: "Que mi bebé se quede conmigo en la habitación, sin traslados de rutina a otra sala." },
    ],
  },
];

const PLAN_OPTION_IDS = new Set(PLAN_SECTIONS.flatMap((s) => s.options.map((o) => o.id)));
/** Opciones que la versión anterior marcaba solas (todas menos e5): sirven para reconocer un plan sin tocar. */
const LEGACY_DEFAULT_CHECKED = new Set([...PLAN_OPTION_IDS].filter((id) => id !== "e5"));
const LEGACY_HOSPITAL_PLACEHOLDER = "Hospital / Clínica de Maternidad";
const LOCAL_PLAN_KEY = "pandajr_birth_plan_v2";

function isPlanPref(v: unknown): v is PlanPref {
  return v === "want" || v === "avoid" || v === "discuss";
}

function planOptionsOf(raw: unknown[]) {
  return raw.flatMap((sec) => (isRecord(sec) ? asArray(sec.options) : [])).filter(isRecord);
}

/** Plan del formato antiguo ({ id, checked }) que la persona sí modificó respecto de lo premarcado. */
function isTouchedLegacyPlan(raw: unknown[]): boolean {
  const options = planOptionsOf(raw);
  if (!options.some((o) => typeof o.checked === "boolean")) return false;
  return !options.every((o) => Boolean(o.checked) === LEGACY_DEFAULT_CHECKED.has(String(o.id)));
}

/**
 * Lee las preferencias guardadas. Formato nuevo: { id, pref? }. Formato antiguo: { id, checked }.
 * Del formato antiguo solo cuenta lo que la persona eligió activamente (lo que difiere de lo que
 * venía premarcado): las opciones que quedaron marcadas "de fábrica" nunca pasan al documento
 * médico como "Lo deseo". La UI pide revisar el plan (isTouchedLegacyPlan).
 */
function parsePlanSections(raw: unknown[]): PlanPrefs {
  const options = planOptionsOf(raw);
  const prefs: PlanPrefs = {};
  const legacy = options.some((o) => typeof o.checked === "boolean");
  if (!legacy) {
    for (const o of options) {
      const id = String(o.id ?? "");
      if (PLAN_OPTION_IDS.has(id) && isPlanPref(o.pref)) prefs[id] = o.pref;
    }
    return prefs;
  }
  for (const o of options) {
    const id = String(o.id ?? "");
    if (PLAN_OPTION_IDS.has(id) && o.checked === true && !LEGACY_DEFAULT_CHECKED.has(id)) prefs[id] = "want";
  }
  return prefs;
}

function toStoredSections(prefs: PlanPrefs) {
  return PLAN_SECTIONS.map((s) => ({
    id: s.id,
    options: s.options.map((o) => (prefs[o.id] ? { id: o.id, pref: prefs[o.id] } : { id: o.id })),
  }));
}

function parsePatient(raw: unknown, defaults: PlanPatient): PlanPatient {
  if (!isRecord(raw) || Object.keys(raw).length === 0) return defaults;
  const text = (v: unknown, max = 120) => (typeof v === "string" ? repairMojibake(v).slice(0, max) : "");
  const hospital = text(raw.hospital);
  return {
    motherName: text(raw.motherName, 80),
    partnerName: text(raw.partnerName, 80),
    hospital: hospital.trim() === LEGACY_HOSPITAL_PLACEHOLDER ? "" : hospital,
    doctor: text(raw.doctor, 80),
    notes: text(raw.notes, 600),
  };
}

type LoadedPlan = { prefs: PlanPrefs; patient: PlanPatient; savedAt: number | null; needsReview: boolean };

/** Plan guardado en este teléfono (sin vínculo), con conversión única del formato antiguo. */
function loadLocalPlan(defaults: PlanPatient): LoadedPlan {
  const saved = readStored<unknown>(LOCAL_PLAN_KEY);
  if (isRecord(saved)) {
    return {
      prefs: parsePlanSections(asArray(saved.sections)),
      patient: parsePatient(saved.patient, defaults),
      savedAt: finiteNum(saved.savedAt),
      needsReview: isTouchedLegacyPlan(asArray(saved.sections)),
    };
  }
  const legacySections = asArray(readStored<unknown>("pandajr_birth_plan_sections"));
  const legacyPatient = readStored<unknown>("pandajr_birth_plan_patient");
  return {
    prefs: parsePlanSections(legacySections),
    patient: parsePatient(legacyPatient, defaults),
    savedAt: null,
    needsReview: isTouchedLegacyPlan(legacySections),
  };
}

/** ¿El plan local tiene algo que la persona escribió o eligió? (para no subir un plan vacío). */
function planHasContent(plan: LoadedPlan, defaults: PlanPatient): boolean {
  if (Object.keys(plan.prefs).length > 0) return true;
  const p = plan.patient;
  return (
    !!p.notes.trim() ||
    (!!p.doctor.trim() && p.doctor.trim() !== defaults.doctor.trim()) ||
    (!!p.hospital.trim() && p.hospital.trim() !== defaults.hospital.trim())
  );
}

function planCounts(prefs: PlanPrefs) {
  const values = Object.values(prefs);
  return {
    marked: values.length,
    want: values.filter((v) => v === "want").length,
    avoid: values.filter((v) => v === "avoid").length,
    discuss: values.filter((v) => v === "discuss").length,
  };
}

type SaveStatus = "idle" | "pending" | "error";

export function PlanParto({ profile, showToast }: { profile?: UserProfile; showToast: ShowToast }) {
  const me = useMe();
  const pid = me.pid;
  // El plan habla con la voz de la mamá; al papá se le explica y se le habla de "su" obstetra.
  const { isPapa, her } = companionVoice(me);
  const careTeam = usePandaStore((s) => s.careTeam);
  const week = knownWeek(profile);
  const baseId = React.useId();
  const isClient = useIsClient();
  const { retryState, fail, clearRetry } = useRetry();

  const defaults: PlanPatient = {
    motherName: profile?.role === "mama" ? profile.name : "",
    partnerName: profile?.role === "papa" ? profile.name : "",
    hospital: careTeam?.hospitalName?.trim() || "",
    doctor: careTeam?.obName?.trim() || "",
    notes: "",
  };

  // Sin vínculo se lee del teléfono al abrir; con vínculo se espera al primer snapshot.
  const [initialLocal] = useState(() => (pid ? null : loadLocalPlan(defaults)));
  // Plan antiguo que venía premarcado: pedimos revisarlo (solo se conservaron las elecciones activas).
  const [needsReview, setNeedsReview] = useState(() => !!initialLocal?.needsReview);
  const [prefs, setPrefs] = useState<PlanPrefs>(() => initialLocal?.prefs ?? {});
  const [patient, setPatient] = useState<PlanPatient>(() => initialLocal?.patient ?? defaults);
  const [readyPid, setReadyPid] = useState<string | null>(null);
  const [errorPid, setErrorPid] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [savedAt, setSavedAt] = useState<number | null>(() => initialLocal?.savedAt ?? null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [step, setStep] = useState(1);
  const [viewMode, setViewMode] = useState<"wizard" | "document">("wizard");

  const latestRef = useRef<{ prefs: PlanPrefs; patient: PlanPatient }>({ prefs, patient });
  const dirtyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const defaultsRef = useRef(defaults);
  const now = useNow(60_000, savedAt !== null);

  useEffect(() => {
    defaultsRef.current = defaults;
  });

  useEffect(() => {
    if (!pid) return;
    let localChecked = false;
    return listenToBirthPlan(
      pid,
      (data, meta) => {
        setErrorPid(null);
        // Sin conexión y sin copia local no sabemos si ya hay un plan: no lo pisamos.
        if (meta.fromCache && !meta.exists) return;
        setReadyPid(pid);
        if (meta.updatedAt) setSavedAt(meta.updatedAt.getTime());
        // No pisar cambios locales que aún no se confirman (el eco de mi propia escritura llega igual).
        if (dirtyRef.current) return;
        let next = {
          prefs: meta.exists ? parsePlanSections(data.sections) : {},
          patient: meta.exists ? parsePatient(data.patient, defaultsRef.current) : defaultsRef.current,
        };
        let review = meta.exists && isTouchedLegacyPlan(asArray(data.sections));
        // Traspaso único (tras el primer dato del servidor): la versión anterior guardaba el plan
        // SOLO en el teléfono, aun con vínculo; y al vincular, lo hecho sin vínculo. Solo si el
        // compartido no existe: nunca pisa un plan que ya esté en el embarazo.
        if (!localChecked && !meta.fromCache) {
          localChecked = true;
          const flag = localToSharedFlag("birthplan", pid);
          if (!readStored(flag)) {
            const local = loadLocalPlan(defaultsRef.current);
            if (!meta.exists && planHasContent(local, defaultsRef.current)) {
              next = { prefs: local.prefs, patient: local.patient };
              review = local.needsReview;
              saveBirthPlan(pid, local.patient, toStoredSections(local.prefs)).then(
                () => writeStored(flag, true),
                () => {
                  // Se intentará la próxima vez que se abra el plan.
                }
              );
            } else {
              writeStored(flag, true);
            }
          }
        }
        latestRef.current = next;
        setPrefs(next.prefs);
        setPatient(next.patient);
        setNeedsReview(review);
      },
      () => setErrorPid(pid)
    );
  }, [pid, attempt]);

  const flushRef = useRef<() => void>(() => {});
  const flush = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!pid || !dirtyRef.current) return;
    const snapshot = latestRef.current;
    setSaveStatus("pending");
    saveBirthPlan(pid, snapshot.patient, toStoredSections(snapshot.prefs)).then(
      () => {
        if (latestRef.current !== snapshot) return; // hubo cambios nuevos: los guarda su propio envío
        dirtyRef.current = false;
        setSaveStatus("idle");
        setSavedAt(nowMs());
      },
      () => {
        setSaveStatus("error");
        fail("No se guardó el plan de parto. Los cambios siguen aquí.", () => {
          dirtyRef.current = true;
          flushRef.current();
        });
      }
    );
  };
  useEffect(() => {
    flushRef.current = flush;
  });

  // Si se cierra la herramienta con un guardado en espera, se envía (continúa el manejador).
  useEffect(() => () => flushRef.current(), []);

  /** Guardado desde los manejadores: local al instante; compartido con espera de 800 ms. */
  const commit = (next: { prefs: PlanPrefs; patient: PlanPatient }) => {
    latestRef.current = next;
    setPrefs(next.prefs);
    setPatient(next.patient);
    clearRetry();
    if (!pid) {
      const at = nowMs();
      writeStored(LOCAL_PLAN_KEY, { sections: toStoredSections(next.prefs), patient: next.patient, savedAt: at });
      setSavedAt(at);
      return;
    }
    dirtyRef.current = true;
    setSaveStatus("pending");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => flushRef.current(), 800);
  };

  const setPref = (optionId: string, pref: PlanPref) => {
    const nextPrefs = { ...latestRef.current.prefs };
    if (nextPrefs[optionId] === pref) delete nextPrefs[optionId];
    else nextPrefs[optionId] = pref;
    commit({ prefs: nextPrefs, patient: latestRef.current.patient });
  };

  const setPatientField = (field: keyof PlanPatient, value: string) => {
    commit({ prefs: latestRef.current.prefs, patient: { ...latestRef.current.patient, [field]: value } });
  };

  const clearAll = () => {
    const previous = latestRef.current;
    if (Object.keys(previous.prefs).length === 0) return;
    commit({ prefs: {}, patient: previous.patient });
    showToast("Quitamos todas las marcas del plan", () => commit({ prefs: previous.prefs, patient: latestRef.current.patient }));
  };

  const ready = !pid || readyPid === pid;
  const counts = planCounts(prefs);
  const currentSection = PLAN_SECTIONS.find((s) => s.id === step) ?? PLAN_SECTIONS[0];

  const handlePrint = () => {
    flush();
    window.print();
  };

  const sharePlan = async () => {
    if (counts.marked === 0) {
      showToast("Marca al menos una preferencia para compartir el plan");
      return;
    }
    const lines: string[] = ["*Plan de parto*"];
    if (patient.motherName.trim()) lines.push(`Madre: ${patient.motherName.trim()}`);
    if (patient.partnerName.trim()) lines.push(`Acompañante: ${patient.partnerName.trim()}`);
    if (typeof week === "number") lines.push(`Semana de gestación: ${week}`);
    if (patient.hospital.trim()) lines.push(`Hospital o clínica: ${patient.hospital.trim()}`);
    if (patient.doctor.trim()) lines.push(`Obstetra: ${patient.doctor.trim()}`);
    for (const pref of ["want", "avoid", "discuss"] as const) {
      const chosen = PLAN_SECTIONS.flatMap((s) => s.options.filter((o) => prefs[o.id] === pref).map((o) => `• ${o.label}`));
      if (chosen.length) lines.push("", `*${PLAN_PRINT_GROUP[pref]}*`, ...chosen);
    }
    if (patient.notes.trim()) lines.push("", `Observaciones: ${patient.notes.trim()}`);
    lines.push("", "Hecho con PandaJr");
    const text = lines.join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: "Plan de parto", text });
      } else {
        window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      }
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") showToast("No se pudo abrir el menú para compartir. Prueba con Imprimir o PDF.");
    }
  };

  const statusText = !pid
    ? savedAt
      ? `Guardado en este teléfono · ${formatRelative(savedAt, new Date(now))}`
      : ""
    : saveStatus === "pending"
      ? "Guardando…"
      : saveStatus === "error"
        ? "No se guardó"
        : savedAt
          ? `Guardado · ${formatRelative(savedAt, new Date(now))}`
          : "";

  const inputClass = `w-full min-h-12 rounded-2xl bg-surface-raised px-3.5 py-2.5 text-body text-ink ${fieldBorder} ${fieldFocus}`;

  const printValue = (v: string) =>
    v.trim() ? <span>{v.trim()}</span> : <span className="inline-block w-48 border-b border-stone-400 align-bottom" />;

  // Documento para imprimir: se monta en <body> para que no lo recorte el contenedor con scroll.
  // Colores fijos de papel (tinta negra y grises), no tokens: con la app en oscuro, los tokens
  // imprimirían texto claro. El título va en Alegreya, como en pantalla.
  const printDoc = (
    <div className="pandajr-print-root hidden print:block text-black bg-white p-8 text-sm">
      <style>{`@media print { body > *:not(.pandajr-print-root) { display: none !important; } .pandajr-print-root { display: block !important; } }`}</style>
      {/* div y no <header>: globals.css oculta header/nav/button al imprimir */}
      <div className="border-b-2 border-stone-800 pb-3 flex justify-between items-end gap-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Plan de parto</h1>
          <p className="text-xs text-stone-700 mt-0.5">Preferencias para la atención del parto y del recién nacido</p>
        </div>
        <div className="text-right text-xs text-stone-700 shrink-0">
          <p>Hecho con PandaJr</p>
          <p>Fecha: {new Date(now).toLocaleDateString("es")}</p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
        <div><dt className="inline font-bold">Madre: </dt><dd className="inline">{printValue(patient.motherName)}</dd></div>
        <div><dt className="inline font-bold">Acompañante: </dt><dd className="inline">{printValue(patient.partnerName)}</dd></div>
        <div><dt className="inline font-bold">Semana de gestación: </dt><dd className="inline">{printValue(typeof week === "number" ? String(week) : "")}</dd></div>
        <div><dt className="inline font-bold">Hospital o clínica: </dt><dd className="inline">{printValue(patient.hospital)}</dd></div>
        <div><dt className="inline font-bold">Obstetra: </dt><dd className="inline">{printValue(patient.doctor)}</dd></div>
        {patient.notes.trim() && (
          <div className="col-span-2"><dt className="inline font-bold">Observaciones o alergias: </dt><dd className="inline whitespace-pre-wrap">{patient.notes.trim()}</dd></div>
        )}
      </dl>

      <p className="mt-4 border border-stone-300 rounded-lg px-4 py-3 text-xs text-stone-800 leading-relaxed break-inside-avoid">
        Al equipo obstétrico y pediátrico: este plan expresa nuestras preferencias para el parto y el posparto inmediato.
        Entendemos que la salud y la seguridad de la madre y del bebé están primero ante cualquier situación médica imprevista.
      </p>

      {counts.marked === 0 ? (
        <p className="mt-6 text-xs italic">Aún no hay preferencias marcadas.</p>
      ) : (
        <div className="mt-5 space-y-5">
          {PLAN_SECTIONS.map((sec) => {
            const marked = sec.options.filter((o) => prefs[o.id]);
            if (marked.length === 0) return null;
            return (
              <section key={sec.id} className="break-inside-avoid">
                <h2 className="font-bold text-sm border-b border-stone-300 pb-1">{sec.title}</h2>
                {(["want", "avoid", "discuss"] as const).map((pref) => {
                  const group = marked.filter((o) => prefs[o.id] === pref);
                  if (group.length === 0) return null;
                  return (
                    <div key={pref} className="mt-2">
                      <h3 className="text-xs font-bold">{PLAN_PRINT_GROUP[pref]}</h3>
                      <ul className="mt-1 space-y-1 text-xs">
                        {group.map((o) => (
                          <li key={o.id} className="flex items-start gap-2 break-inside-avoid">
                            {pref === "want" ? (
                              <Check size={12} strokeWidth={3} className="mt-0.5 shrink-0" aria-hidden="true" />
                            ) : (
                              <Minus size={12} strokeWidth={3} className="mt-0.5 shrink-0" aria-hidden="true" />
                            )}
                            <span>
                              <strong>{o.label}</strong>
                              {pref === "want" && <span className="text-stone-700">. {o.desc}</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </section>
            );
          })}
        </div>
      )}

      <div className="pt-8 mt-10 grid grid-cols-3 gap-6 text-center text-xs break-inside-avoid">
        <div className="border-t border-stone-500 pt-2">
          <p className="font-bold">{patient.motherName.trim() || " "}</p>
          <p className="text-stone-700">Firma de la madre</p>
        </div>
        <div className="border-t border-stone-500 pt-2">
          <p className="font-bold">{patient.partnerName.trim() || " "}</p>
          <p className="text-stone-700">Firma del acompañante</p>
        </div>
        <div className="border-t border-stone-500 pt-2">
          <p className="font-bold">{" "}</p>
          <p className="text-stone-700">Recibido por el equipo de salud</p>
        </div>
      </div>
    </div>
  );

  /** Preferencia de una opción (aria-pressed): deseo = sage, evitar = terracota, hablarlo = tinta neutra. */
  const prefButton = (pref: PlanPref, active: boolean) => {
    const on =
      pref === "want"
        ? "border-transparent bg-sage-ink text-on-accent"
        : pref === "avoid"
          ? "border-transparent bg-terracotta-ink text-on-accent"
          : "border-transparent bg-ink text-ground";
    return `inline-flex min-h-11 items-center rounded-full border px-3.5 text-meta font-bold transition-colors ${sosFocusRing} ${
      active ? on : "border-line-control text-ink-muted hover:bg-surface-hover hover:text-ink"
    }`;
  };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col pb-12">
      {isClient && createPortal(printDoc, document.body)}

      <div className="no-print space-y-4">
        <div className="space-y-1">
          <h3 className={screenTitle}>{isPapa ? `El plan de parto de ${her}` : "Tu plan de parto"}</h3>
          <p className="text-meta text-ink-muted">
            {isPapa
              ? `Está escrito con la voz de ${her}: complétenlo juntos. En cada opción, marquen si la desea, si prefiere evitarla o si la hablará con su obstetra. Pueden dejar opciones sin marcar.`
              : "Para cada opción, elige si la deseas, si prefieres evitarla o si la hablarás con tu obstetra. Puedes dejar opciones sin marcar."}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <SyncBadge waiting={!ready} />
            {statusText && (
              <span role="status" className={`text-micro ${saveStatus === "error" ? "font-bold text-terracotta-ink" : "font-medium text-ink-subtle"}`}>
                {statusText}
              </span>
            )}
          </div>
        </div>

        <RetryNotice state={retryState} onDismiss={clearRetry} />
        {pid && errorPid === pid && !ready && (
          <LoadErrorNotice what="el plan de parto compartido" onRetry={() => setAttempt((a) => a + 1)} />
        )}
        {needsReview && (
          <div role="note" className="flex items-start gap-2 rounded-2xl bg-amber-wash py-1 ps-4 pe-1">
            <Info size={18} className="mt-2.5 shrink-0 text-amber-ink" aria-hidden="true" />
            <p className="min-w-0 flex-1 py-2 text-meta text-ink">
              El plan anterior venía con casi todo marcado de antemano. Solo conservamos las opciones que se cambiaron a mano: revisa cada una antes de imprimirlo.
            </p>
            <button
              type="button"
              onClick={() => setNeedsReview(false)}
              aria-label="Cerrar aviso"
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-amber-ink hover:bg-amber/15 ${sosFocusRing}`}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className={segTrack} role="group" aria-label="Vista del plan">
          <button type="button" aria-pressed={viewMode === "wizard"} onClick={() => setViewMode("wizard")} className={segButton(viewMode === "wizard")}>
            <Edit3 size={15} aria-hidden="true" /> Preferencias
          </button>
          <button type="button" aria-pressed={viewMode === "document"} onClick={() => setViewMode("document")} className={segButton(viewMode === "document")}>
            <FileText size={15} aria-hidden="true" /> Documento
            <span className={`font-medium tabular-nums ${viewMode === "document" ? "" : "text-ink-subtle"}`}>· {counts.marked}</span>
          </button>
        </div>
      </div>

      {!ready ? (
        <p role="status" className="no-print py-10 text-center text-meta text-ink-muted">
          Cargando el plan de parto compartido…
        </p>
      ) : viewMode === "wizard" ? (
        <div className="no-print mt-6 space-y-6">
          {/* Cada paso es un objetivo de 44px: si no caben en la fila junto al contador (320px), el
              contador baja a la línea siguiente. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <div className="flex min-w-[15.25rem] flex-1 items-center gap-1.5">
              {PLAN_SECTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  aria-label={`Ir al paso ${s.id}: ${s.category}`}
                  aria-current={s.id === step ? "step" : undefined}
                  className={`flex min-h-11 flex-1 items-center rounded-full ${sosFocusRing}`}
                >
                  <span className={`h-1.5 w-full rounded-full transition-colors ${s.id <= step ? "bg-sage-ink" : "bg-line-strong"}`} />
                </button>
              ))}
            </div>
            <span className="shrink-0 text-micro font-medium tabular-nums text-ink-subtle">Paso {step} de {PLAN_SECTIONS.length}</span>
          </div>

          {/* Un paso = un título y su lista de opciones entre filetes (sin tarjeta). */}
          <section aria-labelledby={`${baseId}-seccion`}>
            <h4 id={`${baseId}-seccion`} className={blockTitle}>{currentSection.title}</h4>
            <p className="mt-0.5 text-meta text-ink-muted">{currentSection.subtitle}</p>
            <ul className={`mt-3 ${bleedList}`}>
              {currentSection.options.map((opt) => (
                <li key={opt.id} className={`${bleedRow} py-4`}>
                  <p id={`${baseId}-${opt.id}`} className="text-body font-bold text-ink">{opt.label}</p>
                  <p className="mt-0.5 text-meta text-ink-muted">{opt.desc}</p>
                  <div role="group" aria-labelledby={`${baseId}-${opt.id}`} className="mt-3 flex flex-wrap gap-2">
                    {PLAN_PREFS.map((p) => (
                      <button key={p.id} type="button" aria-pressed={prefs[opt.id] === p.id} onClick={() => setPref(opt.id, p.id)} className={prefButton(p.id, prefs[opt.id] === p.id)}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex gap-2">
            {step > 1 && (
              <button type="button" onClick={() => setStep((s) => Math.max(1, s - 1))} className={`px-4! ${btnOutline}`}>
                <ArrowLeft size={16} aria-hidden="true" /> Anterior
              </button>
            )}
            {step < PLAN_SECTIONS.length ? (
              <button type="button" onClick={() => setStep((s) => Math.min(PLAN_SECTIONS.length, s + 1))} className={`flex-1 ${btnPrimary}`}>
                Siguiente <ArrowRight size={16} aria-hidden="true" />
              </button>
            ) : (
              <button type="button" onClick={() => setViewMode("document")} className={`flex-1 ${btnPrimary}`}>
                <FileText size={16} aria-hidden="true" /> Ver el documento
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="no-print mt-6 space-y-8">
          <section aria-labelledby={`${baseId}-datos`} className="space-y-4">
            <div>
              <h4 id={`${baseId}-datos`} className={blockTitle}>Datos del documento</h4>
              <p className="mt-0.5 text-meta text-ink-muted">Lo que dejes vacío se imprime como una línea para completar a mano.</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                [
                  ["motherName", "Nombre de la madre", "Ej. Sofía Martínez"],
                  ["partnerName", "Acompañante", "Ej. Carlos Pérez"],
                  ["hospital", "Hospital o clínica", "Ej. Hospital Materno Infantil"],
                  ["doctor", "Obstetra", "Ej. Dra. Gómez"],
                ] as const
              ).map(([field, label, placeholder]) => (
                <div key={field}>
                  <label htmlFor={`${baseId}-${field}`} className="mb-1 block text-meta font-bold text-ink-muted">{label}</label>
                  <input
                    id={`${baseId}-${field}`}
                    type="text"
                    value={patient[field]}
                    maxLength={80}
                    onChange={(e) => setPatientField(field, e.target.value)}
                    onBlur={flush}
                    placeholder={placeholder}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>
            <div>
              <label htmlFor={`${baseId}-notes`} className="mb-1 block text-meta font-bold text-ink-muted">Observaciones o alergias</label>
              <textarea
                id={`${baseId}-notes`}
                rows={2}
                maxLength={600}
                value={patient.notes}
                onChange={(e) => setPatientField("notes", e.target.value)}
                onBlur={flush}
                placeholder="Ej. Alergia a la penicilina, deseo donar sangre del cordón…"
                className={`${inputClass} resize-none`}
              />
            </div>
            <p className="text-meta text-ink-muted">
              {typeof week === "number" ? `Semana de gestación: ${week} (se toma de Ajustes).` : "La semana no está confirmada: se imprimirá una línea para completarla a mano."}
            </p>
          </section>

          <section aria-labelledby={`${baseId}-resumen`}>
            <h4 id={`${baseId}-resumen`} className={blockTitle}>Resumen</h4>
            <p className="mt-0.5 text-meta text-ink-muted">
              {counts.marked === 0
                ? "Aún no marcaste ninguna preferencia."
                : `${counts.want} ${counts.want === 1 ? "deseo" : "deseos"} · ${counts.avoid} para evitar · ${counts.discuss} para hablar con ${isPapa ? "su" : "tu"} obstetra`}
            </p>
            <ul className={`mt-3 ${bleedList}`}>
              {PLAN_SECTIONS.map((sec) => {
                const marked = sec.options.filter((o) => prefs[o.id]);
                return (
                  <li key={sec.id} className={`${bleedRow} py-3`}>
                    <p className="flex justify-between gap-3 text-body font-bold text-ink">
                      <span>{sec.title}</span>
                      <span className="shrink-0 text-meta font-medium tabular-nums text-ink-subtle">{marked.length} de {sec.options.length}</span>
                    </p>
                    {marked.length > 0 && (
                      <ul className="mt-1.5 space-y-1">
                        {marked.map((o) => (
                          <li key={o.id} className="flex items-start justify-between gap-3 text-meta text-ink-muted">
                            <span>{o.label}</span>
                            <span className={`shrink-0 text-micro font-bold ${prefs[o.id] === "want" ? "text-sage-ink" : prefs[o.id] === "avoid" ? "text-terracotta-ink" : "text-ink-subtle"}`}>
                              {PLAN_PREFS.find((p) => p.id === prefs[o.id])?.label}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="space-y-3">
            <p className="text-meta text-ink-muted">Imprime dos copias (una para la historia clínica y otra para el equipo que atienda el parto) o guárdalo como PDF.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={handlePrint} className={`px-3! ${btnOutline}`}>
                <Printer size={16} aria-hidden="true" /> Imprimir o PDF
              </button>
              <button type="button" onClick={() => void sharePlan()} className={`px-3! ${btnPrimary}`}>
                <Share2 size={16} aria-hidden="true" /> Compartir
              </button>
            </div>
            {counts.marked > 0 && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={clearAll}
                  className={`min-h-11 rounded-lg px-3 text-meta font-bold text-ink-muted underline-offset-4 hover:text-ink hover:underline ${sosFocusRing}`}
                >
                  Quitar todas las marcas
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// --- PRESUPUESTO DEL BEBÉ: tope y gastos compartidos (o solo en este teléfono) ---

type BudgetItem = { id: string; name: string; amount: number; category: string; isPurchased: boolean } & Authored;

const LOCAL_BUDGET_KEY = "pandajr_budget_expenses";
const LOCAL_BUDGET_CAP_KEY = "pandajr_budget_cap";
const BUDGET_CATEGORIES = ["Cuidado", "Habitación", "Transporte", "Médico", "Ropa", "Otros"];
const BUDGET_IDEAS: { name: string; category: string }[] = [
  { name: "Cuna", category: "Habitación" },
  { name: "Cochecito", category: "Transporte" },
  { name: "Pañales", category: "Cuidado" },
  { name: "Silla de auto", category: "Transporte" },
];
const MAX_AMOUNT = 100_000_000;

function sanitizeBudget(raw: unknown[]): BudgetItem[] {
  const out: BudgetItem[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    if (!isRecord(r)) continue;
    const id = typeof r.id === "string" || typeof r.id === "number" ? String(r.id) : "";
    const name = cleanStr(r.name, 80);
    const amount = finiteNum(r.amount);
    if (!id || seen.has(id) || !name || amount === null || amount < 0) continue;
    seen.add(id);
    out.push({ id, name, amount, category: cleanStr(r.category, 30) || "Otros", isPurchased: r.isPurchased === true, ...authoredFrom(r) });
  }
  return out;
}

const BUDGET_LIST: SharedListSpec<BudgetItem> = {
  localKey: LOCAL_BUDGET_KEY,
  listen: listenToBudget,
  mutate: mutateBudgetItems,
  sanitize: sanitizeBudget,
  // Con vínculo la versión anterior ya guardaba el presupuesto en Firestore: solo se traspasa al vincular.
  localMerge: { tool: "budget", upgrade: false },
};

/** "1500", "1500.50" o "1500,50" → número; vacío, negativo o absurdo → null. */
function parseAmount(input: string): number | null {
  const cleaned = input.replace(/\s/g, "").replace(",", ".");
  if (!cleaned) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0 || n > MAX_AMOUNT) return null;
  return Math.round(n * 100) / 100;
}

function readLocalCap(): number | null {
  const v = readStored<unknown>(LOCAL_BUDGET_CAP_KEY);
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
}

export function CalculadoraPresupuesto({ onClose, showToast }: { profile?: UserProfile; onClose: () => void; showToast?: ShowToast }) {
  const me = useMe();
  const pid = me.pid;
  const list = useSharedList(pid, BUDGET_LIST, authorStamp(me));
  const { retryState, fail, clearRetry } = useRetry();
  const baseId = React.useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  // --- Tope ---
  const [localCap, setLocalCap] = useState<number | null>(readLocalCap);
  const [remoteCap, setRemoteCap] = useState<{ pid: string; cap: number | null } | null>(null);
  const [capOverride, setCapOverride] = useState<{ pid: string; cap: number; confirmed?: boolean } | null>(null);
  const [editingCap, setEditingCap] = useState(false);
  const [capDraft, setCapDraft] = useState("");
  const [capError, setCapError] = useState<string | null>(null);
  const [capLoadErrorPid, setCapLoadErrorPid] = useState<string | null>(null);
  const [capAttempt, setCapAttempt] = useState(0);

  useEffect(() => {
    if (!pid) return;
    let checkedLocalCap = false;
    return listenToBudgetCap(
      pid,
      (value, meta) => {
        // Sin respuesta del servidor (solo caché vacía) no sabemos si hay tope: seguimos cargando.
        // Si no, pediríamos un tope nuevo que podría pisar el que ya guardó la pareja.
        if (meta?.fromCache && !meta.exists) return;
        setRemoteCap({ pid, cap: value });
        setCapLoadErrorPid(null);
        // Mi tope optimista se retira cuando llega (o cuando ya se confirmó y hay un snapshot nuevo).
        setCapOverride((o) => (o && o.pid === pid && (o.confirmed || o.cap === value) ? null : o));
        // Traspaso único al vincular: el tope que había solo en este teléfono, si el compartido no tiene.
        if (!checkedLocalCap && !meta?.fromCache) {
          checkedLocalCap = true;
          const flag = localToSharedFlag("budgetcap", pid);
          const localValue = readLocalCap();
          if (!readStored(flag)) {
            if (value === null && localValue !== null && readStored(linkedFromLocalKey(pid))) {
              saveBudgetCap(pid, localValue).then(() => writeStored(flag, true), () => {});
            } else {
              writeStored(flag, true);
            }
          }
        }
      },
      // Sin leer el tope no pedimos uno nuevo (podría pisar el que ya guardó la pareja).
      () => setCapLoadErrorPid(pid)
    );
  }, [pid, capAttempt]);

  const cap = !pid
    ? localCap
    : capOverride?.pid === pid
      ? capOverride.cap
      : remoteCap?.pid === pid
        ? remoteCap.cap
        : null;
  const capLoaded = !pid || remoteCap?.pid === pid;
  const capLoadError = !!pid && capLoadErrorPid === pid && !capLoaded;

  const saveCap = (value: number) => {
    if (!pid) {
      setLocalCap(value);
      writeStored(LOCAL_BUDGET_CAP_KEY, value);
      return;
    }
    const capPid = pid;
    const isMine = (o: { pid: string; cap: number } | null) => !!o && o.pid === capPid && o.cap === value;
    setCapOverride({ pid: capPid, cap: value });
    saveBudgetCap(capPid, value).then(
      () => setCapOverride((o) => (isMine(o) ? { pid: capPid, cap: value, confirmed: true } : o)),
      () => {
        setCapOverride((o) => (isMine(o) ? null : o));
        fail("No se guardó el tope del presupuesto.", () => saveCap(value));
      }
    );
  };

  const submitCap = (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseAmount(capDraft);
    if (value === null || value < 1) {
      setCapError("Escribe un monto mayor que 0.");
      return;
    }
    setCapError(null);
    setEditingCap(false);
    setCapDraft("");
    clearRetry();
    saveCap(Math.round(value));
  };

  // --- Gastos ---
  const [newItem, setNewItem] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newCategory, setNewCategory] = useState("Cuidado");
  const [formError, setFormError] = useState<string | null>(null);

  const commit = (fn: (items: BudgetItem[]) => BudgetItem[], failMessage: string) => {
    function run() {
      list.apply(fn).then((ok) => {
        if (!ok) fail(failMessage, run);
      });
    }
    run();
  };

  const addExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newItem.trim().replace(/\s+/g, " ").slice(0, 80);
    const amount = parseAmount(newAmount);
    if (!name) {
      setFormError("Escribe qué quieres comprar.");
      return;
    }
    if (amount === null || amount <= 0) {
      setFormError("Escribe un monto mayor que 0.");
      amountRef.current?.focus();
      return;
    }
    setFormError(null);
    const item: BudgetItem = { id: newId(), name, amount, category: newCategory, isPurchased: false, ...authorStamp(me) };
    // Gasto nuevo: si no llega al servidor queda "Sin enviar" en este teléfono y se reenvía solo.
    void list.add(item);
    setNewItem("");
    setNewAmount("");
  };

  const togglePurchased = (item: BudgetItem) => {
    commit(patchById<BudgetItem>(item.id, { isPurchased: !item.isPurchased }), `No se guardó el cambio en "${item.name}".`);
  };

  // "Quitar" desaparece con su fila: el foco pasa al "Quitar" de la fila siguiente (o de la anterior,
  // o al campo "Agregar un gasto") en vez de caer a body, donde el teclado pierde su sitio.
  const removeRefs = useRef(new Map<BudgetItem["id"], HTMLButtonElement>());
  const itemInputRef = useRef<HTMLInputElement>(null);
  const focusAfterRemoveRef = useRef<{ removed: BudgetItem["id"]; next: BudgetItem["id"] | null } | null>(null);

  const removeExpense = (item: BudgetItem) => {
    const current = list.items;
    const at = current.findIndex((i) => i.id === item.id);
    const neighbour = current[at + 1] ?? current[at - 1] ?? null;
    focusAfterRemoveRef.current = { removed: item.id, next: neighbour ? neighbour.id : null };
    commit(removeById<BudgetItem>(item.id), `No se pudo quitar "${item.name}".`);
    showToast?.(`Quitamos ${item.name}`, () => commit(restoreItems([item]), `No se pudo volver a agregar "${item.name}".`));
  };

  const pickIdea = (idea: { name: string; category: string }) => {
    setNewItem(idea.name);
    setNewCategory(idea.category);
    setFormError(null);
    amountRef.current?.focus();
  };

  // Diálogo modal: Escape, foco inicial en "Cerrar", trampa de Tab, fondo inerte y scroll bloqueado.
  const { dialogProps } = useModalDialog({ open: true, onClose, initialFocusRef: closeRef, labelledBy: `${baseId}-titulo` });

  const items = list.items;

  useEffect(() => {
    const pending = focusAfterRemoveRef.current;
    if (!pending || items.some((i) => i.id === pending.removed)) return; // la fila sigue ahí
    focusAfterRemoveRef.current = null;
    const doc = itemInputRef.current?.ownerDocument;
    const active = doc?.activeElement;
    if (doc && active && active !== doc.body && active.isConnected) return; // el foco ya está en otro sitio
    const target = (pending.next !== null ? removeRefs.current.get(pending.next) : undefined) ?? itemInputRef.current;
    target?.focus();
  }, [items]);

  const totalPlanned = items.reduce((acc, i) => acc + i.amount, 0);
  const totalPurchased = items.filter((i) => i.isPurchased).reduce((acc, i) => acc + i.amount, 0);
  const remaining = cap !== null ? cap - totalPlanned : null;
  const over = remaining !== null && remaining < 0;
  const plannedPct = cap ? Math.min(100, (totalPlanned / cap) * 100) : 0;
  const purchasedPct = cap ? Math.min(100, (totalPurchased / cap) * 100) : 0;
  const plural = !!pid;

  const fieldClass = `min-h-12 rounded-2xl bg-surface-raised text-body text-ink ${fieldBorder} ${fieldFocus}`;

  const capForm = (
    <form onSubmit={submitCap} className="space-y-2" noValidate>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-body font-bold text-ink-subtle" aria-hidden="true">$</span>
          <input
            id={`${baseId}-tope`}
            type="number"
            inputMode="decimal"
            min={1}
            step="any"
            value={capDraft}
            onChange={(e) => setCapDraft(e.target.value)}
            placeholder="Ej. 5000"
            aria-invalid={!!capError}
            aria-describedby={capError ? `${baseId}-tope-error` : undefined}
            className={`${fieldClass} w-full pl-8 pr-3 font-bold tabular-nums`}
          />
        </div>
        <button type="submit" className={`shrink-0 px-4! ${btnSage}`}>
          Guardar
        </button>
        {cap !== null && (
          <button
            type="button"
            onClick={() => {
              setEditingCap(false);
              setCapError(null);
            }}
            className={`min-h-12 shrink-0 rounded-2xl px-3 text-meta font-bold text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink ${sosFocusRing}`}
          >
            Cancelar
          </button>
        )}
      </div>
      {capError && (
        <p id={`${baseId}-tope-error`} role="alert" className="text-meta font-bold text-terracotta-ink">{capError}</p>
      )}
    </form>
  );

  return (
    <ModalPortal>
    <div
      className={dialogScrim}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div {...dialogProps} className={`${dialogPanel} h-[min(88dvh,var(--sheet-max))] max-h-[min(90dvh,var(--sheet-max))] max-w-lg rounded-t-3xl shadow-sheet sm:h-auto sm:rounded-3xl`}>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 pb-3 pt-4">
          <div className="min-w-0">
            <h2 id={`${baseId}-titulo`} className="flex items-center gap-2 font-display text-title text-ink">
              <Wallet size={22} strokeWidth={1.75} className="shrink-0 text-sage-ink" aria-hidden="true" />
              Presupuesto del bebé
            </h2>
            <SyncBadge lastSyncedAt={list.meta?.updatedAt ?? null} waiting={!list.loaded} className="mt-1" />
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar presupuesto" className={dialogClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto px-5 pb-8 pt-5 [--gutter:1.25rem]">
          <RetryNotice state={retryState} onDismiss={clearRetry} />
          <UnsentNotice count={list.unsentIds.size} onRetry={list.retryUnsent} one="gasto" many="gastos" />
          {list.loadError && <LoadErrorNotice what="el presupuesto compartido" onRetry={list.retryLoad} />}

          {/* Resumen: cuánto queda o cuánto se pasaron (sin tarjeta: la cifra encabeza el diálogo) */}
          <section aria-label="Resumen del presupuesto">
            {capLoadError ? (
              <RetryNotice state={{ message: "No pudimos cargar el tope. Revisa tu conexión.", retry: () => setCapAttempt((a) => a + 1) }} />
            ) : !capLoaded ? (
              <SharedLoading what="el presupuesto compartido" />
            ) : cap === null ? (
              <div className="space-y-3">
                <div>
                  <label htmlFor={`${baseId}-tope`} className="block font-display text-subtitle text-ink">
                    ¿Cuánto {plural ? "quieren" : "quieres"} destinar en total?
                  </label>
                  <p className="mt-0.5 text-meta text-ink-muted">
                    Así {plural ? "sabrán" : "sabrás"} cuánto queda. {plural ? "Pueden cambiarlo cuando quieran." : "Puedes cambiarlo cuando quieras."}
                    {totalPlanned > 0 && ` Planeado hasta ahora: ${formatMoney(totalPlanned)}.`}
                  </p>
                </div>
                {capForm}
              </div>
            ) : (
              <>
                <div className="flex items-end justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-meta font-bold text-ink-muted">{over ? "Por encima del tope" : "Quedan"}</p>
                    <p className={`text-display font-extrabold tabular-nums ${over ? "text-terracotta-ink" : "text-sage-ink"}`}>
                      {/* "Por encima del tope: $500" (sin signo menos ni culpa: la etiqueta ya dice que es de más). */}
                      {formatMoney(over ? Math.abs(remaining ?? 0) : (remaining ?? 0))}
                    </p>
                  </div>
                  {!editingCap && (
                    <button
                      type="button"
                      onClick={() => {
                        setCapDraft(String(cap));
                        setEditingCap(true);
                      }}
                      aria-label={`Cambiar el tope, ahora ${formatMoney(cap)}`}
                      className={`-me-2 inline-flex min-h-11 shrink-0 flex-col items-end justify-center rounded-xl px-2 text-right transition-colors hover:bg-surface-hover ${sosFocusRing}`}
                    >
                      <span className="text-micro font-medium text-ink-subtle">Tope</span>
                      <span className="flex items-center gap-1 text-body font-bold tabular-nums text-ink">
                        {formatMoney(cap)} <Pencil size={13} aria-hidden="true" />
                      </span>
                    </button>
                  )}
                </div>

                {editingCap && (
                  <div className="mt-3">
                    <label htmlFor={`${baseId}-tope`} className="mb-1 block text-meta font-bold text-ink-muted">Nuevo tope</label>
                    {capForm}
                  </div>
                )}

                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={cap}
                  aria-valuenow={Math.min(totalPlanned, cap)}
                  aria-valuetext={`Planeado ${formatMoney(totalPlanned)} de ${formatMoney(cap)}${over ? ", por encima del tope" : ""}`}
                  className="relative mt-4 h-2.5 w-full overflow-hidden rounded-full bg-line"
                >
                  <div
                    className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ${over ? "bg-terracotta-ink" : "bg-sage/45"}`}
                    style={{ width: `${plannedPct}%` }}
                  />
                  <div
                    className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-300 ${over ? "bg-terracotta-ink-hover" : "bg-sage-ink"}`}
                    style={{ width: `${purchasedPct}%` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-micro font-medium text-ink-subtle">
                  <span className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${over ? "bg-terracotta-ink-hover" : "bg-sage-ink"}`} aria-hidden="true" />
                    Comprado <span className="tabular-nums">{formatMoney(totalPurchased)}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${over ? "bg-terracotta-ink" : "bg-sage/45"}`} aria-hidden="true" />
                    Planeado <span className="tabular-nums">{formatMoney(totalPlanned)}</span>
                  </span>
                </div>
              </>
            )}
          </section>

          {/* Agregar gasto */}
          <form onSubmit={addExpense} className="space-y-2 border-t border-line pt-6" noValidate>
            <label htmlFor={`${baseId}-item`} className="block font-display text-subtitle text-ink">Agregar un gasto</label>
            <input
              ref={itemInputRef}
              id={`${baseId}-item`}
              type="text"
              placeholder="Ej. cuna, pañales…"
              maxLength={80}
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              className={`${fieldClass} w-full px-4`}
            />
            <div className="flex gap-2">
              <label htmlFor={`${baseId}-categoria`} className="sr-only">Categoría</label>
              <select
                id={`${baseId}-categoria`}
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className={`${fieldClass} w-[8.5rem] shrink-0 px-3 text-meta font-bold`}
              >
                {BUDGET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <div className="relative min-w-0 flex-1">
                <label htmlFor={`${baseId}-monto`} className="sr-only">Monto</label>
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-body font-bold text-ink-subtle" aria-hidden="true">$</span>
                <input
                  ref={amountRef}
                  id={`${baseId}-monto`}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  placeholder="0"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  className={`${fieldClass} w-full pl-8 pr-3 font-bold tabular-nums`}
                />
              </div>
              <button
                type="submit"
                aria-label="Agregar gasto"
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sage-ink text-on-accent transition-colors hover:bg-sage-ink-hover ${sosFocusRing}`}
              >
                <Plus size={22} aria-hidden="true" />
              </button>
            </div>
            {formError && <p role="alert" className="text-meta font-bold text-terracotta-ink">{formError}</p>}
          </form>

          {list.loadError ? null : !list.loaded && items.length === 0 ? (
            <SharedLoading what="los gastos compartidos" />
          ) : items.length === 0 ? (
            <div className="text-center">
              <p className="mb-3 text-meta text-ink-muted">
                Aún no hay gastos. ¿Por dónde empezar? Toca una idea y escribe cuánto cuesta.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {BUDGET_IDEAS.map((idea) => (
                  <button key={idea.name} type="button" onClick={() => pickIdea(idea)} className={chip(false)}>
                    <Plus size={14} aria-hidden="true" /> {idea.name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            // Lista plana entre filetes: marcar comprado, nombre y categoría, monto y quitar.
            <ul className={bleedList}>
              {items.map((expense) => (
                <li key={expense.id} className="flex min-h-14 items-center gap-1 py-1.5 ps-[calc(var(--gutter)-0.625rem)] pe-[calc(var(--gutter)-0.625rem)]">
                  <button
                    type="button"
                    onClick={() => togglePurchased(expense)}
                    aria-pressed={expense.isPurchased}
                    aria-label={`${expense.name}: ya comprado`}
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-surface-hover ${sosFocusRing}`}
                  >
                    <CheckGlyph checked={expense.isPurchased} />
                  </button>
                  <div className="min-w-0 flex-1 ps-1">
                    <p className={`truncate text-body font-bold ${expense.isPurchased ? "text-ink-subtle line-through" : "text-ink"}`}>
                      {expense.name}
                    </p>
                    <p className="flex items-center gap-1.5 text-micro font-medium text-ink-subtle">
                      <Tag size={12} aria-hidden="true" /> {expense.category}
                      {list.linked && <ItemAuthor item={expense} members={me.members} />}
                    </p>
                  </div>
                  <span className={`shrink-0 text-body font-extrabold tabular-nums ${expense.isPurchased ? "text-ink-subtle" : "text-ink"}`}>
                    {formatMoney(expense.amount)}
                  </span>
                  <button
                    ref={(el) => { if (el) removeRefs.current.set(expense.id, el); else removeRefs.current.delete(expense.id); }}
                    type="button"
                    onClick={() => removeExpense(expense)}
                    aria-label={`Quitar ${expense.name}`}
                    className={iconButtonDanger}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

// --- PANDA STORY: la tira de crecimiento para historias (la tarjeta vive en PandaStoryCard; lo que puede
// decir, en src/lib/story.ts) ---

// Emoji al final del texto de tamaño ("Mazorca de maíz 🌽"): la tarjeta lleva solo las palabras.
const TRAILING_EMOJI = new RegExp("^(.*?)\\s*((?:\\p{Extended_Pictographic}|\\uFE0F|\\u200D)+)\\s*$", "u");

function splitSize(size: string): { label: string; emoji: string } {
  const m = size.match(TRAILING_EMOJI);
  return m ? { label: m[1].trim(), emoji: m[2] } : { label: size.trim(), emoji: "" };
}

/**
 * Foto elegida → cuadrado centrado (la tarjeta la muestra en un marco cuadrado), JPEG de ≤1080 px, como data: URL.
 * Respeta la orientación EXIF. Al ser ya cuadrada no depende de object-fit, que WebKit dibuja mal al exportar.
 */
async function photoToDataUrl(file: File, maxEdge = 1080): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("photo-load"));
      img.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("photo-empty");
    const out = Math.max(1, Math.min(maxEdge, side));
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("photo-canvas");
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Safari y todos los navegadores de iPhone/iPad (WebKit). */
function isWebKitBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return iOS || (/Safari\//.test(ua) && !/Chrome\/|Chromium\/|Android/.test(ua));
}

/**
 * Con vínculo, la pareja tal como la elige usePartner (la misma de la cabecera de Juntos: quien se unió más
 * recientemente y no es este teléfono). La tarjeta no abre listeners.
 */
export type StoryPeople = { pid?: string; removed?: boolean; memberCount: number; partnerName?: string; partnerRole?: "mama" | "papa" };

const STORY_COMPOSITIONS: readonly { id: StoryComposition; name: string }[] = [
  { id: "semana", name: "La semana" },
  { id: "foto", name: "Con foto" },
  { id: "cuenta", name: "Cuenta regresiva" },
];

/**
 * La letra de la tarjeta, incrustada en el PNG: Alegreya presente y TODAS sus fuentes como data:. Cuando una
 * descarga falla, html-to-image deja la URL original sin avisar (embed-resources.js), y esa letra saldría en
 * Georgia en el PNG.
 */
function fontCssLooksComplete(css: string): boolean {
  return /Alegreya/.test(css) && /url\(\s*["']?data:/.test(css) && !/url\(\s*(?:["'](?!data:)|(?!["']|data:))/.test(css);
}

const STORY_DATE = new Intl.DateTimeFormat("es", { day: "numeric", month: "long", year: "numeric" });

export function PandaStoryGenerator({
  profile,
  onClose,
  ga,
  dueDateNeedsReview = false,
  people,
}: {
  profile?: UserProfile;
  onClose: () => void;
  /** La edad gestacional de la app (page.tsx); sin ella, se calcula del perfil. */
  ga?: GestationalAgeState;
  dueDateNeedsReview?: boolean;
  people?: StoryPeople;
}) {
  // La semana, la cuenta regresiva y la fecha impresa salen del mismo reloj: el día para el que se calculó `ga`
  // (page.tsx la recalcula a medianoche y al volver a la app). Sin `ga`, el día en que se abrió el diálogo.
  const [openedAt] = useState(() => new Date());
  const gaNow = ga ?? resolveGestationalAge(profile, openedAt);
  const facts = storyFacts(gaNow, dueDateNeedsReview);
  const week = facts.gate === "ok" ? facts.week : undefined;
  const countdown = facts.gate === "ok" ? facts.countdown : undefined;
  const asOf =
    gaNow.source === "dueDate" && gaNow.dueDate && typeof gaNow.totalDays === "number"
      ? addDays(gaNow.dueDate, gaNow.totalDays - PREGNANCY_DAYS)
      : openedAt;

  const [composition, setComposition] = useState<StoryComposition>("semana");
  const [notice, setNotice] = useState<string | null>(null);
  const [showNames, setShowNames] = useState(true);
  const [customImage, setCustomImage] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scale, setScale] = useState(0.25);
  const storyRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const fontCssRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const createRef = useRef<HTMLButtonElement>(null);
  const shareRef = useRef<HTMLButtonElement>(null);
  // Crear y Editar reemplazan los botones: el foco pasa a la acción siguiente en vez de perderse.
  const focusAfterRef = useRef<"share" | "create" | null>(null);
  // Si el diálogo se cierra a mitad de la exportación, la imagen que llega tarde no crea una URL que nadie libera.
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  // Diálogo modal: Escape, foco inicial en "Cerrar", trampa de Tab, fondo inerte y scroll bloqueado.
  const { dialogProps } = useModalDialog({ open: true, onClose, initialFocusRef: closeRef, labelledBy: "panda-story-titulo" });

  useEffect(() => {
    const want = focusAfterRef.current;
    if (!want) return;
    focusAfterRef.current = null;
    (want === "share" ? shareRef : createRef).current?.focus();
  }, [image]);

  // La imagen creada vive como URL de objeto: se libera al cambiarla o al cerrar.
  useEffect(() => () => { if (image) URL.revokeObjectURL(image.url); }, [image]);

  // La tarjeta se maqueta a 1080×1920; la vista previa la escala al ancho de su caja (zoom incluido).
  const hasCard = week !== undefined;
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / STORY_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasCard]);

  const countdownAvailable = !!countdown && countdown.kind !== "no";
  const countdownReason = countdown?.kind === "no" ? countdown.reason : "";
  // Si la cuenta deja de estar disponible con el diálogo abierto (pasó la fecha probable), se muestra «La semana».
  const shown: StoryComposition = composition === "cuenta" && !countdownAvailable ? "semana" : composition;

  // Firma de movimiento: al abrir y al cambiar de composición, las plantas brotan una tras otra (una vez; nada
  // con movimiento reducido). html-to-image copia el estilo calculado, que incluye el de Web Animations: antes de
  // cada pasada de la exportación se terminan, así el PNG sale con la tira completa.
  useEffect(() => {
    const node = storyRef.current;
    if (!node || image) return;
    node.querySelectorAll("[data-story-plant]").forEach((el, i) =>
      playOnce(el, [{ opacity: 0, transform: "translateY(1.8cqw)" }, { opacity: 1, transform: "none" }], {
        duration: 560,
        delay: 140 + i * 90,
        easing: EASE_OUT_EXPO,
        fill: "backwards",
      })
    );
  }, [shown, hasCard, image]);

  // Los nombres: solo los reales (nada de «Invitado» ni de un rol) y, con vínculo, el de la pareja.
  const reader: StoryPerson = { name: profile?.name, role: profile?.role === "papa" ? "papa" : "mama" };
  const linked = !!people?.pid && !people.removed && people.memberCount >= 2;
  const other: StoryPerson | null = linked ? { name: people.partnerName, role: people.partnerRole ?? (reader.role === "mama" ? "papa" : "mama") } : null;
  const couple = coupleLine(other ? [reader, other] : [reader]);

  const weekData = week !== undefined ? getWeekData(week, profile?.comparisonTheme ?? "frutas") : null;
  const size = weekData ? splitSize(weekData.size) : null;
  const needsPhoto = shown === "foto" && !customImage;

  const model: StoryCardModel | null =
    week !== undefined && weekData && size && countdown
      ? {
          composition: shown,
          week,
          couple: showNames ? couple : null,
          size: { label: size.label, length: weekData.length, weight: weekData.weight },
          countdown,
          photo: customImage,
          dateText: STORY_DATE.format(asOf),
        }
      : null;

  const pickComposition = (id: StoryComposition) => {
    if (isGenerating) return; // lo que se está exportando no cambia a mitad de camino
    if (id === "cuenta" && !countdownAvailable) {
      setNotice(countdownReason);
      return;
    }
    setNotice(null);
    setComposition(id);
  };

  // La foto se guarda reducida y como data: (no blob:). En Safari una URL blob: no se puede volver a
  // descargar al exportar, y una foto de 12 MP dentro de la imagen exportada la hace fallar.
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // permite elegir otra vez la misma foto
    if (!file) return;
    setError(null);
    try {
      setCustomImage(await photoToDataUrl(file));
    } catch {
      setError("No pudimos usar esa foto. Prueba con otra.");
    }
  };

  const generateStory = async () => {
    const node = storyRef.current;
    if (!node || needsPhoto) return;
    setIsGenerating(true);
    setError(null);
    // Lo que se exporta es el estado final: si alguna planta aún está brotando, termina ya (antes de cada pasada).
    const settle = () => node.getAnimations?.({ subtree: true }).forEach((a) => a.finish());
    try {
      settle();
      if (typeof document !== "undefined" && document.fonts?.ready) await document.fonts.ready;
      if (!fontCssRef.current) {
        const css = await getFontEmbedCSS(node);
        if (!fontCssLooksComplete(css)) throw new Error("story-fonts");
        fontCssRef.current = css;
      }
      // Exacto a 1080×1920 desde el nodo sin escalar (la escala vive en un ancestro): lo que se aprobó es lo que se publica.
      const options = {
        canvasWidth: STORY_W,
        canvasHeight: STORY_H,
        pixelRatio: 1,
        cacheBust: false,
        backgroundColor: getComputedStyle(node).getPropertyValue("--ground").trim() || undefined,
        fontEmbedCSS: fontCssRef.current,
      };
      // WebKit (iPhone y Safari) a veces dibuja las imágenes en blanco en la primera pasada: se calienta una vez.
      if (isWebKitBrowser()) {
        settle();
        const warm = await toCanvas(node, options).catch(() => null);
        if (warm) { warm.width = 0; warm.height = 0; }
      }
      settle();
      const canvas = await toCanvas(node, options);
      if (canvas.width !== STORY_W || canvas.height !== STORY_H) throw new Error("story-size");
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      canvas.width = 0;
      canvas.height = 0;
      if (!blob) throw new Error("story-blob");
      if (!aliveRef.current) return; // se cerró mientras se preparaba: nada que mostrar ni que liberar después
      focusAfterRef.current = "share";
      setImage({ blob, url: URL.createObjectURL(blob) });
    } catch (err) {
      console.error("Error generating story:", err);
      setError(
        (err as Error)?.message === "story-fonts"
          ? "No pudimos preparar la letra de la tarjeta. Revisa tu conexión e inténtalo de nuevo."
          : "No se pudo crear la imagen. Inténtalo de nuevo."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const shareStory = async () => {
    if (!image || week === undefined) return;
    const fileName = `pandajr-semana-${week}.png`;
    const download = () => {
      const a = document.createElement("a");
      a.href = image.url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };
    const file = new File([image.blob], fileName, { type: "image/png" });
    if (!navigator.share || !navigator.canShare?.({ files: [file] })) {
      download();
      return;
    }
    try {
      await navigator.share({
        title: `¡Estamos en la semana ${week}!`,
        text: !size
          ? `¡Estamos en la semana ${week}!`
          : sizePhrase(size.label).natural
            ? `¡Estamos en la semana ${week}! Nuestro bebé ya es ${lowerFirst(sizePhrase(size.label).text)}.`
            : `¡Estamos en la semana ${week}! Nuestro bebé ya tiene el tamaño de: ${size.label.toLocaleLowerCase("es")}.`,
        files: [file],
      });
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") download();
    }
  };

  // Lo que dice la vista previa al lector de pantalla (la tarjeta en sí es imagen).
  const previewSummary = model
    ? [
        STORY_COMPOSITIONS.find((c) => c.id === shown)?.name,
        model.couple?.line,
        `semana ${model.week}`,
        shown === "semana" ? `${lowerFirst(measuresPhrase(model.size.length, model.size.weight))}, ${lowerFirst(sizePhrase(model.size.label).text)}` : null,
        shown === "foto" ? (model.photo ? "la tira termina en su foto" : "falta elegir la foto") : null,
        shown === "cuenta" && model.countdown.kind === "dias" ? `${countdownText(model.countdown).lead} ${countdownText(model.countdown).number} para la fecha probable`.toLocaleLowerCase("es") : null,
        shown === "cuenta" && model.countdown.kind === "hoy" ? "hoy es la fecha probable" : null,
      ].filter(Boolean).join(", ")
    : "";

  return (
    <ModalPortal>
    <div
      // En el teléfono se apoya abajo (como las hojas): centrada, su cabecera caería en el desenfoque de iOS.
      className={`fixed inset-0 ${Z_CLASS.dialog} flex items-end justify-center bg-scrim px-4 pt-4 pb-[max(1rem,var(--safe-bottom))] sm:items-center sm:pb-4`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div {...dialogProps} className={`${dialogPanel} max-h-[min(92dvh,var(--sheet-max))] max-w-sm rounded-3xl shadow-dialog`}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3 max-[300px]:px-3">
          <h2 id="panda-story-titulo" className="flex min-w-0 items-center gap-2 font-display text-title text-ink">
            <Camera size={22} strokeWidth={1.75} className="shrink-0 text-terracotta-ink max-[300px]:hidden" aria-hidden="true" /> Tarjeta de la semana
          </h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar la tarjeta de la semana" className={dialogClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {!model ? (
          <div className="space-y-1.5 px-6 py-8 text-center">
            {facts.gate === "revisar" ? (
              <>
                <p className="font-display text-subtitle text-ink">Revisa la fecha en Ajustes</p>
                <p className="text-meta text-ink-muted">La fecha probable quedó fuera de rango. Corrígela y la tarjeta mostrará la semana de verdad.</p>
              </>
            ) : facts.gate === "temprano" ? (
              // Semana confirmada pero menor de 4: pedir que la confirme sería un callejón sin salida.
              <>
                <p className="font-display text-subtitle text-ink">La tarjeta estará disponible desde la semana 4</p>
                <p className="text-meta text-ink-muted">Muestra la semana y el tamaño del bebé, que antes de la semana 4 todavía no se puede medir.</p>
              </>
            ) : (
              <>
                <p className="font-display text-subtitle text-ink">Primero confirma la semana de embarazo</p>
                <p className="text-meta text-ink-muted">La tarjeta muestra la semana y el tamaño del bebé. Confirma la semana en Ajustes para crearla.</p>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center gap-5 overflow-y-auto p-5">
            <div ref={boxRef} className="relative aspect-[9/16] w-[270px] max-w-full shrink-0 overflow-hidden rounded-[2rem] ring-1 ring-line-strong sm:w-[288px]">
              {/* La escala vive en este ancestro, nunca en la tarjeta: la exportación lee el nodo a 1080×1920. */}
              <div aria-hidden="true" className="absolute left-0 top-0 origin-top-left" style={{ width: STORY_W, height: STORY_H, transform: `scale(${scale})` }}>
                <PandaStoryCard ref={storyRef} model={model} />
              </div>
              <p className="sr-only">Vista previa de la tarjeta: {previewSummary}.</p>
              {image && (
                // eslint-disable-next-line @next/next/no-img-element -- vista previa de la imagen creada (blob:)
                <img src={image.url} alt={`Tarjeta de la semana ${model.week}, lista para compartir`} className="absolute inset-0 z-20 h-full w-full" />
              )}
            </div>

            {error && (
              <p role="alert" className="w-full text-center text-meta font-bold text-terracotta-ink">{error}</p>
            )}

            <div className="flex w-full flex-col gap-3">
              {!image ? (
                <>
                  <div className="flex w-full flex-wrap justify-center gap-2" role="group" aria-label="Qué cuenta la tarjeta">
                    {STORY_COMPOSITIONS.map((c) => {
                      const unavailable = c.id === "cuenta" && !countdownAvailable;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          aria-pressed={shown === c.id}
                          aria-disabled={unavailable || undefined}
                          aria-describedby={unavailable ? "panda-story-cuenta-motivo" : undefined}
                          disabled={isGenerating}
                          onClick={() => pickComposition(c.id)}
                          className={`${chip(shown === c.id)} ${unavailable ? "opacity-60" : ""}`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                  {!countdownAvailable && <p id="panda-story-cuenta-motivo" className="sr-only">{countdownReason}</p>}
                  {notice && <p role="status" className="text-center text-meta text-ink-muted">{notice}</p>}

                  {shown === "foto" && (
                    <>
                      <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handleImageUpload} />
                      <button type="button" disabled={isGenerating} onClick={() => fileInputRef.current?.click()} className={`w-full ${btnOutline}`}>
                        <ImagePlus size={20} strokeWidth={1.75} className="shrink-0 text-ink-muted" aria-hidden="true" />
                        {customImage ? "Cambiar la foto" : "Elegir foto o ecografía"}
                      </button>
                    </>
                  )}

                  {couple && (
                    <ListGroup tone="inset">
                      <ListRow title="Con sus nombres" meta={couple.line} toggle={{ checked: showNames, onChange: setShowNames, disabled: isGenerating }} />
                    </ListGroup>
                  )}

                  <button
                    ref={createRef}
                    type="button"
                    onClick={() => void generateStory()}
                    disabled={isGenerating || needsPhoto}
                    aria-describedby={needsPhoto ? "panda-story-falta-foto" : undefined}
                    className={`w-full min-h-[52px]! ${btnPrimary}`}
                  >
                    {isGenerating ? (
                      <LoaderCircle size={20} className="shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    ) : (
                      <ImageIcon size={20} className="shrink-0" aria-hidden="true" />
                    )}
                    {/* La tarjeta ya está a la vista: el botón prepara la imagen que se comparte. */}
                    {isGenerating ? "Preparando la imagen…" : "Preparar para compartir"}
                  </button>
                  {needsPhoto && (
                    <p id="panda-story-falta-foto" className="text-center text-meta text-ink-muted">
                      Elige una foto para esta versión.
                    </p>
                  )}
                </>
              ) : (
                <div className="flex gap-2">
                  <button ref={shareRef} type="button" onClick={() => void shareStory()} className={`flex-1 min-h-[52px]! ${btnSage}`}>
                    <Share2 size={20} className="shrink-0" aria-hidden="true" /> Compartir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      focusAfterRef.current = "create";
                      setImage(null);
                    }}
                    className={`flex-1 min-h-[52px]! ${btnOutline}`}
                  >
                    Editar
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
    </ModalPortal>
  );
}

export function ReproductorView({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  // Diálogo modal: Escape, foco inicial en "Cerrar", trampa de Tab, fondo inerte y scroll bloqueado.
  const { dialogProps } = useModalDialog({ open: true, onClose, initialFocusRef: closeRef, labelledBy: "panda-audio-titulo" });
  const [activeTab, setActiveTab] = useState<"dormir" | "estimulacion" | "latidos">("dormir");
  const [isPlaying, setIsPlaying] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Listas oficiales de Spotify, comprobadas por su título (open.spotify.com/oembed, 2026-09-30). Antes había
  // ids equivocados («Indie Running» y «Disney Hits»): al cambiar un id, comprobar el título igual.
  const playlists = {
    // «Sleep»: música ambiental y piano suave para dormir.
    dormir: "https://open.spotify.com/embed/playlist/37i9dQZF1DWZd79rJ6a7lp?utm_source=generator&theme=0",
    // «Calming Classical»: clásica tranquila (no «Classical Essentials», que mezcla piezas enérgicas).
    estimulacion: "https://open.spotify.com/embed/playlist/37i9dQZF1DWVFeEut75IAL?utm_source=generator&theme=0"
  };

  const toggleNoise = () => {
    if (isPlaying) {
      if (sourceRef.current) {
        sourceRef.current.stop();
        sourceRef.current.disconnect();
      }
      setIsPlaying(false);
    } else {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtor();
      }
      const ctx = audioCtxRef.current;

      if (ctx.state === 'suspended') ctx.resume();

      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = data[i];
        data[i] *= 3.5;
      }

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(filter);
      filter.connect(ctx.destination);
      source.start();

      sourceRef.current = source;
      setIsPlaying(true);
    }
  };

  useEffect(() => {
    return () => {
      if (sourceRef.current) sourceRef.current.stop();
      if (audioCtxRef.current) audioCtxRef.current.close();
    };
  }, []);

  const tabs = [
    { id: "dormir" as const, label: "Dormir", icon: <Moon size={15} aria-hidden="true" /> },
    { id: "estimulacion" as const, label: "Clásica", icon: <Music size={15} aria-hidden="true" /> },
    { id: "latidos" as const, label: "Ruido", icon: <Waves size={15} aria-hidden="true" /> },
  ];

  return (
    <ModalPortal>
    <div
      className={dialogScrim}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div {...dialogProps} className={`${dialogPanel} h-[min(85dvh,var(--sheet-max))] max-h-[min(90dvh,var(--sheet-max))] max-w-md rounded-t-3xl shadow-sheet sm:h-auto sm:rounded-3xl`}>
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 pb-3 pt-4">
          <div className="min-w-0">
            <h2 id="panda-audio-titulo" className="flex items-center gap-2 font-display text-title text-ink">
              <Music size={22} strokeWidth={1.75} className="shrink-0 text-sage-ink" aria-hidden="true" />
              Panda Audio
            </h2>
            <p className="mt-0.5 text-meta text-ink-muted">Música y sonidos para relajarte</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar Panda Audio" className={dialogClose}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto px-5 pb-6 pt-5">
          <div className={segTrack} role="group" aria-label="Tipo de audio">
            {tabs.map((t) => (
              <button key={t.id} type="button" aria-pressed={activeTab === t.id} onClick={() => setActiveTab(t.id)} className={segButton(activeTab === t.id)}>
                {t.icon} {t.label}
              </button>
            ))}
          </div>

          <div className="mt-6 flex flex-1 flex-col">
            <div className="mb-4">
              <h3 className="font-display text-subtitle text-ink">
                {activeTab === "dormir" && "Música para dormir"}
                {activeTab === "estimulacion" && "Música clásica"}
                {activeTab === "latidos" && "Sonido constante"}
              </h3>
              <p className="mt-0.5 text-meta text-ink-muted">
                {activeTab === "dormir" && "Una lista de Spotify para relajarte antes de dormir. Necesita conexión."}
                {activeTab === "estimulacion" && "Música clásica en Spotify para escuchar juntos. Necesita conexión."}
                {activeTab === "latidos" && "Un sonido grave y continuo que a muchas personas les ayuda a relajarse o a dormir."}
              </p>
            </div>

            {activeTab !== "latidos" ? (
              <div className="min-h-[350px] flex-1 overflow-hidden rounded-2xl border border-line bg-surface-sunken">
                <iframe
                  title={activeTab === "dormir" ? "Lista de Spotify para dormir" : "Lista de Spotify de música clásica"}
                  src={activeTab === "dormir" ? playlists.dormir : playlists.estimulacion}
                  width="100%"
                  height="100%"
                  frameBorder="0"
                  allowFullScreen
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  className="block h-full min-h-[350px] w-full"
                ></iframe>
              </div>
            ) : (
              // Sin caja: el botón grande es la pieza (como en Patadas); el estado lo dicen el icono y el anillo.
              <div className="flex flex-1 flex-col items-center justify-center border-y border-line py-8 text-center">
                <button
                  type="button"
                  onClick={toggleNoise}
                  aria-label={isPlaying ? "Detener el ruido marrón" : "Reproducir el ruido marrón"}
                  className={`grid h-32 w-32 place-items-center rounded-full bg-sage-ink text-on-accent ring-8 transition-[background-color,box-shadow] hover:bg-sage-ink-hover ${isPlaying ? "ring-sage/40" : "ring-sage-wash"} ${sosFocusRing}`}
                >
                  {isPlaying ? <Square size={36} className="fill-current" aria-hidden="true" /> : <Play size={36} className="ms-1.5 fill-current" aria-hidden="true" />}
                </button>

                <h4 className="mt-7 font-display text-subtitle text-ink">Ruido marrón</h4>
                <p className="mt-1 max-w-xs text-meta text-ink-muted">Se genera en el teléfono: sin anuncios y sin conexión. Se detiene al cerrar Panda Audio.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
