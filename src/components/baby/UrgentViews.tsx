"use client";

/**
 * Lo que no espera: síntomas del bebé y de la mamá, primeros auxilios y contador de respiraciones. Sin red y sin IA.
 * Las llamadas van siempre antes que el texto.
 */

import React, { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, HeartPulse, LifeBuoy, Square, Volume2, Wind } from "lucide-react";
import { CallActions, EmergencyCallLink, PediatricianCallLink } from "@/components/CallActions";
import { ListGroup, ListRow, Section } from "@/components/ui/List";
import { CheckGlyph } from "@/components/ui/CheckGlyph";
import { FIRST_AID, firstAidById, type FirstAid, type FirstAidId } from "@/lib/baby/firstAid";
import { MOM_SIGNS, MOM_SRC, momSignCopy } from "@/lib/baby/postpartum";
import { breathingAdvice, dangerSignsFor, DANGER_SRC, homeFor, LEVEL_LABEL, levelByAge, signsFor, symptomsFor, triage, WHILE_GOING, type SymptomGuide } from "@/lib/baby/symptoms";
import { nowMs } from "@/lib/baby/store";
import type { BabyToolProps } from "./types";
import { Bullets, btnOutline, btnPlain, btnPrimary, btnQuiet, btnSage, cx, focusRing, insetFocus, Segmented, Sheet, SourceList, Steps, Verdict } from "./ui";

/* --------------------------------- Síntomas --------------------------------- */

type Person = "bebe" | "mama";

export function SymptomsView({ age, isMom, onAsk, initial, initialPerson = "bebe" }: Pick<BabyToolProps, "age" | "isMom" | "onAsk"> & { initial?: { symptom?: string; aid?: FirstAidId }; initialPerson?: Person }) {
  const month = age?.months ?? 0;
  const days = age?.days ?? 0;
  const [who, setWho] = useState<Person>(initialPerson);
  const list = symptomsFor(month);
  const [symptom, setSymptom] = useState<SymptomGuide | null>(() => list.find((s) => s.id === initial?.symptom) ?? null);
  const [aid, setAid] = useState<FirstAidId | null>(initial?.aid ?? null);
  const [breaths, setBreaths] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  // Al entrar o salir de una ficha, arriba y con el foco en su título (no al montar).
  const goTop = () => { moved.current = true; };
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    topRef.current?.scrollIntoView({ block: "start" });
    topRef.current?.querySelector<HTMLElement>("[data-title]")?.focus({ preventScroll: true });
  }, [symptom, aid, breaths]);

  if (aid) return <div ref={topRef} className="scroll-mt-24"><FirstAidDetail aid={firstAidById(aid)} onBack={() => { goTop(); setAid(null); }} onNext={(id) => { goTop(); setAid(id); }} /></div>;
  if (breaths) return <div ref={topRef} className="scroll-mt-24"><BreathCounter ageDays={days} onBack={() => { goTop(); setBreaths(false); }} /></div>;
  if (symptom) return <div ref={topRef} className="scroll-mt-24"><SymptomDetail key={symptom.id} guide={symptom} month={month} days={days} onBack={() => { goTop(); setSymptom(null); }} onBreaths={() => { goTop(); setBreaths(true); }} onAsk={onAsk} /></div>;

  return (
    <div ref={topRef} className="flex scroll-mt-24 flex-col gap-7 pb-6">
      <CallActions who={who === "bebe" ? "ped" : "ob"} crisis={who === "mama"} />
      <Segmented label="¿Quién se siente mal?" options={[{ value: "bebe", label: "El bebé" }, { value: "mama", label: isMom ? "Yo" : "La mamá" }]} value={who} onChange={setWho} />

      {who === "bebe" ? (
        <>
          <Section as="h3" size="md" title="Ve a urgencias si" description="Basta una. No esperes a que se le pase.">
            <Bullets tone="alarm" items={dangerSignsFor(month).map((s) => s.text)} />
          </Section>
          <Section as="h3" size="md" title="¿Qué le pasa?">
            <ListGroup edges>
              {list.map((s) => <ListRow key={s.id} onClick={() => { goTop(); setSymptom(s); }} title={s.title} weight="medium" trailing="chevron" />)}
            </ListGroup>
          </Section>
          <Section as="h3" size="md" title="Primeros auxilios">
            <ListGroup edges>
              {FIRST_AID.map((f) => <ListRow key={f.id} onClick={() => { goTop(); setAid(f.id); }} leading={<LifeBuoy size={20} strokeWidth={1.75} />} title={f.title} weight="medium" trailing="chevron" />)}
              <ListRow onClick={() => { goTop(); setBreaths(true); }} leading={<Wind size={20} strokeWidth={1.75} />} title="Contar sus respiraciones" weight="medium" trailing="chevron" />
            </ListGroup>
          </Section>
          <SourceList ids={DANGER_SRC} />
        </>
      ) : (
        <>
          <Section as="h3" size="md" title={isMom ? "Ve a urgencias si tienes" : "Llévala a urgencias si tiene"} description="Hasta un año después del parto.">
            <ul role="list" className="flex list-none flex-col gap-3 p-0">
              {MOM_SIGNS.map((s) => {
                const c = momSignCopy(s, isMom);
                return <li key={s.id}><p className="text-body font-bold text-terracotta-ink">{c.title}</p><p className="text-body text-ink">{c.detail}</p></li>;
              })}
            </ul>
          </Section>
          <p className="text-body text-ink">Al llegar, díganlo primero: «dio a luz hace…». Cambia lo que el personal busca.</p>
          <SourceList ids={MOM_SRC} />
        </>
      )}
    </div>
  );
}

function BackRow({ onBack, label = "Volver a Síntomas" }: { onBack: () => void; label?: string }) {
  return <button type="button" onClick={onBack} className={`${btnPlain} -ms-3`}><ArrowLeft size={16} aria-hidden="true" /> {label}</button>;
}

function SymptomDetail({ guide, month, days, onBack, onBreaths, onAsk }: { guide: SymptomGuide; month: number; days: number; onBack: () => void; onBreaths: () => void; onAsk: (q: string) => void }) {
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set());
  const [none, setNone] = useState(false);
  const { red, today } = signsFor(guide, month);
  const level = triage(guide, { month, days }, ticked, none);
  const byAge = levelByAge(guide, days);
  const toggle = (id: string) => {
    setNone(false);
    setTicked((t) => {
      const next = new Set(t);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const chosen = [...red, ...today].filter((s) => ticked.has(s.id)).map((s) => s.text.toLowerCase());
  const why = byAge && byAge.level === level ? byAge.why : level === "home" ? "Con lo que marcaste. Si aparece algo de la lista, o lo ves mal, vuelve aquí." : level === "today" ? "Con lo que marcaste. Si aparece una señal de urgencia, no esperes a que te conteste." : undefined;
  return (
    <div className="flex flex-col gap-6 pb-6">
      <div>
        <BackRow onBack={onBack} />
        <h3 data-title tabIndex={-1} className="mt-1 font-display text-title text-ink outline-none">{guide.title}</h3>
        <p className="mt-1 text-body text-ink">{guide.lead}</p>
        {guide.id === "respirar" && <button type="button" onClick={onBreaths} className={`${btnOutline} mt-3`}><Wind size={18} aria-hidden="true" /> Contar sus respiraciones</button>}
      </div>

      <div>
        <h4 className="mb-1 font-display text-subtitle text-ink">Marca lo que ves</h4>
        <ul role="list" className="-mx-[var(--gutter)] m-0 list-none divide-y divide-line border-y border-line p-0">
          {[...red, ...today].map((s) => {
            const on = ticked.has(s.id);
            return (
              <li key={s.id}>
                <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(s.id)} className={`flex min-h-12 w-full items-center gap-3 px-[var(--gutter)] py-2.5 text-left transition-colors hover:bg-surface-hover ${insetFocus}`}>
                  <CheckGlyph checked={on} />
                  <span className="min-w-0 text-body text-ink">{s.text}</span>
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" role="checkbox" aria-checked={none} onClick={() => { setTicked(new Set()); setNone((n) => !n); }} className={`flex min-h-12 w-full items-center gap-3 px-[var(--gutter)] py-2.5 text-left transition-colors hover:bg-surface-hover ${insetFocus}`}>
              <CheckGlyph checked={none} />
              <span className="min-w-0 text-body font-bold text-ink">Ninguna de estas</span>
            </button>
          </li>
        </ul>
      </div>

      {/* El resultado se anuncia al marcar; las llamadas van dentro, antes que cualquier otro texto. */}
      <div className="sticky bottom-0 -mx-[var(--gutter)] bg-[var(--sheet-bg,var(--ground))] px-[var(--gutter)] py-2 empty:hidden">
        {level && (
          <Verdict level={level} title={LEVEL_LABEL[level]} text={why}>
            {level === "red" && <EmergencyCallLink />}
            {level === "today" && <PediatricianCallLink />}
          </Verdict>
        )}
      </div>

      <Section as="h3" size="md" title={level === "red" ? "Mientras salen" : level === "today" ? "Mientras hablas con el pediatra" : level === "home" ? "Qué hacer en casa" : "Si no ves nada de esa lista"}>
        <Bullets items={level === "red" ? WHILE_GOING : homeFor(guide, month)} />
      </Section>
      {guide.avoid && <Section as="h3" size="md" title="No hagas esto"><Bullets tone="avoid" items={guide.avoid} /></Section>}
      {/* Con una urgencia no se manda a conversar: se llama. */}
      {level !== "red" && (
        <button type="button" onClick={() => onAsk(`${guide.title}. ${chosen.length ? `Marqué: ${chosen.join("; ")}. ` : none ? "Revisé la lista de señales y no tiene ninguna. " : ""}¿Qué más debería mirar y qué le digo al pediatra?`)} className={`${btnQuiet} -ms-3 self-start`}>Preguntarle a PandaIA</button>
      )}
      <SourceList ids={guide.src} />
    </div>
  );
}

/** «Síntomas» de la cabecera cuando el bebé ya nació: hoja sobre la pestaña en la que estás. */
export function BabySymptomsSheet({ onClose, initialPerson, initial, ...p }: Pick<BabyToolProps, "age" | "isMom" | "onAsk"> & { onClose: () => void; initialPerson?: Person; initial?: { symptom?: string; aid?: FirstAidId } }) {
  return (
    <Sheet title="Síntomas" description="A quién llamar y qué hacer" onClose={onClose}>
      <div className="[--sheet-bg:var(--surface-raised)]"><SymptomsView {...p} initial={initial} initialPerson={initialPerson} /></div>
    </Sheet>
  );
}

/* ------------------------------ Primeros auxilios ------------------------------ */

export function FirstAidView({ baby }: Pick<BabyToolProps, "baby">) {
  const [open, setOpen] = useState<FirstAidId | null>(null);
  if (open) return <FirstAidDetail aid={firstAidById(open)} onBack={() => setOpen(null)} onNext={setOpen} backLabel="Volver a Primeros auxilios" />;
  return (
    <div className="flex flex-col gap-7 pb-10">
      <EmergencyCallLink withNote />
      <ul role="list" className="-mx-[var(--gutter)] m-0 list-none divide-y divide-line border-y border-line p-0">
        {FIRST_AID.map((f) => (
          <li key={f.id}>
            <button type="button" onClick={() => setOpen(f.id)} className={`flex min-h-16 w-full items-center gap-3 px-[var(--gutter)] py-3 text-left transition-colors hover:bg-surface-hover ${insetFocus}`}>
              <LifeBuoy size={22} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-terracotta-ink" />
              <span className="min-w-0 flex-1 font-display text-subtitle text-ink">{f.title}</span>
              <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-subtle" />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-body text-ink">{baby ? "Practíquenlo" : "Antes de que nazca, practíquenlo"} los dos con un muñeco, y busquen un curso con maniquí en la Cruz Blanca, los bomberos o su hospital. Leerlo una vez no basta.</p>
      <SourceList ids={["aha-2025", "aap", "aap-fiebre-guia"]} />
    </div>
  );
}

function FirstAidDetail({ aid, onBack, onNext, backLabel }: { aid: FirstAid; onBack: () => void; onNext: (id: FirstAidId) => void; backLabel?: string }) {
  return (
    <div className="flex flex-col gap-6 pb-10">
      <div>
        <BackRow onBack={onBack} label={backLabel} />
        <h3 data-title tabIndex={-1} className="mt-1 font-display text-title text-ink outline-none">{aid.title}</h3>
      </div>
      <EmergencyCallLink />
      <p className="text-body text-ink">{aid.when}</p>
      <Steps items={aid.steps} big />
      <div className="flex flex-wrap gap-2">
        <ReadAloud text={`${aid.title}. ${aid.steps.join(" ")}`} />
        {aid.id === "rcp" && <Metronome />}
      </div>
      {aid.next && <button type="button" onClick={() => onNext(aid.next!.id)} className={btnPrimary}>{aid.next.label}</button>}
      {aid.never && <Section as="h3" size="md" title="Nunca"><Bullets tone="alarm" items={aid.never} /></Section>}
      {aid.after && <p className="text-body font-bold text-ink">{aid.after}</p>}
      <SourceList ids={aid.src} />
    </div>
  );
}

/** Lee los pasos con la voz del teléfono: las manos están ocupadas. Funciona sin red si el teléfono tiene voz en español. */
function ReadAloud({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => () => { try { window.speechSynthesis?.cancel(); } catch { /* sin voz */ } }, []);
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const toggle = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (on) { setOn(false); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "es";
    u.rate = 0.95;
    u.onend = () => setOn(false);
    u.onerror = () => setOn(false);
    synth.speak(u);
    setOn(true);
  };
  return <button type="button" aria-pressed={on} onClick={toggle} className={btnOutline}>{on ? <Square size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />} {on ? "Callar" : "Leer en voz alta"}</button>;
}

/** Ritmo de las compresiones: 110 por minuto, dentro de las 100 a 120 que piden las guías. */
function Metronome() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    type Ctor = typeof AudioContext;
    const Audio = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
    const ctx = Audio ? new Audio() : null;
    const beat = () => {
      try { navigator.vibrate?.(20); } catch { /* sin vibración */ }
      if (!ctx) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + 0.08);
    };
    beat();
    const id = setInterval(beat, 60_000 / 110);
    return () => { clearInterval(id); void ctx?.close(); };
  }, [on]);
  return <button type="button" aria-pressed={on} onClick={() => setOn((v) => !v)} className={on ? btnPrimary : btnOutline}><HeartPulse size={18} aria-hidden="true" /> {on ? "Parar el ritmo" : "Marcar el ritmo"}</button>;
}

/* -------------------------- Contador de respiraciones -------------------------- */

const COUNT_MS = 60_000;

/** Un minuto entero, tocando cada vez que sube la barriga. El AIEPI pide el minuto completo: no se multiplica. */
export function BreathCounter({ ageDays, onBack }: { ageDays: number; onBack: () => void }) {
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [count, setCount] = useState(0);
  const [result, setResult] = useState<number | null>(null);
  const countRef = useRef(0);
  const id = useId();
  useEffect(() => {
    if (start === null) return;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n - start >= COUNT_MS) {
        setResult(countRef.current);
        setStart(null);
        try { navigator.vibrate?.([80, 60, 80]); } catch { /* sin vibración */ }
      }
    }, 200);
    return () => clearInterval(t);
  }, [start]);
  const begin = () => { const n = nowMs(); countRef.current = 0; setCount(0); setResult(null); setNow(n); setStart(n); };
  const tap = () => { countRef.current += 1; setCount(countRef.current); };
  const left = start === null ? 60 : Math.max(0, Math.ceil((COUNT_MS - (now - start)) / 1000));
  const advice = result === null ? null : breathingAdvice(ageDays, result);
  return (
    <div className="flex flex-col gap-6 pb-10">
      <div>
        <BackRow onBack={onBack} />
        <h3 data-title tabIndex={-1} className="mt-1 font-display text-title text-ink outline-none">Contar sus respiraciones</h3>
        <p className="mt-1 text-body text-ink">Con él tranquilo o dormido, levántale la camisa. Toca el botón cada vez que sube la barriga, durante un minuto entero.</p>
      </div>
      {start === null ? (
        <button type="button" onClick={begin} className={btnSage}>{result === null ? "Empezar" : "Contar otra vez"}</button>
      ) : (
        <button type="button" onClick={tap} aria-describedby={id} className={cx("mx-auto grid h-60 w-60 max-w-full place-items-center rounded-full bg-sage-ink text-on-accent ring-8 ring-sage-wash transition-colors hover:bg-sage-ink-hover", focusRing)}>
          <span className="text-center">
            <span className="block font-display text-[6rem] leading-none font-bold tabular-nums">{count}</span>
            <span className="block text-body font-bold">Sube la barriga</span>
          </span>
        </button>
      )}
      {start !== null && <p id={id} className="text-center text-body tabular-nums text-ink-muted">Quedan {left} segundos</p>}
      {advice && result !== null && (
        <Verdict level={advice.level} title={`${result} por minuto. ${advice.title}`} text={advice.text}>
          {advice.level === "red" && <EmergencyCallLink />}
        </Verdict>
      )}
      <p className="text-body text-ink-muted">{ageDays < 61 ? "Antes de los 2 meses, 60 o más es rápido." : "De los 2 a los 11 meses, 50 o más es rápido."} Si se le hunden las costillas o cambia de color, no cuentes: ve a urgencias.</p>
      <SourceList ids={["minsa-146"]} />
    </div>
  );
}
