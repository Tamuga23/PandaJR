"use client";

/** En la Agenda, con el bebé en casa: las vacunas y los controles de su edad que todavía no tienen cita. */

import React from "react";
import { CalendarPlus, Stethoscope, Syringe } from "lucide-react";
import { ListGroup, ListRow, RowButton, Section } from "@/components/ui/List";
import { dueRows, presetFor, type BabyPreset, type Booking } from "@/lib/baby/due";
import { toDone, useBabyDocs, useClock } from "@/lib/baby/store";
import { useNicaSchedule } from "./BabyToday";

export function BabyAgendaSuggestions({ birthDate, bookings, onNew }: { birthDate: string; bookings: readonly Booking[]; onNew: (preset: BabyPreset) => void }) {
  const today = useClock(3_600_000);
  const { byDoc, status } = useBabyDocs(["baby_vaccines", "baby_checkups"]);
  const vaccineSchedule = useNicaSchedule();
  if (status === "loading" || status === "error") return null;
  const rows = dueRows(birthDate, { vaccines: toDone(byDoc.baby_vaccines), checkups: toDone(byDoc.baby_checkups) }, today, { vaccineSchedule, bookings }).flatMap((r) => {
    const preset = r.booked ? null : presetFor(r.id, birthDate, today);
    return preset ? [{ ...r, preset }] : [];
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
