"use client";

/** Vacunas, controles, medicinas y el resumen para el pediatra. */

import React, { useId, useMemo, useState } from "react";
import { CalendarPlus, ChevronDown, Copy, Pill, Plus, Share2, Syringe } from "lucide-react";
import { ListGroup, ListRow, RowButton, Section } from "@/components/ui/List";
import { CheckGlyph } from "@/components/ui/CheckGlyph";
import { useCallTargets } from "@/lib/useCareTeam";
import { ageLabel, dayKey, parseDay } from "@/lib/baby/age";
import {
  AFTER_VACCINE, CHECKUP_BRING, CHECKUP_SRC, checkupStatus, checkupWindow, CHECKUPS, daysTo, doseDate, doseStatus,
  EXTRA_VACCINES, NI_VACCINES, VACCINE_SRC, vaccineGroups, type Checkup, type DoseStatus, type VaccineDose,
} from "@/lib/baby/health";
import { formatSpan, medStatus, type Med } from "@/lib/baby/log";
import {
  newId, patchItem, putItem, readItem, restoreItem, tellPartner, toDone, toExtraVaccines, toMeasurements, toMeds, toMilestoneMarks,
  useBabyDocs, useBabyLog, useClock, type DoneMark,
} from "@/lib/baby/store";
import { buildSummary } from "@/lib/baby/summary";
import type { BabyToolProps } from "./types";
import { Bullets, btnOutline, btnPrimary, btnQuiet, Choice, clock, cx, field, helpClass, insetFocus, labelClass, Sheet, shortDate, SourceList, StatusNote, type ShowToast } from "./ui";

/** «Toca hoy», «En 12 días», «Hace 3 semanas»… */
export function relativeDay(date: Date, today: Date): string {
  const d = daysTo(date, today);
  if (d === 0) return "hoy";
  const n = Math.abs(d);
  const span = n < 14 ? `${n} ${n === 1 ? "día" : "días"}` : n < 61 ? `${Math.round(n / 7)} semanas` : `${Math.round(n / 30.4)} meses`;
  return d > 0 ? `en ${span}` : `hace ${span}`;
}

const STATUS_TEXT: Record<DoseStatus, string> = { done: "Puestas", now: "Toca ahora", late: "Atrasada", soon: "Pronto", later: "" };

function StatusTag({ status, done = "Listo" }: { status: DoseStatus; done?: string }) {
  if (status === "later") return null;
  const tone = status === "done" ? "bg-sage-wash text-sage-ink" : status === "soon" ? "bg-surface-sunken text-ink-muted" : "bg-terracotta-wash text-terracotta-ink";
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-1 text-micro font-bold", tone)}>{status === "done" ? done : STATUS_TEXT[status]}</span>;
}

/* ---------------------------------- Vacunas ---------------------------------- */

export function VaccinesView({ baby, age, showToast, onBook, active }: BabyToolProps) {
  const today = useClock(3_600_000);
  const { byDoc, status } = useBabyDocs(["baby_vaccines"], active && !!baby);
  const done = useMemo(() => toDone(byDoc.baby_vaccines), [byDoc]);
  const extra = useMemo(() => toExtraVaccines(byDoc.baby_vaccines), [byDoc]);
  const { defaults } = useCallTargets();
  // Sin país conocido se muestra el de Nicaragua, dicho con su nombre: la tarjeta del bebé manda.
  const other = defaults.country !== null && defaults.country !== "NI";
  const [dose, setDose] = useState<VaccineDose | null>(null);
  const [adding, setAdding] = useState<{ name?: string } | null>(null);
  const loading = !!baby && status === "loading";

  const markGroup = (doses: readonly VaccineDose[], label: string) => {
    const at = dayKey(new Date());
    const pending = doses.filter((v) => !done[v.id]);
    pending.forEach((v) => void putItem("baby_vaccines", v.id, { at }));
    tellPartner(`anotó las vacunas de ${label.toLowerCase()}`);
    showToast(pending.length === 1 ? `${pending[0].name}: puesta hoy` : `${pending.length} vacunas puestas hoy`, () => pending.forEach((v) => void putItem("baby_vaccines", v.id, null)));
  };

  return (
    <div className="flex flex-col gap-9 pb-10">
      {other ? (
        <p className="text-body text-ink-muted">
          {defaults.countryName && defaults.country !== "OTHER" ? `Tu país es ${defaults.countryName}` : "No estás en Nicaragua"}, y la app solo tiene el esquema de Nicaragua. Pide el de tu país en el centro de salud y anota aquí cada vacuna que le pongan.
        </p>
      ) : (
        <p className="text-body text-ink-muted">Esquema del MINSA de Nicaragua, edición 2022. Es gratis en los centros de salud. Si la tarjeta de vacunas dice otra cosa, vale la tarjeta.</p>
      )}
      {loading && <StatusNote>Cargando las vacunas anotadas…</StatusNote>}

      {!other && !loading && vaccineGroups(12).map((g) => {
        const due = baby ? doseDate(baby.birthDate, g.month) : null;
        const allDone = g.doses.every((v) => done[v.id]);
        const st: DoseStatus = baby ? doseStatus(baby.birthDate, g.month, allDone, today) : "later";
        const pending = g.doses.filter((v) => !done[v.id]).length;
        const open = st === "now" || st === "late";
        return (
          <Section
            key={g.month}
            as="h3"
            size="md"
            title={g.label}
            description={due ? (allDone ? `Completas` : `${g.month === 0 ? "En el hospital" : `Desde el ${shortDate(due, today)}`}, ${relativeDay(due, today)}`) : g.month === 0 ? "En el hospital, antes del alta" : undefined}
            action={baby ? <StatusTag status={st} done="Completas" /> : undefined}
          >
            <ListGroup edges>
              {g.doses.map((v) => (
                <ListRow
                  key={v.id}
                  onClick={() => setDose(v)}
                  aria-haspopup="dialog"
                  leading={baby ? <CheckGlyph checked={!!done[v.id]} /> : <Syringe size={20} strokeWidth={1.75} />}
                  title={v.name}
                  meta={done[v.id] ? `Puesta el ${shortDate(parseDay(done[v.id].at)!, today)}` : v.against}
                  trailing={v.dose && v.dose !== "Dosis única" && !v.dose.startsWith("Dosis de") ? <span className="text-micro">{v.dose}</span> : undefined}
                />
              ))}
            </ListGroup>
            {baby && open && (
              <div className="mt-3 flex flex-wrap gap-2">
                <RowButton tone="primary" onClick={() => markGroup(g.doses, g.month === 0 ? "recién nacido" : g.label)}>{pending === g.doses.length ? "Se las pusieron hoy" : "Le pusieron las que faltan hoy"}</RowButton>
                {g.month > 0 && <BookButton onClick={() => onBook({ title: `Vacunas del bebé: ${g.label}`, type: "vacuna" })} />}
              </div>
            )}
            {baby && st === "soon" && due && (
              <div className="mt-3"><BookButton onClick={() => onBook({ title: `Vacunas del bebé: ${g.label}`, type: "vacuna", rawDate: dayKey(due) })} /></div>
            )}
          </Section>
        );
      })}

      <AfterVaccine open={!!age && age.months < 13} />

      <Section as="h3" size="md" title="Otras que conviene preguntar" description="No están en el esquema público, o solo para algunos casos.">
        <ListGroup edges>
          {EXTRA_VACCINES.map((v) => (
            <ListRow
              key={v.id}
              leading={<Syringe size={20} strokeWidth={1.75} />}
              title={v.name}
              meta={<>{v.when}. {v.why}</>}
              weight="medium"
            />
          ))}
        </ListGroup>
      </Section>

      {baby && (
        <Section as="h3" size="md" title="Anotadas aparte" action={<button type="button" onClick={() => setAdding({})} className={btnQuiet}><Plus size={16} aria-hidden="true" /> Anotar otra</button>}>
          {extra.length === 0 ? <StatusNote>Si le ponen una que no está arriba, anótala aquí.</StatusNote> : (
            <ListGroup edges>
              {extra.map((v) => (
                <ListRow
                  key={v.id}
                  leading={<CheckGlyph checked />}
                  title={v.name}
                  meta={`${shortDate(parseDay(v.at)!, today)}${v.note ? ` · ${v.note}` : ""}`}
                  trailing={
                    <RowButton onClick={() => { const old = readItem("baby_vaccines", v.id); void putItem("baby_vaccines", v.id, null); showToast(`Quitamos ${v.name}`, () => { if (old) void restoreItem("baby_vaccines", v.id, old); }); }}>Quitar</RowButton>
                  }
                />
              ))}
            </ListGroup>
          )}
        </Section>
      )}

      {!other && (
        <Section as="h3" size="md" title="Después del año" description="A los 18 meses.">
          <p className="text-body text-ink-muted">{NI_VACCINES.filter((v) => v.month === 18).map((v) => `${v.name}${v.dose ? `, ${v.dose.toLowerCase()}` : ""}`).join(". ")}.</p>
        </Section>
      )}

      <SourceList ids={[...VACCINE_SRC, "oms", "cdc", "aap", "aap-fiebre"]} />

      {dose && (baby
        ? <DoseSheet key={dose.id} dose={dose} done={done[dose.id]} birthDate={baby.birthDate} onClose={() => setDose(null)} showToast={showToast} />
        : <Sheet title={dose.name} description={dose.dose} onClose={() => setDose(null)}><DoseInfo dose={dose} /></Sheet>)}
      {adding && <ExtraVaccineSheet onClose={() => setAdding(null)} showToast={showToast} />}
    </div>
  );
}

function BookButton({ onClick }: { onClick: () => void }) {
  return <RowButton onClick={onClick}><CalendarPlus size={16} aria-hidden="true" /> Agendar</RowButton>;
}

function DoseInfo({ dose }: { dose: VaccineDose }) {
  return (
    <div className="flex flex-col gap-3 text-body text-ink">
      <p>Protege contra: {dose.against.charAt(0).toLowerCase() + dose.against.slice(1)}.</p>
      <p className="text-ink-muted">Se pone como {dose.route}.</p>
      {dose.note && <p>{dose.note}</p>}
    </div>
  );
}

function DoseSheet({ dose, done, birthDate, onClose, showToast }: { dose: VaccineDose; done?: DoneMark; birthDate: string; onClose: () => void; showToast: ShowToast }) {
  const [at, setAt] = useState(done?.at ?? dayKey(new Date()));
  const [note, setNote] = useState(done?.note ?? "");
  const dateId = useId();
  const noteId = useId();
  const max = dayKey(new Date());
  const bad = !parseDay(at) || at < birthDate || at > max;
  const save = () => {
    if (bad) return;
    const old = readItem("baby_vaccines", dose.id);
    void putItem("baby_vaccines", dose.id, { at, ...(note.trim() ? { note: note.trim() } : {}) });
    if (!old) tellPartner(`anotó la vacuna ${dose.name}`);
    showToast(`${dose.name}: anotada`, () => void (old ? restoreItem("baby_vaccines", dose.id, old) : putItem("baby_vaccines", dose.id, null)));
    onClose();
  };
  return (
    <Sheet
      title={dose.name}
      description={dose.dose}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap gap-3">
          {done && <button type="button" onClick={() => { const old = readItem("baby_vaccines", dose.id); void putItem("baby_vaccines", dose.id, null); showToast(`${dose.name}: sin anotar`, () => { if (old) void restoreItem("baby_vaccines", dose.id, old); }); onClose(); }} className={`${btnOutline} flex-1 basis-28`}>Quitar</button>}
          <button type="button" disabled={bad} onClick={save} className={`${btnPrimary} flex-1 basis-28`}>{done ? "Guardar" : "Ya se la pusieron"}</button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <DoseInfo dose={dose} />
        <div>
          <label htmlFor={dateId} className={labelClass}>Día en que se la pusieron</label>
          <input id={dateId} type="date" value={at} min={birthDate} max={max} onChange={(e) => setAt(e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor={noteId} className={labelClass}>Nota <span className="font-normal text-ink-muted">(lugar, lote, cómo le cayó)</span></label>
          <input id={noteId} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={field} />
        </div>
      </div>
    </Sheet>
  );
}

function ExtraVaccineSheet({ onClose, showToast }: { onClose: () => void; showToast: ShowToast }) {
  const [name, setName] = useState("");
  const [at, setAt] = useState(() => dayKey(new Date()));
  const [note, setNote] = useState("");
  const ids = { name: useId(), at: useId(), note: useId() };
  const ok = name.trim().length > 1 && !!parseDay(at);
  return (
    <Sheet
      title="Otra vacuna"
      onClose={onClose}
      footer={<button type="button" disabled={!ok} onClick={() => { const id = `x-${newId()}`; void putItem("baby_vaccines", id, { name: name.trim(), at, ...(note.trim() ? { note: note.trim() } : {}) }); showToast(`${name.trim()}: anotada`, () => void putItem("baby_vaccines", id, null)); onClose(); }} className={`${btnPrimary} w-full`}>Guardar</button>}
    >
      <div className="flex flex-col gap-5">
        <div><label htmlFor={ids.name} className={labelClass}>Nombre</label><input id={ids.name} value={name} maxLength={80} placeholder="Influenza" onChange={(e) => setName(e.target.value)} className={field} /></div>
        <div><label htmlFor={ids.at} className={labelClass}>Día</label><input id={ids.at} type="date" value={at} max={dayKey(new Date())} onChange={(e) => setAt(e.target.value)} className={field} /></div>
        <div><label htmlFor={ids.note} className={labelClass}>Nota</label><input id={ids.note} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={field} /></div>
      </div>
    </Sheet>
  );
}

function AfterVaccine({ open: visible }: { open: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!visible) return null;
  return (
    <section>
      <h3 className="m-0">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className={`-mx-[var(--gutter)] flex min-h-14 w-[calc(100%+2*var(--gutter))] items-center justify-between gap-3 border-y border-line px-[var(--gutter)] py-3 text-left transition-colors hover:bg-surface-hover ${insetFocus}`}>
          <span className="font-display text-subtitle text-ink">Después de vacunarlo</span>
          <ChevronDown size={18} aria-hidden="true" className={cx("shrink-0 text-ink-subtle transition-transform", open && "rotate-180")} />
        </button>
      </h3>
      <div id={id} hidden={!open} className="flex flex-col gap-5 pt-4">
        <div><h4 className="mb-2 text-body font-bold text-terracotta-ink">Llama o ve a urgencias</h4><Bullets items={AFTER_VACCINE.call} tone="alarm" /></div>
        <div><h4 className="mb-2 text-body font-bold text-ink">Es esperable</h4><Bullets items={AFTER_VACCINE.normal} /></div>
        <div><h4 className="mb-2 text-body font-bold text-ink">Qué ayuda</h4><Bullets items={AFTER_VACCINE.help} /></div>
      </div>
    </section>
  );
}

/* ---------------------------------- Controles ---------------------------------- */

export function CheckupsView({ baby, showToast, onBook, open, active }: BabyToolProps) {
  const today = useClock(3_600_000);
  const { byDoc, status } = useBabyDocs(["baby_checkups"], active && !!baby);
  const done = useMemo(() => toDone(byDoc.baby_checkups), [byDoc]);
  const next = baby ? CHECKUPS.find((c) => !done[c.id] && checkupStatus(baby.birthDate, c, false, today) !== "late") : undefined;
  const [openId, setOpenId] = useState<string | null>(null);
  const shown = openId ?? next?.id ?? "c-3d";

  const toggle = (c: Checkup) => {
    const old = readItem("baby_checkups", c.id);
    if (old) {
      void putItem("baby_checkups", c.id, null);
      showToast(`${c.label}: sin hacer`, () => void restoreItem("baby_checkups", c.id, old));
      return;
    }
    void putItem("baby_checkups", c.id, { at: dayKey(new Date()) });
    tellPartner(`anotó el control de ${c.label.toLowerCase()}`);
    showToast(`${c.label}: hecho`, () => void putItem("baby_checkups", c.id, null));
  };

  return (
    <div className="flex flex-col gap-9 pb-10">
      <p className="text-body text-ink-muted">Van aunque esté sano: así se detecta a tiempo lo que no se nota en casa. El MINSA marca siete en el primer año; un pediatra particular suele sumar los del mes 1 y el 9.</p>
      {baby && status === "loading" ? <StatusNote>Cargando los controles…</StatusNote> : (
        <ul role="list" className="-mx-[var(--gutter)] m-0 list-none divide-y divide-line border-y border-line p-0">
          {CHECKUPS.map((c) => {
            const w = baby ? checkupWindow(baby.birthDate, c) : null;
            const st: DoseStatus = baby ? checkupStatus(baby.birthDate, c, !!done[c.id], today) : "later";
            const isOpen = shown === c.id;
            const panel = `control-${c.id}`;
            return (
              <li key={c.id}>
                <h3 className="m-0">
                  <button type="button" aria-expanded={isOpen} aria-controls={panel} onClick={() => setOpenId(isOpen ? "" : c.id)} className={`flex min-h-14 w-full items-center gap-3 px-[var(--gutter)] py-3 text-left transition-colors hover:bg-surface-hover ${insetFocus}`}>
                    {baby && <CheckGlyph checked={!!done[c.id]} />}
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-bold text-ink">{c.label}</span>
                      <span className="block text-meta text-ink-muted">
                        {done[c.id] ? `Hecho el ${shortDate(parseDay(done[c.id].at)!, today)}` : w ? `${c.month === undefined ? `Del ${shortDate(w.from, today)} al ${shortDate(w.to, today)}` : `Desde el ${shortDate(w.from, today)}`}` : c.month === undefined ? "Entre los 3 y los 7 días de nacido" : c.by === "minsa" ? "Del calendario del MINSA" : "Lo suma un pediatra particular"}
                      </span>
                    </span>
                    {baby && <StatusTag status={st} done="Hecho" />}
                    <ChevronDown size={18} aria-hidden="true" className={cx("shrink-0 text-ink-subtle transition-transform", isOpen && "rotate-180")} />
                  </button>
                </h3>
                <div id={panel} hidden={!isOpen} className="flex flex-col gap-5 px-[var(--gutter)] pt-1 pb-6">
                  {baby && c.by === "aap" && <p className="text-meta text-ink-muted">No está en el calendario del MINSA; lo suma un pediatra particular.</p>}
                  <div><h4 className="mb-2 text-body font-bold text-ink">Qué le hacen</h4><Bullets items={c.does} /></div>
                  <div><h4 className="mb-2 text-body font-bold text-ink">Qué preguntar</h4><Bullets items={c.ask} /></div>
                  {baby && (
                    <div className="flex flex-wrap gap-2">
                      {!done[c.id] && <BookButton onClick={() => onBook({ title: `Control del bebé: ${c.label}`, type: "control", ...(w && daysTo(w.from, today) > 0 ? { rawDate: dayKey(w.from) } : {}) })} />}
                      <RowButton onClick={() => toggle(c)}>{done[c.id] ? "Marcar sin hacer" : "Ya lo llevamos"}</RowButton>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Section as="h3" size="md" title="Qué llevar"><Bullets items={CHECKUP_BRING} /></Section>
      {baby && <button type="button" onClick={() => open("b-resumen")} className={btnOutline}>Preparar el resumen para el pediatra</button>}
      <SourceList ids={CHECKUP_SRC} />
    </div>
  );
}

/* ---------------------------------- Medicinas ---------------------------------- */

export function MedsView({ baby, showToast, active }: BabyToolProps) {
  const clockNow = useClock(30_000);
  const now = clockNow.getTime();
  const { byDoc, status } = useBabyDocs(["baby_meds"], active && !!baby);
  const { entries } = useBabyLog(clockNow, 3, active && !!baby);
  const meds = useMemo(() => toMeds(byDoc.baby_meds), [byDoc]);
  const [editing, setEditing] = useState<Med | "new" | null>(null);
  if (!baby) return null;
  return (
    <div className="flex flex-col gap-7 pb-10">
      <div>
        <p className="text-body text-ink">Anota lo que indicó el pediatra, con sus palabras: así los dos dan lo mismo y nadie repite una dosis.</p>
        <p className="mt-2 text-body text-ink-muted">La app no calcula dosis. Dependen de su peso de hoy y de la concentración del frasco, y un error en un bebé es grave: siempre las escribe el pediatra.</p>
      </div>
      {status === "loading" ? <StatusNote>Cargando las medicinas…</StatusNote> : meds.length > 0 && (
        <ListGroup edges>
          {meds.map((m) => {
            const st = medStatus(m, entries, now);
            return (
              <ListRow
                key={m.id}
                onClick={() => setEditing(m)}
                aria-haspopup="dialog"
                leading={<Pill size={20} strokeWidth={1.75} />}
                title={m.name}
                titleClassName={m.off ? "text-ink-muted" : undefined}
                meta={
                  <>
                    {m.dose}{m.everyH ? `, cada ${m.everyH} horas` : ""}
                    <br />
                    {m.off ? "Terminada" : st.last ? `Última a las ${clock(st.last.at)}${st.next ? (st.next > now ? `. La siguiente, en ${formatSpan(st.next - now)}` : ". Ya puede tocar la siguiente") : ""}` : "Sin dosis anotadas en los últimos días"}
                  </>
                }
                trailing="chevron"
              />
            );
          })}
        </ListGroup>
      )}
      <button type="button" onClick={() => setEditing("new")} className={btnPrimary}><Plus size={18} aria-hidden="true" /> Anotar una medicina</button>
      <p className="text-meta text-ink-muted">Mide con jeringa dosificadora, nunca con cuchara de cocina. Si vomitó o dudas si ya se la dieron, no repitas: llama antes.</p>
      {editing && <MedSheet key={editing === "new" ? "new" : editing.id} med={editing === "new" ? null : editing} onClose={() => setEditing(null)} showToast={showToast} />}
    </div>
  );
}

function MedSheet({ med, onClose, showToast }: { med: Med | null; onClose: () => void; showToast: ShowToast }) {
  const [name, setName] = useState(med?.name ?? "");
  const [dose, setDose] = useState(med?.dose ?? "");
  const [every, setEvery] = useState<string | undefined>(med?.everyH ? String(med.everyH) : undefined);
  const [reason, setReason] = useState(med?.reason ?? "");
  const ids = { name: useId(), dose: useId(), reason: useId() };
  const ok = name.trim().length > 1 && dose.trim().length > 0;
  const save = () => {
    if (!ok) return;
    const id = med?.id ?? newId();
    const old = med ? readItem("baby_meds", id) : null;
    void putItem("baby_meds", id, { name: name.trim(), dose: dose.trim(), ...(every ? { everyH: Number(every) } : {}), ...(reason.trim() ? { reason: reason.trim() } : {}) });
    if (!med) tellPartner(`anotó una medicina: ${name.trim()}`);
    showToast(`${name.trim()}: guardada`, () => void (old ? restoreItem("baby_meds", id, old) : putItem("baby_meds", id, null)));
    onClose();
  };
  return (
    <Sheet
      title={med ? "Medicina" : "Anotar una medicina"}
      description="Copia lo que escribió el pediatra"
      onClose={onClose}
      footer={
        <div className="flex flex-wrap gap-3">
          {med && <button type="button" onClick={() => { void patchItem("baby_meds", med.id, { off: med.off ? undefined : true }); showToast(med.off ? `${med.name}: activa otra vez` : `${med.name}: terminada`, () => void patchItem("baby_meds", med.id, { off: med.off })); onClose(); }} className={`${btnOutline} flex-1 basis-32`}>{med.off ? "Volver a usar" : "Ya terminó"}</button>}
          <button type="button" disabled={!ok} onClick={save} className={`${btnPrimary} flex-1 basis-32`}>Guardar</button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div><label htmlFor={ids.name} className={labelClass}>Nombre y concentración</label><input id={ids.name} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Como dice el frasco" className={field} /></div>
        <div>
          <label htmlFor={ids.dose} className={labelClass}>Cuánto</label>
          <input id={ids.dose} value={dose} maxLength={120} onChange={(e) => setDose(e.target.value)} placeholder="Tal como lo escribió el pediatra" className={field} aria-describedby={`${ids.dose}-h`} />
          <p id={`${ids.dose}-h`} className={helpClass}>Si no lo tienes por escrito, llama y pídelo antes de dársela.</p>
        </div>
        <Choice label="Cada cuánto" allowNone options={["4", "6", "8", "12", "24"].map((h) => ({ value: h, label: h === "24" ? "1 vez al día" : `${h} horas` }))} value={every} onChange={setEvery} />
        <div><label htmlFor={ids.reason} className={labelClass}>Para qué es</label><input id={ids.reason} value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} className={field} /></div>
      </div>
    </Sheet>
  );
}

/* ---------------------------------- Resumen ---------------------------------- */

export function SummaryView({ baby, age, showToast, active }: BabyToolProps) {
  const clockNow = useClock(60_000);
  const { entries, status } = useBabyLog(clockNow, 8, active && !!baby);
  const { byDoc } = useBabyDocs(["baby", "baby_growth", "baby_vaccines", "baby_milestones", "baby_meds"], active && !!baby);
  const { defaults } = useCallTargets();
  const saved = typeof byDoc.baby?.questions?.text === "string" ? byDoc.baby.questions.text : "";
  const [draft, setDraft] = useState<string | null>(null);
  const questions = draft ?? saved;
  const id = useId();
  const textOut = useMemo(() => (baby && age ? buildSummary({
    baby, age, now: clockNow.getTime(), entries,
    measurements: toMeasurements(byDoc.baby_growth),
    vaccines: toDone(byDoc.baby_vaccines),
    extraVaccines: toExtraVaccines(byDoc.baby_vaccines),
    scheduleApplies: defaults.country === null || defaults.country === "NI",
    marks: toMilestoneMarks(byDoc.baby_milestones),
    meds: toMeds(byDoc.baby_meds),
    questions,
  }) : ""), [baby, age, clockNow, entries, byDoc, defaults.country, questions]);
  if (!baby || !age) return null;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const copy = () => navigator.clipboard.writeText(textOut).then(() => showToast("Resumen copiado"), () => showToast("No pudimos copiarlo. Mantén presionado el texto para seleccionarlo."));
  return (
    <div className="flex flex-col gap-7 pb-10">
      <p className="text-body text-ink-muted">Lo que anotaron, ordenado como lo pregunta un pediatra. {ageLabel(age)} hoy.</p>
      <div>
        <label htmlFor={id} className={labelClass}>Nuestras preguntas</label>
        <textarea
          id={id}
          rows={4}
          maxLength={1500}
          value={questions}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => { if (draft !== null && draft !== saved) void putItem("baby", "questions", { text: draft }); }}
          placeholder={"Una por línea.\n¿Está bien que duerma tanto?"}
          className={`${field} resize-y`}
        />
        <p className={helpClass}>Las ven los dos. Escríbanlas cuando se les ocurran, no en la sala de espera.</p>
      </div>
      {status === "loading" ? <StatusNote>Reuniendo lo anotado…</StatusNote> : (
        <>
          <div className="rounded-2xl border border-line-strong bg-surface px-4 py-4"><pre className="font-sans text-body whitespace-pre-wrap break-words text-ink">{textOut}</pre></div>
          <div className="flex flex-wrap gap-3">
            {canShare && <button type="button" onClick={() => void navigator.share({ title: "Resumen del bebé", text: textOut }).catch(() => {})} className={`${btnPrimary} flex-1 basis-40`}><Share2 size={18} aria-hidden="true" /> Compartir</button>}
            <button type="button" onClick={() => void copy()} className={`${canShare ? btnOutline : btnPrimary} flex-1 basis-40`}><Copy size={18} aria-hidden="true" /> Copiar</button>
          </div>
        </>
      )}
    </div>
  );
}
