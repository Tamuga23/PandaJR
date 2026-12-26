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
import { activityOfDay, forReader } from "@/lib/baby/activities";
import { useCallTargets } from "@/lib/useCareTeam";
import { ageLabel, dayKey, LAST_GUIDE_MONTH, type AgeParts, type BabyAge, type BabyProfile } from "@/lib/baby/age";
import { feedingBandFor, sleepBandFor } from "@/lib/baby/guide";
import { dueRows, type Booking } from "@/lib/baby/due";
import { dayTotals, formatSpan, logAlerts } from "@/lib/baby/log";
import { milestoneGroupFor } from "@/lib/baby/milestones";
import { guideFor } from "@/lib/baby/stages";
import { putItem, readItem, restoreItem, toDone, toMeds, toMilestoneMarks, toPlayed, useBabyDocs, useBabyLog, useClock } from "@/lib/baby/store";
import { babyTasksFor, type BabyTask } from "@/lib/baby/tasks";
import { ActivityBody, markPlayed } from "./DevelopmentView";
import { VerdictCall } from "./LogSheets";
import { QuickLog } from "./QuickLog";
import { StageAdvice } from "./TopicViews";
import type { BabyToolId } from "./types";
import { btnSage, cx, focusRing, LoadingNote, StatusNote, Verdict, type ShowToast } from "./ui";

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
  bookings,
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
  /** Citas de la agenda: lo que ya tiene cita no se pide otra vez. */
  bookings?: readonly Booking[];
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
  const [allTasks, setAllTasks] = useState(false);
  const schedule = useNicaSchedule();

  const month = care.months;
  const guide = guideFor(age, care);
  const known = status === "ready" || status === "cached";
  const logKnown = logStatus === "ready" || logStatus === "cached";
  const alerts = logAlerts(entries, age.days, now);
  const totals = dayTotals(entries, clockNow, now);
  // Un prematuro que no llega a su fecha todavía no está para juegos: piel con piel y tu voz.
  const pick = age.corrected && age.corrected.days < 0 ? null : activityOfDay(month, today, played, skip);
  const game = pick && forReader(pick, isMom);
  const past = age.months > LAST_GUIDE_MONTH;

  // La próxima cita ya va arriba: si es la de una vacuna o un control, su fila sobra.
  const agenda = known ? dueRows(baby.birthDate, done, clockNow, { vaccineSchedule: schedule, bookings }).filter((r) => !r.booked || r.booked.title !== nextEvent?.title) : [];
  const tasks = known ? babyTasksFor(age.days, (id) => !!done.tasks[id]) : [];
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
    <div className="flex flex-col gap-10 px-[var(--gutter)] pt-2 pb-10 lg:px-8 lg:pt-8">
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
        <QuickLog entries={entries} ready={logKnown} synced={logStatus === "ready"} now={now} age={age} month={month} feeding={baby.feeding} meds={meds} showToast={showToast} onManageMeds={() => onOpenTool("b-medicinas")} />
        {logKnown && totals.entries > 0 && (
          <p className="mt-3 text-meta text-ink-muted tabular-nums">
            Hoy: {totals.feeds} {totals.feeds === 1 ? "toma" : "tomas"}, {totals.wet} {totals.wet === 1 ? "pañal mojado" : "pañales mojados"}{totals.sleepMs > 0 ? ", " : " y "}{totals.dirty} {totals.dirty === 1 ? "sucio" : "sucios"}{totals.sleepMs > 0 ? ` y ${formatSpan(totals.sleepMs)} de sueño` : ""}.
          </p>
        )}
      </section>

      {alerts.length > 0 && <div className="flex flex-col gap-3">{alerts.map((a) => <Verdict key={a.id} level={a.level} title={a.title} text={a.text}><VerdictCall level={a.level} /></Verdict>)}</div>}

      <ListGroup edges className="-my-4">
        <ListRow onClick={onOpenSymptoms} aria-haspopup="dialog" tone="danger" leading={<HeartPulse size={20} strokeWidth={1.75} />} title="¿Algo no está bien?" meta="Señales de urgencia, síntomas y primeros auxilios" trailing="chevron" />
      </ListGroup>

      {/* Lo que toca */}
      <Section title="Lo que toca">
        {!known ? <LoadingNote>Cargando lo que ya hicieron…</LoadingNote> : (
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
                  trailing={<RowButton onClick={() => onOpenTool(a.kind === "vacuna" ? "b-vacunas" : "b-controles")}>Ver</RowButton>}
                />
              ))}
              {milestonesDue && (
                <ListRow onClick={() => onOpenTool("b-desarrollo")} leading={<Sparkles size={20} strokeWidth={1.75} />} title={`Mirar qué hace ya ${group.month === 12 ? "al año" : `a los ${group.label}`}`} meta={`${reviewed} de ${group.items.length} revisados`} trailing="chevron" />
              )}
            </ListGroup>
            {pending.length > 0 && <TaskList tasks={allTasks ? pending : pending.slice(0, TASKS_SHOWN)} done={false} onToggle={toggleTask} onOpen={onOpenTool} mine={mine} className="mt-3" />}
            {allTasks && finished.length > 0 && <TaskList tasks={finished} done onToggle={toggleTask} onOpen={onOpenTool} mine={mine} />}
            {(pending.length > TASKS_SHOWN || finished.length > 0) && (
              <SectionAction aria-expanded={allTasks} onClick={() => setAllTasks((v) => !v)} className="-ms-2 me-0">
                {allTasks ? "Ver menos" : pending.length > TASKS_SHOWN ? `Ver ${pending.length - TASKS_SHOWN} más${finished.length ? ` y ${finished.length} ${finished.length === 1 ? "hecha" : "hechas"}` : ""}` : `Ver ${finished.length} ${finished.length === 1 ? "hecha" : "hechas"}`}
              </SectionAction>
            )}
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

/** Tareas a la vista de entrada: con un recién nacido, una lista larga no se lee. */
const TASKS_SHOWN = 3;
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

/** El esquema de vacunas de la app es el de Nicaragua: con otro país no se dice qué vacuna toca. */
export function useNicaSchedule(): boolean {
  const { defaults } = useCallTargets();
  return defaults.country === null || defaults.country === "NI";
}
