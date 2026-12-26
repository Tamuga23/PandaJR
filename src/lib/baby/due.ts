// Lo que toca a su edad: vacunas del MINSA y controles, del más urgente al más lejano, con su cita si ya la
// agendaron. Lógica pura: la usan Hoy, Juntos y la Agenda, y las tres dicen lo mismo.
import { dayKey, parseDay } from "./age";
import { CHECKUPS, checkupStatus, checkupWindow, daysTo, doseDate, doseStatus, vaccineGroups } from "./health";
import { shortDate } from "./units";

/** «hoy», «en 12 días», «hace 3 semanas»… */
export function relativeDay(date: Date, today: Date): string {
  const d = daysTo(date, today);
  if (d === 0) return "hoy";
  const n = Math.abs(d);
  const span = n < 14 ? `${n} ${n === 1 ? "día" : "días"}` : n < 61 ? `${Math.round(n / 7)} semanas` : `${Math.round(n / 30.4)} meses`;
  return d > 0 ? `en ${span}` : `hace ${span}`;
}

/** Con qué se prellena «Nueva cita». */
export type BabyPreset = { title: string; type: "control" | "vacuna"; rawDate?: string };
/** Una cita de la Agenda, lo justo para reconocerla. */
export type Booking = { title?: unknown; rawDate?: unknown };

export type DueRow = {
  id: string;
  kind: "vacuna" | "control";
  title: string;
  meta: string;
  /** Ya le toca (no «pronto»). */
  now: boolean;
  late: boolean;
  /** Título de su cita, si ya está en la agenda de hoy en adelante. */
  booked?: { title: string; day: string };
};

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Los mismos títulos que ponen Vacunas y Controles al agendar. null: la BCG, que se pone en el hospital. */
export function presetFor(id: string, birthDate: string, today: Date): BabyPreset | null {
  if (id.startsWith("v")) {
    const month = Number(id.slice(1));
    if (!month) return null;
    const due = doseDate(birthDate, month);
    return { title: `Vacunas del bebé: ${month === 12 ? "12 meses (1 año)" : `${month} meses`}`, type: "vacuna", ...(due && daysTo(due, today) > 0 ? { rawDate: dayKey(due) } : {}) };
  }
  const c = CHECKUPS.find((x) => x.id === id);
  const w = c && checkupWindow(birthDate, c);
  return c ? { title: `Control del bebé: ${c.label}`, type: "control", ...(w && daysTo(w.from, today) > 0 ? { rawDate: dayKey(w.from) } : {}) } : null;
}

function bookingFor(id: string, birthDate: string, today: Date, bookings: readonly Booking[]): DueRow["booked"] {
  const preset = presetFor(id, birthDate, today);
  if (!preset) return undefined;
  const want = norm(preset.title);
  const from = dayKey(today);
  const days = bookings
    .flatMap((b) => (typeof b.title === "string" && typeof b.rawDate === "string" && b.rawDate >= from && norm(b.title) === want ? [{ title: b.title, day: b.rawDate }] : []))
    .sort((a, b) => a.day.localeCompare(b.day));
  return days[0];
}

/**
 * Vacunas y controles que tocan, están por tocar o se atrasaron. `vaccineSchedule: false` cuando viven en otro país
 * (la app solo tiene el esquema de Nicaragua).
 */
export function dueRows(
  birthDate: string,
  done: { vaccines: Record<string, unknown>; checkups: Record<string, unknown> },
  today: Date,
  { vaccineSchedule = true, bookings = [] }: { vaccineSchedule?: boolean; bookings?: readonly Booking[] } = {}
): DueRow[] {
  const rows: (DueRow & { at: number })[] = [];
  const push = (row: Omit<DueRow, "booked"> & { at: number }) => {
    const booked = bookingFor(row.id, birthDate, today, bookings);
    const day = booked && parseDay(booked.day);
    rows.push({ ...row, ...(booked && day ? { booked, meta: `Cita el ${shortDate(day, today)}` } : {}) });
  };
  for (const g of vaccineSchedule ? vaccineGroups(12) : []) {
    const missing = g.doses.filter((d) => !done.vaccines[d.id]);
    const st = doseStatus(birthDate, g.month, missing.length === 0, today);
    const due = doseDate(birthDate, g.month);
    if (!due || st === "done" || st === "later") continue;
    push({
      id: `v${g.month}`, kind: "vacuna", at: due.getTime(), now: st !== "soon", late: st === "late",
      title: g.month === 0 ? "BCG, la vacuna del hospital" : `Vacunas ${g.month === 12 ? "del año" : `de los ${g.label}`}`,
      meta: g.month === 0 ? "Si ya se la pusieron, anótenla. Si no, pregunten en el centro de salud" : `${missing.map((d) => d.name).join(", ")}. ${st === "late" ? `Tocaban ${relativeDay(due, today)}: llévalo cuanto antes, no se empieza de cero${missing.some((d) => d.id.startsWith("rota")) ? ". La del rotavirus tiene edad límite: pregunten si todavía la puede recibir" : ""}` : st === "now" ? "Ya le tocan" : `Le tocan ${relativeDay(due, today)}`}`,
    });
  }
  for (const c of CHECKUPS) {
    const st = checkupStatus(birthDate, c, !!done.checkups[c.id], today);
    const w = checkupWindow(birthDate, c);
    // Un control atrasado deja de avisarse cuando ya llega el siguiente (salvo el primero, que no se salta).
    if (!w || st === "done" || st === "later" || (st === "late" && (today.getTime() - w.to.getTime() > 30 * 86_400_000 || c.by === "aap"))) continue;
    push({
      id: c.id, kind: "control", at: w.from.getTime(), now: st !== "soon", late: st === "late",
      title: c.month === undefined ? "Su primer control" : `Control ${c.month === 1 ? "del mes" : c.month === 12 ? "del año" : `de los ${c.label}`}`,
      meta: c.by === "aap" ? `Lo suma un pediatra particular. ${st === "soon" ? `Toca ${relativeDay(w.from, today)}` : "Ya le toca"}` : st === "late" ? "Se pasó la fecha: agéndenlo" : st === "now" ? "Ya le toca" : `Toca ${relativeDay(w.from, today)}`,
    });
  }
  // Con cita ya no urge: baja al final.
  return rows.sort((a, b) => Number(!!a.booked) - Number(!!b.booked) || Number(b.late) - Number(a.late) || a.at - b.at);
}
