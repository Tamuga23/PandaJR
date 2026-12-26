"use client";

/** En la Agenda, con el bebé en casa: las vacunas y los controles de su edad que todavía no tienen cita. */

import React, { useMemo } from "react";
import { CalendarPlus, Stethoscope, Syringe } from "lucide-react";
import { ListGroup, ListRow, RowButton, Section } from "@/components/ui/List";
import { dayKey } from "@/lib/baby/age";
import { CHECKUPS, checkupWindow, daysTo, doseDate } from "@/lib/baby/health";
import { toDone, useBabyDocs, useClock } from "@/lib/baby/store";
import { dueRows } from "./BabyToday";

export type BabyPreset = { title: string; type: "control" | "vacuna"; rawDate?: string };

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Con qué se prellena «Nueva cita» para una fila de «lo que toca». Los mismos títulos que Vacunas y Controles. */
export function presetFor(id: string, birthDate: string, today: Date): BabyPreset | null {
  if (id.startsWith("v")) {
    const month = Number(id.slice(1));
    if (!month) return null; // la BCG se pone en el hospital
    const due = doseDate(birthDate, month);
    return { title: `Vacunas del bebé: ${month === 12 ? "12 meses (1 año)" : `${month} meses`}`, type: "vacuna", ...(due && daysTo(due, today) > 0 ? { rawDate: dayKey(due) } : {}) };
  }
  const c = CHECKUPS.find((x) => x.id === id);
  const w = c && checkupWindow(birthDate, c);
  return c ? { title: `Control del bebé: ${c.label}`, type: "control", ...(w && daysTo(w.from, today) > 0 ? { rawDate: dayKey(w.from) } : {}) } : null;
}

export function BabyAgendaSuggestions({ birthDate, titles, onNew }: { birthDate: string; /** Títulos de las citas que ya están en la agenda. */ titles: readonly string[]; onNew: (preset: BabyPreset) => void }) {
  const today = useClock(3_600_000);
  const { byDoc, status } = useBabyDocs(["baby_vaccines", "baby_checkups"]);
  const booked = useMemo(() => new Set(titles.map(norm)), [titles]);
  if (status === "loading" || status === "error") return null;
  const rows = dueRows(birthDate, { vaccines: toDone(byDoc.baby_vaccines), checkups: toDone(byDoc.baby_checkups) }, today).flatMap((r) => {
    const preset = presetFor(r.id, birthDate, today);
    return preset && !booked.has(norm(preset.title)) ? [{ ...r, preset }] : [];
  });
  if (rows.length === 0) return null;
  return (
    <Section as="h3" size="md" title="Para su edad" description="Vacunas y controles sin cita todavía.">
      <ListGroup>
        {rows.map((r) => (
          <ListRow
            key={r.id}
            leading={r.kind === "vacuna" ? <Syringe size={20} strokeWidth={1.75} /> : <Stethoscope size={20} strokeWidth={1.75} />}
            title={r.title}
            meta={r.meta}
            trailing={<RowButton onClick={() => onNew(r.preset)} aria-haspopup="dialog" aria-label={`Agendar: ${r.title}`}><CalendarPlus size={16} aria-hidden="true" /> Agendar</RowButton>}
          />
        ))}
      </ListGroup>
    </Section>
  );
}
