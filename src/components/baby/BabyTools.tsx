"use client";

/** Las herramientas del bebé en «Juntos»: qué son, cómo se ven en la lista y qué pantalla abre cada una. */

import React, { useMemo, useState } from "react";
import {
  Activity, Baby, BookOpen, CalendarCheck, ChevronDown, ClipboardList, HeartPulse, LifeBuoy, Moon, Package, Pill, Puzzle, Ruler, ShieldCheck, Sparkles, Sprout, Syringe, Users, Utensils, Volume2,
} from "lucide-react";
import { ListGroup, ListRow, Section } from "@/components/ui/List";
import { ageLabel, dayKey, parseDay } from "@/lib/baby/age";
import { activitiesFor } from "@/lib/baby/activities";
import { withBirth } from "@/lib/baby/growth";
import { feedingBandFor, sleepBandFor } from "@/lib/baby/guide";
import { dueRows } from "@/lib/baby/due";
import { agoText } from "@/lib/baby/log";
import { milestoneGroupFor } from "@/lib/baby/milestones";
import { toDone, toMeasurements, toMeds, toMilestoneMarks, toPlayed, toSupplies, useBabyDocs, useBabyLog, useClock } from "@/lib/baby/store";
import { formatKg } from "@/lib/baby/units";
import { neededAt, SUPPLIES } from "@/lib/baby/supplies";
import { TOOL_LABEL } from "@/lib/tools";
import { useNicaSchedule } from "./BabyToday";
import { DevelopmentView, GamesView } from "./DevelopmentView";
import { GrowthView } from "./GrowthView";
import { CheckupsView, MedsView, SummaryView, VaccinesView } from "./HealthViews";
import { LogView } from "./LogView";
import { SuppliesView, TopicView, YearView } from "./TopicViews";
import type { BabyToolId, BabyToolProps } from "./types";
import { FirstAidView, SymptomsView } from "./UrgentViews";
import { btnPrimary, cx, insetFocus, shortDate } from "./ui";

const I = (Icon: typeof Baby) => <Icon size={20} strokeWidth={1.75} />;

export const BABY_TOOL_INFO: Record<BabyToolId, { desc: string; icon: React.ReactNode }> = {
  "b-sintomas": { desc: "A quién llamar y qué hacer", icon: I(HeartPulse) },
  "b-registro": { desc: "Tomas, pañales, sueño y temperatura", icon: I(Activity) },
  "b-juegos": { desc: "Estimulación temprana, 5 o 10 minutos al día", icon: I(Puzzle) },
  "b-medicinas": { desc: "Lo que indicó el pediatra y cuándo se la dieron", icon: I(Pill) },
  "b-vacunas": { desc: "Las del MINSA, mes por mes", icon: I(Syringe) },
  "b-controles": { desc: "Cuándo van y qué preguntar", icon: I(CalendarCheck) },
  "b-crecimiento": { desc: "Peso, longitud y cabeza en las curvas de la OMS", icon: I(Ruler) },
  "b-desarrollo": { desc: "Qué mirar a los 2, 4, 6, 9 y 12 meses", icon: I(Sparkles) },
  "b-resumen": { desc: "Todo lo anotado, listo para compartir", icon: I(ClipboardList) },
  "b-sueno": { desc: "Cuánto, cómo y dónde duerme", icon: I(Moon) },
  "b-comer": { desc: "Pecho, biberón y primeras comidas", icon: I(Utensils) },
  "b-higiene": { desc: "Ombligo, baño, pañal, piel y dientes", icon: I(Baby) },
  "b-llanto": { desc: "Qué pide y cómo calmarlo", icon: I(Volume2) },
  "b-seguridad": { desc: "En casa, en el carro y con otras personas", icon: I(ShieldCheck) },
  "b-ustedes": { desc: "Recuperación, ánimo, trabajo y papeles", icon: I(Users) },
  "b-insumos": { desc: "Qué hace falta y qué no comprar", icon: I(Package) },
  "b-auxilios": { desc: "Atragantamiento, RCP, golpes y quemaduras", icon: I(LifeBuoy) },
  "b-ano": { desc: "Etapa por etapa, del nacimiento al año", icon: I(Sprout) },
};

/** Las que necesitan que ya haya nacido: antes, se dice para qué servirán en vez de mostrar una pantalla vacía. */
const NEEDS_BABY: Partial<Record<BabyToolId, string>> = {
  "b-registro": "Aquí anotarán los dos cada toma, pañal y sueño. Se activa el día que nazca.",
  "b-crecimiento": "Aquí verán su peso, su longitud y su cabeza sobre las curvas de la OMS. Se activa el día que nazca.",
  "b-medicinas": "Aquí anotarán lo que indique el pediatra y cuándo se lo dieron. Se activa el día que nazca.",
  "b-resumen": "Aquí se juntará lo anotado para llevarlo a cada control. Se activa el día que nazca.",
};

export function BabyToolScreen({ id, ...p }: BabyToolProps & { id: BabyToolId }) {
  const needs = NEEDS_BABY[id];
  if (!p.baby && needs) {
    return (
      <div className="flex flex-col gap-4 pb-10">
        <p className="text-body text-ink">{needs}</p>
        <button type="button" onClick={p.onEditBaby} className={`${btnPrimary} self-start`}>Ya nació</button>
      </div>
    );
  }
  switch (id) {
    case "b-registro": return <LogView {...p} />;
    case "b-vacunas": return <VaccinesView {...p} />;
    case "b-controles": return <CheckupsView {...p} />;
    case "b-crecimiento": return <GrowthView {...p} />;
    case "b-desarrollo": return <DevelopmentView {...p} />;
    case "b-juegos": return <GamesView {...p} />;
    case "b-medicinas": return <MedsView {...p} />;
    case "b-resumen": return <SummaryView {...p} />;
    case "b-insumos": return <SuppliesView {...p} />;
    case "b-auxilios": return <FirstAidView baby={p.baby} />;
    case "b-sintomas": return <SymptomsView age={p.age} isMom={p.isMom} onAsk={p.onAsk} />;
    case "b-ano": return <YearView {...p} />;
    case "b-sueno": return <TopicView topic="sueno" {...p} />;
    case "b-comer": return <TopicView topic="comer" {...p} />;
    case "b-higiene": return <TopicView topic="higiene" {...p} />;
    case "b-llanto": return <TopicView topic="llanto" {...p} />;
    case "b-seguridad": return <TopicView topic="seguridad" {...p} />;
    case "b-ustedes": return <TopicView topic="ustedes" {...p} />;
  }
}

/** Una fila de herramienta que no es del bebé (Diario, Nombres…), tal como la pinta «Juntos». */
export type OtherRow = { id: string; node: React.ReactNode };

type HubProps = Pick<BabyToolProps, "baby" | "age" | "care" | "month" | "active" | "bookings"> & {
  onOpen: (id: BabyToolId) => void;
  rowRef: (id: BabyToolId) => (el: HTMLButtonElement | null) => void;
  /** «En pareja»: Diario, Presupuesto… */
  couple: readonly OtherRow[];
  /** Lo del embarazo, guardado al final y plegado. */
  archive: readonly OtherRow[];
};

/** El índice de «Juntos» cuando el bebé ya nació: cada fila dice lo que hay dentro, no una descripción fija. */
export function BabyHubIndex({ baby, age, care, month, active, bookings, onOpen, rowRef, couple, archive }: HubProps) {
  const clockNow = useClock(60_000);
  const now = clockNow.getTime();
  const { entries, status: logStatus } = useBabyLog(clockNow, 2, active);
  const { byDoc, status } = useBabyDocs(["baby_vaccines", "baby_checkups", "baby_growth", "baby_milestones", "baby_meds", "baby_play", "baby_supplies"], active);
  const [showArchive, setShowArchive] = useState(false);
  const schedule = useNicaSchedule();
  const known = status === "ready" || status === "cached";
  const logKnown = logStatus === "ready" || logStatus === "cached";

  const meta = useMemo(() => {
    const out: Partial<Record<BabyToolId, string>> = {};
    if (!baby || !age) return out;
    const last = entries[0];
    if (logKnown) out["b-registro"] = last ? `Lo último, ${agoText(now - (last.end ?? last.at))}` : "Nada anotado hoy ni ayer";
    if (known) {
      const done = { vaccines: toDone(byDoc.baby_vaccines), checkups: toDone(byDoc.baby_checkups) };
      const due = dueRows(baby.birthDate, done, new Date(now), { vaccineSchedule: schedule, bookings });
      const v = due.find((d) => d.kind === "vacuna");
      const c = due.find((d) => d.kind === "control");
      out["b-vacunas"] = !schedule ? "Las de su tarjeta" : v?.id === "v0" ? "Falta anotar la BCG del hospital" : v ? `${v.title.replace(/^Vacunas /, "Las ")}: ${v.booked ? v.meta.toLowerCase() : v.late ? "atrasadas" : v.now ? "tocan ahora" : "pronto"}` : "Al día con lo que anotaron";
      out["b-controles"] = c ? `${c.title.replace(/^Control /, "El ")}: ${c.booked ? c.meta.toLowerCase() : c.late ? "se pasó la fecha" : c.now ? "toca ahora" : "pronto"}` : "Ninguno pendiente ahora";
      const sizes = withBirth(baby, toMeasurements(byDoc.baby_growth));
      const w = [...sizes].reverse().find((m) => m.weightG);
      out["b-crecimiento"] = w ? `${formatKg(w.weightG!)} ${w.id === "nacimiento" ? "al nacer" : `el ${shortDate(parseDay(w.at)!, clockNow)}`}` : "Sin medidas todavía";
      const marks = toMilestoneMarks(byDoc.baby_milestones);
      const g = milestoneGroupFor(month);
      out["b-desarrollo"] = `${g.month === 12 ? "Al año" : `A los ${g.label}`}: ${g.items.filter((i) => marks[i.id]?.mark === "si").length} de ${g.items.length}`;
      const meds = toMeds(byDoc.baby_meds).filter((m) => !m.off);
      out["b-medicinas"] = meds.length === 0 ? "Ninguna anotada" : meds.map((m) => m.name).join(", ");
      const played = toPlayed(byDoc.baby_play);
      out["b-juegos"] = Object.values(played).includes(dayKey(clockNow)) ? "Ya jugaron hoy" : `${activitiesFor(month).length} para su edad`;
      const { have } = toSupplies(byDoc.baby_supplies);
      const must = SUPPLIES.filter((s) => s.need === "must" && neededAt(s, month));
      out["b-insumos"] = `${must.filter((s) => have.has(s.id)).length} de ${must.length} necesarios`;
    }
    const s = sleepBandFor(month);
    out["b-sueno"] = `De ${s.total[0]} a ${s.total[1]} horas al día`;
    const f = feedingBandFor(month);
    out["b-comer"] = f.solids ?? (baby.feeding === "formula" ? f.formula : f.milk);
    out["b-ano"] = age.corrected && age.corrected.days < 0 ? "Todavía antes de su fecha probable" : `Van en: ${care.days <= 0 ? "su primer día" : ageLabel(care).toLowerCase()}`;
    return out;
  }, [baby, age, care, month, entries, byDoc, known, logKnown, now, clockNow, schedule, bookings]);

  const row = (id: BabyToolId, tone?: "danger") => (
    <ListRow key={id} buttonRef={rowRef(id)} onClick={() => onOpen(id)} tone={tone} leading={BABY_TOOL_INFO[id].icon} title={TOOL_LABEL[id]} meta={meta[id] ?? BABY_TOOL_INFO[id].desc} trailing="chevron" />
  );
  const groups: { title: string; ids: BabyToolId[] }[] = [
    { title: "Cada día", ids: ["b-registro", "b-juegos", "b-medicinas"] },
    { title: "Salud", ids: ["b-vacunas", "b-controles", "b-crecimiento", "b-desarrollo", "b-resumen"] },
    { title: "Cómo se hace", ids: ["b-sueno", "b-comer", "b-higiene", "b-llanto", "b-seguridad", "b-auxilios"] },
    { title: "La casa y ustedes", ids: ["b-insumos", "b-ustedes", "b-ano"] },
  ];

  return (
    <>
      <ListGroup>{row("b-sintomas", "danger")}</ListGroup>
      <div className="mt-8 flex flex-col gap-8">
        {groups.map((g) => (
          <Section key={g.title} as="h3" size="md" title={g.title}>
            <ListGroup>{g.ids.map((id) => row(id))}</ListGroup>
          </Section>
        ))}
        {couple.length > 0 && <Section as="h3" size="md" title="En pareja"><ListGroup>{couple.map((r) => <React.Fragment key={r.id}>{r.node}</React.Fragment>)}</ListGroup></Section>}
        {archive.length > 0 && (
          <section>
            <h3 className="m-0">
              <button type="button" aria-expanded={showArchive} aria-controls="juntos-embarazo" onClick={() => setShowArchive((o) => !o)} className={`-mx-[var(--gutter)] flex min-h-14 w-[calc(100%+2*var(--gutter))] items-center justify-between gap-3 px-[var(--gutter)] py-3 text-left transition-colors hover:bg-surface-hover ${insetFocus}`}>
                <span><span className="block font-display text-subtitle text-ink">Del embarazo</span><span className="block text-meta text-ink-muted">Nombres, plan de parto y lo demás, guardado</span></span>
                <ChevronDown size={18} aria-hidden="true" className={cx("shrink-0 text-ink-subtle transition-transform", showArchive && "rotate-180")} />
              </button>
            </h3>
            <div id="juntos-embarazo" hidden={!showArchive}><ListGroup>{archive.map((r) => <React.Fragment key={r.id}>{r.node}</React.Fragment>)}</ListGroup></div>
          </section>
        )}
      </div>
    </>
  );
}

/** Antes de nacer, en «Juntos»: lo que conviene ver y tener listo. */
export function BeforeBirthGroup({ onOpen, rowRef, onBorn }: { onOpen: (id: BabyToolId) => void; rowRef: (id: BabyToolId) => (el: HTMLButtonElement | null) => void; onBorn: () => void }) {
  const ids: BabyToolId[] = ["b-insumos", "b-auxilios", "b-ano", "b-vacunas", "b-sueno", "b-comer", "b-higiene", "b-ustedes"];
  return (
    <Section as="h3" size="md" title="Para cuando nazca" description="El primer año, para irlo conociendo con calma.">
      <ListGroup>
        {ids.map((id) => <ListRow key={id} buttonRef={rowRef(id)} onClick={() => onOpen(id)} leading={BABY_TOOL_INFO[id].icon} title={TOOL_LABEL[id]} meta={BABY_TOOL_INFO[id].desc} trailing="chevron" />)}
        <ListRow onClick={onBorn} aria-haspopup="dialog" leading={<BookOpen size={20} strokeWidth={1.75} />} title="Registrar el nacimiento" meta="El día que llegue, la app cambia con ustedes" trailing="chevron" />
      </ListGroup>
    </Section>
  );
}
