"use client";

/** Registro: anotar, ver el día y cómo va la semana. Lo ven y lo corrigen los dos. */

import React, { useMemo, useState } from "react";
import { Baby, ChevronLeft, ChevronRight, CloudOff, Droplets, Milk, Moon, Pill, Thermometer } from "lucide-react";
import { AuthorChip } from "@/components/AuthorChip";
import { ListGroup, ListRow, Section } from "@/components/ui/List";
import { dayKey, plusDays } from "@/lib/baby/age";
import { dayTotals, describe, formatSpan, lastDays, logAlerts, type DayTotals, type LogEntry, type LogKind } from "@/lib/baby/log";
import { toMeds, useBabyDocs, useBabyLog, useClock } from "@/lib/baby/store";
import type { BabyToolProps } from "./types";
import { EntrySheet, VerdictCall } from "./LogSheets";
import { QuickLog } from "./QuickLog";
import { clock, focusRing, LoadingNote, shortDate, StatusNote, Verdict } from "./ui";

const ICON: Record<LogKind, React.ReactNode> = {
  feed: <Milk size={20} strokeWidth={1.75} />,
  diaper: <Baby size={20} strokeWidth={1.75} />,
  sleep: <Moon size={20} strokeWidth={1.75} />,
  temp: <Thermometer size={20} strokeWidth={1.75} />,
  med: <Pill size={20} strokeWidth={1.75} />,
  pump: <Droplets size={20} strokeWidth={1.75} />,
};

const DAY_NAMES = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

export function LogView({ baby, age, month, showToast, open, active }: BabyToolProps) {
  const clockNow = useClock(30_000);
  const now = clockNow.getTime();
  const [back, setBack] = useState(0);
  // Una semana y un día más: el sueño de anoche puede haber empezado el día anterior.
  const { entries, status, pending } = useBabyLog(clockNow, 8, active);
  const { byDoc } = useBabyDocs(["baby_meds"], active);
  const meds = useMemo(() => toMeds(byDoc.baby_meds), [byDoc]);
  const [editing, setEditing] = useState<LogEntry | null>(null);
  if (!baby || !age) return null;

  const day = plusDays(clockNow, -back);
  const key = dayKey(day);
  const list = entries.filter((e) => dayKey(new Date(e.at)) === key);
  const totals = dayTotals(entries, day, now);
  const known = status === "ready" || status === "cached";
  const alerts = back === 0 ? logAlerts(entries, age.days, now) : [];
  const dayLabel = back === 0 ? "Hoy" : back === 1 ? "Ayer" : `${DAY_NAMES[day.getDay()]} ${shortDate(day)}`;
  const arrow = `grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface-hover disabled:text-ink-disabled ${focusRing}`;

  return (
    <div className="flex flex-col gap-8 pb-10">
      <QuickLog entries={entries} ready={known} synced={status === "ready"} now={now} age={age} month={month} feeding={baby.feeding} meds={meds} showToast={showToast} onManageMeds={() => open("b-medicinas")} />

      {alerts.map((a) => (
        <Verdict key={a.id} level={a.level} title={a.title} text={a.text}><VerdictCall level={a.level} /></Verdict>
      ))}

      {pending > 0 && (
        <p className="flex items-start gap-2 text-meta text-amber-ink">
          <CloudOff size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          {pending === 1 ? "1 anotación espera señal. Está guardada en este teléfono y se comparte sola" : `${pending} anotaciones esperan señal. Están guardadas en este teléfono y se comparten solas`} al volver la conexión.
        </p>
      )}

      <section aria-labelledby="registro-dia">
        <div className="mb-1 flex items-center justify-between gap-2">
          <button type="button" aria-label="Día anterior" disabled={back >= 6} onClick={() => setBack((b) => b + 1)} className={`${arrow} -ms-2.5`}><ChevronLeft size={22} aria-hidden="true" /></button>
          <h3 id="registro-dia" aria-live="polite" className="font-display text-subtitle text-ink first-letter:uppercase">{dayLabel}</h3>
          <button type="button" aria-label="Día siguiente" disabled={back === 0} onClick={() => setBack((b) => b - 1)} className={`${arrow} -me-2.5`}><ChevronRight size={22} aria-hidden="true" /></button>
        </div>
        {known && totals.entries > 0 && (
          <dl className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-meta text-ink-muted">
            <Stat label="Tomas" value={String(totals.feeds)} />
            {totals.ml > 0 && <Stat label="Biberón" value={`${totals.ml} ml`} />}
            {totals.solids > 0 && <Stat label="Comidas" value={String(totals.solids)} />}
            <Stat label="Mojados" value={String(totals.wet)} />
            <Stat label="Sucios" value={String(totals.dirty)} />
            <Stat label="Sueño" value={formatSpan(totals.sleepMs)} />
          </dl>
        )}
        {status === "loading" && <LoadingNote offline="Sin conexión: se ve lo que guardó este teléfono.">Cargando lo anotado…</LoadingNote>}
        {status === "error" && <StatusNote>No pudimos cargar el registro. Lo que anotes ahora se guarda igual.</StatusNote>}
        {known && list.length === 0 && <StatusNote>{back === 0 ? "Nada anotado todavía hoy." : "Ese día no anotaron nada."}</StatusNote>}
        {list.length > 0 && (
          <ListGroup edges>
            {list.map((e) => {
              const d = describe(e, now);
              return (
                <ListRow
                  key={e.id}
                  onClick={() => setEditing(e)}
                  aria-haspopup="dialog"
                  leading={ICON[e.kind]}
                  title={d.title}
                  meta={<><span className="hidden tabular-nums max-[300px]:inline">{clock(e.at)}{d.detail ? " · " : ""}</span>{d.detail}</>}
                  trailing={
                    <span className="flex items-center gap-2">
                      {/* Con zoom al 200 % la hora baja a la segunda línea. */}
                      <span className="text-micro tabular-nums text-ink-subtle max-[300px]:hidden">{clock(e.at)}</span>
                      {e.byRole && <AuthorChip name={e.byName} role={e.byRole} size="xs" title={`Anotado por ${e.byName ?? (e.byRole === "mama" ? "mamá" : "papá")}`} />}
                    </span>
                  }
                />
              );
            })}
          </ListGroup>
        )}
      </section>

      {known && <WeekCharts days={lastDays(entries, now, 7)} month={month} />}
      {editing && <EntrySheet key={editing.id} entry={editing} now={now} onClose={() => setEditing(null)} showToast={showToast} />}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1.5">
      <dt>{label}</dt>
      <dd className="font-bold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

/* --------------------------------- La semana --------------------------------- */

/**
 * Tres gráficas pequeñas con el mismo eje de días, una medida cada una (nunca dos escalas en la misma). Un solo tono:
 * la gráfica ya dice qué mide en su título. Los días sin anotar se dejan en blanco, no en cero.
 */
export function WeekCharts({ days, month }: { days: readonly DayTotals[]; month: number }) {
  const [table, setTable] = useState(false);
  const any = days.filter((d) => d.entries > 0).length;
  if (any < 2) return null;
  const charts: { id: string; title: string; value: (d: DayTotals) => number; format: (n: number) => string; ref?: { at: number; label: string } }[] = [
    { id: "sueno", title: "Horas de sueño", value: (d) => d.sleepMs / 3_600_000, format: (n) => `${n.toFixed(1)} h` },
    { id: "tomas", title: "Tomas de leche", value: (d) => d.feeds, format: (n) => String(n) },
    { id: "mojados", title: "Pañales mojados", value: (d) => d.wet, format: (n) => String(n), ...(month < 6 ? { ref: { at: 6, label: "6 al día" } } : {}) },
  ];
  return (
    <Section
      as="h3"
      size="md"
      title="Los últimos 7 días"
      description="Solo cuenta lo que anotaron. Hoy todavía va a medias."
      action={
        <button type="button" aria-pressed={table} onClick={() => setTable((t) => !t)} className={`inline-flex min-h-11 items-center rounded-full px-2 text-meta font-bold text-terracotta-ink transition-colors hover:bg-surface-hover ${focusRing}`}>
          {table ? "Ver gráficas" : "Ver tabla"}
        </button>
      }
    >
      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-meta text-ink">
            <thead>
              <tr className="border-b border-line-strong text-left text-ink-muted">
                <th scope="col" className="py-2 pe-3 font-bold">Día</th>
                {charts.map((c) => <th key={c.id} scope="col" className="py-2 pe-3 font-bold">{c.title}</th>)}
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.day} className="border-b border-line">
                  <th scope="row" className="py-2 pe-3 text-left font-medium">{dayName(d.day)}</th>
                  {charts.map((c) => <td key={c.id} className="py-2 pe-3 tabular-nums">{d.entries ? c.format(c.value(d)) : "Sin anotar"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-3">
          {charts.map((c) => <Bars key={c.id} chart={c} days={days} />)}
        </div>
      )}
    </Section>
  );
}

const dayName = (k: string) => {
  const d = new Date(`${k}T12:00:00`);
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()}`;
};

function Bars({ chart, days }: { chart: { id: string; title: string; value: (d: DayTotals) => number; format: (n: number) => string; ref?: { at: number; label: string } }; days: readonly DayTotals[] }) {
  const [pick, setPick] = useState<number | null>(null);
  const values = days.map(chart.value);
  const max = Math.max(1, chart.ref?.at ?? 0, ...values) * 1.08;
  const shown = pick ?? days.length - 1;
  const d = days[shown];
  const W = 280;
  const H = 88;
  const slot = W / days.length;
  const bar = 22;
  const y = (v: number) => H - (v / max) * H;
  return (
    <figure className="m-0">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-meta font-bold text-ink">{chart.title}</span>
        <span className="text-meta text-ink-muted tabular-nums" aria-live="polite">
          {dayName(d.day)}: <span className="font-bold text-ink">{d.entries ? chart.format(values[shown]) : "sin anotar"}</span>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H + 20}`} className="mt-1 w-full touch-manipulation" role="img" aria-label={`${chart.title}: ${days.map((x, i) => `${dayName(x.day)}, ${x.entries ? chart.format(values[i]) : "sin anotar"}`).join("; ")}`}>
        <line x1={0} x2={W} y1={H} y2={H} stroke="var(--line-strong)" strokeWidth={1} />
        {chart.ref && (
          <g>
            <line x1={0} x2={W} y1={y(chart.ref.at)} y2={y(chart.ref.at)} stroke="var(--line-control)" strokeWidth={1} />
            <text x={W} y={y(chart.ref.at) - 4} textAnchor="end" fontSize={12} fill="var(--ink-subtle)">{chart.ref.label}</text>
          </g>
        )}
        {days.map((x, i) => {
          const v = values[i];
          const cxp = slot * i + slot / 2;
          const h = Math.max(v > 0 ? 3 : 0, H - y(v));
          return (
            <g key={x.day}>
              {x.entries > 0 && h > 0 && <path d={roundedTop(cxp - bar / 2, H - h, bar, h, 4)} fill={i === shown ? "var(--sage-ink)" : "var(--sage)"} />}
              {x.entries === 0 && <circle cx={cxp} cy={H - 5} r={2} fill="var(--line-control)" />}
              <text x={cxp} y={H + 15} textAnchor="middle" fontSize={12} fontWeight={i === shown ? 700 : 400} fill={i === shown ? "var(--ink)" : "var(--ink-subtle)"}>{DAY_NAMES[new Date(`${x.day}T12:00:00`).getDay()].slice(0, 2)}</text>
              <rect x={slot * i} y={0} width={slot} height={H + 20} fill="transparent" className="cursor-pointer" onPointerEnter={() => setPick(i)} onClick={() => setPick(i)} />
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function roundedTop(x: number, y: number, w: number, h: number, r: number): string {
  const q = Math.min(r, h, w / 2);
  return `M${x} ${y + h}V${y + q}Q${x} ${y} ${x + q} ${y}H${x + w - q}Q${x + w} ${y} ${x + w} ${y + q}V${y + h}Z`;
}

