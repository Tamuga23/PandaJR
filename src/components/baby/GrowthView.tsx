"use client";

/** Crecimiento: peso, longitud y cabeza sobre las curvas de la OMS. */

import React, { useId, useMemo, useState } from "react";
import { Plus, Ruler } from "lucide-react";
import { ListGroup, ListRow, Section } from "@/components/ui/List";
import { ageLabel, babyAge, dayKey, parseDay, type BabyAge, type BabyProfile, type BabySex } from "@/lib/baby/age";
import {
  CURVES, curveValue, growthDays, growthNote, MAX_GROWTH_DAYS, METRIC_LABEL, METRIC_UNIT, metricValue, newbornWeightNote, percentileLabel, withBirth, zScore,
  type GrowthMetric, type GrowthNote, type Measurement,
} from "@/lib/baby/growth";
import { newId, putItem, readItem, restoreItem, tellPartner, toMeasurements, useBabyDocs, useClock } from "@/lib/baby/store";
import { formatCm, formatWeight, fromLbOz, parseNumber, toLbOz } from "@/lib/baby/units";
import type { BabyToolProps } from "./types";
import { btnOutline, btnPrimary, btnQuiet, cx, errorClass, field, helpClass, labelClass, LoadingNote, Segmented, Sheet, shortDate, SourceList, type ShowToast } from "./ui";

const METRICS: readonly { value: GrowthMetric; label: string }[] = [
  { value: "weight", label: "Peso" },
  { value: "length", label: "Longitud" },
  { value: "head", label: "Cabeza" },
];

type Point = { m: Measurement; days: number; value: number; z: number | null };

export function GrowthView({ baby, age, showToast, onEditBaby, open, active }: BabyToolProps) {
  const today = useClock(3_600_000);
  const { byDoc, status } = useBabyDocs(["baby_growth"], active && !!baby);
  const [metric, setMetric] = useState<GrowthMetric>("weight");
  const [editing, setEditing] = useState<Measurement | "new" | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const list = useMemo(() => toMeasurements(byDoc.baby_growth), [byDoc]);
  if (!baby || !age) return null;

  const all = withBirth(baby, list);
  const points: Point[] = all.flatMap((m) => {
    const value = metricValue(m, metric);
    const days = growthDays(baby, m.at, age);
    if (value === undefined || days === null) return [];
    return [{ m, days, value, z: baby.sex && days >= 0 ? zScore(metric, baby.sex, days, value) : null }];
  });
  const last = points[points.length - 1];
  const shown = points.find((p) => p.m.id === picked) ?? last;
  const note = noteFor(metric, baby, list, points, age);
  const loading = status === "loading";

  return (
    <div className="flex flex-col gap-8 pb-10">
      <Segmented label="Medida" options={METRICS} value={metric} onChange={(v) => { setMetric(v); setPicked(null); }} />

      {loading ? <LoadingNote>Cargando las medidas…</LoadingNote> : !baby.sex ? (
        <div>
          <p className="text-body text-ink">Las curvas de la OMS son distintas para niños y niñas. Completa ese dato en su ficha para verlas.</p>
          <button type="button" onClick={onEditBaby} className={`${btnOutline} mt-3`}>Abrir la ficha del bebé</button>
        </div>
      ) : (
        <div>
          {shown ? (
            <div aria-live="polite">
              <p className="font-display text-display text-ink tabular-nums">{metric === "weight" ? formatWeight(shown.m.weightG!) : formatCm(shown.value)}</p>
              <p className="mt-0.5 text-body text-ink-muted">
                {shown.z !== null ? `${percentileLabel(shown.z)}. ` : ""}
                {shown.m.id === "nacimiento" ? "Al nacer" : `${shortDate(parseDay(shown.m.at)!, today)}, ${ageAt(baby, shown.m.at)}`}
              </p>
            </div>
          ) : <p className="text-body text-ink">Todavía no hay {metric === "weight" ? "ningún peso" : "ninguna medida"}. Anota la del último control.</p>}
          <GrowthChart metric={metric} sex={baby.sex} points={points} ageDays={Math.max(0, growthDays(baby, dayKey(today), age) ?? 0)} selected={shown?.m.id} onSelect={setPicked} />
          <p className="mt-1 text-micro text-ink-subtle">
            Curvas de la OMS para {baby.sex === "nino" ? "niños" : "niñas"}, percentiles 3 a 97{age.preterm ? ", con la edad corregida" : ""}.
          </p>
        </div>
      )}

      {!loading && note && (
        <div className={cx("rounded-2xl px-4 py-3.5", note.level === "ok" ? "bg-sage-wash" : note.level === "ask" ? "bg-surface-sunken" : "bg-terracotta-wash")} role="status">
          <p className="text-body text-ink">{note.text}</p>
        </div>
      )}

      <button type="button" onClick={() => setEditing("new")} className={btnPrimary}><Plus size={18} aria-hidden="true" /> Anotar una medida</button>

      {!loading && all.length > 0 && (
        <Section as="h3" size="md" title="Todas las medidas">
          <ListGroup edges>
            {[...all].reverse().map((m) => {
              const birth = m.id === "nacimiento";
              const parts = [m.weightG && formatWeight(m.weightG), m.lengthCm && formatCm(m.lengthCm), m.headCm && `cabeza ${formatCm(m.headCm)}`].filter(Boolean).join(", ");
              return <ListRow key={m.id} onClick={() => (birth ? onEditBaby() : setEditing(m))} aria-haspopup="dialog" leading={<Ruler size={20} strokeWidth={1.75} />} title={birth ? "Al nacer" : shortDate(parseDay(m.at)!, today)} meta={`${parts}${m.note ? ` · ${m.note}` : ""}`} trailing="chevron" />;
            })}
          </ListGroup>
        </Section>
      )}

      <Section as="h3" size="md" title="Cómo leer la curva">
        <p className="text-body text-ink">Un percentil 30 quiere decir que, de cada 100 bebés de su edad, 30 pesan menos que él y 70 pesan más. No es una nota: un bebé en el 10 que sigue su línea está tan sano como uno en el 80.</p>
        <p className="mt-2 text-body text-ink">Lo que se consulta es el cambio: que baje o suba de carril, que deje de ganar, o que salga del rango.</p>
        <p className="mt-2 text-body text-ink-muted">En casa no hace falta pesarlo cada semana. Las medidas del control, con la misma balanza y sin ropa, son las que valen.</p>
        <button type="button" onClick={() => open("b-controles")} className={`${btnQuiet} -ms-3 mt-1`}>Ver los controles</button>
      </Section>

      <SourceList ids={["oms-curvas", "minsa-144", "aap"]} />
      {editing && <MeasureSheet key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} baby={baby} onClose={() => setEditing(null)} showToast={showToast} />}
    </div>
  );
}

function ageAt(baby: BabyProfile, day: string): string {
  const at = parseDay(day);
  const a = at ? babyAge(baby, at) : null;
  return a ? ageLabel(a).toLowerCase() : "";
}

function noteFor(metric: GrowthMetric, baby: BabyProfile, list: readonly Measurement[], points: readonly Point[], age: BabyAge): GrowthNote | null {
  if (metric === "weight" && age.days <= 30) {
    const n = newbornWeightNote(baby, list);
    if (n) return n;
  }
  const real = points.filter((p): p is Point & { z: number } => p.z !== null && p.m.id !== "nacimiento");
  const last = real[real.length - 1];
  if (!last) return null;
  const prev = real[real.length - 2];
  return growthNote(metric, last, prev);
}

/* ---------------------------------- Gráfica ---------------------------------- */

const W = 360;
const H = 250;
const PAD = { left: 30, right: 44, top: 26, bottom: 26 };

/**
 * Una sola serie (el bebé, en sage) sobre las curvas de la OMS en neutro, rotuladas en su extremo. Tocar un punto lo
 * lee arriba. La lista de abajo es la versión en texto.
 */
export function GrowthChart({ metric, sex, points, ageDays, selected, onSelect }: { metric: GrowthMetric; sex: BabySex; points: readonly Point[]; ageDays: number; selected?: string; onSelect: (id: string) => void }) {
  const maxDays = ageDays <= 170 ? 183 : ageDays <= 350 ? 365 : MAX_GROWTH_DAYS;
  const inside = points.filter((p) => p.days >= 0 && p.days <= maxDays);
  const curves = CURVES.map((c) => ({ ...c, pts: Array.from({ length: 61 }, (_, i) => (maxDays * i) / 60).map((d) => [d, curveValue(metric, sex, d, c.z)!] as const) }));
  const values = [...curves.flatMap((c) => c.pts.map((p) => p[1])), ...inside.map((p) => p.value)];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const step = niceStep((hi - lo) / 5);
  const y0 = Math.floor((lo - (hi - lo) * 0.03) / step) * step;
  const y1 = Math.ceil((hi + (hi - lo) * 0.03) / step) * step;
  const x = (d: number) => PAD.left + (d / maxDays) * (W - PAD.left - PAD.right);
  const y = (v: number) => H - PAD.bottom - ((v - y0) / (y1 - y0)) * (H - PAD.top - PAD.bottom);
  const path = (pts: readonly (readonly [number, number])[]) => pts.map(([d, v], i) => `${i ? "L" : "M"}${x(d).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  const band = `${path(curves[0].pts)}L${[...curves[4].pts].reverse().map(([d, v]) => `${x(d).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}Z`;
  const ticksY = Array.from({ length: Math.round((y1 - y0) / step) + 1 }, (_, i) => y0 + i * step);
  const monthStep = maxDays <= 183 ? 1 : maxDays <= 365 ? 2 : 4;
  // La última marca cede su sitio a la palabra «meses».
  const ticksX = Array.from({ length: Math.floor((maxDays * 0.94) / 30.4375 / monthStep) + 1 }, (_, i) => i * monthStep);
  const line = inside.map((p) => [p.days, p.value] as const);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full touch-manipulation" role="group" aria-label={`Curva de ${METRIC_LABEL[metric].toLowerCase()} por edad, con ${inside.length} ${inside.length === 1 ? "medida" : "medidas"}`}>
      <path d={band} fill="var(--surface-sunken)" />
      {ticksY.map((v) => (
        <g key={v}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
          <text x={PAD.left - 6} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--ink-subtle)">{Number(v.toFixed(1))}</text>
        </g>
      ))}
      {ticksX.map((m) => <text key={m} x={x(m * 30.4375)} y={H - 8} textAnchor="middle" fontSize={12} fill="var(--ink-subtle)">{m}</text>)}
      <text x={W} y={H - 8} textAnchor="end" fontSize={12} fill="var(--ink-subtle)">meses</text>
      <text x={PAD.left - 6} y={11} textAnchor="end" fontSize={12} fill="var(--ink-subtle)">{METRIC_UNIT[metric]}</text>
      {curves.map((c) => (
        <g key={c.p}>
          <path d={path(c.pts)} fill="none" stroke="var(--line-control)" strokeWidth={c.p === 50 ? 1.5 : 1} />
          <text x={W - PAD.right + 5} y={y(c.pts[60][1]) + 4} fontSize={12} fontWeight={c.p === 50 ? 700 : 400} fill="var(--ink-subtle)">{c.p}</text>
        </g>
      ))}
      {line.length > 1 && <path d={path(line)} fill="none" stroke="var(--sage-ink)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
      {inside.map((p) => {
        const on = p.m.id === selected;
        return (
          <g key={p.m.id}>
            <circle cx={x(p.days)} cy={y(p.value)} r={on ? 6 : 4.5} fill="var(--sage-ink)" stroke="var(--ground)" strokeWidth={2} />
            <circle
              cx={x(p.days)}
              cy={y(p.value)}
              r={18}
              fill="transparent"
              className="cursor-pointer outline-none focus-visible:stroke-[var(--terracotta-ink)] focus-visible:stroke-2"
              role="button"
              tabIndex={0}
              aria-pressed={on}
              aria-label={`${p.m.id === "nacimiento" ? "Al nacer" : p.m.at}: ${metric === "weight" ? formatWeight(p.m.weightG!) : formatCm(p.value)}${p.z !== null ? `, ${percentileLabel(p.z).toLowerCase()}` : ""}`}
              onPointerEnter={() => onSelect(p.m.id)}
              onClick={() => onSelect(p.m.id)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.m.id); } }}
            />
          </g>
        );
      })}
    </svg>
  );
}

function niceStep(raw: number): number {
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

/* ------------------------------- Anotar una medida ------------------------------- */

export type WeightUnit = "kg" | "lb";

/** Peso en kilos o en libras y onzas. Devuelve gramos, null vacío o NaN si no se entiende. */
export function WeightField({ grams, onChange, label = "Peso", autoUnit = "kg" }: { grams: number | null; onChange: (g: number | null) => void; label?: string; autoUnit?: WeightUnit }) {
  const [unit, setUnit] = useState<WeightUnit>(autoUnit);
  const start = grams && Number.isFinite(grams) ? grams : null;
  const [kg, setKg] = useState(start ? (start / 1000).toFixed(2) : "");
  const [lb, setLb] = useState(start ? String(toLbOz(start).lb) : "");
  const [oz, setOz] = useState(start ? String(toLbOz(start).oz) : "");
  const id = useId();
  const readKg = (v: string) => {
    setKg(v);
    if (!v.trim()) return onChange(null);
    const n = parseNumber(v);
    // «3250» sin punto son gramos: se entiende igual.
    onChange(n === null ? NaN : n > 100 ? Math.round(n) : Math.round(n * 1000));
  };
  const readLb = (a: string, b: string) => {
    setLb(a);
    setOz(b);
    if (!a.trim() && !b.trim()) return onChange(null);
    const l = a.trim() ? parseNumber(a) : 0;
    const o = b.trim() ? parseNumber(b) : 0;
    onChange(l === null || o === null || o >= 16 ? NaN : fromLbOz(l, o));
  };
  const swap = (u: WeightUnit) => {
    setUnit(u);
    if (start) {
      setKg((start / 1000).toFixed(2));
      setLb(String(toLbOz(start).lb));
      setOz(String(toLbOz(start).oz));
    }
  };
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={`${id}-a`} className="text-meta font-bold text-ink">{label}</label>
        <button type="button" onClick={() => swap(unit === "kg" ? "lb" : "kg")} className={btnQuiet}>{unit === "kg" ? "Usar libras" : "Usar kilos"}</button>
      </div>
      {unit === "kg" ? (
        <div className="flex items-center gap-2"><input id={`${id}-a`} inputMode="decimal" autoComplete="off" value={kg} maxLength={6} onChange={(e) => readKg(e.target.value)} placeholder="3.25" className={`${field} tabular-nums`} /><span className="text-body text-ink-muted">kg</span></div>
      ) : (
        <div className="flex items-center gap-2">
          <input id={`${id}-a`} inputMode="numeric" autoComplete="off" value={lb} maxLength={3} onChange={(e) => readLb(e.target.value, oz)} placeholder="7" aria-label={`${label}, libras`} className={`${field} tabular-nums`} /><span className="text-body text-ink-muted">lb</span>
          <input inputMode="numeric" autoComplete="off" value={oz} maxLength={2} onChange={(e) => readLb(lb, e.target.value)} placeholder="3" aria-label={`${label}, onzas`} className={`${field} tabular-nums`} /><span className="text-body text-ink-muted">oz</span>
        </div>
      )}
    </div>
  );
}

export function CmField({ label, value, onChange, placeholder, help }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; help?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="flex items-center gap-2"><input id={id} inputMode="decimal" autoComplete="off" value={value} maxLength={5} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${field} tabular-nums`} /><span className="text-body text-ink-muted">cm</span></div>
      {help && <p className={helpClass}>{help}</p>}
    </div>
  );
}

/** "" → undefined; fuera de rango o no numérico → null (error). */
export function readCm(v: string, min: number, max: number): number | undefined | null {
  if (!v.trim()) return undefined;
  const n = parseNumber(v);
  return n === null || n < min || n > max ? null : Math.round(n * 10) / 10;
}

function MeasureSheet({ initial, baby, onClose, showToast }: { initial: Measurement | null; baby: BabyProfile; onClose: () => void; showToast: ShowToast }) {
  const [at, setAt] = useState(initial?.at ?? dayKey(new Date()));
  const [weight, setWeight] = useState<number | null>(initial?.weightG ?? null);
  const [length, setLength] = useState(initial?.lengthCm ? String(initial.lengthCm) : "");
  const [head, setHead] = useState(initial?.headCm ? String(initial.headCm) : "");
  const [tried, setTried] = useState(false);
  const dateId = useId();
  const max = dayKey(new Date());
  const w = weight === null ? undefined : Number.isFinite(weight) && weight >= 1000 && weight <= 25_000 ? weight : null;
  const l = readCm(length, 30, 110);
  const h = readCm(head, 25, 60);
  const dateOk = !!parseDay(at) && at >= baby.birthDate && at <= max;
  const problem = !dateOk ? "Revisa la fecha: tiene que ser entre su nacimiento y hoy."
    : w === null ? "Revisa el peso: tiene que estar entre 1 y 25 kilos."
    : l === null ? "Revisa la longitud: tiene que estar entre 30 y 110 cm."
    : h === null ? "Revisa la cabeza: tiene que estar entre 25 y 60 cm."
    : !w && !l && !h ? "Anota al menos una medida." : null;
  const save = () => {
    setTried(true);
    if (problem) return;
    const id = initial?.id ?? newId();
    const old = initial ? readItem("baby_growth", id) : null;
    void putItem("baby_growth", id, { at, ...(w ? { weightG: w } : {}), ...(l ? { lengthCm: l } : {}), ...(h ? { headCm: h } : {}) });
    if (!initial) tellPartner(w ? `anotó su peso: ${formatWeight(w)}` : "anotó una medida del bebé");
    showToast("Medida guardada", () => void (old ? restoreItem("baby_growth", id, old) : putItem("baby_growth", id, null)));
    onClose();
  };
  const remove = () => {
    if (!initial) return;
    const old = readItem("baby_growth", initial.id);
    void putItem("baby_growth", initial.id, null);
    showToast("Medida borrada", () => { if (old) void restoreItem("baby_growth", initial.id, old); });
    onClose();
  };
  return (
    <Sheet
      title={initial ? "Corregir la medida" : "Anotar una medida"}
      description="Con una basta. Cópialas de la tarjeta de control"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap gap-3">
          {initial && <button type="button" onClick={remove} className={`${btnOutline} flex-1 basis-28 text-terracotta-ink`}>Borrar</button>}
          <button type="button" onClick={save} className={`${btnPrimary} flex-1 basis-28`}>Guardar</button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div><label htmlFor={dateId} className={labelClass}>Día</label><input id={dateId} type="date" value={at} min={baby.birthDate} max={max} onChange={(e) => setAt(e.target.value)} className={field} /></div>
        <WeightField grams={weight} onChange={setWeight} />
        <CmField label="Longitud" value={length} onChange={setLength} placeholder="50.5" help="Acostado, de la cabeza a los talones." />
        <CmField label="Cabeza" value={head} onChange={setHead} placeholder="35" help="Alrededor, por encima de las cejas." />
        {tried && problem && <p role="alert" className={errorClass}>{problem}</p>}
      </div>
    </Sheet>
  );
}
