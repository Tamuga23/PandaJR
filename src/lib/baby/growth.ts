// Crecimiento: puntuación z y percentil según los patrones de la OMS (método LMS), y qué decirle a la familia.
// Puro: sin React ni Firebase. La app describe la curva; no diagnostica. Lo que pide una llamada (perder más del
// 10 % del peso al nacer, no recuperarlo a las 2 semanas, salirse de las curvas) lo dice con esas palabras.
import { AGE_KNOTS, HEAD_FOR_AGE, LENGTH_FOR_AGE, LENGTH_KNOTS, WEIGHT_FOR_AGE, WEIGHT_FOR_LENGTH, type LmsTable } from "./growthData";
import { FULL_TERM_DAYS, daysFrom, parseDay, type BabyAge, type BabyProfile, type BabySex } from "./age";

export type GrowthMetric = "weight" | "length" | "head";
/** Una medición: al menos un valor. `at` es el día local en que se midió. */
export type Measurement = { id: string; at: string; weightG?: number; lengthCm?: number; headCm?: number; note?: string };

export const METRIC_LABEL: Record<GrowthMetric, string> = { weight: "Peso", length: "Longitud", head: "Cabeza" };
export const METRIC_UNIT: Record<GrowthMetric, string> = { weight: "kg", length: "cm", head: "cm" };
const TABLE: Record<GrowthMetric, LmsTable> = { weight: WEIGHT_FOR_AGE, length: LENGTH_FOR_AGE, head: HEAD_FOR_AGE };
/** Percentiles que se dibujan (los de las gráficas de la OMS) y su z. */
export const CURVES: readonly { p: number; z: number }[] = [
  { p: 3, z: -1.88079 },
  { p: 15, z: -1.03643 },
  { p: 50, z: 0 },
  { p: 85, z: 1.03643 },
  { p: 97, z: 1.88079 },
];
export const MAX_GROWTH_DAYS = AGE_KNOTS[AGE_KNOTS.length - 1];

type Lms = { l: number; m: number; s: number };

function lmsAt(table: LmsTable, knots: readonly number[], sex: BabySex, x: number): Lms | null {
  if (!Number.isFinite(x) || x < knots[0] || x > knots[knots.length - 1]) return null;
  const col = table[sex];
  let hi = knots.findIndex((k) => k >= x);
  if (hi === 0) hi = 1;
  const lo = hi - 1;
  const t = (x - knots[lo]) / (knots[hi] - knots[lo]);
  const mix = (a: readonly number[]) => a[lo] + (a[hi] - a[lo]) * t;
  return { l: mix(col.l), m: mix(col.m), s: mix(col.s) };
}

const valueAtZ = ({ l, m, s }: Lms, z: number) => (Math.abs(l) < 1e-9 ? m * Math.exp(s * z) : m * (1 + l * s * z) ** (1 / l));

/** z con la corrección de la OMS para los extremos (más allá de ±3, en unidades de la distancia entre 2 y 3 DE). */
function zOf(value: number, lms: Lms): number {
  const { l, m, s } = lms;
  const z = Math.abs(l) < 1e-9 ? Math.log(value / m) / s : ((value / m) ** l - 1) / (l * s);
  if (z > 3) {
    const sd3 = valueAtZ(lms, 3);
    return 3 + (value - sd3) / (sd3 - valueAtZ(lms, 2));
  }
  if (z < -3) {
    const sd3 = valueAtZ(lms, -3);
    return -3 + (value - sd3) / (valueAtZ(lms, -2) - sd3);
  }
  return z;
}

/** z de una medida. `value` en kg (peso) o cm. null fuera de rango (menos de 0 o más de 24 meses). */
export function zScore(metric: GrowthMetric, sex: BabySex, ageDays: number, value: number): number | null {
  if (!(value > 0)) return null;
  const lms = lmsAt(TABLE[metric], AGE_KNOTS, sex, ageDays);
  return lms ? zOf(value, lms) : null;
}

/** Peso para la longitud (kg y cm): dice si el peso va con el tamaño. */
export function zWeightForLength(sex: BabySex, lengthCm: number, weightKg: number): number | null {
  if (!(weightKg > 0)) return null;
  const lms = lmsAt(WEIGHT_FOR_LENGTH, LENGTH_KNOTS, sex, lengthCm);
  return lms ? zOf(weightKg, lms) : null;
}

/** Valor de una curva (percentil por su z) a una edad en días. */
export function curveValue(metric: GrowthMetric, sex: BabySex, ageDays: number, z: number): number | null {
  const lms = lmsAt(TABLE[metric], AGE_KNOTS, sex, ageDays);
  return lms ? valueAtZ(lms, z) : null;
}

/** Percentil 0–100 de una z (distribución normal; aproximación de Abramowitz y Stegun, error < 1e-7). */
export function percentileOf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const tail = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return (z >= 0 ? 1 - tail : tail) * 100;
}

/** "Percentil 40", "Por debajo del percentil 1", "Por encima del percentil 99". */
export function percentileLabel(z: number): string {
  const p = percentileOf(z);
  if (p < 1) return "Por debajo del percentil 1";
  if (p > 99) return "Por encima del percentil 99";
  return `Percentil ${Math.round(p)}`;
}

/** Días con los que se busca en la curva: los de la edad corregida si nació antes de la semana 37. */
export function growthDays(profile: Pick<BabyProfile, "birthDate" | "gestationDays">, day: string, age: BabyAge | null): number | null {
  const birth = parseDay(profile.birthDate);
  const at = parseDay(day);
  if (!birth || !at) return null;
  const days = daysFrom(birth, at);
  if (days < 0) return null;
  return age?.preterm && profile.gestationDays ? days - (FULL_TERM_DAYS - profile.gestationDays) : days;
}

export function metricValue(m: Measurement, metric: GrowthMetric): number | undefined {
  if (metric === "weight") return m.weightG === undefined ? undefined : m.weightG / 1000;
  return metric === "length" ? m.lengthCm : m.headCm;
}

/** Mediciones ordenadas de la más antigua a la más reciente, con la del nacimiento si está en la ficha. */
export function withBirth(profile: BabyProfile, list: readonly Measurement[]): Measurement[] {
  const birth: Measurement[] =
    profile.birthWeightG || profile.birthLengthCm || profile.birthHeadCm
      ? [{ id: "nacimiento", at: profile.birthDate, weightG: profile.birthWeightG, lengthCm: profile.birthLengthCm, headCm: profile.birthHeadCm }]
      : [];
  return [...birth, ...list].sort((a, b) => a.at.localeCompare(b.at) || (a.id === "nacimiento" ? -1 : b.id === "nacimiento" ? 1 : 0));
}

// --- Qué decir ----------------------------------------------------------------------------------------

export type GrowthNote = { level: "ok" | "ask" | "today"; text: string };

const pct = (n: number) => `${Math.round(n)} %`;

/**
 * Primeras dos semanas: el peso se compara con el del nacimiento, no con la curva. Perder hasta un 7 % es lo
 * habitual; más del 10 %, o no haberlo recuperado a los 14 días, pide que lo vean.
 */
export function newbornWeightNote(profile: BabyProfile, list: readonly Measurement[]): GrowthNote | null {
  const birth = parseDay(profile.birthDate);
  const bw = profile.birthWeightG;
  if (!birth || !bw) return null;
  const last = [...list].filter((m) => m.weightG !== undefined && m.at >= profile.birthDate).sort((a, b) => b.at.localeCompare(a.at))[0];
  const at = last && parseDay(last.at);
  if (!last?.weightG || !at) return null;
  const days = daysFrom(birth, at);
  if (days > 30) return null;
  const loss = ((bw - last.weightG) / bw) * 100;
  if (loss > 10) return { level: "today", text: `Pesa ${pct(loss)} menos que al nacer. Más del 10 % es mucho: llama hoy al pediatra para que revisen cómo está comiendo.` };
  if (days >= 14 && loss > 0) return { level: "today", text: "Ya pasaron 2 semanas y aún no recupera el peso con el que nació. Llama hoy al pediatra." };
  if (loss > 7) return { level: "ask", text: `Pesa ${pct(loss)} menos que al nacer. Está en el límite de lo habitual: pide que vean una toma y vuelvan a pesarlo en 1 o 2 días.` };
  if (loss > 0) return { level: "ok", text: `Pesa ${pct(loss)} menos que al nacer. Bajar hasta un 7 % los primeros días es habitual; debe recuperarlo hacia las 2 semanas.` };
  return { level: "ok", text: "Ya está en su peso al nacer o por encima." };
}

/** Lectura de la última medida de una curva y de su cambio respecto de la anterior. */
export function growthNote(metric: GrowthMetric, last: { z: number; days: number }, prev?: { z: number; days: number }): GrowthNote {
  const what = metric === "weight" ? "El peso" : metric === "length" ? "La longitud" : "El tamaño de la cabeza";
  if (Math.abs(last.z) > 3) {
    return { level: "today", text: `${what} está muy lejos de lo habitual para su edad. Revisa que la medida esté bien escrita y, si lo está, llama hoy al pediatra.` };
  }
  if (Math.abs(last.z) > 2) {
    return { level: "ask", text: `${what} está fuera del rango en el que cae la mayoría (entre −2 y +2 desviaciones). Coméntalo con el pediatra: puede ser su forma de crecer, pero le toca a él decirlo.` };
  }
  // Cruzar dos líneas principales de percentil (p. ej. del 50 al 10) son unas 1.3 desviaciones.
  if (prev && last.days - prev.days >= 14 && Math.abs(last.z - prev.z) >= 1.3) {
    return {
      level: "ask",
      text: `${what} cambió de carril: ${last.z < prev.z ? "bajó" : "subió"} bastante respecto de la medida anterior. Muéstrale la gráfica al pediatra.`,
    };
  }
  return { level: "ok", text: `${what} va dentro de lo esperado. Más que el número, importa que siga su propia curva.` };
}
