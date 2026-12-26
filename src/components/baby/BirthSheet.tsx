"use client";

/** «Ya nació» y la ficha del bebé. Solo la fecha es obligatoria: lo demás se completa cuando haya tiempo. */

import React, { useId, useState } from "react";
import { dayKey, gestationAtBirth, gestationLabel, MAX_GESTATION_DAYS, MIN_GESTATION_DAYS, parseDay, TERM_DAYS, type BabyDelivery, type BabyFeeding, type BabyProfile, type BabySex } from "@/lib/baby/age";
import { clearBabyProfile, saveBabyProfile, tellPartner } from "@/lib/baby/store";
import { CmField, readCm, WeightField } from "./GrowthView";
import { btnOutline, btnPlain, btnPrimary, btnQuiet, Choice, errorClass, field, helpClass, labelClass, Sheet, type ShowToast } from "./ui";

export function BirthSheet({
  baby,
  dueDate,
  isMom,
  onClose,
  onSaved,
  showToast,
  stacked = false,
}: {
  /** null: registrar el nacimiento. */
  baby: BabyProfile | null;
  dueDate?: string;
  isMom: boolean;
  onClose: () => void;
  /** Recién registrado (no al corregir). */
  onSaved?: () => void;
  showToast: ShowToast;
  stacked?: boolean;
}) {
  const today = dayKey(new Date());
  const [name, setName] = useState(baby?.name ?? "");
  const [sex, setSex] = useState<BabySex | undefined>(baby?.sex);
  const [birthDate, setBirthDate] = useState(baby?.birthDate ?? today);
  const [birthTime, setBirthTime] = useState(baby?.birthTime ?? "");
  const [weight, setWeight] = useState<number | null>(baby?.birthWeightG ?? null);
  const [length, setLength] = useState(baby?.birthLengthCm ? String(baby.birthLengthCm) : "");
  const [head, setHead] = useState(baby?.birthHeadCm ? String(baby.birthHeadCm) : "");
  const [delivery, setDelivery] = useState<BabyDelivery | undefined>(baby?.delivery);
  const [feeding, setFeeding] = useState<BabyFeeding | undefined>(baby?.feeding);
  const [notes, setNotes] = useState(baby?.notes ?? "");
  // Semanas al nacer: salen de la fecha probable; si la corrigen a mano, manda lo escrito.
  const auto = gestationAtBirth(dueDate, birthDate);
  const [gest, setGest] = useState<{ w: string; d: string } | null>(baby?.gestationDays && baby.gestationDays !== auto ? { w: String(Math.floor(baby.gestationDays / 7)), d: String(baby.gestationDays % 7) } : null);
  const [more, setMore] = useState(!!baby);
  const [tried, setTried] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const ids = { name: useId(), date: useId(), time: useId(), w: useId(), notes: useId() };

  const manual = gest ? Number(gest.w) * 7 + Number(gest.d || 0) : undefined;
  const gestation = gest ? manual : auto ?? baby?.gestationDays;
  const okWeight = weight === null || (Number.isFinite(weight) && weight >= 400 && weight <= 6500);
  const l = readCm(length, 25, 65);
  const h = readCm(head, 18, 45);
  const problem =
    !parseDay(birthDate) || birthDate > today ? "Revisa la fecha de nacimiento: no puede ser futura."
    : !okWeight ? "Revisa el peso al nacer."
    : l === null ? "Revisa la longitud al nacer (entre 25 y 65 cm)."
    : h === null ? "Revisa la medida de la cabeza (entre 18 y 45 cm)."
    : gest && (manual === undefined || !Number.isFinite(manual) || manual < MIN_GESTATION_DAYS || manual > MAX_GESTATION_DAYS) ? "Revisa las semanas al nacer (entre 22 y 44)."
    : null;

  const save = () => {
    setTried(true);
    if (problem) return;
    const next: BabyProfile = {
      birthDate,
      ...(name.trim() ? { name: name.trim() } : {}),
      ...(sex ? { sex } : {}),
      ...(birthTime ? { birthTime } : {}),
      ...(gestation ? { gestationDays: gestation } : {}),
      ...(weight ? { birthWeightG: weight } : {}),
      ...(l ? { birthLengthCm: l } : {}),
      ...(h ? { birthHeadCm: h } : {}),
      ...(delivery ? { delivery } : {}),
      ...(feeding ? { feeding } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };
    void saveBabyProfile(next);
    onClose();
    if (baby) {
      showToast("Ficha guardada", () => void saveBabyProfile(baby));
      return;
    }
    tellPartner(`registró el nacimiento${next.name ? ` de ${next.name}` : ""}`);
    showToast(!next.name ? "Felicidades. Empieza el primer año" : next.sex ? `${next.sex === "nina" ? "Bienvenida" : "Bienvenido"} al mundo, ${next.name}` : `Llegó ${next.name}. Felicidades`, () => void clearBabyProfile(), { duration: 8000 });
    onSaved?.();
  };

  const undoBirth = () => {
    if (!baby) return;
    void clearBabyProfile();
    showToast("Volvieron a la etapa del embarazo", () => void saveBabyProfile(baby), { duration: 9000 });
    onClose();
  };

  return (
    <Sheet
      title={baby ? "Ficha del bebé" : "Ya nació"}
      description={baby ? undefined : "Con la fecha basta. Lo demás, cuando tengan un rato"}
      onClose={onClose}
      stacked={stacked}
      footer={<button type="button" onClick={save} className={`${btnPrimary} w-full`}>{baby ? "Guardar" : "Empezar el primer año"}</button>}
    >
      <div className="flex flex-col gap-6">
        <div><label htmlFor={ids.name} className={labelClass}>Nombre</label><input id={ids.name} value={name} maxLength={40} autoComplete="off" autoCapitalize="words" onChange={(e) => setName(e.target.value)} placeholder="Si ya lo decidieron" className={field} /></div>
        <div className="flex flex-wrap gap-4">
          <div className="min-w-0 flex-[2] basis-40"><label htmlFor={ids.date} className={labelClass}>Día en que nació</label><input id={ids.date} type="date" value={birthDate} max={today} onChange={(e) => setBirthDate(e.target.value)} className={field} /></div>
          <div className="min-w-0 flex-1 basis-32"><label htmlFor={ids.time} className={labelClass}>Hora</label><input id={ids.time} type="time" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} className={field} /></div>
        </div>
        <div>
          <Choice label="Sexo" allowNone options={[{ value: "nina", label: "Niña" }, { value: "nino", label: "Niño" }]} value={sex} onChange={setSex} />
          <p className={helpClass}>Las curvas de crecimiento de la OMS son distintas para cada uno.</p>
        </div>

        {!more ? <button type="button" onClick={() => setMore(true)} className={`${btnQuiet} -ms-3 self-start`}>Agregar peso, medidas y más</button> : (
          <>
            <WeightField grams={weight} onChange={setWeight} label="Peso al nacer" />
            <div className="flex flex-wrap gap-4">
              <div className="min-w-0 flex-1 basis-32"><CmField label="Longitud" value={length} onChange={setLength} placeholder="50" /></div>
              <div className="min-w-0 flex-1 basis-32"><CmField label="Cabeza" value={head} onChange={setHead} placeholder="34.5" /></div>
            </div>
            <div>
              <p className={labelClass}>Semanas al nacer</p>
              {gest ? (
                <div className="flex items-center gap-2">
                  <input id={ids.w} inputMode="numeric" aria-label="Semanas" value={gest.w} maxLength={2} onChange={(e) => setGest({ ...gest, w: e.target.value.replace(/\D/g, "") })} className={`${field} max-w-20 tabular-nums`} /><span className="text-body text-ink-muted">semanas</span>
                  <input inputMode="numeric" aria-label="Días" value={gest.d} maxLength={1} onChange={(e) => setGest({ ...gest, d: e.target.value.replace(/[^0-6]/g, "") })} className={`${field} max-w-16 tabular-nums`} /><span className="text-body text-ink-muted">días</span>
                </div>
              ) : (
                <p className="flex flex-wrap items-center gap-x-2 text-body text-ink">
                  {gestation ? gestationLabel(gestation) : "Sin dato"}
                  <button type="button" onClick={() => setGest({ w: gestation ? String(Math.floor(gestation / 7)) : "39", d: gestation ? String(gestation % 7) : "0" })} className={btnQuiet}>Corregir</button>
                </p>
              )}
              {!!gestation && gestation < TERM_DAYS && gestation >= MIN_GESTATION_DAYS && <p className={helpClass}>Nació antes de la semana 37: para su desarrollo, crecimiento, sueño y comida usaremos su edad corregida. Las vacunas van por su edad real.</p>}
            </div>
            <Choice label="Nació por" allowNone options={[{ value: "vaginal", label: "Parto" }, { value: "cesarea", label: "Cesárea" }]} value={delivery} onChange={setDelivery} />
            <Choice label="Toma" allowNone options={[{ value: "pecho", label: "Pecho" }, { value: "formula", label: "Fórmula" }, { value: "mixta", label: "Las dos" }]} value={feeding} onChange={setFeeding} />
            <div>
              <label htmlFor={ids.notes} className={labelClass}>Alergias o condiciones</label>
              <textarea id={ids.notes} rows={2} value={notes} maxLength={400} onChange={(e) => setNotes(e.target.value)} className={`${field} resize-y`} />
              <p className={helpClass}>Lo que les haya dicho el médico. Sale en el resumen para el pediatra y PandaIA lo toma en cuenta.</p>
            </div>
          </>
        )}
        {tried && problem && <p role="alert" className={errorClass}>{problem}</p>}

        {baby && (
          <div className="border-t border-line pt-4">
            {!confirmUndo ? <button type="button" onClick={() => setConfirmUndo(true)} className={`${btnPlain} -ms-3`}>Lo registré por error</button> : (
              <div>
                <p className="text-body text-ink">La app vuelve a la etapa del embarazo en los dos teléfonos. Lo que anotaron del bebé no se borra: si lo registran otra vez, ahí estará.</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button type="button" onClick={() => setConfirmUndo(false)} className={`${btnOutline} flex-1 basis-28`}>Cancelar</button>
                  <button type="button" onClick={undoBirth} className={`${btnOutline} flex-1 basis-28 text-terracotta-ink`}>Volver al embarazo</button>
                </div>
              </div>
            )}
          </div>
        )}
        {!baby && <p className="text-meta text-ink-muted">Todo lo del embarazo queda guardado. {isMom ? "Tu pareja" : "Ella"} verá el cambio en su teléfono.</p>}
      </div>
    </Sheet>
  );
}
