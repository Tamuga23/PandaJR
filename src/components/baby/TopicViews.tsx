"use client";

/** Temas (sueño, comer, higiene, seguridad, llanto, ustedes), insumos y el recorrido del primer año. */

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, Share2 } from "lucide-react";
import { ListGroup, ListRow, Section } from "@/components/ui/List";
import { CheckGlyph } from "@/components/ui/CheckGlyph";
import { plusDays, STAGES, stageForAge, type StageId } from "@/lib/baby/age";
import { activitiesFor } from "@/lib/baby/activities";
import { blocksFor, dayPlan, feedingBandFor, formulaPerDay, sleepBandFor, SLEEP_SRC, topicById, type GuideBlock, type TopicId } from "@/lib/baby/guide";
import { CHECKUPS, NI_VACCINES } from "@/lib/baby/health";
import { dayTotals, formatSpan, isMilk } from "@/lib/baby/log";
import { MILESTONES } from "@/lib/baby/milestones";
import { momSignCopy, MOM_SIGNS } from "@/lib/baby/postpartum";
import { STAGE_GUIDE } from "@/lib/baby/stages";
import { putItem, toMeasurements, toSupplies, useBabyDocs, useBabyLog, useClock } from "@/lib/baby/store";
import { diaperDays, diapersPerDay, DONT_BUY, neededAt, SUPPLIES, suppliesByGroup, SUPPLY_SRC } from "@/lib/baby/supplies";
import type { SourceId } from "@/lib/baby/sources";
import type { BabyToolProps } from "./types";
import { blockList, BlockRow, Bullets, btnOutline, btnPrimary, btnQuiet, chip, clockOf, cx, field, focusRing, helpClass, labelClass, Segmented, SourceList } from "./ui";

/* ----------------------------------- Tema ----------------------------------- */

export function TopicView({ topic: id, ...p }: BabyToolProps & { topic: TopicId }) {
  const topic = topicById(id);
  const { now, later, past } = blocksFor(topic, p.month);
  const src = useMemo(() => {
    const extra: SourceId[] = id === "sueno" ? [...SLEEP_SRC] : id === "comer" ? [...feedingBandFor(p.month).src] : id === "ustedes" ? ["cdc-mama"] : [];
    return [...extra, ...topic.blocks.flatMap((b) => b.src)];
  }, [topic, id, p.month]);
  return (
    <div className="flex flex-col gap-9 pb-10">
      {id === "sueno" && <SleepNow {...p} />}
      {id === "comer" && <FeedingNow {...p} />}
      {id === "ustedes" && <MomSignsBlock isMom={p.isMom} />}
      <BlockGroup title={!p.baby ? "Desde que nace" : id === "ustedes" ? "Para esta etapa" : "Para su edad"} blocks={now} />
      {later.length > 0 && <BlockGroup title="Más adelante" blocks={later} />}
      {past.length > 0 && <BlockGroup title="Ya pasó" blocks={past} />}
      <SourceList ids={src} />
    </div>
  );
}

function BlockGroup({ title, blocks }: { title: string; blocks: readonly GuideBlock[] }) {
  return (
    <Section as="h3" size="md" title={title}>
      <ul role="list" className={blockList}>
        {blocks.map((b, i) => <BlockRow key={b.id} block={b} defaultOpen={i === 0 && title !== "Más adelante" && title !== "Ya pasó"} />)}
      </ul>
    </Section>
  );
}

function Facts({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="-mx-[var(--gutter)] divide-y divide-line border-y border-line">
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-[var(--gutter)] py-2.5">
          <dt className="text-body text-ink-muted">{k}</dt>
          <dd className="min-w-0 text-body font-bold text-ink sm:text-right">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const WAKE_KEY = "pandajr_baby_wake";

function SleepNow({ baby, month, active }: BabyToolProps) {
  const now = useClock(60_000);
  const { entries, status } = useBabyLog(now, 3, active && !!baby);
  const band = sleepBandFor(month);
  // Hora a la que suele despertarse: es de este teléfono, una comodidad para armar la rutina.
  const [wake, setWake] = useState(() => {
    try {
      return window.localStorage.getItem(WAKE_KEY) ?? "06:30";
    } catch {
      return "06:30";
    }
  });
  const id = useId();
  const minutes = /^\d{2}:\d{2}$/.test(wake) ? Number(wake.slice(0, 2)) * 60 + Number(wake.slice(3)) : 390;
  const plan = dayPlan(band, minutes);
  const yesterday = dayTotals(entries, plusDays(now, -1), now.getTime());
  const known = status === "ready" || status === "cached";
  return (
    <>
      <Section as="h3" size="md" title={band.label} description="Las horas totales son las de la OMS. Las siestas y los ratos despierto son una guía, no una regla oficial.">
        <Facts rows={[["En 24 horas", `De ${band.total[0]} a ${band.total[1]} horas, con siestas`], ["Siestas", band.naps], ["Despierto entre siestas", band.awake], ["De noche", band.night], ["Siempre", "Boca arriba, en una cuna firme y vacía"]]} />
        {baby && known && yesterday.sleepMs > 0 && (
          <p className="mt-3 text-body text-ink">Ayer anotaron {formatSpan(yesterday.sleepMs)} de sueño. {yesterday.sleepMs < band.total[0] * 3_600_000 - 7_200_000 ? "Si anotaron todo, es menos de lo esperado: miren cómo está de ánimo y coméntenlo si se repite." : ""}</p>
        )}
      </Section>
      <Section as="h3" size="md" title="Una rutina para empezar">
        {plan ? (
          <>
            <div className="mb-3">
              <label htmlFor={id} className={labelClass}>¿A qué hora suele despertarse?</label>
              <input id={id} type="time" value={wake} onChange={(e) => { setWake(e.target.value); try { window.localStorage.setItem(WAKE_KEY, e.target.value); } catch { /* solo en memoria */ } }} className={`${field} max-w-48`} />
            </div>
            <ol role="list" className="-mx-[var(--gutter)] m-0 list-none divide-y divide-line border-y border-line p-0">
              {plan.map((s) => (
                <li key={s.label} className="flex flex-wrap items-baseline justify-between gap-x-3 px-[var(--gutter)] py-2.5">
                  <span className="text-body text-ink">{s.label}</span>
                  <span className="text-body font-bold tabular-nums text-ink">{clockOf(s.from)}{s.to !== null && s.kind === "siesta" ? ` · ${formatSpan((s.to - s.from) * 60_000)}` : ""}</span>
                </li>
              ))}
            </ol>
            <p className={helpClass}>Muévanla con sus señales de sueño. Si una siesta sale corta, adelanten la siguiente.</p>
          </>
        ) : (
          <p className="text-body text-ink">Antes de los 2 meses no hay horario que valga. El ciclo es: come, un rato despierto, y a dormir. Entre los 2 y los 3 meses empieza a repetirse, y aquí saldrá una rutina con horas.</p>
        )}
      </Section>
    </>
  );
}

function FeedingNow({ baby, month, active }: BabyToolProps) {
  const now = useClock(60_000);
  const { entries, status } = useBabyLog(now, 2, active && !!baby);
  const { byDoc } = useBabyDocs(["baby_growth"], active && !!baby);
  const band = feedingBandFor(month);
  const weight = useMemo(() => {
    const list = toMeasurements(byDoc.baby_growth).filter((m) => m.weightG);
    return list[list.length - 1]?.weightG;
  }, [byDoc]);
  const perDay = baby?.feeding === "formula" ? formulaPerDay(weight, month) : null;
  const known = status === "ready" || status === "cached";
  const day = entries.filter((e) => isMilk(e) && e.at > now.getTime() - 86_400_000);
  const rows: [string, string][] = [];
  if (baby?.feeding !== "formula") rows.push(["Pecho", band.milk]);
  if (baby?.feeding !== "pecho") rows.push(["Fórmula", band.formula]);
  if (band.solids) rows.push(["Comidas", band.solids]);
  return (
    <Section as="h3" size="md" title={band.label}>
      <Facts rows={rows} />
      {perDay && weight && <p className="mt-3 text-body text-ink">Con {(weight / 1000).toFixed(1)} kg y solo fórmula, lo habitual ronda {perDay} ml en 24 horas (unos 150 ml por kilo, sin pasar de 960). Es una referencia: manda su hambre.</p>}
      {baby && known && day.length > 0 && <p className="mt-3 text-body text-ink">En las últimas 24 horas anotaron {day.length} {day.length === 1 ? "toma" : "tomas"} de leche.</p>}
    </Section>
  );
}

function MomSignsBlock({ isMom }: { isMom: boolean }) {
  return (
    <Section as="h3" size="md" title={isMom ? "Ve a urgencias si tienes" : "Llévala a urgencias si tiene"} description="Hasta un año después del parto. Díganlo al llegar: «dio a luz hace…».">
      <Bullets tone="alarm" items={MOM_SIGNS.map((s) => { const c = momSignCopy(s, isMom); return `${c.title}. ${c.detail}`; })} />
    </Section>
  );
}

/* ---------------------------------- Insumos ---------------------------------- */

export function SuppliesView({ baby, age, month, showToast, active }: BabyToolProps) {
  const { byDoc, status } = useBabyDocs(["baby_supplies"], active);
  const { have, stock } = useMemo(() => toSupplies(byDoc.baby_supplies), [byDoc]);
  const now = useClock(600_000);
  const { entries } = useBabyLog(now, 4, active && !!baby);
  const [view, setView] = useState<"todo" | "falta">("todo");
  const stockId = useId();
  const [count, setCount] = useState<string | null>(null);
  const groups = suppliesByGroup(12, month, have);
  const musts = SUPPLIES.filter((s) => s.need === "must" && neededAt(s, month));
  const ready = musts.filter((s) => have.has(s.id)).length;
  const missing = SUPPLIES.filter((s) => !have.has(s.id) && s.need === "must" && (neededAt(s, month) || (!!baby && neededAt(s, month + 1))));
  const loading = status === "loading";

  // Pañales al día: los de ustedes si ya hay 3 días anotados; si no, lo habitual a su edad.
  const full = [1, 2, 3].map((n) => dayTotals(entries, plusDays(now, -n), now.getTime())).filter((d) => d.wet + d.dirty >= 3);
  const changes = full.map((d) => entries.filter((e) => e.kind === "diaper" && new Date(e.at).toDateString() === new Date(`${d.day}T12:00:00`).toDateString()).length);
  const perDay = changes.length >= 2 ? Math.max(1, Math.round(changes.reduce((a, b) => a + b, 0) / changes.length)) : diapersPerDay(month);
  // Lo que quedaba menos lo que se habrá usado desde que los contaron.
  const used = stock ? Math.round(((now.getTime() - stock.at) / 86_400_000) * perDay) : 0;
  const left = stock ? Math.max(0, stock.count - used) : undefined;
  const days = diaperDays(left, perDay);

  const share = () => {
    const text = `Lo que nos falta para el bebé:\n${missing.map((s) => `- ${s.label} (${s.qty})`).join("\n")}`;
    if (typeof navigator.share === "function") void navigator.share({ title: "Lista para el bebé", text }).catch(() => {});
    else void navigator.clipboard.writeText(text).then(() => showToast("Lista copiada"), () => showToast("No pudimos copiar la lista"));
  };
  const toggle = (id: string, label: string) => {
    const next = !have.has(id);
    void putItem("baby_supplies", id, next ? { have: true } : null);
    if (next) showToast(`${label}: listo`, () => void putItem("baby_supplies", id, null));
  };

  return (
    <div className="flex flex-col gap-9 pb-10">
      <div>
        <p className="text-body text-ink-muted">Lo necesario de verdad es poco. Lo demás puede esperar a ver si les hace falta.</p>
        {!loading && <p className="mt-2 font-display text-subtitle text-ink tabular-nums">{ready} de {musts.length} necesarios listos{baby ? "" : " para cuando nazca"}</p>}
        <div className="mt-4"><Segmented label="Ver" options={[{ value: "todo", label: "Todo" }, { value: "falta", label: "Lo que falta" }]} value={view} onChange={setView} /></div>
      </div>

      {baby && age && age.months < 24 && (
        <Section as="h3" size="md" title="Pañales en casa">
          {days !== null && <p className="mb-3 text-body text-ink">Quedan unos {left}: alcanzan para {days} {days === 1 ? "día" : "días"}{days <= 3 ? ". Toca comprar" : ""}. <span className="text-ink-muted">A {perDay} por día{changes.length >= 2 ? ", según lo que anotaron" : ", lo habitual a su edad"}.</span></p>}
          <label htmlFor={stockId} className={labelClass}>¿Cuántos hay ahora?</label>
          <div className="flex gap-2">
            <input id={stockId} inputMode="numeric" value={count ?? ""} placeholder={left === undefined ? "Ej. 40" : String(left)} maxLength={4} onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))} className={`${field} max-w-32 tabular-nums`} />
            <button type="button" disabled={!count} onClick={() => { void putItem("baby_supplies", "stock-panales", { count: Number(count) }); showToast(`${count} pañales anotados`); setCount(null); }} className={btnOutline}>Guardar</button>
          </div>
        </Section>
      )}

      {groups.map((g) => {
        const items = g.items.filter((i) => view === "todo" || !have.has(i.id));
        if (!items.length) return null;
        return (
          <Section key={g.id} as="h3" size="md" title={g.label}>
            <ListGroup edges>
              {items.map((i) => (
                <ListRow
                  key={i.id}
                  onClick={() => toggle(i.id, i.label)}
                  aria-pressed={have.has(i.id)}
                  disabled={loading}
                  leading={<CheckGlyph checked={have.has(i.id)} />}
                  title={i.label}
                  titleClassName={have.has(i.id) ? "text-ink-muted" : undefined}
                  meta={<>Cantidad: {i.qty.charAt(0).toLowerCase() + i.qty.slice(1)}{i.need === "nice" ? " · Opcional" : ""}{i.month > 0 ? ` · Desde los ${i.month} meses` : ""}<br />{i.why}</>}
                />
              ))}
            </ListGroup>
          </Section>
        );
      })}

      {!loading && missing.length > 0 && <button type="button" onClick={share} className={btnPrimary}>{typeof navigator !== "undefined" && typeof navigator.share === "function" ? <Share2 size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />} Compartir lo necesario que falta</button>}

      <Section as="h3" size="md" title="Mejor no lo compren">
        <ul role="list" className="flex list-none flex-col gap-3 p-0">
          {DONT_BUY.map((d) => <li key={d.label} className="text-body text-ink"><span className="font-bold">{d.label}.</span> <span className="text-ink-muted">{d.why}</span></li>)}
        </ul>
      </Section>
      <SourceList ids={SUPPLY_SRC} />
    </div>
  );
}

/* ------------------------------- El primer año ------------------------------- */

export function YearView({ baby, care, isMom, open }: BabyToolProps) {
  const mine = baby ? stageForAge(care).id : "rn";
  const [stage, setStage] = useState<StageId>(mine);
  const index = STAGES.findIndex((s) => s.id === stage);
  const s = STAGES[index];
  const g = STAGE_GUIDE[stage];
  const sleep = sleepBandFor(s.month);
  const feed = feedingBandFor(s.month);
  const vaccines = stage === "s2" ? [] : NI_VACCINES.filter((v) => v.month === s.month);
  const checkups = stage === "rn" ? CHECKUPS.filter((c) => c.month === undefined) : stage === "s2" ? [] : CHECKUPS.filter((c) => c.month === s.month);
  const milestones = MILESTONES.find((m) => m.month === s.month);
  const go = (d: number) => { setStage(STAGES[index + d].id); };
  // La etapa elegida se ve en la fila de etapas (solo se mueve la fila, no la página).
  const railRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = railRef.current;
    const on = rail?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (rail && on) rail.scrollLeft = on.offsetLeft - rail.offsetLeft - (rail.clientWidth - on.clientWidth) / 2;
  }, [stage]);
  const arrow = `grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface-hover disabled:text-ink-disabled ${focusRing}`;
  return (
    <div className="flex flex-col gap-8 pb-10">
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="Etapa anterior" disabled={index === 0} onClick={() => go(-1)} className={`${arrow} -ms-2.5`}><ChevronLeft size={22} aria-hidden="true" /></button>
        <h3 aria-live="polite" className="text-center font-display text-title text-ink">{s.label}</h3>
        <button type="button" aria-label="Etapa siguiente" disabled={index === STAGES.length - 1} onClick={() => go(1)} className={`${arrow} -me-2.5`}><ChevronRight size={22} aria-hidden="true" /></button>
      </div>
      <div ref={railRef} role="group" aria-label="Elegir etapa" className="-mx-[var(--gutter)] -mt-4 flex gap-2 overflow-x-auto px-[var(--gutter)] pb-1 [scrollbar-width:none]">
        {STAGES.map((x) => <button key={x.id} type="button" aria-pressed={x.id === stage} onClick={() => setStage(x.id)} className={cx(chip(x.id === stage), "shrink-0 whitespace-nowrap")}>{x.label}{baby && x.id === mine ? " · hoy" : ""}</button>)}
      </div>
      <p className="text-body text-ink">{g.now}</p>
      <StageAdvice guide={g} isMom={isMom} />
      <Section as="h3" size="md" title="En esta etapa">
        <Facts
          rows={[
            ["Sueño", `De ${sleep.total[0]} a ${sleep.total[1]} horas`],
            ["Leche", feed.milk],
            ...(feed.solids ? [["Comidas", feed.solids] as const] : []),
            ...(vaccines.length ? [["Vacunas", vaccines.map((v) => v.name).join(", ")] as const] : []),
            ...(checkups.length ? [["Control", checkups.map((c) => (c.by === "minsa" ? "El del MINSA" : "El que suma un pediatra particular")).join(", ")] as const] : []),
            ...(milestones ? [["Qué mirar", `${milestones.items.length} indicadores del desarrollo`] as const] : []),
            ["Juegos", `${activitiesFor(s.month).length} para esta edad`],
          ]}
        />
        <div className="mt-3 flex flex-wrap gap-1">
          <button type="button" onClick={() => open("b-vacunas")} className={`${btnQuiet} -ms-3`}>Vacunas</button>
          <button type="button" onClick={() => open("b-controles")} className={btnQuiet}>Controles</button>
          <button type="button" onClick={() => open("b-desarrollo")} className={btnQuiet}>Desarrollo</button>
          <button type="button" onClick={() => open("b-juegos")} className={btnQuiet}>Juegos</button>
        </div>
      </Section>
      <SourceList ids={[...g.src, "oms-24h", ...feed.src]} />
    </div>
  );
}

/** Para ti, para tu pareja, juntos y de qué estar pendientes. Lo de quien lee, primero. */
export function StageAdvice({ guide, isMom, compact = false }: { guide: (typeof STAGE_GUIDE)[StageId]; isMom: boolean; compact?: boolean }) {
  const rows = [
    { title: "Para ti", text: isMom ? guide.forMom : guide.forDad },
    { title: isMom ? "Para él" : "Para ella", text: isMom ? guide.forDad : guide.forMom },
    { title: "Juntos", text: guide.together },
  ];
  return (
    <div className="flex flex-col gap-5">
      {(compact ? rows.slice(0, 1).concat(rows[2]) : rows).map((r) => (
        <div key={r.title}>
          <h3 className="font-display text-subtitle text-ink">{r.title}</h3>
          <p className="mt-0.5 text-body text-ink">{r.text}</p>
        </div>
      ))}
      <div className="rounded-2xl bg-terracotta-wash px-4 py-3.5">
        <h3 className="font-display text-subtitle text-terracotta-ink">Ojo con esto</h3>
        <p className="mt-0.5 text-body text-ink">{guide.watch}</p>
      </div>
    </div>
  );
}
