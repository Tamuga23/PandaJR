"use client";

/**
 * «Hoy» con el bebé (la pestaña Guía desde que nace). De arriba abajo, en el orden en que se necesita a las 3 a. m.:
 * quién es y cuánto tiene, anotar, lo que no puede esperar, lo que toca, el juego del día y los temas de su edad.
 */

import React, { useMemo, useState } from "react";
import { Baby, BookOpen, CalendarClock, HeartPulse, Home, Moon, ShieldCheck, Sparkles, Stethoscope, Syringe, Users, Utensils } from "lucide-react";
import { AuthorChip } from "@/components/AuthorChip";
import { GrowingPlant } from "@/components/GrowingPlant";
import { BotanicalRule, ListGroup, ListRow, RowButton, Section, SectionAction } from "@/components/ui/List";
import { CheckGlyph } from "@/components/ui/CheckGlyph";
import { activityOfDay } from "@/lib/baby/activities";
import { ageLabel, dayKey, LAST_GUIDE_MONTH, stageForAge, type AgeParts, type BabyAge, type BabyProfile } from "@/lib/baby/age";
import { feedingBandFor, sleepBandFor } from "@/lib/baby/guide";
import { CHECKUPS, checkupStatus, checkupWindow, doseDate, doseStatus, vaccineGroups } from "@/lib/baby/health";
import { dayTotals, formatSpan, logAlerts } from "@/lib/baby/log";
import { milestoneGroupFor } from "@/lib/baby/milestones";
import { STAGE_GUIDE } from "@/lib/baby/stages";
import { putItem, readItem, restoreItem, toDone, toMeds, toMilestoneMarks, toPlayed, useBabyDocs, useBabyLog, useClock } from "@/lib/baby/store";
import { babyTasksFor, type BabyTask } from "@/lib/baby/tasks";
import { ActivityBody, markPlayed } from "./DevelopmentView";
import { relativeDay } from "./HealthViews";
import { QuickLog } from "./QuickLog";
import { StageAdvice } from "./TopicViews";
import type { BabyToolId } from "./types";
import { btnSage, cx, focusRing, StatusNote, Verdict, type ShowToast } from "./ui";

/** La planta del primer año: brota con él y florece al cumplir uno (GrowingPlant mide en semanas de embarazo). */
export const plantWeek = (weeksOld: number) => Math.min(42, 3 + Math.floor((Math.min(weeksOld, 52) * 39) / 52));

/** La próxima cita, como la cuenta la cabecera: «en 3 días · 5 jun a las 10:00». */
export type NextEvent = { title: string; when: string } | null;

export function BabyToday({
  baby,
  age,
  care,
  isMom,
  showToast,
  onOpenTool,
  onOpenSymptoms,
  onEditBaby,
  nextEvent,
  onOpenEvent,
  momCard,
  active,
}: {
  baby: BabyProfile;
  age: BabyAge;
  care: AgeParts;
  isMom: boolean;
  showToast: ShowToast;
  onOpenTool: (tool: BabyToolId) => void;
  onOpenSymptoms: () => void;
  onEditBaby: () => void;
  nextEvent: NextEvent;
  onOpenEvent: () => void;
  /** «¿Cómo se siente mamá?» (la misma tarjeta del embarazo). */
  momCard?: React.ReactNode;
  active: boolean;
}) {
  const clockNow = useClock(30_000);
  const now = clockNow.getTime();
  const today = dayKey(clockNow);
  const { entries, status: logStatus } = useBabyLog(clockNow, 3, active);
  const { byDoc, status } = useBabyDocs(["baby_vaccines", "baby_checkups", "baby_tasks", "baby_milestones", "baby_play", "baby_meds"], active);
  const done = useMemo(() => ({ vaccines: toDone(byDoc.baby_vaccines), checkups: toDone(byDoc.baby_checkups), tasks: toDone(byDoc.baby_tasks) }), [byDoc]);
  const marks = useMemo(() => toMilestoneMarks(byDoc.baby_milestones), [byDoc]);
  const played = useMemo(() => toPlayed(byDoc.baby_play), [byDoc]);
  const meds = useMemo(() => toMeds(byDoc.baby_meds), [byDoc]);
  const [skip, setSkip] = useState(0);

  const month = care.months;
  const stage = stageForAge(care);
  const guide = STAGE_GUIDE[stage.id];
  const known = status === "ready" || status === "cached";
  const logKnown = logStatus === "ready" || logStatus === "cached";
  const alerts = logAlerts(entries, age.days, now);
  const totals = dayTotals(entries, clockNow, now);
  const game = activityOfDay(month, today, played, skip);
  const past = age.months > LAST_GUIDE_MONTH;

  const agenda = known ? dueRows(baby.birthDate, done, clockNow) : [];
  const tasks = known ? babyTasksFor(age.days, (id) => !!done.tasks[id]).filter((t) => t.open !== "b-vacunas" || !t.id.startsWith("vac-")) : [];
  const mine = isMom ? "mama" : "papa";
  const pending = tasks.filter((t) => !done.tasks[t.id]).sort((a, b) => rank(a, mine) - rank(b, mine));
  const finished = tasks.filter((t) => done.tasks[t.id]);
  const group = milestoneGroupFor(month);
  const reviewed = group.items.filter((i) => marks[i.id]).length;
  const milestonesDue = known && month >= group.month - 1 && reviewed < group.items.length;

  const toggleTask = (t: BabyTask) => {
    const old = readItem("baby_tasks", t.id);
    void putItem("baby_tasks", t.id, old ? null : { at: today });
    if (!old) showToast("Listo", () => void putItem("baby_tasks", t.id, null));
    else showToast("Vuelve a estar pendiente", () => void restoreItem("baby_tasks", t.id, old));
  };

  const sleep = sleepBandFor(month);
  const feed = feedingBandFor(month);
  const topics: { id: BabyToolId; title: string; meta: string; icon: React.ReactNode }[] = [
    { id: "b-sueno", title: "Sueño", meta: `De ${sleep.total[0]} a ${sleep.total[1]} horas al día. Siestas: ${sleep.naps.toLowerCase()}`, icon: <Moon size={20} strokeWidth={1.75} /> },
    { id: "b-comer", title: "Comer", meta: feed.solids ?? (baby.feeding === "formula" ? feed.formula : feed.milk), icon: <Utensils size={20} strokeWidth={1.75} /> },
    { id: "b-higiene", title: "Higiene y cuidado", meta: month < 1 ? "Ombligo, baño con esponja y pañal" : month < 6 ? "Baño, piel, calor y mosquitos" : "Baño, dientes, piel y mosquitos", icon: <Baby size={20} strokeWidth={1.75} /> },
    { id: "b-llanto", title: "Llanto", meta: month < 4 ? "Qué pide y cómo calmarlo" : "Qué pide, y cuándo preocupa", icon: <HeartPulse size={20} strokeWidth={1.75} /> },
    { id: "b-seguridad", title: "Seguridad", meta: month < 4 ? "Cuna, carro y visitas" : "La casa a su altura", icon: <ShieldCheck size={20} strokeWidth={1.75} /> },
    { id: "b-ustedes", title: "Ustedes dos", meta: age.days < 45 ? "Recuperación, ánimo y papeles" : "Ánimo, equipo y trabajo", icon: <Users size={20} strokeWidth={1.75} /> },
  ];

  return (
    <div className="flex flex-col gap-10 px-[var(--gutter)] pt-6 pb-10 lg:px-8">
      {/* Quién es y cuánto tiene */}
      <section aria-labelledby="hoy-bebe">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <GrowingPlant week={plantWeek(age.weeks)} size={88} title="" />
          <div className="min-w-[10rem] flex-1">
            <h2 id="hoy-bebe" className="font-display text-display text-ink break-words">{baby.name ?? "Tu bebé"}</h2>
            <p className="font-display text-subtitle text-ink">{ageLabel(age)}</p>
            {age.corrected && <p className="text-meta text-ink-muted">{age.corrected.days < 0 ? "Aún no llega a su fecha probable" : `Edad corregida: ${ageLabel(age.corrected).toLowerCase()}`}</p>}
          </div>
          <button type="button" onClick={onEditBaby} aria-haspopup="dialog" className={`inline-flex min-h-11 items-center rounded-full px-3 text-meta font-bold text-terracotta-ink transition-colors hover:bg-surface-hover ${focusRing}`}>Ficha</button>
        </div>
        <p className="mt-3 text-body text-ink">{past ? "Cumplió su primer año. La guía de esta app llega por ahora hasta aquí: el registro, las vacunas, las curvas y PandaIA siguen funcionando." : guide.now}</p>
      </section>

      {/* Anotar */}
      <section aria-labelledby="hoy-anotar" className="-mt-3">
        <div className="mb-2 flex items-end justify-between gap-3">
          <h2 id="hoy-anotar" className="font-display text-subtitle text-ink">Anotar</h2>
          <SectionAction onClick={() => onOpenTool("b-registro")} className="-mb-1.5">Ver el registro</SectionAction>
        </div>
        <QuickLog entries={entries} ready={logKnown} now={now} age={age} month={month} feeding={baby.feeding} meds={meds} showToast={showToast} onManageMeds={() => onOpenTool("b-medicinas")} />
        {logKnown && totals.entries > 0 && (
          <p className="mt-3 text-meta text-ink-muted tabular-nums">
            Hoy: {totals.feeds} {totals.feeds === 1 ? "toma" : "tomas"}, {totals.wet} {totals.wet === 1 ? "pañal mojado" : "pañales mojados"}, {totals.dirty} {totals.dirty === 1 ? "sucio" : "sucios"} y {formatSpan(totals.sleepMs)} de sueño.
          </p>
        )}
      </section>

      {alerts.length > 0 && <div className="flex flex-col gap-3">{alerts.map((a) => <Verdict key={a.id} level={a.level === "info" ? "home" : a.level} title={a.title} text={a.text} />)}</div>}

      <ListGroup edges className="-my-4">
        <ListRow onClick={onOpenSymptoms} aria-haspopup="dialog" tone="danger" leading={<HeartPulse size={20} strokeWidth={1.75} />} title="¿Algo no está bien?" meta="Señales de urgencia, síntomas y primeros auxilios" trailing="chevron" />
      </ListGroup>

      {/* Lo que toca */}
      <Section title="Lo que toca">
        {!known ? <StatusNote>Cargando lo que ya hicieron…</StatusNote> : (
          <>
            {nextEvent && (
              <ListGroup>
                <ListRow onClick={onOpenEvent} aria-haspopup="dialog" leading={<CalendarClock size={20} strokeWidth={1.75} />} title={nextEvent.title} meta={nextEvent.when} trailing="chevron" />
              </ListGroup>
            )}
            {agenda.length === 0 && pending.length === 0 && !milestonesDue && !nextEvent && <StatusNote>Nada pendiente para su edad.</StatusNote>}
            <ListGroup className={nextEvent ? "border-t border-line" : undefined}>
              {agenda.map((a) => (
                <ListRow
                  key={a.id}
                  leading={a.kind === "vacuna" ? <Syringe size={20} strokeWidth={1.75} className={a.late ? "text-terracotta-ink" : undefined} /> : <Stethoscope size={20} strokeWidth={1.75} className={a.late ? "text-terracotta-ink" : undefined} />}
                  title={a.title}
                  meta={a.meta}
                  trailing={<RowButton tone={a.now ? "primary" : "default"} onClick={() => onOpenTool(a.kind === "vacuna" ? "b-vacunas" : "b-controles")}>Ver</RowButton>}
                />
              ))}
              {milestonesDue && (
                <ListRow onClick={() => onOpenTool("b-desarrollo")} leading={<Sparkles size={20} strokeWidth={1.75} />} title={`Mirar qué hace ya ${group.month === 12 ? "al año" : `a los ${group.label}`}`} meta={`${reviewed} de ${group.items.length} revisados`} trailing="chevron" />
              )}
            </ListGroup>
            {pending.length > 0 && <TaskList tasks={pending} done={false} onToggle={toggleTask} onOpen={onOpenTool} mine={mine} className="mt-3" />}
            {finished.length > 0 && <TaskList tasks={finished} done onToggle={toggleTask} onOpen={onOpenTool} mine={mine} />}
          </>
        )}
      </Section>

      {!past && <StageAdvice guide={guide} isMom={isMom} compact />}
      <BotanicalRule className="-my-2" />

      {game && !past && (
        <Section title="El juego de hoy" action={<SectionAction onClick={() => setSkip((s) => s + 1)}>Otro</SectionAction>}>
          <h3 className="mb-2 font-display text-title text-ink">{game.title}</h3>
          <ActivityBody a={game} />
          {played[game.id] === today
            ? <p className="mt-4 flex items-center gap-2 text-body font-bold text-sage-ink"><CheckGlyph checked /> Ya jugaron hoy</p>
            : <button type="button" onClick={() => markPlayed(game, showToast)} className={`${btnSage} mt-4 w-full`}>Ya jugamos</button>}
        </Section>
      )}

      {momCard}

      <Section title="Para su edad" action={<SectionAction onClick={() => onOpenTool("b-ano")}>Todo el año</SectionAction>}>
        <ListGroup>
          {topics.map((t) => <ListRow key={t.id} onClick={() => onOpenTool(t.id)} leading={t.icon} title={t.title} meta={t.meta} trailing="chevron" />)}
          <ListRow onClick={() => onOpenTool("b-insumos")} leading={<Home size={20} strokeWidth={1.75} />} title="Insumos" meta="Qué hace falta y cuántos pañales quedan" trailing="chevron" />
          <ListRow onClick={() => onOpenTool("b-resumen")} leading={<BookOpen size={20} strokeWidth={1.75} />} title="Resumen para el pediatra" meta="Lo anotado y sus preguntas, listo para compartir" trailing="chevron" />
        </ListGroup>
      </Section>
    </div>
  );
}

const rank = (t: BabyTask, mine: "mama" | "papa") => (t.who === mine ? 0 : t.who === "ambos" ? 1 : 2);

function TaskList({ tasks, done, onToggle, onOpen, mine, className }: { tasks: readonly BabyTask[]; done: boolean; onToggle: (t: BabyTask) => void; onOpen: (t: BabyToolId) => void; mine: "mama" | "papa"; className?: string }) {
  return (
    <ul role="list" className={cx("-mx-[var(--gutter)] m-0 list-none divide-y divide-line border-t border-line p-0", className)}>
      {tasks.map((t) => (
        <li key={t.id} className="flex items-start gap-1 pe-[var(--gutter)] ps-[calc(var(--gutter)-0.6875rem)]">
          <button type="button" role="checkbox" aria-checked={done} aria-label={t.text} onClick={() => onToggle(t)} className={`grid h-12 w-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-surface-hover ${focusRing}`}><CheckGlyph checked={done} /></button>
          <div className="min-w-0 flex-1 py-2.5">
            <p className={cx("text-body font-bold break-words", done ? "text-ink-muted" : "text-ink")}>{t.text}</p>
            {!done && <p className="mt-0.5 text-meta text-ink-muted">{t.why}</p>}
            {!done && t.open && <button type="button" onClick={() => onOpen(t.open!)} className={`-ms-2 inline-flex min-h-11 items-center rounded-full px-2 text-meta font-bold text-terracotta-ink hover:bg-surface-hover ${focusRing}`}>Ver cómo</button>}
          </div>
          <span className="mt-3 shrink-0">{t.who === "ambos" ? <span className="text-micro text-ink-subtle">Los dos</span> : <AuthorChip role={t.who} size="xs" title={t.who === mine ? "Te toca a ti" : t.who === "mama" ? "Le toca a mamá" : "Le toca a papá"} />}</span>
        </li>
      ))}
    </ul>
  );
}

type DueRow = { id: string; kind: "vacuna" | "control"; title: string; meta: string; now: boolean; late: boolean };

/** Vacunas y controles que tocan, están por tocar o se atrasaron, del más urgente al más lejano. */
export function dueRows(birthDate: string, done: { vaccines: Record<string, unknown>; checkups: Record<string, unknown> }, today: Date): DueRow[] {
  const rows: (DueRow & { at: number })[] = [];
  for (const g of vaccineGroups(12)) {
    const missing = g.doses.filter((d) => !done.vaccines[d.id]);
    const st = doseStatus(birthDate, g.month, missing.length === 0, today);
    const due = doseDate(birthDate, g.month);
    if (!due || st === "done" || st === "later") continue;
    rows.push({
      id: `v${g.month}`, kind: "vacuna", at: due.getTime(), now: st !== "soon", late: st === "late",
      title: g.month === 0 ? "BCG, la vacuna del hospital" : `Vacunas ${g.month === 12 ? "del año" : `de los ${g.label}`}`,
      meta: `${missing.map((d) => d.name).join(", ")}. ${st === "late" ? `Tocaban ${relativeDay(due, today)}: llévalo cuanto antes, no se empieza de cero` : st === "now" ? "Ya le tocan" : `Le tocan ${relativeDay(due, today)}`}`,
    });
  }
  for (const c of CHECKUPS) {
    const st = checkupStatus(birthDate, c, !!done.checkups[c.id], today);
    const w = checkupWindow(birthDate, c);
    // Un control atrasado deja de avisarse cuando ya llega el siguiente (salvo el primero, que no se salta).
    if (!w || st === "done" || st === "later" || (st === "late" && (today.getTime() - w.to.getTime() > 30 * 86_400_000 || c.by === "aap"))) continue;
    rows.push({
      id: c.id, kind: "control", at: w.from.getTime(), now: st !== "soon", late: st === "late",
      title: c.month === undefined ? "Su primer control" : `Control ${c.month === 1 ? "del mes" : c.month === 12 ? "del año" : `de los ${c.label}`}`,
      meta: c.by === "aap" ? `Lo suma un pediatra particular. ${st === "soon" ? `Toca ${relativeDay(w.from, today)}` : "Ya le toca"}` : st === "late" ? "Se pasó la fecha: agéndenlo" : st === "now" ? "Ya le toca" : `Toca ${relativeDay(w.from, today)}`,
    });
  }
  return rows.sort((a, b) => Number(b.late) - Number(a.late) || a.at - b.at);
}
