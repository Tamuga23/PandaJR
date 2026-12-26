"use client";

/** Hojas para anotar: toma, pañal, temperatura, medicina y leche extraída. Pocos toques y con una mano. */

import React, { useId, useState } from "react";
import { Check, Droplets, Repeat, Square } from "lucide-react";
import { EmergencyCallLink, PediatricianCallLink } from "@/components/CallActions";
import type { AgeParts } from "@/lib/baby/age";
import {
  describe, durationMs, FORGOTTEN_MS, formatSpan, isMilk, lastOf, medStatus, nextSide, running, SIDE_LABEL, STOOL, stoolConcern,
  type FeedMethod, type LogEntry, type Med, type Milk, type StoolColor, type StoolConcern,
} from "@/lib/baby/log";
import { addLog, newId, nowMs, removeLog, tellPartner, updateLog } from "@/lib/baby/store";
import { tempAdvice, TEMP_SITE_LABEL, type TempSite } from "@/lib/baby/symptoms";
import { btnOutline, btnPrimary, btnQuiet, btnSage, Choice, cx, dot, field, focusRing, helpClass, labelClass, Segmented, Sheet, Stepper, Verdict, WhenField, whenText, type ShowToast } from "./ui";

type SheetProps = { entries: readonly LogEntry[]; now: number; onClose: () => void; showToast: ShowToast };

/** Anota y devuelve cómo avisarlo (con deshacer). Con una alarma en pantalla se avisa al cerrar: el aviso taparía la llamada. */
function logQuietly(e: Omit<LogEntry, "id">, message: string, showToast: ShowToast): () => void {
  const id = newId();
  void addLog(e, id);
  return () => showToast(message, () => removeLog({ ...e, id }));
}
/** Anota y ofrece deshacer. */
export function logAndToast(e: Omit<LogEntry, "id">, message: string, showToast: ShowToast): void {
  logQuietly(e, message, showToast)();
}

/** A quién llamar según lo que salió. */
export function VerdictCall({ level }: { level: "red" | "today" | "home" }) {
  return level === "red" ? <EmergencyCallLink /> : level === "today" ? <PediatricianCallLink /> : null;
}

const bigChoice = (on = false) =>
  cx(
    "flex min-h-20 min-w-0 flex-1 basis-28 flex-col items-center justify-center gap-0.5 rounded-2xl border px-3 py-3 text-center transition-colors",
    focusRing,
    on ? "border-transparent bg-sage-ink text-on-accent" : "border-line-strong bg-surface text-ink hover:bg-surface-hover"
  );

/* ----------------------------------- Toma ----------------------------------- */

export function FeedSheet({ entries, now, onClose, showToast, month, feeding }: SheetProps & { month: number; feeding?: "pecho" | "formula" | "mixta" }) {
  const active = running(entries, "feed");
  const last = lastOf(entries, "feed", isMilk);
  const lastBottle = lastOf(entries, "feed", (e) => e.method === "biberon");
  const [method, setMethod] = useState<FeedMethod>(() => (active ? "pecho" : last?.method ?? (feeding === "formula" ? "biberon" : "pecho")));
  const [when, setWhen] = useState(() => Date.now());
  const [ml, setMl] = useState(() => lastBottle?.ml ?? (month < 1 ? 60 : month < 3 ? 120 : 150));
  const [milk, setMilk] = useState<Milk>(() => lastBottle?.milk ?? (feeding === "pecho" ? "materna" : "formula"));
  const [food, setFood] = useState("");
  const [past, setPast] = useState(false);
  const [side, setSide] = useState<"izq" | "der" | "ambos">("izq");
  const [minutes, setMinutes] = useState(15);
  const foodId = useId();
  const next = nextSide(entries);

  if (active) {
    const other = (active.lastSide ?? active.side) === "izq" ? "der" : "izq";
    // Más de hora y media seguida: casi seguro nadie la paró. Se pregunta cuánto duró, no se inventa.
    if (durationMs(active, now) > FORGOTTEN_MS.feed) {
      const end = active.at + minutes * 60_000;
      return (
        <Sheet
          title="¿Se les olvidó pararla?"
          description={`Esta toma empezó ${whenText(active.at, now)}`}
          onClose={onClose}
          footer={
            <button
              type="button"
              onClick={() => {
                void updateLog(active, { end });
                showToast(`Toma de ${minutes} min anotada`);
                onClose();
              }}
              className={`${btnPrimary} w-full`}
            >
              Guardar
            </button>
          }
        >
          <Stepper label="¿Cuánto duró, más o menos?" value={minutes} onChange={setMinutes} step={5} min={5} max={90} unit="min" />
        </Sheet>
      );
    }
    const finish = () => {
      void updateLog(active, { end: nowMs() });
      showToast(`Toma de ${formatSpan(nowMs() - active.at)} anotada`, () => void updateLog({ ...active, end: nowMs() }, { end: null }));
      onClose();
    };
    return (
      <Sheet title="Tomando pecho" description={`Empezó ${whenText(active.at, now)}`} onClose={onClose}>
        <p className="text-center font-display text-display text-ink tabular-nums" aria-live="off">{formatSpan(durationMs(active, now))}</p>
        <p className="mt-1 text-center text-body text-ink-muted">{active.side === "ambos" ? `Los dos lados. Ahora, el ${SIDE_LABEL[active.lastSide ?? "der"].toLowerCase()}` : `Lado ${SIDE_LABEL[active.side ?? "izq"].toLowerCase()}`}</p>
        <div className="mt-5 flex flex-col gap-3">
          <button type="button" onClick={finish} className={btnPrimary}>
            <Square size={18} aria-hidden="true" /> Terminó
          </button>
          <button type="button" onClick={() => void updateLog(active, { side: "ambos", lastSide: other })} className={btnOutline}>
            <Repeat size={18} aria-hidden="true" /> Cambiar al {SIDE_LABEL[other].toLowerCase()}
          </button>
          <button
            type="button"
            onClick={() => {
              const undo = removeLog(active);
              showToast("Quitamos esta toma", undo);
              onClose();
            }}
            className={btnQuiet}
          >
            Quitar: la inicié sin querer
          </button>
        </div>
      </Sheet>
    );
  }

  const start = (s: "izq" | "der") => {
    logAndToast({ kind: "feed", method: "pecho", side: s, at: nowMs(), end: null }, `Contando: pecho ${SIDE_LABEL[s].toLowerCase()}`, showToast);
    onClose();
  };
  const saveBottle = () => {
    logAndToast({ kind: "feed", method: "biberon", ml, milk, at: when }, `Biberón de ${ml} ml anotado`, showToast);
    onClose();
  };
  const savePast = () => {
    const at = when - minutes * 60_000;
    logAndToast({ kind: "feed", method: "pecho", side, at, end: when, ...(side === "ambos" ? { lastSide: "der" as const } : {}) }, `Toma de ${minutes} min anotada`, showToast);
    onClose();
  };
  const saveFood = () => {
    logAndToast({ kind: "feed", method: "solido", food: food.trim() || undefined, at: when }, "Comida anotada", showToast);
    onClose();
  };
  const methods: { value: FeedMethod; label: string }[] = [
    { value: "pecho", label: "Pecho" },
    { value: "biberon", label: "Biberón" },
    ...(month >= 5 ? [{ value: "solido" as const, label: "Comida" }] : []),
  ];

  return (
    <Sheet
      title="Toma"
      description={last ? `La última, ${describe(last, now).title.toLowerCase()} ${whenText(last.at, now)}` : undefined}
      onClose={onClose}
      footer={
        method === "biberon" ? <button type="button" onClick={saveBottle} className={`${btnPrimary} w-full`}>Guardar</button>
        : method === "solido" ? <button type="button" onClick={saveFood} className={`${btnPrimary} w-full`}>Guardar</button>
        : past ? <button type="button" onClick={savePast} className={`${btnPrimary} w-full`}>Guardar</button>
        : undefined
      }
    >
      <div className="flex flex-col gap-5">
        <Segmented label="Tipo de toma" options={methods} value={method} onChange={setMethod} />

        {method === "pecho" && !past && (
          <>
            <div>
              <p className={labelClass}>Empezar ahora</p>
              <div className="flex flex-wrap gap-3">
                {(["izq", "der"] as const).map((s) => (
                  <button key={s} type="button" onClick={() => start(s)} className={bigChoice()}>
                    <span className="font-display text-subtitle">{SIDE_LABEL[s]}</span>
                    {next === s && <span className="text-micro font-bold text-sage-ink">Toca este</span>}
                  </button>
                ))}
              </div>
              <p className={helpClass}>Cuenta el tiempo aunque cierres la app.</p>
            </div>
            <button type="button" onClick={() => setPast(true)} className={`${btnQuiet} self-start`}>Ya terminó: anotar los minutos</button>
          </>
        )}
        {method === "pecho" && past && (
          <>
            <Choice label="Lado" options={[{ value: "izq", label: "Izquierdo" }, { value: "der", label: "Derecho" }, { value: "ambos", label: "Los dos" }]} value={side} onChange={(v) => v && setSide(v)} />
            <Stepper label="Duró" value={minutes} onChange={setMinutes} step={5} min={5} max={90} unit="min" />
            <WhenField label="¿A qué hora terminó?" value={when} onChange={setWhen} />
          </>
        )}
        {method === "biberon" && (
          <>
            <Stepper label="Cantidad" value={ml} onChange={setMl} step={10} min={10} max={300} unit="ml" />
            <Choice label="Leche" options={[{ value: "materna", label: "Materna" }, { value: "formula", label: "Fórmula" }]} value={milk} onChange={(v) => v && setMilk(v)} />
            <WhenField value={when} onChange={setWhen} />
          </>
        )}
        {method === "solido" && (
          <>
            <div>
              <label htmlFor={foodId} className={labelClass}>¿Qué comió?</label>
              <input id={foodId} value={food} onChange={(e) => setFood(e.target.value)} maxLength={120} placeholder="Frijoles con aguacate" className={field} />
              <p className={helpClass}>Si es un alimento nuevo, escríbelo: si le cae mal, sabrán cuál fue.</p>
            </div>
            <WhenField value={when} onChange={setWhen} />
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ----------------------------------- Pañal ----------------------------------- */

export function DiaperSheet({ ageDays, onClose, showToast }: Omit<SheetProps, "entries" | "now"> & { ageDays: number }) {
  const [when, setWhen] = useState(() => Date.now());
  const [dirty, setDirty] = useState<null | { wet: boolean }>(null);
  const [showWhen, setShowWhen] = useState(false);
  const [alert, setAlert] = useState<{ concern: StoolConcern; announce: () => void } | null>(null);

  const save = (e: { wet?: boolean; dirty?: boolean; color?: StoolColor }) => {
    const announce = logQuietly({ kind: "diaper", at: when, ...e }, e.dirty ? "Pañal sucio anotado" : "Pañal mojado anotado", showToast);
    // Un color que preocupa se dice aquí mismo, antes de cerrar.
    const concern = stoolConcern(e.color, ageDays);
    if (concern) {
      setAlert({ concern, announce });
      return;
    }
    onClose();
    announce();
  };

  if (alert) {
    const done = () => {
      onClose();
      alert.announce();
    };
    return (
      <Sheet title="Ese color hay que verlo" description="Quedó anotado" onClose={done}>
        <Verdict level={alert.concern.level} title={alert.concern.title} text={alert.concern.text}>
          <VerdictCall level={alert.concern.level} />
        </Verdict>
        <button type="button" onClick={done} className={`${btnOutline} mt-4 w-full`}>Entendido</button>
      </Sheet>
    );
  }
  return (
    <Sheet title="Pañal" onClose={onClose}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => save({ wet: true })} className={bigChoice()}>
            <Droplets size={22} strokeWidth={1.75} aria-hidden="true" className="text-sage-ink" />
            <span className="text-body font-bold">Mojado</span>
          </button>
          <button type="button" aria-pressed={dirty?.wet === false} onClick={() => setDirty({ wet: false })} className={bigChoice(dirty?.wet === false)}>
            <span className="text-body font-bold">Sucio</span>
          </button>
          <button type="button" aria-pressed={dirty?.wet === true} onClick={() => setDirty({ wet: true })} className={bigChoice(dirty?.wet === true)}>
            <span className="text-body font-bold">Los dos</span>
          </button>
        </div>
        {dirty && (
          <div role="group" aria-label="Color del popó">
            <p className={labelClass}>¿De qué color?</p>
            <div className="grid grid-cols-2 gap-2 max-[300px]:grid-cols-1">
              {(Object.keys(STOOL) as StoolColor[]).map((c) => (
                <button key={c} type="button" onClick={() => save({ dirty: true, wet: dirty.wet || undefined, color: c })} className={`flex min-h-12 items-center gap-3 rounded-2xl border border-line-strong bg-surface px-3 text-left text-body font-bold text-ink transition-colors hover:bg-surface-hover ${focusRing}`}>
                  <span aria-hidden="true" className="h-6 w-6 shrink-0 rounded-full border border-line-control" style={{ backgroundColor: STOOL[c].swatch }} />
                  {STOOL[c].label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => save({ dirty: true, wet: dirty.wet || undefined })} className={`${btnQuiet} mt-2 -ms-3`}>Guardar sin color</button>
          </div>
        )}
        {showWhen ? <WhenField value={when} onChange={setWhen} /> : <button type="button" onClick={() => setShowWhen(true)} className={`${btnQuiet} -ms-3 self-start`}>Fue antes: cambiar la hora</button>}
      </div>
    </Sheet>
  );
}

/* -------------------------------- Temperatura -------------------------------- */

export const parseTemp = (v: string): number | null => {
  const n = Number(v.trim().replace(",", "."));
  return /^\d{2}([.,]\d{1,2})?$/.test(v.trim()) && n >= 32 && n <= 43 ? n : null;
};

export function TempSheet({ age, onClose, showToast }: Omit<SheetProps, "entries" | "now"> & { age: AgeParts }) {
  const [text, setText] = useState("");
  const [site, setSite] = useState<TempSite>("axila");
  const [when, setWhen] = useState(() => Date.now());
  const [announce, setAnnounce] = useState<(() => void) | null>(null);
  const id = useId();
  const temp = parseTemp(text);
  const advice = temp === null ? null : tempAdvice(age.days, temp, site);
  const save = () => {
    if (temp === null || !advice) return;
    const tell = logQuietly({ kind: "temp", tempC: temp, site, at: when }, `${temp.toFixed(1)} °C anotado`, showToast);
    if (temp >= 38 || advice.level === "red") tellPartner(`anotó ${temp.toFixed(1)} °C de temperatura`);
    // Con algo que atender, la hoja se queda en lo que hay que hacer.
    if (advice.level !== "home") {
      setAnnounce(() => tell);
      return;
    }
    onClose();
    tell();
  };
  if (announce && advice && temp !== null) {
    const done = () => {
      onClose();
      announce();
    };
    return (
      <Sheet title={`${temp.toFixed(1)} °C`} description="Quedó anotado" onClose={done}>
        <Verdict level={advice.level} title={advice.title} text={advice.text}>
          <VerdictCall level={advice.level} />
        </Verdict>
        <button type="button" onClick={done} className={`${btnOutline} mt-4 w-full`}>Entendido</button>
      </Sheet>
    );
  }
  return (
    <Sheet title="Temperatura" onClose={onClose} footer={<button type="button" disabled={temp === null} onClick={save} className={`${btnPrimary} w-full`}>Guardar</button>}>
      <div className="flex flex-col gap-5">
        <div>
          <label htmlFor={id} className={labelClass}>¿Cuánto marca? (°C)</label>
          <input id={id} inputMode="decimal" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} placeholder="36.8" maxLength={5} className={`${field} font-display text-title tabular-nums`} />
          {text.trim().length >= 4 && temp === null && <p className={helpClass}>Escríbela en grados Celsius, entre 32 y 43.</p>}
        </div>
        <Choice label="¿Dónde la tomaste?" options={(Object.keys(TEMP_SITE_LABEL) as TempSite[]).map((v) => ({ value: v, label: TEMP_SITE_LABEL[v] }))} value={site} onChange={(v) => v && setSite(v)} />
        {site === "oido" && age.months < 6 && <p className={helpClass}>Antes de los 6 meses el termómetro de oído no es confiable. Repítela en la axila o el recto.</p>}
        {advice && (
          <Verdict level={advice.level} title={advice.title} text={advice.text}>
            {advice.level !== "home" && <VerdictCall level={advice.level} />}
          </Verdict>
        )}
        <WhenField value={when} onChange={setWhen} />
      </div>
    </Sheet>
  );
}

/* ---------------------------------- Medicina ---------------------------------- */

export function MedDoseSheet({ meds, entries, fresh, now, onClose, showToast, onManage }: SheetProps & { meds: readonly Med[]; /** Lo compartido está al día (o no hay vínculo). */ fresh: boolean; onManage: () => void }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const list = meds.filter((m) => !m.off);
  const give = (m: Med) => {
    logAndToast({ kind: "med", medId: m.id, name: m.name, dose: m.dose, at: nowMs() }, `${m.name}: dosis anotada`, showToast);
    onClose();
  };
  return (
    <Sheet title="Dar una medicina" description="Con la dosis que escribió el pediatra" onClose={onClose}>
      {list.length === 0 ? (
        <p className="text-body text-ink-muted">Primero anota la medicina con la dosis y cada cuánto, tal como la indicó el pediatra. Después, aquí solo marcas cuándo se la dan.</p>
      ) : (
        <>
        {!fresh && <p className="mb-4 rounded-2xl bg-surface-sunken px-4 py-3 text-body text-ink">Sin conexión no sabemos si tu pareja ya le dio una dosis. Pregúntale antes.</p>}
        <ul role="list" className="flex list-none flex-col divide-y divide-line p-0">
          {list.map((m) => {
            const st = medStatus(m, entries, now);
            const wait = st.next !== null ? st.next - now : 0;
            return (
              <li key={m.id} className="py-4 first:pt-0">
                <p className="text-body font-bold break-words text-ink">{m.name}</p>
                <p className="text-body text-ink">{m.dose}{m.everyH ? `, cada ${m.everyH} horas` : ""}</p>
                <p className="mt-0.5 text-meta text-ink-muted">
                  {st.last ? `La última, ${whenText(st.last.at, now)}${st.last.byName ? `, ${st.last.byName}` : ""}` : "Sin dosis anotadas en los últimos días"}
                </p>
                {st.tooSoon && confirm !== m.id && (
                  <div className="mt-3 rounded-2xl bg-terracotta-wash px-4 py-3">
                    <p className="text-body font-bold text-terracotta-ink">Todavía no toca</p>
                    <p className="text-body text-ink">Faltan {formatSpan(wait)}. {dot(`La siguiente, ${whenText(st.next!, now)}`)}</p>
                    <button type="button" onClick={() => setConfirm(m.id)} className={`${btnQuiet} -ms-3 mt-1`}>El pediatra dijo que sí</button>
                  </div>
                )}
                {(!st.tooSoon || confirm === m.id) && (
                  <button type="button" onClick={() => give(m)} className={`${btnSage} mt-3 w-full`}>
                    <Check size={18} aria-hidden="true" /> Se la di ahora
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        </>
      )}
      <button type="button" onClick={onManage} className={`${btnOutline} mt-4 w-full`}>{list.length === 0 ? "Anotar una medicina" : "Ver todas las medicinas"}</button>
    </Sheet>
  );
}

/* ------------------------------- Leche extraída ------------------------------- */

export function PumpSheet({ onClose, showToast }: Omit<SheetProps, "entries" | "now">) {
  const [ml, setMl] = useState(60);
  const [side, setSide] = useState<"izq" | "der" | "ambos">("ambos");
  const [when, setWhen] = useState(() => Date.now());
  return (
    <Sheet
      title="Leche extraída"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => {
            logAndToast({ kind: "pump", ml, side, at: when }, `${ml} ml de leche extraída`, showToast);
            onClose();
          }}
          className={`${btnPrimary} w-full`}
        >
          Guardar
        </button>
      }
    >
      <div className="flex flex-col gap-5">
        <Stepper label="Cantidad" value={ml} onChange={setMl} step={10} min={10} max={400} unit="ml" />
        <Choice label="Lado" options={[{ value: "izq", label: "Izquierdo" }, { value: "der", label: "Derecho" }, { value: "ambos", label: "Los dos" }]} value={side} onChange={(v) => v && setSide(v)} />
        <WhenField value={when} onChange={setWhen} />
        <p className={helpClass}>Fuera del refrigerador dura hasta 4 horas si no pasa de 25 °C. Dentro, 4 días. Congelada, mejor antes de 6 meses.</p>
      </div>
    </Sheet>
  );
}

/* --------------------------- Corregir una anotación --------------------------- */

export function EntrySheet({ entry, now, onClose, showToast }: { entry: LogEntry; now: number; onClose: () => void; showToast: ShowToast }) {
  const [at, setAt] = useState(entry.at);
  const [end, setEnd] = useState<number | null | undefined>(entry.end);
  const [ml, setMl] = useState(entry.ml ?? 0);
  const [note, setNote] = useState(entry.note ?? "");
  const noteId = useId();
  const { title } = describe(entry, now);
  const invalid = typeof end === "number" && end <= at;
  const save = () => {
    if (invalid) return;
    void updateLog(entry, { at, ...(entry.end !== undefined ? { end: end ?? null } : {}), ...(entry.ml ? { ml } : {}), note: note.trim() || undefined });
    showToast("Anotación corregida", () => void updateLog({ ...entry, at }, entry));
    onClose();
  };
  return (
    <Sheet
      title={title}
      description={entry.byName ? `Lo anotó ${entry.byName}` : undefined}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => { showToast("Anotación borrada", removeLog(entry)); onClose(); }} className={`${btnOutline} flex-1 basis-28 text-terracotta-ink`}>Borrar</button>
          <button type="button" disabled={invalid} onClick={save} className={`${btnPrimary} flex-1 basis-28`}>Guardar</button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <WhenField label={entry.end !== undefined ? "Empezó" : "Hora"} value={at} onChange={setAt} />
        {entry.end !== undefined && (end === null
          ? <button type="button" onClick={() => setEnd(nowMs())} className={btnOutline}>Sigue en marcha: marcar que terminó ahora</button>
          : <div><WhenField label="Terminó" value={end ?? at} onChange={setEnd} />{invalid && <p role="alert" className="mt-1.5 text-meta font-medium text-terracotta-ink">Tiene que terminar después de empezar.</p>}</div>)}
        {entry.ml !== undefined && <Stepper label="Cantidad" value={ml} onChange={setMl} step={10} min={10} max={400} unit="ml" />}
        <div>
          <label htmlFor={noteId} className={labelClass}>Nota</label>
          <input id={noteId} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className={field} />
        </div>
      </div>
    </Sheet>
  );
}

/* ----------------------------- Un sueño que ya pasó ----------------------------- */

export function PastSleepSheet({ onClose, showToast }: Omit<SheetProps, "entries" | "now">) {
  const [end, setEnd] = useState(() => Date.now());
  const [minutes, setMinutes] = useState(60);
  return (
    <Sheet
      title="Un sueño que ya pasó"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={() => {
            logAndToast({ kind: "sleep", at: end - minutes * 60_000, end }, `Sueño de ${formatSpan(minutes * 60_000)} anotado`, showToast);
            onClose();
          }}
          className={`${btnPrimary} w-full`}
        >
          Guardar
        </button>
      }
    >
      <div className="flex flex-col gap-5">
        <Stepper label="Durmió" value={minutes} onChange={setMinutes} step={15} min={15} max={720} unit="min" />
        <p className="-mt-3 text-center text-meta text-ink-muted">{formatSpan(minutes * 60_000)}: se durmió {whenText(end - minutes * 60_000, end)}</p>
        <WhenField label="¿A qué hora despertó?" value={end} onChange={setEnd} />
      </div>
    </Sheet>
  );
}
