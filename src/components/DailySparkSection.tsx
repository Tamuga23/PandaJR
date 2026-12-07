"use client";

import React, { useId, useRef, useState } from "react";
import { Check, Lock, PenLine, Users } from "lucide-react";
import { AuthorChip } from "@/components/AuthorChip";
import { CoupleMark, type Seat } from "@/components/CoupleMark";
import { RowButton } from "@/components/ui/List";
import { getDailySparkPrompt, getSparkPromptById } from "@/lib/dailySpark";
import { useDailySpark } from "@/lib/useDailySpark";
import type { MemberRole } from "@/lib/firebase/pairing";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta-ink";

export function DailySparkSection({
  pid,
  dateKey,
  week,
  myUid,
  myName,
  myRole,
  partnerName,
  partnerRole,
  offline = false,
  headingRef,
  onAnswered,
  onSaveToJournal,
  onRequestLink,
  onWriteError,
}: {
  pid?: string;
  dateKey: string;
  week: number | undefined;
  myUid: string | null;
  myName?: string;
  myRole: MemberRole;
  partnerName?: string;
  partnerRole?: MemberRole;
  offline?: boolean;
  headingRef?: React.RefObject<HTMLHeadingElement | null>;
  onAnswered?: () => void;
  onSaveToJournal: (draftText: string) => void;
  onRequestLink: () => void;
  onWriteError?: (retry: () => void) => void;
}) {
  const inputId = useId();
  const customInputRef = useRef<HTMLInputElement>(null);

  const spark = useDailySpark({
    pid,
    dateKey,
    myUid,
    name: myName,
    role: myRole,
    onWriteError,
  });

  // Si alguien ya respondió hoy, respetamos el promptId con el que respondió para que nunca cambie a mitad del día.
  const activePromptId = spark.partnerAnswer?.promptId ?? spark.myAnswer?.promptId;
  const prompt = getSparkPromptById(activePromptId) ?? getDailySparkPrompt(dateKey, week);

  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [customKey, setCustomKey] = useState<string | null>(null);
  const [customDraft, setCustomDraft] = useState("");

  const stateKey = `${pid ?? "local"}:${dateKey}`;
  const isEditing = editingKey === stateKey;
  const isCustomOpen = customKey === stateKey;

  const bothAnswered = Boolean(spark.linked && spark.myAnswer && spark.partnerAnswer);

  // «The Just-Happened Rule»: el abrazo de los monogramas solo corre cuando la segunda respuesta llega
  // durante esta sesión (tú acabas de destapar el sobre o tu pareja respondió con la app abierta),
  // nunca al montar si ya estaban las dos desde antes.
  const [revealState, setRevealState] = useState<{
    key: string;
    wasBothInitially: boolean | null;
    animateEmbrace: boolean;
  }>({ key: stateKey, wasBothInitially: null, animateEmbrace: false });

  if (revealState.key !== stateKey) {
    setRevealState({
      key: stateKey,
      wasBothInitially: spark.loaded ? bothAnswered : null,
      animateEmbrace: false,
    });
  } else if (spark.loaded && revealState.wasBothInitially === null) {
    setRevealState({
      key: stateKey,
      wasBothInitially: bothAnswered,
      animateEmbrace: false,
    });
  } else if (
    spark.loaded &&
    revealState.wasBothInitially === false &&
    bothAnswered &&
    !revealState.animateEmbrace
  ) {
    setRevealState({
      ...revealState,
      animateEmbrace: true,
    });
  }

  const otherRole: MemberRole = partnerRole ?? (myRole === "mama" ? "papa" : "mama");
  const partnerLabel = partnerName?.trim() || (otherRole === "mama" ? "mamá" : "papá");
  const meDisplay = myName?.trim() || (myRole === "mama" ? "Mamá" : "Papá");
  const partnerDisplay = partnerName?.trim() || (otherRole === "mama" ? "Mamá" : "Papá");

  const mySeat: Seat = { name: myName, role: myRole };
  const partnerSeat: Seat = { name: partnerName ?? spark.partnerAnswer?.name, role: otherRole };
  const seats: [Seat, Seat] = myRole === "mama" ? [mySeat, partnerSeat] : [partnerSeat, mySeat];

  const chooseOption = (text: string) => {
    spark.submit(prompt.id, text);
    setEditingKey(null);
    setCustomKey(null);
    setCustomDraft("");
    onAnswered?.();
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customDraft.trim();
    if (!clean) return;
    chooseOption(clean);
  };

  const openCustomEditor = (prefill = "") => {
    setCustomDraft(prefill);
    setCustomKey(stateKey);
    setTimeout(() => customInputRef.current?.focus(), 0);
  };

  const startEditing = () => {
    const prev = spark.myAnswer?.text ?? "";
    setEditingKey(stateKey);
    if (prev && !prompt.options.includes(prev)) {
      setCustomDraft(prev);
      setCustomKey(stateKey);
    } else {
      setCustomKey(null);
      setCustomDraft("");
    }
  };

  const sameChoice =
    bothAnswered &&
    spark.myAnswer!.text.trim().toLocaleLowerCase("es") ===
      spark.partnerAnswer!.text.trim().toLocaleLowerCase("es");

  const handleSaveBothToJournal = () => {
    if (bothAnswered && spark.myAnswer && spark.partnerAnswer) {
      const first = myRole === "mama"
        ? { who: meDisplay, ans: spark.myAnswer.text }
        : { who: partnerDisplay, ans: spark.partnerAnswer.text };
      const second = myRole === "mama"
        ? { who: partnerDisplay, ans: spark.partnerAnswer.text }
        : { who: meDisplay, ans: spark.myAnswer.text };
      onSaveToJournal(`${prompt.question}\n— ${first.who}: ${first.ans}\n— ${second.who}: ${second.ans}`);
      return;
    }
    if (spark.myAnswer) {
      onSaveToJournal(`${prompt.question}\n— ${spark.myAnswer.text}`);
    }
  };

  const subtitle = !spark.linked
    ? "Un minuto para pensar hoy · solo en este teléfono"
    : !spark.loaded
      ? offline
        ? "Sin conexión"
        : "Cargando respuestas…"
      : bothAnswered
        ? "Respondieron los dos hoy"
        : spark.partnerAnswer && !spark.myAnswer
          ? `${partnerDisplay} ya dejó su respuesta · responde para abrir las dos`
          : spark.myAnswer
            ? `Tu respuesta está guardada · esperando a ${partnerLabel}`
            : `Cada uno responde en su teléfono y al coincidir se abren las dos`;

  return (
    <section id="guia-spark-section" aria-labelledby="guia-spark-title" className="scroll-mt-4">
      <h2
        id="guia-spark-title"
        ref={headingRef}
        tabIndex={-1}
        className="font-display text-subtitle text-ink outline-none"
      >
        Pregunta para hoy
      </h2>
      <p
        className={`mt-0.5 text-meta ${
          spark.linked && spark.partnerAnswer && !spark.myAnswer
            ? "font-bold text-sage-ink"
            : "text-ink-subtle"
        }`}
      >
        {subtitle}
      </p>

      <p className="mt-2.5 font-display text-subtitle font-normal text-pretty text-ink">
        {prompt.question}
      </p>

      {spark.linked && !spark.loaded ? (
        <p className="mt-3 text-meta text-ink-muted" role="status">
          {offline
            ? "Sin conexión: no podemos comprobar aún si tu pareja ya respondió."
            : "Comprobando respuestas de hoy…"}
        </p>
      ) : !spark.myAnswer || isEditing ? (
        <div className="mt-3.5">
          {spark.linked && spark.partnerAnswer && !spark.myAnswer && (
            <div className="mb-3 flex items-center gap-2.5 rounded-2xl bg-sage-wash px-3.5 py-2.5">
              <AuthorChip name={partnerDisplay} role={otherRole} size="sm" decorative />
              <Lock size={15} strokeWidth={2} className="shrink-0 text-sage-ink" aria-hidden="true" />
              <p className="min-w-0 text-meta font-medium text-ink">
                La respuesta de <span className="font-bold">{partnerDisplay}</span> se descubre en cuanto elijas la tuya.
              </p>
            </div>
          )}

          {/* Máximo 4 opciones visibles: 3 respuestas rápidas de un toque + «Escribir la mía…» */}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Respuestas rápidas para hoy">
            {prompt.options.map((opt) => {
              const selected = spark.myAnswer?.text === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => chooseOption(opt)}
                  className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-2 text-left text-meta font-bold transition-colors ${FOCUS} ${
                    selected
                      ? "border-sage-ink bg-sage-wash text-sage-ink"
                      : "border-line-control text-ink hover:bg-surface-hover"
                  }`}
                >
                  {selected && <Check size={15} strokeWidth={2} aria-hidden="true" />}
                  <span>{opt}</span>
                </button>
              );
            })}
            <button
              type="button"
              aria-expanded={isCustomOpen}
              onClick={() => {
                if (isCustomOpen) setCustomKey(null);
                else openCustomEditor(spark.myAnswer && !prompt.options.includes(spark.myAnswer.text) ? spark.myAnswer.text : "");
              }}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 py-2 text-meta font-bold transition-colors ${FOCUS} ${
                isCustomOpen
                  ? "border-terracotta-ink bg-terracotta-wash text-terracotta-ink"
                  : "border-line-control text-ink-muted hover:bg-surface-hover hover:text-ink"
              }`}
            >
              <PenLine size={15} strokeWidth={1.75} aria-hidden="true" />
              Escribir la mía…
            </button>
          </div>

          {isCustomOpen && (
            <form onSubmit={handleCustomSubmit} className="mt-3 flex flex-col gap-2">
              <label htmlFor={inputId} className="sr-only">
                Tu respuesta a la pregunta de hoy
              </label>
              <input
                ref={customInputRef}
                id={inputId}
                type="text"
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                maxLength={140}
                placeholder="Escribe tu respuesta en una frase…"
                className={`min-h-12 w-full rounded-2xl border border-line-control bg-surface-raised px-3.5 text-body text-ink ${FOCUS}`}
              />
              <div className="flex flex-wrap gap-2">
                <RowButton tone="primary" type="submit" disabled={!customDraft.trim()}>
                  Responder
                </RowButton>
                <RowButton
                  tone="default"
                  onClick={() => {
                    setCustomKey(null);
                    if (spark.myAnswer) setEditingKey(null);
                  }}
                >
                  Cancelar
                </RowButton>
              </div>
            </form>
          )}

          {isEditing && !isCustomOpen && (
            <div className="mt-3">
              <RowButton tone="default" onClick={() => setEditingKey(null)}>
                Conservar mi respuesta
              </RowButton>
            </div>
          )}
        </div>
      ) : bothAnswered && spark.myAnswer && spark.partnerAnswer ? (
        <div className="mt-3.5" role="status" aria-live="polite">
          <div className="flex items-center gap-3">
            <CoupleMark
              key={revealState.animateEmbrace ? `embrace-${dateKey}` : `quiet-${dateKey}`}
              seats={seats}
              embrace={revealState.animateEmbrace}
            />
            <p className="min-w-0 text-meta font-bold text-sage-ink">
              {sameChoice
                ? "¡Eligieron exactamente la misma respuesta hoy!"
                : "Las dos respuestas de hoy están abiertas"}
            </p>
          </div>

          <ul className="mt-3 divide-y divide-line border-y border-line">
            {(myRole === "mama"
              ? [
                  { key: "me", name: meDisplay, label: "Tú", role: myRole, text: spark.myAnswer.text },
                  { key: "partner", name: partnerDisplay, label: partnerDisplay, role: otherRole, text: spark.partnerAnswer.text },
                ]
              : [
                  { key: "partner", name: partnerDisplay, label: partnerDisplay, role: otherRole, text: spark.partnerAnswer.text },
                  { key: "me", name: meDisplay, label: "Tú", role: myRole, text: spark.myAnswer.text },
                ]
            ).map((item) => (
              <li key={item.key} className="flex items-start gap-3 py-3">
                <span className="mt-0.5 shrink-0">
                  <AuthorChip name={item.name} role={item.role} decorative />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-micro font-bold text-ink-subtle">{item.label}</p>
                  <p className="mt-0.5 text-body font-medium text-pretty text-ink">«{item.text}»</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <RowButton onClick={handleSaveBothToJournal}>
              <PenLine size={16} strokeWidth={1.75} aria-hidden="true" />
              Guardar las dos en el Diario
            </RowButton>
            <RowButton onClick={startEditing}>Cambiar la mía</RowButton>
          </div>
        </div>
      ) : spark.linked && spark.myAnswer ? (
        <div className="mt-3.5">
          <ul className="divide-y divide-line border-y border-line">
            <li className="flex items-start justify-between gap-3 py-3">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 shrink-0">
                  <AuthorChip name={meDisplay} role={myRole} decorative />
                </span>
                <div className="min-w-0">
                  <p className="text-micro font-bold text-ink-subtle">Tu respuesta</p>
                  <p className="mt-0.5 text-body font-medium text-pretty text-ink">«{spark.myAnswer.text}»</p>
                </div>
              </div>
              <RowButton onClick={startEditing}>Cambiar</RowButton>
            </li>
            <li className="flex items-center gap-3 py-3">
              <span
                aria-hidden="true"
                className="grid size-6 shrink-0 place-items-center rounded-[3px] border border-line-strong bg-surface-sunken text-ink-subtle"
              >
                <Lock size={13} strokeWidth={2} />
              </span>
              <p className="min-w-0 text-meta text-ink-muted">
                Cuando <span className="font-bold text-ink">{partnerDisplay}</span> responda hoy, aquí se abrirán las dos juntas.
              </p>
            </li>
          </ul>
        </div>
      ) : (
        spark.myAnswer && (
          <div className="mt-3">
            <p className="font-display text-subtitle font-normal italic text-ink">«{spark.myAnswer.text}»</p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <RowButton onClick={handleSaveBothToJournal}>
                <PenLine size={16} strokeWidth={1.75} aria-hidden="true" />
                Guardar en el Diario
              </RowButton>
              <RowButton onClick={startEditing}>Cambiar</RowButton>
              <RowButton onClick={onRequestLink}>
                <Users size={16} strokeWidth={1.75} className="text-sage-ink" aria-hidden="true" />
                Vincular con mi pareja
              </RowButton>
            </div>
          </div>
        )
      )}
    </section>
  );
}
