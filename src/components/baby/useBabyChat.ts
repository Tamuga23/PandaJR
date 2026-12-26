"use client";

/** Lo que PandaIA necesita saber del bebé para responderle a él y no a «un bebé»: edad, peso y lo anotado. */

import { useMemo } from "react";
import type { AgeParts, BabyAge, BabyProfile } from "@/lib/baby/age";
import { growthDays, percentileLabel, withBirth, zScore } from "@/lib/baby/growth";
import { NI_VACCINES } from "@/lib/baby/health";
import { agoText, dayTotals, formatSpan, isMilk, lastOf, STOOL, type LogEntry } from "@/lib/baby/log";
import { dueMilestones } from "@/lib/baby/milestones";
import { maskName, type BabyChatContext } from "@/lib/baby/prompt";
import { toDone, toMeasurements, toMeds, toMilestoneMarks, useBabyDocs, useBabyLog, useClock } from "@/lib/baby/store";
import { TEMP_SITE_LABEL } from "@/lib/baby/symptoms";
import { formatKg } from "@/lib/baby/units";
import { useCallTargets } from "@/lib/useCareTeam";

const ago = (now: number, at: number) => agoText(now - at);

/** Lo anotado, en frases cortas. Vacío si no anotan: el modelo no debe suponer nada de un silencio. */
export function logLines(entries: readonly LogEntry[], now: number): string[] {
  const out: string[] = [];
  const day = entries.filter((e) => e.at > now - 86_400_000);
  if (day.length === 0) return ["Registro: nada anotado en las últimas 24 horas (no significa que no haya pasado)."];
  const feeds = day.filter(isMilk);
  const wet = day.filter((e) => e.kind === "diaper" && e.wet).length;
  const dirty = day.filter((e) => e.kind === "diaper" && e.dirty).length;
  const bottle = feeds.reduce((n, e) => n + (e.ml ?? 0), 0);
  out.push(`Anotado en las últimas 24 horas: ${feeds.length} tomas de leche${bottle ? ` (${bottle} ml en biberón)` : ""}, ${wet} pañales mojados y ${dirty} sucios. Puede faltar algo por anotar.`);
  const sleep = dayTotals(entries, new Date(now - 86_400_000), now).sleepMs;
  if (sleep > 0) out.push(`Ayer anotaron ${formatSpan(sleep)} de sueño.`);
  const feed = lastOf(entries, "feed", isMilk);
  if (feed) out.push(`Última toma de leche: ${feed.end === null ? "en curso" : ago(now, feed.end ?? feed.at)}.`);
  const temp = lastOf(entries, "temp");
  if (temp?.tempC) out.push(`Última temperatura: ${temp.tempC.toFixed(1)} °C${temp.site ? ` en ${TEMP_SITE_LABEL[temp.site].toLowerCase()}` : ""}, ${ago(now, temp.at)}.`);
  const stool = lastOf(entries, "diaper", (e) => !!e.color);
  if (stool?.color) out.push(`Último popó con color anotado: ${STOOL[stool.color].label.toLowerCase()}, ${ago(now, stool.at)}.`);
  const med = lastOf(entries, "med");
  if (med?.name) out.push(`Última medicina anotada: ${med.name}, ${ago(now, med.at)}.`);
  return out;
}

export function useBabyChatContext(baby: BabyProfile | null, age: BabyAge | null, care: AgeParts, active: boolean): BabyChatContext | null {
  const clockNow = useClock(60_000);
  const on = active && !!baby;
  const { entries } = useBabyLog(clockNow, 3, on);
  const { byDoc } = useBabyDocs(["baby_growth", "baby_vaccines", "baby_meds", "baby_milestones"], on);
  const { defaults } = useCallTargets();
  const nica = defaults.country === null || defaults.country === "NI";
  return useMemo(() => {
    if (!baby || !age) return null;
    const now = clockNow.getTime();
    const sizes = withBirth(baby, toMeasurements(byDoc.baby_growth));
    const w = [...sizes].reverse().find((m) => m.weightG);
    const days = w ? growthDays(baby, w.at, age) : null;
    const z = w && baby.sex && days !== null ? zScore("weight", baby.sex, days, w.weightG! / 1000) : null;
    const when = w ? Math.max(0, Math.round((now - new Date(`${w.at}T12:00:00`).getTime()) / 86_400_000)) : 0;
    const vaccines = toDone(byDoc.baby_vaccines);
    const marks = toMilestoneMarks(byDoc.baby_milestones);
    return {
      ageDays: age.days,
      ...(age.corrected ? { correctedDays: age.corrected.days } : {}),
      ...(baby.gestationDays ? { gestationDays: baby.gestationDays } : {}),
      sex: baby.sex,
      feeding: baby.feeding,
      delivery: baby.delivery,
      notes: baby.notes && maskName(baby.notes, baby.name),
      weight: w ? `${formatKg(w.weightG!)}${w.id === "nacimiento" ? " al nacer" : `, ${when === 0 ? "hoy" : `hace ${when} ${when === 1 ? "día" : "días"}`}`}${z !== null ? ` (${percentileLabel(z).toLowerCase()} de la OMS)` : ""}` : undefined,
      log: logLines(entries, now),
      vaccinesMissing: !nica ? [] : NI_VACCINES.filter((v) => v.month <= age.months && !vaccines[v.id]).map((v) => v.name),
      meds: toMeds(byDoc.baby_meds).filter((m) => !m.off).map((m) => m.name),
      notYet: dueMilestones(care.months).flatMap((g) => g.items.filter((i) => marks[i.id]?.mark === "todavia").map((i) => i.text)),
    };
  }, [baby, age, care, clockNow, entries, byDoc, nica]);
}
