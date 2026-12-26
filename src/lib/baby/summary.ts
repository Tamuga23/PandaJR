// Resumen para el pediatra: lo anotado, ordenado como lo pregunta un médico. Texto plano para copiar o compartir.
// Solo dice lo que hay: lo que falta por anotar se nombra como tal.
import { ageLabel, gestationLabel, type BabyAge, type BabyProfile } from "./age";
import { growthDays, metricValue, METRIC_LABEL, percentileLabel, withBirth, zScore, type GrowthMetric, type Measurement } from "./growth";
import { NI_VACCINES, monthLabel } from "./health";
import { formatSpan, lastDays, type LogEntry, type Med } from "./log";
import { dueMilestones } from "./milestones";
import { formatCm, formatWeight } from "./units";

export type SummaryInput = {
  baby: BabyProfile;
  age: BabyAge;
  now: number;
  entries: readonly LogEntry[];
  measurements: readonly Measurement[];
  vaccines: Readonly<Record<string, { at: string }>>;
  extraVaccines: readonly { name: string; at: string }[];
  /** null: no aplica el esquema de Nicaragua. */
  scheduleApplies: boolean;
  marks: Readonly<Record<string, { mark: string }>>;
  meds: readonly Med[];
  questions: string;
};

const date = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}/${y}`;
};
const time = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()}/${d.getMonth() + 1}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const avg = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

export function buildSummary(i: SummaryInput): string {
  const { baby, age } = i;
  const out: string[] = [];
  const section = (title: string, lines: (string | false | undefined)[]) => {
    const real = lines.filter((l): l is string => !!l);
    if (real.length) out.push(`${title}\n${real.map((l) => `- ${l}`).join("\n")}`);
  };

  out.push(`${baby.name ?? "Bebé"}, ${ageLabel(age)}${age.corrected ? ` (edad corregida: ${age.corrected.days < 0 ? "aún no llega a su fecha probable" : ageLabel(age.corrected)})` : ""}`);

  section("Nacimiento", [
    `${date(baby.birthDate)}${baby.gestationDays ? `, a las ${gestationLabel(baby.gestationDays)}` : ""}`,
    baby.delivery && (baby.delivery === "cesarea" ? "Cesárea" : "Parto vaginal"),
    [baby.birthWeightG && formatWeight(baby.birthWeightG), baby.birthLengthCm && formatCm(baby.birthLengthCm), baby.birthHeadCm && `cabeza ${formatCm(baby.birthHeadCm)}`].filter(Boolean).join(", "),
    baby.notes && `Alergias o condiciones: ${baby.notes}`,
  ]);

  const all = withBirth(baby, i.measurements).filter((m) => m.id !== "nacimiento");
  const growth = (["weight", "length", "head"] as GrowthMetric[]).map((metric) => {
    const last = [...all].reverse().find((m) => metricValue(m, metric) !== undefined);
    if (!last) return undefined;
    const v = metricValue(last, metric)!;
    const days = growthDays(baby, last.at, age);
    const z = baby.sex && days !== null ? zScore(metric, baby.sex, days, v) : null;
    return `${METRIC_LABEL[metric]}: ${metric === "weight" ? formatWeight(last.weightG!) : formatCm(v)} el ${date(last.at)}${z !== null ? `, ${percentileLabel(z).toLowerCase()} (OMS)` : ""}`;
  });
  section("Crecimiento", growth.some(Boolean) ? growth : ["Sin medidas anotadas después del nacimiento"]);

  // Promedios de días completos (hoy va a medias).
  const days = lastDays(i.entries, i.now, 8).slice(0, -1).filter((d) => d.entries >= 3);
  const feeding = baby.feeding === "pecho" ? "Pecho" : baby.feeding === "formula" ? "Fórmula" : baby.feeding === "mixta" ? "Pecho y fórmula" : undefined;
  section(`Últimos días${days.length ? ` (promedio de ${days.length} ${days.length === 1 ? "día anotado" : "días anotados"})` : ""}`, [
    feeding && `Alimentación: ${feeding}`,
    days.length > 0 && `Tomas de leche: ${avg(days.map((d) => d.feeds)).toFixed(1)} al día${days.some((d) => d.ml > 0) ? `, ${Math.round(avg(days.map((d) => d.ml)))} ml en biberón` : ""}`,
    days.length > 0 && `Pañales: ${avg(days.map((d) => d.wet)).toFixed(1)} mojados y ${avg(days.map((d) => d.dirty)).toFixed(1)} sucios al día`,
    days.length > 0 && days.some((d) => d.sleepMs > 0) && `Sueño: ${formatSpan(avg(days.map((d) => d.sleepMs)))} al día`,
    days.length === 0 && "Sin suficientes anotaciones para un promedio",
  ]);

  const temps = i.entries.filter((e) => e.kind === "temp" && e.at > i.now - 7 * 86_400_000).sort((a, b) => b.at - a.at);
  section("Temperaturas de los últimos 7 días", temps.slice(0, 12).map((e) => `${e.tempC!.toFixed(1)} °C el ${time(e.at)}${e.site ? ` (${e.site})` : ""}`));

  const given = (m: Med) => i.entries.filter((e) => e.kind === "med" && e.medId === m.id).sort((a, b) => b.at - a.at)[0];
  section("Medicinas", i.meds.filter((m) => !m.off).map((m) => `${m.name}: ${m.dose}${m.everyH ? `, cada ${m.everyH} horas` : ""}${given(m) ? `. Última: ${time(given(m).at)}` : ""}`));

  const done = NI_VACCINES.filter((v) => i.vaccines[v.id]);
  const missing = i.scheduleApplies ? NI_VACCINES.filter((v) => v.month <= age.months && !i.vaccines[v.id]) : [];
  section("Vacunas", [
    done.length > 0 && `Puestas: ${done.map((v) => `${v.name}${v.dose && v.dose !== "Dosis única" ? ` ${v.dose.toLowerCase()}` : ""} (${date(i.vaccines[v.id].at)})`).join("; ")}`,
    i.extraVaccines.length > 0 && `Otras: ${i.extraVaccines.map((v) => `${v.name} (${date(v.at)})`).join("; ")}`,
    missing.length > 0 && `Sin anotar para su edad: ${missing.map((v) => `${v.name}, ${monthLabel(v.month).toLowerCase()}`).join("; ")}`,
  ]);

  const notYet = dueMilestones((age.corrected && age.corrected.days >= 0 ? age.corrected : age).months).flatMap((g) => g.items.filter((m) => i.marks[m.id]?.mark === "todavia").map((m) => `${m.text} (lista de ${g.label})`));
  section("Todavía no hace", notYet);

  const questions = i.questions.split("\n").map((q) => q.trim()).filter(Boolean);
  section("Preguntas", questions);
  return out.join("\n\n");
}
