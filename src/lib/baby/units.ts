// Medidas y fechas como se leen aquí. Peso en kilos y en libras: en Nicaragua se usan los dos, y el carné del hospital suele traer libras y onzas.
const OZ = 28.349523125;

export function toLbOz(g: number): { lb: number; oz: number } {
  const total = Math.round(g / OZ);
  return { lb: Math.floor(total / 16), oz: total % 16 };
}
export const fromLbOz = (lb: number, oz: number): number => Math.round((lb * 16 + oz) * OZ);

/** "3.25 kg" (dos decimales: a esta edad, 100 gramos importan). */
export const formatKg = (g: number): string => `${(g / 1000).toFixed(2)} kg`;
export function formatWeight(g: number): string {
  const { lb, oz } = toLbOz(g);
  return `${formatKg(g)} (${lb} lb ${oz} oz)`;
}
export const formatCm = (cm: number): string => `${Number.isInteger(cm) ? cm : cm.toFixed(1)} cm`;

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** "2 abr" o "2 abr 2028" si no es de este año. */
export const shortDate = (d: Date, today = new Date()) => `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() === today.getFullYear() ? "" : ` ${d.getFullYear()}`}`;

/** Número escrito a mano, con coma o punto. null si no es un número. */
export function parseNumber(v: string): number | null {
  const t = v.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}
