// Edad del bebé: cronológica (vacunas, controles, urgencias) y corregida (desarrollo, crecimiento, sueño y
// comida si nació antes de la semana 37). Módulo puro y sin dependencias: lo usan el servidor (PandaIA), las
// pantallas y las pruebas. Las fechas "aaaa-mm-dd" son días de calendario LOCALES, como en pregnancy.ts.
//
// La visión de la app llega a los 6 años; hoy el contenido cubre el primero. Las etapas viven en STAGES: para
// seguir creciendo se añaden etapas (y su contenido en guide.ts), no se cambia este cálculo.

export type BabySex = "nino" | "nina";
export type BabyDelivery = "vaginal" | "cesarea";
export type BabyFeeding = "pecho" | "formula" | "mixta";

/** La ficha del bebé (shared_data/baby → items.profile). Solo es obligatoria la fecha de nacimiento. */
export type BabyProfile = {
  name?: string;
  sex?: BabySex;
  /** Día local "aaaa-mm-dd". */
  birthDate: string;
  /** Hora local "HH:MM". */
  birthTime?: string;
  /** Edad gestacional al nacer, en días (39 semanas = 273). Sin ella no se corrige la edad. */
  gestationDays?: number;
  birthWeightG?: number;
  birthLengthCm?: number;
  birthHeadCm?: number;
  delivery?: BabyDelivery;
  feeding?: BabyFeeding;
  /** Alergias o condiciones que anotó la familia (las lleva el resumen para el pediatra y PandaIA). */
  notes?: string;
};

export const DAY_MS = 86_400_000;
/** 37 semanas: antes es prematuro y la edad se corrige. */
export const TERM_DAYS = 37 * 7;
export const FULL_TERM_DAYS = 280;
/** La edad corregida se usa hasta los 24 meses. */
export const CORRECT_UNTIL_MONTHS = 24;

// --- Fechas de calendario -----------------------------------------------------------------------------

export function parseDay(v: unknown): Date | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? date : null;
}

export function dayKey(d: Date): string {
  return `${String(d.getFullYear()).padStart(4, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Días de calendario de `from` a `to` (independiente de la hora y del horario de verano). */
export function daysFrom(from: Date, to: Date): number {
  return Math.round(
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / DAY_MS
  );
}

export function plusDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

/** Mismo día del mes, N meses después (31 de enero + 1 mes = 28 o 29 de febrero). */
export function plusMonths(d: Date, months: number): Date {
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last));
}

/** Meses cumplidos y días sueltos entre dos fechas (0 si `to` es anterior). */
export function monthsBetween(from: Date, to: Date): { months: number; days: number } {
  if (daysFrom(from, to) <= 0) return { months: 0, days: 0 };
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (daysFrom(plusMonths(from, months), to) < 0) months--;
  return { months, days: daysFrom(plusMonths(from, months), to) };
}

// --- Edad ---------------------------------------------------------------------------------------------

export type AgeParts = {
  /** Días de vida (0 el día que nace). Con edad corregida puede ser negativo: aún no llega a su fecha probable. */
  days: number;
  weeks: number;
  /** Meses cumplidos. */
  months: number;
  /** Días sobre los meses cumplidos. */
  monthDays: number;
};

export type BabyAge = AgeParts & {
  /** Nació antes de las 37 semanas (solo si se sabe la edad gestacional). */
  preterm: boolean;
  /** Edad corregida, solo si fue prematuro y tiene menos de 24 meses. */
  corrected: AgeParts | null;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function ageParts(birth: Date, today: Date): AgeParts {
  const days = daysFrom(birth, today);
  const { months, days: monthDays } = monthsBetween(birth, today);
  return { days, weeks: Math.floor(days / 7), months, monthDays };
}

/** null si no hay fecha válida o es futura (nadie nace mañana). */
export function babyAge(profile: Pick<BabyProfile, "birthDate" | "gestationDays"> | null | undefined, today: Date = new Date()): BabyAge | null {
  const birth = parseDay(profile?.birthDate);
  if (!birth || Number.isNaN(today.getTime())) return null;
  const base = ageParts(birth, today);
  if (base.days < 0) return null;
  const gest = profile?.gestationDays;
  const preterm = typeof gest === "number" && gest >= MIN_GESTATION_DAYS && gest < TERM_DAYS;
  const corrected = preterm && base.months < CORRECT_UNTIL_MONTHS ? ageParts(plusDays(birth, FULL_TERM_DAYS - gest), today) : null;
  return { ...base, preterm, corrected };
}

/** La edad que guía desarrollo, crecimiento, sueño y comida: la corregida si la hay (nunca negativa). */
export function careAge(age: BabyAge): AgeParts {
  if (!age.corrected) return age;
  return age.corrected.days < 0 ? { days: 0, weeks: 0, months: 0, monthDays: 0 } : age.corrected;
}

/** "Nació hoy", "5 días", "3 semanas y 2 días", "4 meses y 1 día", "1 año". */
export function ageLabel(a: AgeParts): string {
  if (a.days <= 0) return "Nació hoy";
  if (a.days < 14) return plural(a.days, "día", "días");
  if (a.months < 2) {
    const rest = a.days % 7;
    return `${plural(a.weeks, "semana", "semanas")}${rest ? ` y ${plural(rest, "día", "días")}` : ""}`;
  }
  if (a.months >= 12) {
    const years = Math.floor(a.months / 12);
    const rest = a.months % 12;
    return `${plural(years, "año", "años")}${rest ? ` y ${plural(rest, "mes", "meses")}` : ""}`;
  }
  return `${plural(a.months, "mes", "meses")}${a.monthDays ? ` y ${plural(a.monthDays, "día", "días")}` : ""}`;
}

/** Horas de vida según la hora de nacimiento (para la primera semana); null sin hora. */
export function hoursOld(profile: Pick<BabyProfile, "birthDate" | "birthTime">, now: Date): number | null {
  const birth = parseDay(profile.birthDate);
  const m = /^(\d{1,2}):(\d{2})$/.exec(profile.birthTime ?? "");
  if (!birth || !m) return null;
  birth.setHours(Number(m[1]), Number(m[2]), 0, 0);
  const h = (now.getTime() - birth.getTime()) / 3_600_000;
  return h >= 0 ? h : null;
}

// --- Etapas del primer año ----------------------------------------------------------------------------

export type StageId = "rn" | "s2" | "m1" | "m2" | "m3" | "m4" | "m5" | "m6" | "m7" | "m8" | "m9" | "m10" | "m11" | "m12";

export type Stage = {
  id: StageId;
  /** Nombre en la barra de etapas. */
  label: string;
  /** Con sustantivo, para frases («la primera semana»). */
  long: string;
  /** Mes al que pertenece (las dos primeras etapas son el mes 0): filtra el contenido por edad. */
  month: number;
};

export const STAGES: readonly Stage[] = [
  { id: "rn", label: "Semana 1", long: "la primera semana", month: 0 },
  { id: "s2", label: "Semanas 2 a 4", long: "las semanas 2 a 4", month: 0 },
  { id: "m1", label: "1 mes", long: "el primer mes cumplido", month: 1 },
  { id: "m2", label: "2 meses", long: "los 2 meses", month: 2 },
  { id: "m3", label: "3 meses", long: "los 3 meses", month: 3 },
  { id: "m4", label: "4 meses", long: "los 4 meses", month: 4 },
  { id: "m5", label: "5 meses", long: "los 5 meses", month: 5 },
  { id: "m6", label: "6 meses", long: "los 6 meses", month: 6 },
  { id: "m7", label: "7 meses", long: "los 7 meses", month: 7 },
  { id: "m8", label: "8 meses", long: "los 8 meses", month: 8 },
  { id: "m9", label: "9 meses", long: "los 9 meses", month: 9 },
  { id: "m10", label: "10 meses", long: "los 10 meses", month: 10 },
  { id: "m11", label: "11 meses", long: "los 11 meses", month: 11 },
  { id: "m12", label: "1 año", long: "el primer año", month: 12 },
];

/** Último mes con guía escrita: desde aquí la app dice que la siguiente etapa aún no está. */
export const LAST_GUIDE_MONTH = 12;

export function stageById(id: StageId): Stage {
  return STAGES.find((s) => s.id === id) ?? STAGES[0];
}

/** Etapa que toca por edad (la de cuidado: corregida si fue prematuro). Pasado el año, la última. */
export function stageForAge(a: AgeParts): Stage {
  if (a.days < 7) return STAGES[0];
  if (a.months < 1) return STAGES[1];
  return STAGES[Math.min(a.months, LAST_GUIDE_MONTH) + 1];
}

/** true si algo que vale de `from` a `to` meses (to excluido) toca en ese mes. Sin `to`, hasta el final. */
export function inMonths(month: number, from = 0, to = Number.POSITIVE_INFINITY): boolean {
  return month >= from && month < to;
}

// --- Validación de la ficha ---------------------------------------------------------------------------

/** 22 semanas: por debajo es casi seguro un error al escribir. */
export const MIN_GESTATION_DAYS = 22 * 7;
export const MAX_GESTATION_DAYS = 44 * 7;

const num = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : undefined;
const text = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().replace(/\s+/g, " ");
  return t ? t.slice(0, max) : undefined;
};

/** Dato remoto o guardado: se valida entero. null si no hay una fecha de nacimiento usable. */
export function sanitizeBabyProfile(raw: unknown): BabyProfile | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const birth = parseDay(r.birthDate);
  if (!birth) return null;
  const out: BabyProfile = { birthDate: dayKey(birth) };
  const name = text(r.name, 40);
  if (name) out.name = name;
  if (r.sex === "nino" || r.sex === "nina") out.sex = r.sex;
  if (typeof r.birthTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.birthTime)) out.birthTime = r.birthTime;
  const gest = num(r.gestationDays, MIN_GESTATION_DAYS, MAX_GESTATION_DAYS);
  if (gest !== undefined) out.gestationDays = Math.round(gest);
  const w = num(r.birthWeightG, 300, 7000);
  if (w !== undefined) out.birthWeightG = Math.round(w);
  const l = num(r.birthLengthCm, 20, 70);
  if (l !== undefined) out.birthLengthCm = l;
  const h = num(r.birthHeadCm, 15, 50);
  if (h !== undefined) out.birthHeadCm = h;
  if (r.delivery === "vaginal" || r.delivery === "cesarea") out.delivery = r.delivery;
  if (r.feeding === "pecho" || r.feeding === "formula" || r.feeding === "mixta") out.feeding = r.feeding;
  const notes = text(r.notes, 400);
  if (notes) out.notes = notes;
  return out;
}

/** Edad gestacional al nacer (días) a partir de la fecha probable de parto; undefined si no cuadra. */
export function gestationAtBirth(dueDate: string | undefined, birthDate: string): number | undefined {
  const due = parseDay(dueDate);
  const birth = parseDay(birthDate);
  if (!due || !birth) return undefined;
  const days = FULL_TERM_DAYS - daysFrom(birth, due);
  return days >= MIN_GESTATION_DAYS && days <= MAX_GESTATION_DAYS ? days : undefined;
}

/** "39 semanas y 2 días". */
export function gestationLabel(days: number): string {
  const w = Math.floor(days / 7);
  const d = days % 7;
  return `${plural(w, "semana", "semanas")}${d ? ` y ${plural(d, "día", "días")}` : ""}`;
}
