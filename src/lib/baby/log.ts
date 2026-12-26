// Registro diario: tomas, pañales, sueño, temperatura, medicinas y leche extraída. Los dos teléfonos anotan en el
// mismo sitio (shared_data/baby_log_{aaaa-mm-dd}, por el día local en que empezó). Aquí solo hay lógica pura.
//
// La app nunca concluye de más: solo sabe lo ANOTADO, y así lo dice. Por eso los avisos piden una base mínima de
// anotaciones antes de hablar.
import { dayKey, plusDays } from "./age";
import type { TempSite } from "./symptoms";

export type LogKind = "feed" | "diaper" | "sleep" | "temp" | "med" | "pump";
export type FeedMethod = "pecho" | "biberon" | "solido";
export type Side = "izq" | "der" | "ambos";
export type Milk = "materna" | "formula";
export type StoolColor = "meconio" | "verde" | "amarillo" | "cafe" | "rojo" | "blanco";

export type LogEntry = {
  id: string;
  kind: LogKind;
  /** Inicio, en milisegundos. */
  at: number;
  /** Fin (sueño, pecho). null = sigue en marcha. */
  end?: number | null;
  method?: FeedMethod;
  side?: Side;
  /** Pecho de los dos lados: con cuál terminó (la siguiente toma empieza por ese). */
  lastSide?: "izq" | "der";
  ml?: number;
  milk?: Milk;
  food?: string;
  wet?: boolean;
  dirty?: boolean;
  color?: StoolColor;
  tempC?: number;
  site?: TempSite;
  /** Medicina: ficha de la que salió, nombre y la dosis tal como la escribió el pediatra. */
  medId?: string;
  name?: string;
  dose?: string;
  note?: string;
  byName?: string;
  byRole?: "mama" | "papa";
};

export const KIND_LABEL: Record<LogKind, string> = { feed: "Toma", diaper: "Pañal", sleep: "Sueño", temp: "Temperatura", med: "Medicina", pump: "Extracción" };
export const SIDE_LABEL: Record<Side, string> = { izq: "Izquierdo", der: "Derecho", ambos: "Los dos" };
export const STOOL: Record<StoolColor, { label: string; swatch: string }> = {
  amarillo: { label: "Amarillo", swatch: "#c9a13b" },
  verde: { label: "Verde", swatch: "#6d7b3a" },
  cafe: { label: "Café", swatch: "#7a5636" },
  meconio: { label: "Negro", swatch: "#2b2622" },
  rojo: { label: "Rojo", swatch: "#a03a2c" },
  blanco: { label: "Blanco o gris", swatch: "#d8d2c6" },
};

export type StoolConcern = { level: "red" | "today"; title: string; text: string };
/** Qué hacer con un color de popó a su edad. null: no preocupa. */
export function stoolConcern(color: StoolColor | undefined, ageDays: number): StoolConcern | null {
  if (color === "blanco") return { level: "today", title: "Popó blanco o gris", text: "Puede ser el hígado, y el tiempo importa. Tómale una foto y llama hoy al pediatra." };
  if (color === "rojo") {
    return {
      level: "red",
      title: "Popó rojo",
      text: `Puede ser sangre. Guarda el pañal o tómale una foto y ve a urgencias.${ageDays >= 180 ? " Si comió remolacha u otra cosa roja y está contento, puede ser eso: llama al pediatra y cuéntaselo." : ""}`,
    };
  }
  // Negro y pegajoso es meconio, lo normal de los primeros días.
  if (color === "meconio" && ageDays > 7) {
    return ageDays < 61
      ? { level: "red", title: "Popó negro", text: "Pasada la primera semana puede ser sangre. Guarda el pañal o tómale una foto y ve a urgencias." }
      : { level: "today", title: "Popó negro", text: "Puede ser sangre: tómale una foto y que lo vean hoy. Si toma gotas de hierro puede ser por eso; pregúntalo igual. Si está decaído, vomita o no come, ve a urgencias." };
  }
  return null;
}

const MIN = 60_000;
const HOUR = 3_600_000;
/** Un sueño o una toma en marcha más larga que esto es casi seguro que se olvidó parar. */
export const FORGOTTEN_MS: Record<"sleep" | "feed", number> = { sleep: 14 * HOUR, feed: 90 * MIN };

export const newestFirst = (a: LogEntry, b: LogEntry) => b.at - a.at;

/** Lo que está pasando ahora mismo (sueño o toma sin terminar). */
export function running(entries: readonly LogEntry[], kind: "sleep" | "feed"): LogEntry | null {
  return entries.filter((e) => e.kind === kind && e.end === null).sort(newestFirst)[0] ?? null;
}

export function lastOf(entries: readonly LogEntry[], kind: LogKind, test: (e: LogEntry) => boolean = () => true): LogEntry | null {
  return entries.filter((e) => e.kind === kind && test(e)).sort(newestFirst)[0] ?? null;
}

/**
 * Con qué pecho conviene empezar: el contrario al de la última toma o, si dio los dos, el último (fue el que menos
 * vació). null si no hay toma de pecho anotada.
 */
export function nextSide(entries: readonly LogEntry[]): "izq" | "der" | null {
  const last = lastOf(entries, "feed", (e) => e.method === "pecho" && e.end !== null && !!e.side);
  if (!last) return null;
  if (last.side === "ambos") return last.lastSide ?? null;
  return last.side === "izq" ? "der" : "izq";
}

/** Tomas de leche (los sólidos se cuentan aparte). */
export const isMilk = (e: LogEntry) => e.kind === "feed" && e.method !== "solido";

export function durationMs(e: LogEntry, now: number): number {
  if (e.end === undefined) return 0;
  return Math.max(0, (e.end ?? now) - e.at);
}

/** "25 min", "1 h 05 min", "3 h". */
export function formatSpan(ms: number): string {
  const min = Math.max(0, Math.round(ms / MIN));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")} min` : `${h} h`;
}

/** Cuánto hace: «hace 2 h», o «ahora mismo» si no llega al minuto. */
export const agoText = (ms: number): string => (ms < MIN ? "ahora mismo" : `hace ${formatSpan(ms)}`);

/** Parte de un sueño que cae entre dos instantes (para repartir la noche entre dos días). */
function overlap(e: LogEntry, from: number, to: number, now: number): number {
  const end = e.end ?? now;
  return Math.max(0, Math.min(end, to) - Math.max(e.at, from));
}

export type DayTotals = { day: string; feeds: number; solids: number; wet: number; dirty: number; sleepMs: number; ml: number; entries: number };

/** Totales de un día local. Un sueño que cruza la medianoche se reparte entre los dos días. */
export function dayTotals(entries: readonly LogEntry[], day: Date, now: number): DayTotals {
  const from = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const to = plusDays(day, 1).getTime();
  const out: DayTotals = { day: dayKey(day), feeds: 0, solids: 0, wet: 0, dirty: 0, sleepMs: 0, ml: 0, entries: 0 };
  for (const e of entries) {
    if (e.kind === "sleep") {
      const ms = overlap(e, from, to, now);
      out.sleepMs += ms;
      if (ms > 0) out.entries++;
      continue;
    }
    if (e.at < from || e.at >= to) continue;
    out.entries++;
    if (e.kind === "feed") {
      if (isMilk(e)) out.feeds++;
      else out.solids++;
      out.ml += e.ml ?? 0;
    }
    if (e.kind === "diaper") {
      if (e.wet) out.wet++;
      if (e.dirty) out.dirty++;
    }
  }
  return out;
}

/** Los últimos `n` días, del más antiguo a hoy. */
export function lastDays(entries: readonly LogEntry[], now: number, n = 7): DayTotals[] {
  const today = new Date(now);
  return Array.from({ length: n }, (_, i) => dayTotals(entries, plusDays(today, i - n + 1), now));
}

/** Pañales mojados esperados en 24 h: el día 1 uno, el 2 dos… y desde el quinto, 6 o más. */
export function expectedWet(ageDays: number): number {
  return ageDays >= 4 ? 6 : Math.max(1, ageDays + 1);
}

export type LogAlert = { id: string; level: "red" | "today"; title: string; text: string };

/**
 * Avisos a partir de lo anotado. Solo para las primeras semanas en tomas y pañales, y solo si hay costumbre de
 * anotar (4 tomas o 3 pañales en las últimas 36 horas): sin eso, el silencio no significa nada.
 */
export function logAlerts(entries: readonly LogEntry[], ageDays: number, now: number): LogAlert[] {
  const out: LogAlert[] = [];
  // `now` puede ir unos segundos atrás de lo recién anotado, y los relojes de los dos teléfonos no son iguales.
  const since = (h: number) => entries.filter((e) => e.at > now - h * HOUR && e.at <= now + 10 * MIN);

  // Cada color que preocupa se dice una vez, aunque haya varios pañales iguales.
  const seen = new Set<StoolColor>();
  for (const e of since(24).filter((x) => x.kind === "diaper").sort(newestFirst)) {
    const c = stoolConcern(e.color, ageDays);
    if (!c || !e.color || seen.has(e.color)) continue;
    seen.add(e.color);
    out.push({ id: `popo-${e.id}`, ...c });
  }
  out.sort((a, b) => Number(b.level === "red") - Number(a.level === "red"));

  if (ageDays < 28) {
    const feeds = since(36).filter(isMilk);
    const last = lastOf(entries, "feed", isMilk);
    const busy = running(entries, "feed");
    if (feeds.length >= 4 && last && !busy) {
      const gap = now - (last.end ?? last.at);
      if (gap > 4 * HOUR && gap < 24 * HOUR) {
        out.push({
          id: "sin-toma",
          level: "today",
          title: `${formatSpan(gap)} sin una toma anotada`,
          text: "A esta edad no conviene pasar de 4 horas. Despiértalo para comer; si no quiere o cuesta despertarlo, ve a urgencias. Si ya comió, anótalo.",
        });
      }
    }
  }
  if (ageDays < 90) {
    const first = entries.reduce((m, e) => Math.min(m, e.at), Number.POSITIVE_INFINITY);
    const recent = since(36).filter((e) => e.kind === "diaper");
    const wet = since(24).filter((e) => e.kind === "diaper" && e.wet).length;
    const need = expectedWet(ageDays - 1);
    if (now - first > 24 * HOUR && recent.length >= 3 && ageDays >= 2 && wet < need) {
      out.push({
        id: "pocos-panales",
        level: "today",
        title: `${wet} ${wet === 1 ? "pañal mojado" : "pañales mojados"} en 24 horas`,
        text: `A esta edad se esperan ${need} o más. Si no falta anotar ninguno, llama hoy al pediatra: puede que no esté tomando suficiente.`,
      });
    }
  }
  return out;
}

// --- Medicinas ----------------------------------------------------------------------------------------

/** Una medicina que indicó el pediatra. La dosis es texto suyo: la app no la calcula ni la cambia. */
export type Med = { id: string; name: string; dose: string; everyH?: number; reason?: string; until?: string; off?: boolean };

export type MedStatus = { last: LogEntry | null; next: number | null; tooSoon: boolean };

/** Cuándo toca la siguiente según lo anotado. `tooSoon`: todavía no se cumplen las horas que indicó. */
export function medStatus(med: Med, entries: readonly LogEntry[], now: number): MedStatus {
  const last = lastOf(entries, "med", (e) => e.medId === med.id);
  if (!last || !med.everyH) return { last, next: null, tooSoon: false };
  const next = last.at + med.everyH * HOUR;
  return { last, next, tooSoon: now < next - 15 * MIN };
}

// --- Descripción de una anotación ---------------------------------------------------------------------

const ml = (n: number) => `${n} ml`;

/** Título y detalle de una fila del registro. */
export function describe(e: LogEntry, now: number): { title: string; detail: string } {
  const join = (...parts: (string | undefined | false)[]) => parts.filter(Boolean).join(" · ");
  switch (e.kind) {
    case "feed":
      if (e.method === "solido") return { title: "Comida", detail: join(e.food, e.note) };
      if (e.method === "biberon") return { title: "Biberón", detail: join(e.ml ? ml(e.ml) : undefined, e.milk === "formula" ? "Fórmula" : e.milk === "materna" ? "Leche materna" : undefined, e.note) };
      return { title: "Pecho", detail: join(e.side && SIDE_LABEL[e.side], e.end === null ? "En curso" : e.end ? formatSpan(durationMs(e, now)) : undefined, e.note) };
    case "diaper":
      return { title: e.wet && e.dirty ? "Pañal mojado y sucio" : e.dirty ? "Pañal sucio" : "Pañal mojado", detail: join(e.color && STOOL[e.color].label, e.note) };
    case "sleep":
      return { title: "Sueño", detail: join(e.end === null ? "Durmiendo" : formatSpan(durationMs(e, now)), e.note) };
    case "temp":
      return { title: `${(e.tempC ?? 0).toFixed(1)} °C`, detail: join(e.site === "axila" ? "En la axila" : e.site === "recto" ? "En el recto" : e.site === "oido" ? "En el oído" : e.site === "frente" ? "En la frente" : undefined, e.note) };
    case "med":
      return { title: e.name ?? "Medicina", detail: join(e.dose, e.note) };
    case "pump":
      return { title: "Leche extraída", detail: join(e.ml ? ml(e.ml) : undefined, e.side && SIDE_LABEL[e.side], e.note) };
  }
}

// --- Validación (dato remoto o guardado) --------------------------------------------------------------

const KINDS: readonly LogKind[] = ["feed", "diaper", "sleep", "temp", "med", "pump"];
const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | undefined => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined);
const num = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : undefined);
const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);

export function sanitizeEntry(id: string, raw: unknown): LogEntry | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const kind = oneOf(r.kind, KINDS);
  const at = num(r.at, 1_000_000_000_000, 5_000_000_000_000);
  if (!kind || at === undefined) return null;
  const end = r.end === null ? null : num(r.end, at, 5_000_000_000_000);
  const e: LogEntry = {
    id,
    kind,
    at,
    end,
    method: oneOf(r.method, ["pecho", "biberon", "solido"] as const),
    side: oneOf(r.side, ["izq", "der", "ambos"] as const),
    lastSide: oneOf(r.lastSide, ["izq", "der"] as const),
    ml: num(r.ml, 1, 1000),
    milk: oneOf(r.milk, ["materna", "formula"] as const),
    food: str(r.food, 120),
    wet: r.wet === true || undefined,
    dirty: r.dirty === true || undefined,
    color: oneOf(r.color, Object.keys(STOOL) as StoolColor[]),
    tempC: num(r.tempC, 30, 45),
    site: oneOf(r.site, ["axila", "recto", "oido", "frente"] as const),
    medId: str(r.medId, 40),
    name: str(r.name, 80),
    dose: str(r.dose, 120),
    note: str(r.note, 200),
    byName: str(r.byName, 60),
    byRole: oneOf(r.byRole, ["mama", "papa"] as const),
  };
  for (const k of Object.keys(e) as (keyof LogEntry)[]) if (e[k] === undefined) delete e[k];
  return e;
}
