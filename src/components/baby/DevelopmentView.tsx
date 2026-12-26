"use client";

/** Desarrollo (indicadores de los CDC) y juegos: qué mirar a cada edad y qué hacer 5 o 10 minutos al día. */

import React, { useMemo, useState } from "react";
import { ChevronDown, Shuffle } from "lucide-react";
import { ListGroup, ListRow, Section } from "@/components/ui/List";
import { CheckGlyph } from "@/components/ui/CheckGlyph";
import { activitiesFor, activityOfDay, forReader, type Activity } from "@/lib/baby/activities";
import { dayKey, parseDay } from "@/lib/baby/age";
import { daysTo } from "@/lib/baby/health";
import { AREA_LABEL, dueMilestones, milestoneGroupFor, MILESTONES, MILESTONE_SRC, type MilestoneArea, type MilestoneGroup, type MilestoneMark } from "@/lib/baby/milestones";
import { putItem, readItem, restoreItem, tellPartner, toMilestoneMarks, toPlayed, useBabyDocs, useClock } from "@/lib/baby/store";
import type { BabyToolProps } from "./types";
import { btnOutline, btnQuiet, btnSage, cx, focusRing, insetFocus, LoadingNote, Sheet, SourceList, Steps, type ShowToast } from "./ui";

const AREAS: readonly MilestoneArea[] = ["social", "lenguaje", "pensar", "mover"];

/* -------------------------------- Desarrollo -------------------------------- */

export function DevelopmentView({ baby, age, month, showToast, open, onAsk, active }: BabyToolProps) {
  const { byDoc, status } = useBabyDocs(["baby_milestones"], active && !!baby);
  const marks = useMemo(() => toMilestoneMarks(byDoc.baby_milestones), [byDoc]);
  const current = milestoneGroupFor(month);
  const [openMonth, setOpenMonth] = useState<number>(current.month);
  const pending = baby ? dueMilestones(month).flatMap((g) => g.items.filter((i) => marks[i.id]?.mark === "todavia").map((i) => ({ ...i, label: g.label }))) : [];

  const set = (id: string, text: string, mark: MilestoneMark) => {
    const old = readItem("baby_milestones", id);
    const same = marks[id]?.mark === mark;
    void putItem("baby_milestones", id, same ? null : { mark, at: dayKey(new Date()) });
    if (!same && mark === "si") {
      tellPartner(`marcó un logro: ${text.charAt(0).toLowerCase()}${text.slice(1)}`);
      showToast(`¡Ya lo hace! ${text}`, () => void (old ? restoreItem("baby_milestones", id, old) : putItem("baby_milestones", id, null)));
    }
  };

  return (
    <div className="flex flex-col gap-8 pb-10">
      <p className="text-body text-ink-muted">
        Lo que 3 de cada 4 niños ya hacen a esa edad. No es un examen: sirve para saber qué mirar{age?.corrected ? ". Como nació antes de tiempo, cuenta su edad corregida" : ""}.
      </p>
      {pending.length > 0 && (
        <div className="rounded-2xl bg-surface-sunken px-4 py-4">
          <h3 className="font-display text-subtitle text-terracotta-ink">Para hablar con el pediatra</h3>
          <ul role="list" className="mt-2 flex list-none flex-col gap-1.5 p-0">
            {pending.map((p) => <li key={p.id} className="text-body text-ink">{p.text} <span className="text-ink-muted">(lista de {p.label})</span></li>)}
          </ul>
          <p className="mt-2 text-meta text-ink-muted">Que no haga una cosa no significa que tenga un problema. Pero no lo dejen para después: si necesita apoyo, mientras antes, mejor. Ya sale en el resumen.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => open("b-resumen")} className={btnOutline}>Ver el resumen</button>
          </div>
        </div>
      )}
      {baby && status === "loading" ? <LoadingNote>Cargando lo que marcaron…</LoadingNote> : (
        <ul role="list" className="-mx-[var(--gutter)] m-0 list-none divide-y divide-line border-y border-line p-0">
          {MILESTONES.map((g) => <GroupPanel key={g.month} group={g} open={openMonth === g.month} onToggle={() => setOpenMonth(openMonth === g.month ? 0 : g.month)} marks={baby ? marks : null} current={baby ? g.month === current.month : false} onSet={set} />)}
        </ul>
      )}
      <Section as="h3" size="md" title="Consulta sin esperar al control si">
        <p className="text-body text-ink">Pierde algo que ya hacía, usa mucho más un lado del cuerpo que el otro, está muy tieso o muy flojo, no te mira, o no reacciona a los sonidos.</p>
        <button type="button" onClick={() => onAsk("Me preocupa su desarrollo. ¿Qué debería observar y cómo se lo explico al pediatra?")} className={`${btnQuiet} -ms-3 mt-1`}>Preparar la consulta con PandaIA</button>
      </Section>
      <button type="button" onClick={() => open("b-juegos")} className={btnOutline}>Juegos para su edad</button>
      <SourceList ids={MILESTONE_SRC} />
    </div>
  );
}

function GroupPanel({ group, open, onToggle, marks, current, onSet }: { group: MilestoneGroup; open: boolean; onToggle: () => void; marks: Record<string, { mark: MilestoneMark }> | null; current: boolean; onSet: (id: string, text: string, m: MilestoneMark) => void }) {
  const yes = marks ? group.items.filter((i) => marks[i.id]?.mark === "si").length : 0;
  const panel = `hitos-${group.month}`;
  return (
    <li>
      <h3 className="m-0">
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={onToggle} className={`flex min-h-14 w-full items-center gap-3 px-[var(--gutter)] py-3 text-left transition-colors hover:bg-surface-hover ${insetFocus}`}>
          <span className="min-w-0 flex-1">
            <span className="block text-body font-bold text-ink">{group.month === 12 ? "Al año" : `A los ${group.label}`}</span>
            {marks && <span className="block text-meta text-ink-muted tabular-nums">{yes} de {group.items.length}{current ? " · la que toca mirar" : ""}</span>}
          </span>
          <ChevronDown size={18} aria-hidden="true" className={cx("shrink-0 text-ink-subtle transition-transform", open && "rotate-180")} />
        </button>
      </h3>
      <div id={panel} hidden={!open} className="flex flex-col gap-6 px-[var(--gutter)] pt-1 pb-6">
        {AREAS.map((area) => {
          const items = group.items.filter((i) => i.area === area);
          if (!items.length) return null;
          return (
            <div key={area}>
              <h4 className="mb-1 text-body font-bold text-sage-ink">{AREA_LABEL[area]}</h4>
              <ul role="list" className="list-none divide-y divide-line p-0">
                {items.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                    <span className="min-w-0 flex-1 basis-40 text-body text-ink">{i.text}</span>
                    {marks && (
                      <span role="group" aria-label={i.text} className="flex shrink-0 gap-1.5">
                        {([["si", "Sí"], ["todavia", "Aún no"]] as const).map(([v, label]) => {
                          const on = marks[i.id]?.mark === v;
                          return <button key={v} type="button" aria-pressed={on} onClick={() => onSet(i.id, i.text, v)} className={cx("min-h-11 rounded-full border px-3.5 text-meta font-bold transition-colors", focusRing, on ? (v === "si" ? "border-transparent bg-sage-ink text-on-accent" : "border-transparent bg-ink text-ground") : "border-line-control text-ink-muted hover:bg-surface-hover hover:text-ink")}>{label}</button>;
                        })}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </li>
  );
}

/* ---------------------------------- Juegos ---------------------------------- */

/** «Ya jugamos»: guarda el último día y ofrece deshacer. */
export function markPlayed(a: Activity, showToast: ShowToast) {
  const old = readItem("baby_play", a.id);
  void putItem("baby_play", a.id, { at: dayKey(new Date()) });
  showToast(`${a.title}: jugado hoy`, () => void (old ? restoreItem("baby_play", a.id, old) : putItem("baby_play", a.id, null)));
}

export function ActivityBody({ a }: { a: Activity }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-meta text-ink-muted">{a.minutes} minutos. Necesitas: {a.need.charAt(0).toLowerCase() + a.need.slice(1)}.</p>
      <Steps items={a.steps} />
      <p className="text-body text-ink-muted">{a.why}</p>
    </div>
  );
}

export function GamesView({ baby, month, isMom, showToast, active }: BabyToolProps) {
  const now = useClock(3_600_000);
  const today = dayKey(now);
  const { byDoc } = useBabyDocs(["baby_play"], active && !!baby);
  const played = useMemo(() => toPlayed(byDoc.baby_play), [byDoc]);
  const [skip, setSkip] = useState(0);
  const [detail, setDetail] = useState<Activity | null>(null);
  const pick = activityOfDay(month, today, played, skip);
  const game = pick && forReader(pick, isMom);
  const list = activitiesFor(month).map((a) => forReader(a, isMom));
  const lastPlayed = (id: string) => {
    const d = played[id] ? parseDay(played[id]) : null;
    if (!d) return null;
    const n = -daysTo(d, now);
    return n <= 0 ? "Hoy" : n === 1 ? "Ayer" : `Hace ${n} días`;
  };
  return (
    <div className="flex flex-col gap-9 pb-10">
      <p className="text-body text-ink-muted">Uno al día basta: 5 o 10 minutos, sin pantalla y con él descansado y comido. Si voltea la cara o se queja, ya fue suficiente.</p>
      {game && (
        <Section as="h3" size="md" title={skip === 0 ? "El de hoy" : "Otro para hoy"} description={AREA_LABEL[game.area]} action={<button type="button" onClick={() => setSkip((s) => s + 1)} className={btnQuiet}><Shuffle size={16} aria-hidden="true" /> Otro</button>}>
          <h4 className="mb-2 font-display text-title text-ink">{game.title}</h4>
          <ActivityBody a={game} />
          {baby && (played[game.id] === today
            ? <p className="mt-4 flex items-center gap-2 text-body font-bold text-sage-ink"><CheckGlyph checked /> Ya jugaron hoy</p>
            : <button type="button" onClick={() => markPlayed(game, showToast)} className={`${btnSage} mt-4 w-full`}>Ya jugamos</button>)}
        </Section>
      )}
      {AREAS.map((area) => {
        const items = list.filter((a) => a.area === area && a.id !== game?.id);
        if (!items.length) return null;
        return (
          <Section key={area} as="h3" size="md" title={AREA_LABEL[area]}>
            <ListGroup edges>
              {items.map((a) => <ListRow key={a.id} onClick={() => setDetail(a)} aria-haspopup="dialog" title={a.title} meta={[`${a.minutes} min`, lastPlayed(a.id)].filter(Boolean).join(" · ")} trailing="chevron" />)}
            </ListGroup>
          </Section>
        );
      })}
      <p className="text-meta text-ink-muted">Ningún juego «adelanta» a un bebé. Lo que más le ayuda es que le hables, le respondas y lo dejes intentar.</p>
      <SourceList ids={["cdc-hitos", "oms-24h", "aap"]} />
      {detail && (
        <Sheet title={detail.title} description={AREA_LABEL[detail.area]} onClose={() => setDetail(null)} footer={baby ? <button type="button" onClick={() => { markPlayed(detail, showToast); setDetail(null); }} className={`${btnSage} w-full`}>Ya jugamos</button> : undefined}>
          <ActivityBody a={detail} />
        </Sheet>
      )}
    </div>
  );
}
