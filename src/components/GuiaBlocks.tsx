"use client";

// Bloques de la Guía: bloque de semana (la planta que crece, la semana, el hito y la misión, con las
// flechas de explorar), «¿Es la hora?» (36+), «Hoy», ficha del bebé y la hoja «Todas las tareas»
// (checklists por trimestre). Solo presentación y estado de interfaz (qué está desplegado, qué semana se
// mira): las lecturas y escrituras de Firebase viven en page.tsx, en listeners y manejadores.
//
// Fase 6 ("la Guía es un jardín compartido"): secciones y listas con divisores en lugar de tarjetas,
// títulos en Alegreya (font-display) y la planta como firma. Primitivas en @/components/ui/List.
//
// R2: ninguna tarea aparece dos veces en la misma vista. «Hoy» lista las de la semana; el resto vive en
// una hoja aparte («Todas las tareas»), a la que se llega desde una sola fila al final de las tareas.

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  ListChecks,
  Luggage,
  PenLine,
  Play,
  Sparkles,
  Square,
  Stethoscope,
  X,
} from "lucide-react";
import { AuthorChip } from "@/components/AuthorChip";
import { CallActions } from "@/components/CallActions";
import { formatDateLong } from "@/components/DatingPicker";
import { GrowingPlant } from "@/components/GrowingPlant";
import { ModalPortal } from "@/components/ModalPortal";
import { CheckGlyph } from "@/components/ui/CheckGlyph";
import { ReadingRow } from "@/components/ReadingRow";
import { ListGroup, ListRow, RowButton } from "@/components/ui/List";
import { LINK_LABEL, laborTarget, missionLink, type GuiaLinkTarget, type ToolId } from "@/lib/tools";
import { Z_CLASS } from "@/lib/layers";
import { useModalDialog } from "@/lib/useModalDialog";
import { useOpenDiscussRequest } from "@/lib/guiaDiscuss";
import { useOpenLoQueTocaRequest } from "@/lib/loQueToca";
import { MAX_VALID_GESTATION_DAYS, PREGNANCY_DAYS, dueDateSummary, type GestationalAgeState } from "@/lib/pregnancy";
import { TASK_OWNERS, taskWindow, type TaskKind, type TaskOwner, type TaskWithCategory } from "@/lib/tasks";
import { WEEK_MAX, WEEK_MIN, formatLength, formatWeight, getWeek, lengthMeasure } from "@/lib/weeks";
import {
  buildUnconfirmedDailyLeaf,
  buildWeekDailyLeaf,
  getWeekSensory,
  localDayOrdinal,
  type DailyAction,
  type DailyKind,
  type DailyLeaf,
} from "@/lib/dailyGarden";

export type Role = "mama" | "papa";
export type OwnerLabels = Record<TaskOwner, string>;
/** Herramientas que la Guía puede abrir (todas las de «Juntos»). */
export type GuiaTool = ToolId;

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta-ink";
const FOCUS_INSET = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-terracotta-ink";
/** Acción de texto (terracota) con objetivo ≥44px. */
const TEXT_ACTION = `inline-flex min-h-11 items-center rounded-full px-2 text-meta font-bold text-terracotta-ink underline-offset-4 hover:underline ${FOCUS}`;
const ICON = { size: 20, strokeWidth: 1.75, "aria-hidden": true } as const;

const cap = (s: string) => (s ? s.charAt(0).toLocaleUpperCase("es") + s.slice(1) : s);

// =====================================================================================
// Ventana clínica de una tarea (texto sereno; sin "vencida" si la semana no se conoce)
// R2 · paso 3: pasada la ventana sin marcarla, una pregunta con la gramática de lo que es (vacuna,
// prueba, cultivo o trámite) en la voz de quien lee, y «llévalo a tu próximo control», sin reproche.
// La logística de casa no se lleva al control: sigue pendiente, «mejor cuanto antes».
// =====================================================================================

type WindowTask = Pick<TaskWithCategory, "trimester" | "weekFrom" | "weekTo" | "expiresAfterWindow" | "kind">;

/** «¿Ya te la pusieron?» (vacuna), «¿Ya te la hicieron?» (prueba), «¿Ya te lo hicieron?» (cultivo), «¿Ya lo hablaste con tu obstetra?» (consulta), «¿Ya está hecha?». */
export function overdueAsk(kind: TaskKind | undefined, reader: Role): string {
  const mama = reader === "mama";
  switch (kind) {
    case "vacuna":
      return mama ? "¿Ya te la pusieron?" : "¿Ya se la pusieron?";
    case "prueba":
      return mama ? "¿Ya te la hicieron?" : "¿Ya se la hicieron?";
    case "cultivo":
      return mama ? "¿Ya te lo hicieron?" : "¿Ya se lo hicieron?";
    case "consulta":
      return mama ? "¿Ya lo hablaste con tu obstetra?" : "¿Ya lo hablaron con su obstetra?";
    default:
      return "¿Ya está hecha?";
  }
}

/**
 * La tarea es de las que, con la ventana ya cerrada, se llevan al próximo control: tiene ventana propia,
 * no caduca y no es logística. (Si está marcada o no, lo decide quien llama.) Semana desconocida: nunca.
 */
export function discussAtControl(task: WindowTask, week: number | undefined): boolean {
  if (week === undefined || (task.weekFrom === undefined && task.weekTo === undefined)) return false;
  if (task.expiresAfterWindow || task.kind === "logistica") return false;
  return week > taskWindow(task).to;
}

export function taskWindowNote(
  task: WindowTask,
  week: number | undefined,
  completed: boolean,
  // Se conserva por compatibilidad: la pregunta depende de quién lee y de qué es la tarea, no de su dueño.
  _owner: TaskOwner,
  reader: Role
): { text: string; overdue: boolean } | null {
  const own = task.weekFrom !== undefined || task.weekTo !== undefined;
  const win = taskWindow(task);
  const range = win.from === win.to ? `semana ${win.from}` : `semanas ${win.from}–${win.to}`;
  if (week === undefined) return own ? { text: `Ventana: ${range}`, overdue: false } : null;
  if (week > win.to) {
    // Hábitos del trimestre (sin ventana clínica propia): no "vencen"; no se pregunta por ellos.
    if (completed || !own) return own ? { text: `Ventana: ${range}`, overdue: false } : null;
    if (task.expiresAfterWindow) return { text: `Era hasta la semana ${win.to}`, overdue: false };
    if (task.kind === "logistica") return { text: `Ventana: ${range} · mejor cuanto antes`, overdue: false };
    // Sin "ya pasó": lo que toca es preguntarlo en el control (p. ej., la Tdap se puede poner después).
    const next = reader === "mama" ? "Si no, llévalo a tu próximo control" : "Si no, llévenlo a su próximo control";
    return { text: `Ventana: ${range} · ${overdueAsk(task.kind, reader)} ${next}`, overdue: true };
  }
  if (week < win.from) return { text: `Desde la semana ${win.from}`, overdue: false };
  return own ? { text: `Ventana: ${range} · es ahora`, overdue: false } : null;
}

// =====================================================================================
// Fila de tarea: marcar, ver el porqué clínico y reasignar. Va dentro de un <ListGroup>: el
// divisor entre filas empieza en el texto (clase pj-row-body), tras la casilla.
// =====================================================================================

export type TaskRowModel = {
  task: TaskWithCategory;
  completed: boolean;
  owner: TaskOwner;
  /** overdue: ventana pasada y sin marcar, para comentar en el próximo control (nunca con semana desconocida). */
  windowNote: { text: string; overdue: boolean } | null;
  author: { name?: string; role?: Role; title: string } | null;
  /** "Luis la asignó a Ana hace 2 días" (solo si alguien la reasignó). */
  ownerNote?: string | null;
  /**
   * Estudio que se agenda (morfológica, glucosa, Tdap, SGB), solo en «Lo que toca esta semana» y sin marcar:
   * sin cita («Agendar»), con una próxima («Preparar la cita del 20 oct») o con una que ya pasó.
   */
  booking?: { status: "none"; name: string } | { status: "upcoming"; when: string } | { status: "past"; when: string };
};

export function TaskRow({
  row,
  ownerLabels,
  disabled,
  onToggleDone,
  onAssign,
  idBase,
  onBook,
  onOpenBooking,
  onSkipBooking,
}: {
  row: TaskRowModel;
  ownerLabels: OwnerLabels;
  /** Aún no llegó el primer dato del servidor: no se puede marcar ni reasignar. */
  disabled: boolean;
  onToggleDone: () => void;
  onAssign: (owner: TaskOwner) => void;
  idBase: string;
  /** «Agendar»: abre «Nueva cita» con el estudio ya escrito. */
  onBook?: () => void;
  /** «Preparar la cita del…» / «Ver la cita del…»: la preparación de la cita que ya cubre el estudio. */
  onOpenBooking?: () => void;
  /** «No hace falta cita»: quita «Agendar» de este estudio en este teléfono (con deshacer). */
  onSkipBooking?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const detailRef = useRef<HTMLButtonElement>(null);
  const { task, completed, owner, windowNote, author } = row;
  const panelId = `${idBase}-panel`;
  const booking = completed ? undefined : row.booking;
  // Siempre el mismo botón en el mismo sitio («Agendar» → «Preparar la cita del…», o «Ver la cita del…» si
  // ya pasó): al guardar la cita y cerrarse la hoja, el foco vuelve a él.
  const bookingAction =
    booking?.status === "none" && onBook
      ? { label: "Agendar", aria: `Agendar: ${booking.name}`, onClick: onBook }
      : booking && booking.status !== "none" && onOpenBooking
        ? { label: `${booking.status === "upcoming" ? "Preparar" : "Ver"} la cita del ${booking.when}`, aria: undefined, onClick: onOpenBooking }
        : null;
  const skipBooking = () => {
    onSkipBooking?.();
    // Sin «Agendar» ni este botón, el foco sigue en la fila (su detalle), no en el inicio de la página.
    detailRef.current?.focus();
  };
  return (
    <li className="relative">
      <div className="flex items-start ps-[var(--gutter)]">
        {/* Casilla: 44px de objetivo; el círculo (22px) queda alineado con el margen de la columna. */}
        <button
          type="button"
          role="checkbox"
          aria-checked={completed}
          aria-label={task.text}
          disabled={disabled}
          onClick={onToggleDone}
          className={`-ms-2.5 mt-0.5 grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-surface-hover disabled:cursor-wait disabled:opacity-60 ${FOCUS}`}
        >
          <CheckGlyph checked={completed} />
        </button>
        <div className="pj-row-body ms-0.5 flex min-w-0 flex-1 flex-col">
          <button
            ref={detailRef}
            type="button"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={() => setExpanded((v) => !v)}
            className={`flex min-h-12 min-w-0 flex-1 items-start gap-3 py-2.5 pe-[var(--gutter)] text-left ${FOCUS_INSET}`}
          >
            <span className="min-w-0 flex-1">
              <span className="sr-only">Detalles: </span>
              <span
                className={`block text-body ${
                  completed ? "text-ink-subtle line-through decoration-line-control" : "font-medium text-ink"
                }`}
              >
                {task.text}
              </span>
              {/* Sin ámbar por fila (R2 · paso 3): lo pendiente de semanas pasadas se agrupa en «para comentar». */}
              <span className="mt-0.5 block text-meta text-ink-muted">
                {/* Quién la hace, primero y en negrita: en «Hoy» no hay un título por dueño. */}
                <span className="font-bold">{ownerLabels[owner]}</span>
                {windowNote ? ` · ${windowNote.text}` : ""}
              </span>
            </span>
            {author && (
              <span className="mt-0.5 shrink-0">
                <AuthorChip size="xs" name={author.name} role={author.role} title={author.title} />
              </span>
            )}
            <ChevronDown
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className={`mt-0.5 shrink-0 text-ink-subtle transition-transform motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}
            />
          </button>
          {/* El estudio se agenda desde aquí (la Agenda no lo repite); fuera del botón de detalle. */}
          {bookingAction && (
            <div className="-mt-1 flex flex-wrap items-center gap-x-2 pb-2.5 pe-[var(--gutter)]">
              <RowButton onClick={bookingAction.onClick} aria-label={bookingAction.aria} aria-haspopup="dialog">
                {bookingAction.label}
              </RowButton>
              {booking?.status === "none" && onSkipBooking && (
                <button
                  type="button"
                  onClick={skipBooking}
                  className={`inline-flex min-h-11 items-center rounded-full px-2 text-meta font-medium text-ink-muted underline-offset-4 hover:underline ${FOCUS}`}
                >
                  No hace falta cita
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <div id={panelId} hidden={!expanded} className="ps-[calc(var(--gutter)+2.25rem)] pe-[var(--gutter)] pb-4">
        {expanded && (
          <>
            <p className="text-body text-ink-muted">{task.detail}</p>
            <div role="group" aria-label={`Asignar «${task.text}»`} className="mt-3">
              <p className="text-meta font-bold text-ink">Asignar a</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {TASK_OWNERS.map((o) => {
                  const on = owner === o;
                  return (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={on}
                      disabled={disabled}
                      onClick={() => {
                        if (!on) onAssign(o);
                      }}
                      className={`min-h-11 rounded-full px-4 text-meta font-bold transition-colors disabled:cursor-wait disabled:opacity-60 ${FOCUS} ${
                        on ? "bg-sage-ink text-on-accent" : "border border-line-control text-ink hover:bg-surface-hover"
                      }`}
                    >
                      {ownerLabels[o]}
                    </button>
                  );
                })}
              </div>
              {row.ownerNote && <p className="mt-1.5 text-micro font-medium text-ink-subtle">{row.ownerNote}</p>}
            </div>
          </>
        )}
      </div>
    </li>
  );
}

// =====================================================================================
// Misiones como filas de «Lo que toca esta semana» (crítica 2026-10-13, P2 #5): la misión de quien lee y
// la de los dos («Juntos esta semana») se marcan igual que las tareas, en el mismo progreso compartido
// (claves propias, sin tocar el catálogo ni las reglas), con su dueño y su botón a la herramienta.
// =====================================================================================

/** Clave en el progreso compartido de la misión de un rol en una semana. */
export const missionKey = (week: number, role: Role) => `mision-${week}-${role}`;
/** Clave de «Juntos esta semana» (una para los dos). */
export const togetherKey = (week: number) => `juntos-${week}`;

/** Título legible de una clave de misión (para «Desde tu última visita»); null si no es una misión. */
export function missionKeyTitle(key: string): string | null {
  const m = /^mision-(\d+)-(mama|papa)$/.exec(key);
  if (m) return `Su misión de la semana ${m[1]}`;
  const j = /^juntos-(\d+)$/.exec(key);
  if (j) return `Juntos esta semana (semana ${j[1]})`;
  return null;
}

export type MissionRowModel = {
  /** Clave en el progreso compartido (missionKey / togetherKey). */
  key: string;
  /** «Tu misión», «Tu misión de copiloto» o «Juntos esta semana». */
  label: string;
  text: string;
  completed: boolean;
  /** El rol de quien lee (su misión) o «ambos» (la de los dos). */
  owner: TaskOwner;
  /** Herramienta o Agenda que nombra (su botón); nunca repite la de otra fila. */
  link: GuiaLinkTarget | null;
  author: { name?: string; role?: Role; title: string } | null;
};

export function MissionRow({
  row,
  ownerLabels,
  disabled,
  statusUnknown = false,
  onToggleDone,
  onOpenLink,
}: {
  row: MissionRowModel;
  ownerLabels: OwnerLabels;
  disabled: boolean;
  /** Aún sin el progreso (al abrir, sin conexión): la misión se lee, pero no se afirma si está hecha. */
  statusUnknown?: boolean;
  onToggleDone: () => void;
  onOpenLink?: (target: GuiaLinkTarget) => void;
}) {
  const { label, text, owner, link } = row;
  const completed = !statusUnknown && row.completed;
  const author = statusUnknown ? null : row.author;
  return (
    <li className="relative">
      <div className="flex items-start ps-[var(--gutter)]">
        {statusUnknown ? (
          // El hueco de la casilla: el texto no se mueve cuando llega el dato.
          <span aria-hidden="true" className="-ms-2.5 mt-0.5 size-11 shrink-0" />
        ) : (
          <button
            type="button"
            role="checkbox"
            aria-checked={completed}
            aria-label={`${label}: ${text}`}
            disabled={disabled}
            onClick={onToggleDone}
            className={`-ms-2.5 mt-0.5 grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-surface-hover disabled:cursor-wait disabled:opacity-60 ${FOCUS}`}
          >
            <CheckGlyph checked={completed} />
          </button>
        )}
        <div className="pj-row-body ms-0.5 flex min-w-0 flex-1 items-start gap-3 py-2.5 pe-[var(--gutter)]">
          <div className="min-w-0 flex-1">
            {/* Qué es (y de quién) primero: la misión no es una tarea del catálogo. */}
            <p className="text-meta text-ink-muted">
              <span className="font-bold">{ownerLabels[owner]}</span> · {label}
            </p>
            <p
              className={`mt-0.5 text-body text-pretty ${
                completed ? "text-ink-subtle line-through decoration-line-control" : "font-medium text-ink"
              }`}
            >
              {text}
            </p>
            {link && onOpenLink && !completed && (
              <RowButton onClick={() => onOpenLink(link)} className="mt-2">
                {LINK_LABEL[link]}
              </RowButton>
            )}
          </div>
          {author && (
            <span className="mt-0.5 shrink-0">
              <AuthorChip size="xs" name={author.name} role={author.role} title={author.title} />
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

// =====================================================================================
// Bloque de semana (R2 · paso 2: «la semana manda»): la planta (semana REAL), la semana en Alegreya con
// las flechas de explorar al lado, el hito como frase y la misión de quien lee. Es lo primero que se ve
// (390×844): el corazón de la semana ya no queda debajo de las tareas. La ficha (longitud, peso,
// tamaño) queda más abajo como detalle (FetalCard).
// =====================================================================================

/** "Semana 24 + 3 días · hoy es la fecha probable" → partes para componer el título. */
function splitWeekLabel(label: string): { week: string; extra?: string; note?: string } {
  const [main, ...rest] = label.split(" · ");
  const note = rest.length ? rest.join(" · ") : undefined;
  const plus = main.indexOf(" + ");
  return plus > 0 ? { week: main.slice(0, plus), extra: main.slice(plus + 1), note } : { week: main, note };
}

/**
 * Semana que se mira en la Guía. La real no se pierde: explorar solo cambia el hito, la misión y la
 * ficha (y la planta pequeña de la tira «Viendo la semana N»). Estado de interfaz, sin Firebase.
 */
export type WeekExplorer = {
  /** Semana que se muestra: la explorada, la real o, sin semana confirmada, la de ejemplo. */
  display: number;
  /** Hay semana real y se está mirando otra. */
  exploring: boolean;
  /** Ya se usaron las flechas (para anunciar la semana al lector). */
  touched: boolean;
  go: (week: number) => void;
  reset: () => void;
};

export function useWeekExplorer(realWeek: number | undefined, fallbackWeek: number): WeekExplorer {
  const [viewWeek, setViewWeek] = useState<number | null>(null);
  const display = viewWeek ?? realWeek ?? fallbackWeek;
  return {
    display,
    exploring: realWeek !== undefined && display !== realWeek,
    touched: viewWeek !== null,
    go: (w) => setViewWeek(Math.min(WEEK_MAX, Math.max(WEEK_MIN, w))),
    reset: () => setViewWeek(null),
  };
}

/** Flechas de explorar: fantasmas de 44px (el chevrón queda alineado con el margen de la columna). */
function WeekStepper({ explorer, className = "" }: { explorer: WeekExplorer; className?: string }) {
  const { display, go } = explorer;
  const btn = `grid size-11 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-surface-hover disabled:text-ink-disabled disabled:hover:bg-transparent ${FOCUS}`;
  return (
    <div className={`flex shrink-0 ${className}`}>
      <button type="button" onClick={() => go(display - 1)} disabled={display <= WEEK_MIN} aria-label="Ver la semana anterior" className={btn}>
        <ChevronLeft size={22} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => go(display + 1)} disabled={display >= WEEK_MAX} aria-label="Ver la semana siguiente" className={btn}>
        <ChevronRight size={22} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Hito (frase, no título) y misión de quien lee para la semana que se mira. */
function WeekHeart({
  week,
  reader,
  typical,
  partnerName,
  onOpenLink,
  missions = true,
}: {
  week: number;
  reader: Role;
  /** Sin semana confirmada: es lo típico de esa semana, no necesariamente la suya. */
  typical: boolean;
  partnerName?: string;
  /** false en la semana real: la misión y «Juntos» viven en «Lo que toca esta semana» (con casilla). */
  missions?: boolean;
  /** La misión nombra una herramienta (o la Agenda): un botón lleva directo a ella. */
  onOpenLink?: (target: GuiaLinkTarget) => void;
}) {
  const info = getWeek(week);
  const isMama = reader === "mama";
  const mission = isMama ? info.forMom : info.forDad;
  const link = onOpenLink ? laborTarget(missionLink(mission), week) : null;
  // La misión de los dos: su botón solo si lleva a otro sitio que el de la misión propia (sin repetir).
  const togetherLink = onOpenLink ? laborTarget(missionLink(info.together), week) : null;
  return (
    <>
      <p className="mt-4 font-display text-subtitle font-normal text-pretty text-ink">{info.milestone}</p>
      {missions && (
        <>
          <h3 className="mt-5 font-display text-body font-bold text-ink">{isMama ? "Tu misión" : "Tu misión de copiloto"}</h3>
          <p className="mt-1 text-body text-pretty text-ink">{mission}</p>
          {link && onOpenLink && (
            <RowButton onClick={() => onOpenLink(link)} className="mt-3">
              {LINK_LABEL[link]}
            </RowButton>
          )}
          <h3 className="mt-5 font-display text-body font-bold text-ink">Juntos esta semana</h3>
          <p className="mt-1 text-body text-pretty text-ink">{info.together}</p>
          {togetherLink && togetherLink !== link && onOpenLink && (
            <RowButton onClick={() => onOpenLink(togetherLink)} className="mt-3">
              {LINK_LABEL[togetherLink]}
            </RowButton>
          )}
        </>
      )}
      {typical && (
        <p className="mt-2 text-micro font-medium text-ink-subtle">
          {isMama
            ? `Lo típico de la semana ${week}, no necesariamente la tuya.`
            : `Lo típico de la semana ${week}, no necesariamente la de ${partnerName || "tu pareja"}.`}
        </p>
      )}
    </>
  );
}

/** Etapas representativas para recorrer el crecimiento de la planta hasta la semana actual en ~2.5 s. */
function buildGrowthReplaySteps(targetWeek: number): number[] {
  const milestones = [1, 2, 4, 7, 11, 15, 19, 23, 27, 31, 35, 37, 40, 42].filter((w) => w < targetWeek);
  const picked = milestones.length <= 7
    ? milestones
    : Array.from({ length: 7 }, (_, i) => milestones[Math.round((i * (milestones.length - 1)) / 6)]);
  return [...new Set([1, ...picked, targetWeek])];
}

export function WeekHeader({
  ga,
  reader,
  onConfirmDate,
  needsReview = false,
  explorer,
  partnerName,
  onOpenLink,
  missionsInToday = false,
  dew = false,
}: {
  ga: GestationalAgeState;
  reader: Role;
  onConfirmDate: () => void;
  /** La FPP compartida está fuera de rango (dato remoto dudoso): por eso la semana está sin confirmar. */
  needsReview?: boolean;
  /** Con él, el bloque lleva las flechas de explorar, el hito y la misión (la Guía siempre lo pasa). */
  explorer?: WeekExplorer;
  partnerName?: string;
  /** Botón bajo la misión cuando nombra una herramienta o la Agenda. */
  onOpenLink?: (target: GuiaLinkTarget) => void;
  /** La misión de la semana real vive en «Hoy» (lista con casilla): aquí solo al explorar otra semana. */
  missionsInToday?: boolean;
  /** true cuando hoy hubo cuidado en el jardín (hoja leída o tarea marcada hoy): muestra la gota de rocío. */
  dew?: boolean;
}) {
  const isMama = reader === "mama";
  const [replayWeek, setReplayWeek] = useState<number | null>(null);
  const [replayAnnounce, setReplayAnnounce] = useState("");
  const replayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopReplay = useCallback(() => {
    if (replayTimerRef.current) {
      clearTimeout(replayTimerRef.current);
      replayTimerRef.current = null;
    }
    setReplayWeek(null);
  }, []);

  useEffect(() => () => {
    if (replayTimerRef.current) clearTimeout(replayTimerRef.current);
  }, []);

  const startReplay = () => {
    if (ga.source === "unknown" || typeof ga.weeks !== "number" || ga.weeks < 3) return;
    if (replayWeek !== null) {
      stopReplay();
      return;
    }
    const target = ga.weeks;
    const steps = buildGrowthReplaySteps(target);
    setReplayAnnounce(`Recorriendo cómo creció la planta desde la semana 1 hasta la semana ${target}`);
    let idx = 0;
    setReplayWeek(steps[0]);
    const tick = () => {
      idx += 1;
      if (idx >= steps.length) {
        replayTimerRef.current = setTimeout(() => {
          replayTimerRef.current = null;
          setReplayWeek(null);
        }, 520);
        return;
      }
      setReplayWeek(steps[idx]);
      replayTimerRef.current = setTimeout(tick, 380);
    };
    replayTimerRef.current = setTimeout(tick, 380);
  };

  const activePlantWeek = replayWeek ?? (ga.source === "unknown" ? undefined : ga.weeks);
  const activePlantDays = replayWeek !== null ? 0 : ga.days;
  // La planta dice la semana real (con sus días); durante el recorrido muestra cada etapa hasta llegar a hoy.
  const plant = (
    <GrowingPlant
      week={activePlantWeek}
      days={activePlantDays}
      dew={dew && replayWeek === null}
      size={120}
      title=""
      className="-ms-2 shrink-0"
    />
  );
  // Anuncia la semana al explorar o al iniciar el recorrido de crecimiento.
  const live = (explorer || replayAnnounce) && (
    <p className="sr-only" aria-live="polite">
      {replayWeek !== null ? replayAnnounce : explorer?.touched ? `Semana ${explorer.display}` : ""}
    </p>
  );

  // Con el texto por debajo de 10rem (zoom del 200% en un teléfono) la planta queda arriba y el texto
  // debajo, en vez de partir "Semana" letra a letra.
  if (ga.source === "unknown") {
    return (
      <section aria-labelledby="guia-week-title">
        <div className="flex flex-wrap items-center gap-3">
          {plant}
          <h2 id="guia-week-title" className="min-w-[10rem] flex-1 font-display text-display text-ink">
            Semana sin confirmar
          </h2>
        </div>
        <p className="mt-2 text-body text-ink-muted">
          {needsReview
            ? "La fecha probable guardada no es válida: serían menos de 2 o más de 42 semanas de embarazo. Revisa la fecha en Ajustes."
            : isMama
              ? "Con tu fecha probable de parto calculamos la semana cada día y te mostramos qué toca."
              : "Con la fecha probable de parto calculamos la semana cada día y les mostramos qué toca."}
        </p>
        <RowButton tone="primary" onClick={onConfirmDate} className="mt-3">
          {needsReview ? "Revisar la fecha" : isMama ? "Confirmar mi fecha" : "Confirmar la fecha"}
        </RowButton>
        {explorer && (
          <>
            {/* Sin semana real: lo típico de una semana de ejemplo, que se puede recorrer. */}
            <div className="mt-6 flex items-center justify-between gap-3">
              <p className="min-w-0 text-meta font-bold text-ink tabular-nums">Semana {explorer.display} · Lo típico de esta semana</p>
              <WeekStepper explorer={explorer} className="-me-3" />
            </div>
            {live}
            <WeekHeart week={explorer.display} reader={reader} typical partnerName={partnerName} onOpenLink={onOpenLink} />
          </>
        )}
      </section>
    );
  }

  const parts = splitWeekLabel(ga.label);
  // Semana REAL (explorar no la cambia). «Semana 24» y «+ 4 días» no se parten por dentro; con las flechas
  // al lado, en un teléfono los días bajan a la segunda línea. Si ni «Semana 24» cabe (≤360px), las
  // flechas bajan a su propia línea.
  const titleRow = (
    <div className="flex flex-wrap items-start gap-x-1">
      <h2 id="guia-week-title" className="min-w-[8.5rem] flex-1 font-display text-display text-ink">
        {/* El espacio va FUERA de los nowrap: es el único punto donde el título puede partirse. */}
        <span className="whitespace-nowrap">{parts.week}</span>
        {parts.extra && (
          <>
            {" "}
            <span className="whitespace-nowrap text-ink-muted">{parts.extra}</span>
          </>
        )}
        {parts.note && <span className="sr-only"> · {parts.note}</span>}
      </h2>
      {explorer && <WeekStepper explorer={explorer} className="ms-auto -me-3 -mt-1.5" />}
    </div>
  );

  let detail: React.ReactNode;
  if (ga.source === "manual") {
    detail = (
      <p className="mt-1 text-meta text-ink-muted">
        Semana elegida a mano: no avanza sola.{" "}
        <button type="button" onClick={onConfirmDate} className={`-mx-2 ${TEXT_ACTION} underline`}>
          Agregar la fecha probable
        </button>
      </p>
    );
  } else {
    const today = new Date();
    // "Según la ecografía · fecha probable: …", "Estimada por la semana que indicaron · fecha probable estimada: …"
    const src = dueDateSummary(ga.dueDateSource, reader, ga.dueDate ? formatDateLong(ga.dueDate, today) : undefined);
    const total = ga.totalDays ?? 0;
    const left = PREGNANCY_DAYS - total;
    detail = (
      <>
        {parts.note && (
          <p aria-hidden="true" className="mt-1 text-meta font-bold text-ink">
            {cap(parts.note)}
          </p>
        )}
        <p className="mt-1.5 text-meta text-ink-muted">{src}</p>
        {left > 0 && (
          <p className="mt-1 text-micro font-medium text-ink-subtle tabular-nums">
            {left === 1 ? "Falta 1 día para la fecha probable" : `Faltan ${left} días para la fecha probable`}
          </p>
        )}
      </>
    );
  }

  return (
    <section aria-labelledby="guia-week-title">
      {/* ≥1280px el texto sube al borde superior: la semana queda a la altura de «Hoy» (columna derecha). */}
      <div className="flex flex-wrap items-center gap-3 xl:items-start">
        {plant}
        <div className="min-w-[10rem] flex-1">
          {titleRow}
          {detail}
          {typeof ga.weeks === "number" && ga.weeks >= 3 && !explorer?.exploring && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <button
                type="button"
                onClick={startReplay}
                className={`-ms-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-micro font-bold text-sage-ink transition-colors hover:bg-surface-hover ${FOCUS}`}
              >
                {replayWeek !== null ? (
                  <>
                    <Square size={12} className="fill-current" aria-hidden="true" />
                    <span className="tabular-nums">Detener · viendo semana {replayWeek}</span>
                  </>
                ) : (
                  <>
                    <Play size={13} className="fill-current" aria-hidden="true" />
                    <span>Ver cómo ha crecido</span>
                  </>
                )}
              </button>
              {dew && replayWeek === null && (
                <span className="text-micro font-medium text-ink-subtle">Rocío de hoy en su hoja</span>
              )}
            </div>
          )}
        </div>
      </div>
      {explorer && (
        <>
          {live}
          {explorer.exploring && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-surface-sunken py-1.5 ps-1.5 pe-3">
              {/* La planta pequeña sigue a la semana que se explora (al avanzar, crece). La grande no cambia. */}
              <GrowingPlant week={explorer.display} size={56} title="" className="shrink-0" />
              <p className="min-w-0 flex-1 text-meta font-bold text-ink tabular-nums">Viendo la semana {explorer.display}</p>
              <button type="button" onClick={explorer.reset} className={`${TEXT_ACTION} underline`}>
                Volver a hoy
              </button>
            </div>
          )}
          <WeekHeart
            week={explorer.display}
            reader={reader}
            typical={false}
            partnerName={partnerName}
            onOpenLink={onOpenLink}
            missions={!missionsInToday || explorer.exploring}
          />
        </>
      )}
    </section>
  );
}

// =====================================================================================
// «¿Es la hora?» (desde la semana 36 con semana conocida)
// =====================================================================================

/**
 * Cuándo llamar, según la semana (y en la voz de quien lee), en dos partes: `lead` dice en qué punto
 * están (va antes de las llamadas) y `detail` dice cuándo llamar (va después: llamar no espera a leer).
 * - 36: regla pretérmino (4 o más contracciones en una hora), no la 5-1-1.
 * - 37–40: regla 5-1-1.
 * - 41–42: término tardío / postérmino: seguir el plan de controles.
 * - Más de 42 + 6 (fecha dudosa): revisar la fecha; las señales que valen en cualquier semana.
 */
export function laborReadyParts(weeks: number, reader: Role, partnerName?: string, dateInDoubt = false): { lead: string; detail: string } {
  const isMama = reader === "mama";
  const her = partnerName?.trim() || "tu pareja";
  if (dateInDoubt) {
    return {
      lead: "Revisa la fecha en Ajustes: con la fecha guardada serían más de 42 semanas.",
      detail: isMama
        ? "Mientras tanto, si se rompe la fuente, tienes sangrado o el bebé se mueve menos, llama ya a tu obstetra."
        : `Mientras tanto, si a ${her} se le rompe la fuente, tiene sangrado o el bebé se mueve menos, llama ya a su obstetra.`,
    };
  }
  if (weeks < 37) {
    return {
      lead: `Semana ${weeks}: el parto se acerca.`,
      detail: isMama
        ? "Llama a tu obstetra si se rompe la fuente, tienes sangrado, el bebé se mueve menos o tienes 4 o más contracciones en una hora: antes de la semana 37 no esperes a la regla 5-1-1 (contracciones cada 5 minutos, de 1 minuto, durante 1 hora)."
        : `Llama a su obstetra si a ${her} se le rompe la fuente, tiene sangrado, el bebé se mueve menos o tiene 4 o más contracciones en una hora: antes de la semana 37 no esperen a la regla 5-1-1 (contracciones cada 5 minutos, de 1 minuto, durante 1 hora).`,
    };
  }
  if (weeks <= 40) {
    return {
      lead: `Semana ${weeks}: el parto puede empezar cualquier día.`,
      detail: isMama
        ? "Llama a tu obstetra o ve al hospital si se rompe la fuente, tienes sangrado, el bebé se mueve menos o las contracciones llegan cada 5 minutos, duran 1 minuto y siguen así durante 1 hora."
        : `Llama a su obstetra o vayan al hospital si a ${her} se le rompe la fuente, tiene sangrado, el bebé se mueve menos o las contracciones llegan cada 5 minutos, duran 1 minuto y siguen así durante 1 hora.`,
    };
  }
  return {
    lead: `Semana ${weeks}: ya pasó la fecha probable.`,
    detail: isMama
      ? "Sigue el plan de controles de tu obstetra y llama si se rompe la fuente, tienes sangrado o el bebé se mueve menos."
      : `Sigan el plan de controles de su obstetra. Llama si a ${her} se le rompe la fuente, tiene sangrado o el bebé se mueve menos.`,
  };
}

export function LaborReadyBlock({
  weeks,
  totalDays,
  reader = "mama",
  partnerName,
  onReviewDate,
}: {
  weeks: number;
  /** Días reales de EG (sin acotar). Más de 42 + 6 → la fecha guardada es dudosa. */
  totalDays?: number;
  reader?: Role;
  partnerName?: string;
  /** Abre Ajustes en la fecha (se ofrece solo si la fecha es dudosa). */
  onReviewDate?: () => void;
}) {
  const dateInDoubt = typeof totalDays === "number" && totalDays > MAX_VALID_GESTATION_DAYS;
  const { lead, detail } = laborReadyParts(weeks, reader, partnerName, dateInDoubt);
  return (
    // Solo el criterio y las llamadas: así la planta, la semana y el inicio de «Hoy» caben en la primera
    // pantalla (390×844). El modo parto y la maleta viven en «Hoy» («Para el parto»); las señales de alarma,
    // en «Síntomas» de la cabecera. Orden: en qué punto están → llamar → cuándo llamar. Llamar no espera a
    // leer: con zoom al 200 % (195px) Emergencias sigue en la primera pantalla. ≥1280px: texto a la
    // izquierda y llamadas a la derecha (el DOM conserva el orden de lectura).
    // La primera fila mide lo que su texto (auto); la segunda absorbe el alto de las llamadas (1fr): así el
    // criterio sigue justo debajo de la frase de la semana y no deja un hueco.
    <section aria-labelledby="guia-labor-title" className="xl:grid xl:grid-cols-2 xl:grid-rows-[auto_1fr] xl:items-start xl:gap-x-16">
      <div className="xl:col-start-1 xl:row-start-1">
        <h2 id="guia-labor-title" className="font-display text-title text-ink">
          ¿Es la hora?
        </h2>
        <p className="mt-1.5 text-body text-ink">{lead}</p>
      </div>
      {/* Llamar, a un toque (Principio 1): la acción más fuerte de la pantalla, fuera de cualquier lista.
          Antes de la 37 manda la regla pretérmino. */}
      <CallActions
        context={weeks >= 37 ? "contracciones" : "pretermino"}
        className="mt-3 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:mt-1"
      />
      <div className="mt-4 xl:col-start-1 xl:row-start-2 xl:mt-1.5">
        <p className="text-body text-ink">{detail}</p>
        {dateInDoubt && onReviewDate && (
          <button type="button" onClick={onReviewDate} className={`mt-1 -mx-2 ${TEXT_ACTION} underline`}>
            Revisar la fecha
          </button>
        )}
      </div>
    </section>
  );
}

// =====================================================================================
// «Para comentar en tu próximo control» (R2 · paso 3): lo que quedó sin marcar de ventanas ya cerradas
// (vacunas, pruebas, trámites con el equipo de salud) se agrupa en UNA fila serena que se despliega en su
// sitio. Sin ámbar por fila ni reproches: el aviso es un icono ámbar y una frase. Las que se marcan siguen
// a la vista (marcadas) mientras dure la sesión: nada se mueve bajo el dedo ni se pierde el foco.
// =====================================================================================

export function discussTitle(pending: number, reader: Role): string {
  const control = reader === "mama" ? "tu próximo control" : "el próximo control";
  if (pending === 0) return `Todo al día para ${control}`;
  return `${pending} ${pending === 1 ? "cosa" : "cosas"} para comentar en ${control}`;
}

export function DiscussGroup({
  rows,
  reader,
  ownerLabels,
  disabled,
  onToggleDone,
  onAssign,
  idBase,
  topRule = false,
  listenOpenRequest = false,
  bleed = true,
  className,
}: {
  rows: TaskRowModel[];
  reader: Role;
  ownerLabels: OwnerLabels;
  disabled: boolean;
  onToggleDone: (row: TaskRowModel) => void;
  onAssign: (row: TaskRowModel, owner: TaskOwner) => void;
  idBase: string;
  /** Filete arriba, alineado con el texto (cuando sigue a otra lista, p. ej. la próxima cita). */
  topRule?: boolean;
  /** Responde al enlace «Marcarlas en la Guía» de la preparación de cita (solo el de «Hoy»). */
  listenOpenRequest?: boolean;
  /** Las filas sangran hasta el borde de la columna (false dentro de la hoja, que no tiene margen lateral). */
  bleed?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const request = useOpenDiscussRequest();
  const [seenRequest, setSeenRequest] = useState(request);
  const [mountRequest] = useState(request);
  if (listenOpenRequest && request !== seenRequest) {
    setSeenRequest(request);
    setOpen(true);
  }
  // Tras «Marcarlas en la Guía»: el grupo abierto, a la vista y con el foco (no al montar).
  useEffect(() => {
    if (!listenOpenRequest || request === mountRequest) return;
    const el = toggleRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: "center" });
  }, [listenOpenRequest, request, mountRequest]);

  if (rows.length === 0) return null;
  const pending = rows.filter((r) => !r.completed).length;
  const panelId = `${idBase}-panel`;
  const rule = "[&>li:first-child_.pj-row-body]:border-t [&>li:first-child_.pj-row-body]:border-line";
  return (
    <div className={className}>
      <ListGroup bleed={bleed} className={topRule ? rule : undefined}>
        <ListRow
          buttonRef={toggleRef}
          leading={<Stethoscope {...ICON} className="text-amber-ink" />}
          title={discussTitle(pending, reader)}
          meta={pending > 0 ? "Sus ventanas ya pasaron y no están marcadas." : undefined}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          trailing={
            <ChevronDown
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className={`shrink-0 text-ink-subtle transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
            />
          }
        />
      </ListGroup>
      <div id={panelId} hidden={!open}>
        {open && (
          <ListGroup bleed={bleed} className={rule}>
            {rows.map((row) => (
              <TaskRow
                key={row.task.id}
                idBase={`${idBase}-${row.task.id}`}
                row={row}
                ownerLabels={ownerLabels}
                disabled={disabled}
                onToggleDone={() => onToggleDone(row)}
                onAssign={(o) => onAssign(row, o)}
              />
            ))}
          </ListGroup>
        )}
      </div>
    </div>
  );
}

// =====================================================================================
// «La Hoja del Día» (Fase 1 · Jardín Vivo): una cápsula editorial diaria para que cada mañana la Guía
// aporte algo nuevo (7 ángulos por semana en las semanas 1–42, o rotación diaria honesta sin semana).
// Una sola caja `inset` (surface + line-strong, sin anidar tarjetas), viñeta botánica en trazo 1.5px
// sage-ink y título en Alegreya sin eyebrow encima (The Title Speaks Alone Rule).
// =====================================================================================

function DailyVignette({ kind }: { kind: DailyKind }) {
  const sw = 1.5;
  return (
    <svg
      viewBox="0 0 40 40"
      width={40}
      height={40}
      aria-hidden="true"
      focusable="false"
      className="mt-0.5 shrink-0 text-sage-ink"
    >
      <circle cx={20} cy={20} r={18.5} fill="var(--sage-wash)" stroke="var(--line-strong)" strokeWidth={1} />
      {kind === "estreno" && (
        <g stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 29.5 Q20 26.5 29 29.5" fill="none" />
          <path d="M20 28 V15" fill="none" />
          <path d="M20 19 C20 14 26.5 13 27.5 16.5 C26.5 20 22 20.5 20 19Z" fill="var(--sage)" fillOpacity={0.26} />
          <path d="M20 21 C20 16.5 13.5 15.5 12.5 19 C13.5 22 18 22.5 20 21Z" fill="var(--sage)" fillOpacity={0.26} />
        </g>
      )}
      {kind === "cuerpo" && (
        <g stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 27 C13 17 21 12 29 13 C28 22 22 28 12 27Z" fill="var(--sage)" fillOpacity={0.24} />
          <path d="M13 26.5 Q20.5 20 27 14.5" fill="none" strokeOpacity={0.65} />
          <path d="M25.5 23.5 C27 25.5 27.4 26.7 27.4 27.7 A1.9 1.9 0 1 1 23.6 27.7 C23.6 26.7 24 25.5 25.5 23.5Z" fill="var(--surface-raised)" />
        </g>
      )}
      {kind === "adentro" && (
        <g stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 14.5 A9.5 9.5 0 1 0 27 14.5" fill="none" strokeOpacity={0.55} />
          <ellipse cx={20} cy={21} rx={5.2} ry={3.8} transform="rotate(-18 20 21)" fill="var(--sage)" fillOpacity={0.28} />
          <path d="M21.5 17.5 Q22.8 13.8 20.5 11.5" fill="none" />
        </g>
      )}
      {kind === "claridad" && (
        <g stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 30 V13" fill="none" />
          <path d="M20 23 C20 18 27 17 28.5 20.5 C27 24 22.5 24.5 20 23Z" fill="var(--sage)" fillOpacity={0.24} />
          <path d="M20 23 C20 18 13 17 11.5 20.5 C13 24 17.5 24.5 20 23Z" fill="var(--sage)" fillOpacity={0.24} />
          <circle cx={20} cy={11.5} r={1.6} fill="var(--sage)" fillOpacity={0.35} />
        </g>
      )}
      {kind === "equipo" && (
        <g stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M15.5 29.5 Q16.5 21 19.5 15.5" fill="none" />
          <path d="M24.5 29.5 Q23.5 21 20.5 15.5" fill="none" />
          <path d="M19.5 17.5 C15 14.5 11.5 16.5 12 20 C14.5 21.5 17.5 20 19.5 17.5Z" fill="var(--sage)" fillOpacity={0.24} />
          <path d="M20.5 17.5 C25 14.5 28.5 16.5 28 20 C25.5 21.5 22.5 20 20.5 17.5Z" fill="var(--terracotta)" fillOpacity={0.28} stroke="var(--terracotta-ink)" />
        </g>
      )}
      {kind === "futuro" && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 30 V19" fill="none" stroke="currentColor" strokeWidth={sw} />
          <path d="M20 24 C23.5 22 25.5 23 26 25.5 C23.5 26.5 21.5 25.8 20 24Z" fill="var(--sage)" fillOpacity={0.24} stroke="currentColor" strokeWidth={sw} />
          <path d="M20 24 C16.5 22 14.5 23 14 25.5 C16.5 26.5 18.5 25.8 20 24Z" fill="var(--sage)" fillOpacity={0.24} stroke="currentColor" strokeWidth={sw} />
          <path
            d="M20 19.5 C23.5 17.5 23 12.5 20 10.5 C17 12.5 16.5 17.5 20 19.5Z"
            fill="var(--terracotta)"
            stroke="var(--terracotta-ink)"
            strokeWidth={sw}
          />
        </g>
      )}
      {kind === "cierre" && (
        <g stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 29 Q19.5 20 25.5 11.5" fill="none" />
          <path d="M17.5 24 C14 22 13 19 15 17.5 C17.5 18.5 18.2 21.5 17.5 24Z" fill="var(--sage)" fillOpacity={0.24} />
          <path d="M20.5 19.5 C24 18.5 26.5 20.5 25.5 23 C23 23 21.2 21.5 20.5 19.5Z" fill="var(--sage)" fillOpacity={0.24} />
          <path d="M23 15 C20.5 13 20.5 10.5 23 9.8 C25 11 24.8 13.5 23 15Z" fill="var(--sage)" fillOpacity={0.24} />
        </g>
      )}
    </svg>
  );
}

export type DailyGardenProps = {
  ga: GestationalAgeState;
  reader: Role;
  partnerName?: string;
  wateredLeafId?: string;
  onToggleWatered: (leafId: string) => void;
  onAction: (action: DailyAction, leafId: string) => void;
};

export function DailyGardenBlock({
  ga,
  reader,
  partnerName,
  wateredLeafId,
  onToggleWatered,
  onAction,
}: DailyGardenProps) {
  const exactDay = ga.source === "dueDate" && typeof ga.weeks === "number" && typeof ga.days === "number";
  const todayDayIndex = exactDay ? Math.min(6, Math.max(0, ga.days!)) : localDayOrdinal() % 7;

  // Permite releer los días ya transcurridos de la semana actual (0..todayDayIndex) sin destripar mañana.
  const [viewedOffset, setViewedOffset] = useState<{ key: string; day: number } | null>(null);
  const weekKey = `${ga.source}-${ga.weeks ?? "u"}-${todayDayIndex}`;
  const selectedDay = viewedOffset && viewedOffset.key === weekKey ? viewedOffset.day : todayDayIndex;

  const leaf: DailyLeaf =
    ga.source === "unknown" || typeof ga.weeks !== "number"
      ? buildUnconfirmedDailyLeaf(reader, partnerName)
      : buildWeekDailyLeaf({
          week: ga.weeks,
          dayIndex: exactDay ? selectedDay : todayDayIndex,
          exactDay,
          reader,
          partnerName,
        });

  const isViewingToday = !exactDay || selectedDay === todayDayIndex;
  const watered = isViewingToday && wateredLeafId === leaf.id;

  const actionIcon =
    leaf.action.kind === "ask-ai" ? (
      <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
    ) : leaf.action.kind === "journal" ? (
      <PenLine size={16} strokeWidth={1.75} aria-hidden="true" />
    ) : (
      <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
    );

  return (
    <article aria-labelledby="hoy-hoja-titulo" className="mt-5 rounded-2xl border border-line-strong bg-surface p-4">
      <div className="flex items-start gap-3">
        <DailyVignette kind={leaf.kind} />
        <div className="min-w-0 flex-1">
          <h3 id="hoy-hoja-titulo" className="font-display text-subtitle text-balance text-ink">
            {leaf.title}
          </h3>
          <p className="mt-0.5 text-micro font-medium text-ink-subtle tabular-nums">{leaf.subtitle}</p>
        </div>
      </div>

      <p className="mt-3 text-body text-pretty text-ink">{leaf.body}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <RowButton tone="primary" onClick={() => onAction(leaf.action, leaf.id)}>
          {actionIcon}
          {leaf.action.label}
        </RowButton>
        {isViewingToday && (
          <RowButton
            tone="default"
            aria-pressed={watered}
            onClick={() => onToggleWatered(leaf.id)}
          >
            {watered && <Check size={16} strokeWidth={2} className="text-sage-ink" aria-hidden="true" />}
            {watered ? "Leída hoy" : "Marcar leída"}
          </RowButton>
        )}
      </div>

      {exactDay && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line pt-2.5">
          <p className="text-micro font-medium text-ink-subtle tabular-nums">
            {isViewingToday
              ? todayDayIndex < 6
                ? `Hoja ${todayDayIndex + 1} de 7 de esta semana · Mañana se abre una nueva`
                : "Última hoja de esta semana · Mañana estrenan semana"
              : `Releyendo el día ${selectedDay + 1} de esta semana`}
          </p>
          {todayDayIndex > 0 && (
            <div className="-my-1.5 flex items-center gap-1">
              {selectedDay > 0 && (
                <button
                  type="button"
                  onClick={() => setViewedOffset({ key: weekKey, day: selectedDay - 1 })}
                  className={`inline-flex min-h-11 items-center gap-1 rounded-full px-2.5 text-micro font-bold text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink ${FOCUS}`}
                >
                  <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
                  Día {selectedDay}
                </button>
              )}
              {!isViewingToday && (
                <button
                  type="button"
                  onClick={() => setViewedOffset(null)}
                  className={`inline-flex min-h-11 items-center gap-1 rounded-full px-2.5 text-micro font-bold text-terracotta-ink transition-colors hover:bg-surface-hover ${FOCUS}`}
                >
                  Volver a hoy
                  <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

// =====================================================================================
// «Hoy» (R2 · paso 2): lo mínimo para hoy. A la vista, «La Hoja del Día», dos tareas —la más relevante
// de quien lee y la de su pareja (o «De los dos»)— y la próxima cita; «Ver las N» despliega el resto en su
// sitio. Lo del parto (36+) o una cita inminente va antes; «Todas las tareas» cierra el bloque.
// =====================================================================================

export type TodayGroup = { id: "mine" | "partner" | "both"; title: string; rows: TaskRowModel[] };
export type NextEventInfo = { title: string; when: string; relative: string; byName?: string; byRole?: Role; imminent?: boolean };
export type SinceLastVisit = { name?: string; role?: Role; text: string; titles: string[] } | null;
/** Entrada a la hoja «Todas las tareas»: progreso total y dónde vive (SyncBadge). */
export type AllTasksEntry = {
  done: number;
  total: number;
  /** false = aún sin el primer dato del servidor: no se afirma un conteo. */
  loaded: boolean;
  onOpen: () => void;
  /** Estado de sincronía del progreso (SyncBadge), junto a las tareas de la semana. */
  syncBadge?: React.ReactNode;
};

/**
 * Un artículo de «Esta semana» para «Para leer esta semana» (fuente y «Para ti» / «Para los dos» ya escritos).
 * `read`: si quien lee lo marcó (undefined = aún no se sabe). `partnerLabel`: «Ana lo leyó».
 */
export type TodayReading = {
  id: string;
  title: string;
  source: string;
  url: string;
  forLabel: string;
  read: boolean | undefined;
  partnerLabel?: string;
};

/** "3 de 21 hechas" (sin conteo mientras carga). */
export function allTasksProgress(done: number, total: number, loaded: boolean): string | null {
  if (!loaded) return null;
  return `${done} de ${total} ${total === 1 ? "hecha" : "hechas"}`;
}

/**
 * Las dos tareas a la vista en «Hoy»: la más relevante de quien lee y la de su pareja (o «De los dos»
 * si la pareja no tiene). Cada grupo ya viene ordenado por relevancia (ventana abierta que cierra antes,
 * hábitos, ventanas recién cerradas y, al final, lo hecho). Si falta alguna, se completa con el resto.
 */
export function featuredTaskIds(groups: TodayGroup[]): string[] {
  const rowsOf = (id: TodayGroup["id"]) => groups.find((g) => g.id === id)?.rows ?? [];
  const mine = rowsOf("mine");
  const partner = rowsOf("partner");
  const both = rowsOf("both");
  const out: string[] = [];
  const take = (list: TaskRowModel[]) => {
    const r = list.find((x) => !out.includes(String(x.task.id)));
    if (r) out.push(String(r.task.id));
  };
  take(mine);
  take(partner.length ? partner : both);
  for (const list of [both, partner, mine]) if (out.length < 2) take(list);
  return out;
}

/**
 * Subtítulo de un grupo de «Hoy» (h3). La lista va justo después (el h3 y su lista son hermanos). Con
 * `headingRef` recibe el foco al llegar desde otra pestaña; el scroll-padding de html ya lo deja bajo la
 * cabecera fija (aquí solo un respiro).
 */
function GroupHeading({ title, aside, headingRef }: { title: string; aside?: string; headingRef?: React.Ref<HTMLHeadingElement> }) {
  return (
    <h3
      ref={headingRef}
      tabIndex={headingRef ? -1 : undefined}
      className="flex scroll-mt-4 items-baseline justify-between gap-3 outline-none"
    >
      <span className="font-display text-body font-bold text-ink">{title}</span>
      {/* La coma solo se oye: sin ella el lector decía «Lo que toca esta semana7 pendientes». */}
      {aside && <span className="sr-only">, </span>}
      {aside && <span className="shrink-0 text-micro font-medium text-ink-subtle tabular-nums">{aside}</span>}
    </h3>
  );
}

export function TodayBlock({
  weekKnown,
  reader,
  groups,
  ownerLabels,
  loading,
  loadingText,
  disabled,
  onToggleDone,
  onAssign,
  nextEvent,
  eventsLoading,
  onOpenPrep,
  onGoToAgenda,
  sinceLastVisit,
  onOpenTool,
  allTasks,
  discuss = [],
  missions = [],
  onToggleMission,
  onOpenLink,
  onBook,
  onOpenBooking,
  onSkipBooking,
  readings = [],
  onToggleRead,
  onOpenReadings,
  dailyGarden,
}: {
  weekKnown: boolean;
  reader: Role;
  groups: TodayGroup[];
  ownerLabels: OwnerLabels;
  loading: boolean;
  loadingText: string;
  disabled: boolean;
  onToggleDone: (row: TaskRowModel) => void;
  onAssign: (row: TaskRowModel, owner: TaskOwner) => void;
  nextEvent: NextEventInfo | null;
  eventsLoading: boolean;
  onOpenPrep: () => void;
  onGoToAgenda: () => void;
  sinceLastVisit: SinceLastVisit;
  /** Desde la semana 36 (semana conocida): «Para el parto», con el modo parto y la maleta a mano. */
  onOpenTool?: (tool: GuiaTool) => void;
  /** Fila «Todas las tareas» al final de «Hoy» (abre la hoja con los trimestres). */
  allTasks?: AllTasksEntry;
  /** Ventanas cerradas hace poco y sin marcar (más las marcadas en esta sesión): van con la próxima cita. */
  discuss?: TaskRowModel[];
  /** Misión de quien lee y «Juntos esta semana» (semana real): las primeras filas de «Lo que toca». */
  missions?: MissionRowModel[];
  onToggleMission?: (row: MissionRowModel) => void;
  /** Botón de la misión a su herramienta (o a la Agenda). */
  onOpenLink?: (target: GuiaLinkTarget) => void;
  /** «Agendar» de un estudio de la lista (abre «Nueva cita» con el estudio ya escrito). */
  onBook?: (row: TaskRowModel) => void;
  /** «Preparar la cita del…» de un estudio que ya tiene cita. */
  onOpenBooking?: (row: TaskRowModel) => void;
  /** «No hace falta cita» de un estudio (solo en este teléfono). */
  onSkipBooking?: (row: TaskRowModel) => void;
  /** «Esta semana» de Lecturas (para quien lee o para los dos, src/lib/lecturas.ts): se muestra uno. */
  readings?: TodayReading[];
  /** La casilla «Leído» de la fila. */
  onToggleRead?: (id: string) => void;
  /** «Todas las lecturas»: la biblioteca en Juntos. */
  onOpenReadings?: () => void;
  /** «La Hoja del Día»: cápsula diaria que cambia cada mañana. */
  dailyGarden?: DailyGardenProps;
}) {
  const [expanded, setExpanded] = useState(false);

  // Una lectura a la vista: la primera sin leer de «Esta semana», fijada mientras no cambie la lista. Marcarla
  // no la quita de su sitio (ni se pierde el foco); al volver a abrir la app sale la siguiente, y leídas todas
  // el grupo no aparece. Sin el dato de lo leído, la primera, con el hueco de la casilla.
  const readingsKey = readings.map((r) => r.id).join(",");
  const readingsKnown = readings.length > 0 && readings.every((r) => r.read !== undefined);
  const [readingPin, setReadingPin] = useState<{ key: string; id: string | null } | null>(null);
  let pinnedReading = readingPin && readingPin.key === readingsKey ? readingPin.id : undefined;
  if (pinnedReading === undefined && readingsKnown) {
    pinnedReading = readings.find((r) => !r.read)?.id ?? null;
    setReadingPin({ key: readingsKey, id: pinnedReading });
  }
  const reading =
    pinnedReading === undefined ? readings[0] : pinnedReading === null ? undefined : readings.find((r) => r.id === pinnedReading);
  const todayText = new Intl.DateTimeFormat("es", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  // Juntos y la Agenda llevan aquí (la lista no se repite allá): llega desplegada, a la vista y con el foco
  // en su título. Al montar no hace nada.
  const listHeadingRef = useRef<HTMLHeadingElement>(null);
  const openRequest = useOpenLoQueTocaRequest();
  const [seenOpenRequest, setSeenOpenRequest] = useState(openRequest);
  const [mountOpenRequest] = useState(openRequest);
  if (openRequest !== seenOpenRequest) {
    setSeenOpenRequest(openRequest);
    setExpanded(true);
  }
  useEffect(() => {
    if (openRequest === mountOpenRequest) return;
    const el = listHeadingRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: "start" });
  }, [openRequest, mountOpenRequest]);

  // Todas las de la semana, por dueño (tuyas, de tu pareja, de los dos) y, dentro, por relevancia.
  const weekRows = (["mine", "partner", "both"] as const).flatMap((id) => groups.find((g) => g.id === id)?.rows ?? []);
  // Las dos destacadas se fijan mientras no cambie el conjunto de tareas: marcar o reasignar una no la
  // saca de su sitio (ni se pierde el foco). Cambian con la semana o si una sale de la lista.
  const setKey = weekRows.map((r) => String(r.task.id)).sort().join(",");
  const [pin, setPin] = useState<{ key: string; ids: string[] }>({ key: "", ids: [] });
  let featuredIds = pin.ids;
  if (pin.key !== setKey) {
    featuredIds = featuredTaskIds(groups);
    setPin({ key: setKey, ids: featuredIds });
  }
  const byId = new Map(weekRows.map((r) => [String(r.task.id), r] as const));
  const featured = featuredIds.map((id) => byId.get(id)).filter((r): r is TaskRowModel => !!r);
  const rest = weekRows.filter((r) => !featuredIds.includes(String(r.task.id)));
  const shown = expanded ? [...featured, ...rest] : featured;
  const missionRows = weekKnown ? missions : [];
  const pending = weekRows.filter((r) => !r.completed).length + missionRows.filter((m) => !m.completed).length;
  const hasRows = weekKnown && !loading && weekRows.length + missionRows.length > 0;

  return (
    <section aria-labelledby="guia-hoy-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="guia-hoy-title" className="font-display text-title text-ink">
          Hoy
        </h2>
        <span className="text-meta text-ink-subtle">{cap(todayText)}</span>
      </div>

      {sinceLastVisit && (
        <div className="mt-3 flex items-start gap-3">
          <span className="mt-0.5">
            <AuthorChip name={sinceLastVisit.name} role={sinceLastVisit.role} decorative />
          </span>
          <div className="min-w-0">
            <p className="text-meta font-bold text-ink">{sinceLastVisit.text}</p>
            {sinceLastVisit.titles.length > 0 && (
              <p className="mt-0.5 text-micro font-medium text-ink-subtle">{sinceLastVisit.titles.join(" · ")}</p>
            )}
          </div>
        </div>
      )}

      {/* 36+: lo del parto a mano, antes que las tareas (la semana manda). Emergencias sigue arriba, en CallActions. */}
      {onOpenTool && (
        <div className="mt-6">
          <GroupHeading title="Para el parto" />
          <ListGroup className="mt-1">
            {/* El día del parto en una pantalla (cronómetro, llamadas, respiración y la guía del acompañante). */}
            <ListRow
              leading={<HeartHandshake {...ICON} />}
              title="Modo parto"
              meta="Cronómetro, llamadas, respiración y tu maleta"
              onClick={() => onOpenTool("modoparto")}
              trailing="chevron"
            />
            <ListRow
              leading={<Luggage {...ICON} />}
              title="Maleta del hospital"
              meta="Revisa qué falta"
              onClick={() => onOpenTool("maleta")}
              trailing="chevron"
            />
          </ListGroup>
        </div>
      )}

      {/* Si no hay una cita hoy/mañana, «La Hoja del Día» abre «Hoy» con algo nuevo cada mañana; si hay cita
          inminente, «Próxima cita» pasa delante y la hoja queda justo debajo. */}
      {dailyGarden && !nextEvent?.imminent && <DailyGardenBlock {...dailyGarden} />}

      {/* Próxima cita (solo futura): lo más urgente del día va antes que la lista (crítica 2026-10-13). */}
      <div className="mt-6">
        <GroupHeading title="Próxima cita" />
        <ListGroup className="mt-1">
          {eventsLoading ? (
            <li>
              <p className="pj-row-body py-3 ps-[var(--gutter)] pe-[var(--gutter)] text-body text-ink-muted" aria-live="polite">
                Cargando la agenda…
              </p>
            </li>
          ) : nextEvent ? (
            <ListRow
              leading={<CalendarClock {...ICON} />}
              title={nextEvent.title}
              meta={`${cap(nextEvent.relative)} · ${nextEvent.when}${nextEvent.byName ? ` · agendada por ${nextEvent.byName}` : ""}`}
              trailing={
                <RowButton onClick={onOpenPrep} aria-label={`Preparar cita: ${nextEvent.title}`} aria-haspopup="dialog">
                  Preparar cita
                </RowButton>
              }
            />
          ) : (
            <ListRow
              leading={<CalendarPlus {...ICON} className="text-ink-subtle" />}
              title="No hay citas próximas en la agenda."
              weight="medium"
              trailing={
                <RowButton tone="default" onClick={onGoToAgenda}>
                  Agendar
                </RowButton>
              }
            />
          )}
        </ListGroup>
        {/* Lo que quedó de semanas pasadas se lleva a esta cita (también está en su preparación). */}
        {weekKnown && !loading && (
          <DiscussGroup
            rows={discuss}
            reader={reader}
            ownerLabels={ownerLabels}
            disabled={disabled}
            onToggleDone={onToggleDone}
            onAssign={onAssign}
            idBase="hoy-comentar"
            topRule
            listenOpenRequest
          />
        )}
      </div>

      {dailyGarden && nextEvent?.imminent && <DailyGardenBlock {...dailyGarden} />}

      {/* Lo que toca esta semana (una sola lista): la misión de quien lee, la de los dos y las tareas, cada
          una con casilla y dueño. Dos tareas a la vista y el resto a un toque. */}
      <div className="mt-6">
        <GroupHeading
          title="Lo que toca esta semana"
          aside={hasRows ? (pending === 0 ? "Todo hecho" : pending === 1 ? "1 pendiente" : `${pending} pendientes`) : undefined}
          headingRef={listHeadingRef}
        />
        {!weekKnown ? (
          <p className="mt-1 text-body text-ink-muted">
            {reader === "mama"
              ? "Cuando confirmes tu fecha, aquí verás qué toca esta semana y a quién le toca."
              : "Cuando confirmen la fecha, aquí verás qué toca esta semana y a quién le toca."}
          </p>
        ) : (
          <>
            {/* La misión es el texto de la semana: se lee aunque el progreso no haya llegado (al abrir, sin
                conexión); solo su casilla espera al dato. Las tareas sí esperan. */}
            {(missionRows.length > 0 || (!loading && shown.length > 0)) && (
              <ListGroup className="mt-1">
                {missionRows.map((m) => (
                  <MissionRow
                    key={m.key}
                    row={m}
                    ownerLabels={ownerLabels}
                    disabled={disabled}
                    statusUnknown={loading}
                    onToggleDone={() => onToggleMission?.(m)}
                    onOpenLink={onOpenLink}
                  />
                ))}
                {!loading &&
                  shown.map((row) => (
                    <TaskRow
                      key={row.task.id}
                      idBase={`hoy-${row.task.id}`}
                      row={row}
                      ownerLabels={ownerLabels}
                      disabled={disabled}
                      onToggleDone={() => onToggleDone(row)}
                      onAssign={(o) => onAssign(row, o)}
                      onBook={onBook ? () => onBook(row) : undefined}
                      onOpenBooking={onOpenBooking ? () => onOpenBooking(row) : undefined}
                      onSkipBooking={onSkipBooking ? () => onSkipBooking(row) : undefined}
                    />
                  ))}
              </ListGroup>
            )}
            {loading ? (
              <p className="mt-1 text-body text-ink-muted" aria-live="polite">
                {loadingText}
              </p>
            ) : (
              weekRows.length === 0 && (
                <p className="mt-1 text-body text-ink-muted">
                  No hay tareas con fecha para esta semana.{allTasks ? " En «Todas las tareas» están las de cada trimestre." : ""}
                </p>
              )
            )}
          </>
        )}
        {hasRows && (rest.length > 0 || allTasks?.syncBadge) && (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4">
            {rest.length > 0 && (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((v) => !v)}
                className={`-mx-2 ${TEXT_ACTION}`}
              >
                {/* «Ver las 8», no «Ver todas»: «Todas las tareas» (todo el embarazo) es la fila del final. */}
                {expanded ? "Ver menos" : `Ver las ${weekRows.length + missionRows.length}`}
              </button>
            )}
            {/* Dónde vive este progreso: solo aquí o compartido con la pareja. */}
            {allTasks?.syncBadge && <div className="ms-auto flex min-h-11 min-w-0 items-center">{allTasks.syncBadge}</div>}
          </div>
        )}
      </div>

      {/* El resto del embarazo, en su propia hoja: aquí no se repite ninguna tarea de arriba. */}
      {allTasks && (
        <ListGroup edges className="mt-6">
          <ListRow
            leading={<ListChecks {...ICON} />}
            title="Todas las tareas"
            meta={
              <span className="tabular-nums">
                {cap([allTasksProgress(allTasks.done, allTasks.total, allTasks.loaded), "por trimestre"].filter(Boolean).join(" · "))}
              </span>
            }
            onClick={allTasks.onOpen}
            aria-haspopup="dialog"
            trailing="chevron"
          />
        </ListGroup>
      )}

      {/* Una lectura, no otra lista: el artículo de la semana sale de la app; el resto vive en Juntos › Lecturas. */}
      {reading && (
        <div className="mt-6">
          <GroupHeading title="Para leer esta semana" />
          <ListGroup className="mt-1">
            <ReadingRow
              title={reading.title}
              href={reading.url}
              facts={[reading.source, reading.forLabel, ...(reading.partnerLabel ? [reading.partnerLabel] : [])]}
              read={reading.read}
              disabled={!onToggleRead}
              onToggleRead={() => onToggleRead?.(reading.id)}
            />
          </ListGroup>
          {onOpenReadings && (
            <button type="button" onClick={onOpenReadings} className={`-mx-2 mt-1 ${TEXT_ACTION}`}>
              Todas las lecturas
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// =====================================================================================
// Ficha del bebé (R2 · paso 2): solo el detalle de la semana que se mira —longitud (con cómo se mide),
// peso y tamaño aproximado, en ese orden: la comparación va al final—. El hito y la misión viven en el
// bloque de semana y aquí no se repiten. Al explorar, sigue a la semana explorada.
// =====================================================================================

export function FetalCard({
  week,
  realWeek,
  theme,
}: {
  /** Semana que se mira (la explorada, la real o, sin semana confirmada, la de ejemplo). */
  week: number;
  /** Semana real (undefined = sin confirmar: es "lo típico de la semana X"). */
  realWeek: number | undefined;
  theme: "frutas" | "geek";
}) {
  const info = getWeek(week);
  const sensory = getWeekSensory(week);
  const measure = lengthMeasure(week);
  const title =
    realWeek === undefined
      ? `Lo típico en la semana ${week}`
      : week === realWeek
        ? week <= 2
          ? "El cuerpo esta semana"
          : "El bebé esta semana"
        : week <= 2
          ? `El cuerpo en la semana ${week}`
          : `El bebé en la semana ${week}`;
  const fact = "flex items-baseline justify-between gap-4 py-2.5";
  const scaleX = sensory.fullTermRatio !== null ? Math.round((4 + 312 * sensory.fullTermRatio) * 10) / 10 : null;

  return (
    <section aria-labelledby="guia-fetal-title">
      <h2 id="guia-fetal-title" className="font-display text-subtitle text-ink">
        {title}
      </h2>
      <p className="mt-1.5 text-body text-pretty text-ink-muted">{sensory.doingNow}</p>

      <dl className="mt-3 divide-y divide-line border-t border-line">
        <div className={fact}>
          <dt className="text-meta text-ink-muted">
            Longitud
            {/* Cómo se mide va con la longitud, no al pie de la ficha (ahí se leía como nota del tamaño con fruta). */}
            {measure && (
              <span className="block text-micro font-medium text-ink-subtle">
                {measure === "coronilla-rabadilla" ? "De la coronilla a la rabadilla" : "De la cabeza al talón"}
              </span>
            )}
          </dt>
          <dd className="text-body font-bold text-ink tabular-nums">{formatLength(info)}</dd>
        </div>
        <div className={fact}>
          <dt className="text-meta text-ink-muted">Peso</dt>
          <dd className="text-body font-bold text-ink tabular-nums">{formatWeight(info)}</dd>
        </div>
        <div className={fact}>
          <dt className="shrink-0 text-meta text-ink-muted">Tamaño aproximado</dt>
          <dd className="min-w-0 text-right text-body font-medium text-ink">{theme === "geek" ? info.size.geek : info.size.fruta}</dd>
        </div>
        <div className="py-2.5">
          <dt className="text-meta text-ink-muted">En marcha ahora</dt>
          <dd className="mt-1 text-meta font-medium text-ink">{sensory.capabilities.join(" · ")}</dd>
        </div>
      </dl>

      {scaleX !== null && (
        <div className="mt-1 border-t border-line pt-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-micro font-medium text-ink-subtle tabular-nums">
            <span>Proporción hoy: {formatLength(info)}</span>
            <span>~51.7 cm a término</span>
          </div>
          <svg
            viewBox="0 0 320 18"
            className="mt-1.5 h-4.5 w-full text-sage-ink"
            aria-hidden="true"
            focusable="false"
          >
            {/* Referencia punteada hasta la talla promedio al nacer */}
            <line x1={4} y1={9} x2={316} y2={9} stroke="var(--line-strong)" strokeWidth={1.5} strokeDasharray="3 3" strokeLinecap="round" />
            <line x1={4} y1={5} x2={4} y2={13} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
            <line x1={316} y1={5} x2={316} y2={13} stroke="var(--line-strong)" strokeWidth={1.5} strokeLinecap="round" />
            {/* Tramo real alcanzado en esta semana */}
            <line x1={4} y1={9} x2={scaleX} y2={9} stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
            <circle cx={scaleX} cy={9} r={3.2} fill="var(--sage-wash)" stroke="currentColor" strokeWidth={1.5} />
          </svg>
        </div>
      )}

      {info.note && <p className="mt-2.5 text-micro font-medium text-ink-subtle">{info.note}</p>}
    </section>
  );
}

// =====================================================================================
// Checklists por trimestre (solo el actual desplegado de entrada): filas desplegables con
// divisores y, dentro, una lista por categoría. Viven en la hoja «Todas las tareas», no en la
// Guía: así ninguna tarea de «Hoy» se repite en la misma vista. Las filas llegan al borde del
// contenedor (--gutter lo pone quien las monta). Las que están en el grupo «para comentar» (arriba de la
// hoja) no se repiten aquí, pero cuentan en el progreso del trimestre.
// =====================================================================================

export type TrimesterModel = {
  trimester: 1 | 2 | 3;
  range: string;
  categories: { id: string; title: string; rows: TaskRowModel[] }[];
};

export function TrimesterChecklists({
  trimesters,
  currentTrimester,
  ownerLabels,
  disabled,
  onToggleDone,
  onAssign,
  groupedIds,
}: {
  trimesters: TrimesterModel[];
  currentTrimester: 1 | 2 | 3 | undefined;
  ownerLabels: OwnerLabels;
  disabled: boolean;
  onToggleDone: (row: TaskRowModel) => void;
  onAssign: (row: TaskRowModel, owner: TaskOwner) => void;
  /** Tareas que se muestran en el grupo «para comentar» de arriba (aquí no se repiten). */
  groupedIds?: ReadonlySet<string>;
}) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const grouped = (r: TaskRowModel) => !!groupedIds?.has(String(r.task.id));
  return (
    <div>
      {trimesters.map((t, i) => {
        const isOpen = open[t.trimester] ?? t.trimester === currentTrimester;
        const rows = t.categories.flatMap((c) => c.rows);
        const done = rows.filter((r) => r.completed).length;
        const toDiscuss = rows.filter((r) => grouped(r) && !r.completed).length;
        const panelId = `guia-trim-${t.trimester}`;
        return (
          <div key={t.trimester}>
            {/* Divisor entre trimestres: empieza en el texto, como el de las filas. */}
            {i > 0 && <div aria-hidden="true" className="ms-[var(--gutter)] h-px bg-line" />}
            <h3>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen((s) => ({ ...s, [t.trimester]: !isOpen }))}
                className={`flex min-h-16 w-full items-center justify-between gap-3 px-[var(--gutter)] py-3 text-left transition-colors hover:bg-surface-hover ${FOCUS_INSET}`}
              >
                <span className="min-w-0">
                  <span className="block font-display text-body font-bold text-ink">
                    Trimestre {t.trimester}
                    {t.trimester === currentTrimester ? <span className="font-sans font-medium text-ink-muted"> · el actual</span> : null}
                  </span>
                  <span className="mt-0.5 block text-meta text-ink-muted tabular-nums">
                    {t.range} · {done} de {rows.length} hechas
                    {toDiscuss > 0 ? ` · ${toDiscuss} para comentar en el control` : ""}
                  </span>
                </span>
                <ChevronDown
                  size={20}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className={`shrink-0 text-ink-subtle transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
            </h3>
            <div id={panelId} hidden={!isOpen} className="pb-3">
              {isOpen &&
                t.categories.map((cat) => {
                  const shown = cat.rows.filter((r) => !grouped(r));
                  return shown.length === 0 ? null : (
                  <div key={cat.id}>
                    <h4 className="px-[var(--gutter)] pt-4 pb-0.5 text-meta font-bold text-ink-muted">{cat.title}</h4>
                    <ListGroup bleed={false}>
                      {shown.map((row) => (
                        <TaskRow
                          key={row.task.id}
                          idBase={`trim-${row.task.id}`}
                          row={row}
                          ownerLabels={ownerLabels}
                          disabled={disabled}
                          onToggleDone={() => onToggleDone(row)}
                          onAssign={(o) => onAssign(row, o)}
                        />
                      ))}
                    </ListGroup>
                  </div>
                  );
                })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// =====================================================================================
// Hoja «Todas las tareas»: los tres trimestres en su propia vista (ModalPortal + useModalDialog).
// En el teléfono sube desde abajo; desde sm se centra. El foco entra al panel (el lector anuncia
// el título y el progreso) y al cerrar vuelve a la fila que la abrió.
// =====================================================================================

export function AllTasksSheet({
  onClose,
  done,
  total,
  loaded,
  loadingText,
  syncBadge,
  trimesters,
  currentTrimester,
  ownerLabels,
  disabled,
  onToggleDone,
  onAssign,
  reader,
  discuss = [],
}: {
  onClose: () => void;
  done: number;
  total: number;
  /** false = aún sin el primer dato del servidor (no se puede marcar ni se afirma un conteo). */
  loaded: boolean;
  loadingText: string;
  /** Dónde vive este progreso: solo aquí o compartido con la pareja. */
  syncBadge?: React.ReactNode;
  trimesters: TrimesterModel[];
  currentTrimester: 1 | 2 | 3 | undefined;
  ownerLabels: OwnerLabels;
  disabled: boolean;
  onToggleDone: (row: TaskRowModel) => void;
  onAssign: (row: TaskRowModel, owner: TaskOwner) => void;
  reader: Role;
  /** Ventanas pasadas sin marcar (de todo el embarazo): un grupo arriba, fuera de los trimestres. */
  discuss?: TaskRowModel[];
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const groupedIds = new Set(discuss.map((r) => String(r.task.id)));
  const { dialogProps } = useModalDialog({
    open: true,
    onClose,
    labelledBy: "guia-all-title",
    describedBy: "guia-all-desc",
    initialFocusRef: panelRef,
  });
  const { ref: dialogRef, ...dialogRest } = dialogProps;
  const setPanel = useCallback(
    (el: HTMLDivElement | null) => {
      panelRef.current = el;
      dialogRef(el);
    },
    [dialogRef]
  );
  const progress = allTasksProgress(done, total, loaded);

  return (
    <ModalPortal>
      <div className={`fixed inset-0 ${Z_CLASS.sheet} flex items-end justify-center sm:items-center sm:p-4`}>
        {/* Tocar fuera cierra (Escape también, desde useModalDialog). */}
        <div className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden="true" />
        <div
          ref={setPanel}
          {...dialogRest}
          className="relative flex max-h-[min(92dvh,var(--sheet-max))] w-full max-w-lg flex-col rounded-t-3xl border border-line bg-surface-raised text-ink shadow-sheet outline-none sm:rounded-3xl"
        >
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 pt-5 pb-4">
            <div className="min-w-0">
              <h2 id="guia-all-title" className="font-display text-title text-balance text-ink">
                Todas las tareas
              </h2>
              <p id="guia-all-desc" className="mt-1 text-meta text-ink-muted">
                {progress && <span className="font-bold text-ink tabular-nums">{cap(progress)}. </span>}
                Toca una tarea para ver por qué importa y a quién le toca.
              </p>
              {syncBadge && <div className="mt-2">{syncBadge}</div>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className={`-me-1 grid size-11 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink ${FOCUS}`}
            >
              <X size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          {/* --gutter = el margen de la cabecera (px-5): las filas llegan al borde de la hoja. */}
          <div className="overflow-y-auto overscroll-contain pb-[calc(0.5rem+var(--safe-bottom))] [--gutter:1.25rem]">
            {!loaded && (
              <p className="px-[var(--gutter)] pt-3 text-meta text-ink-muted" aria-live="polite">
                {loadingText}
              </p>
            )}
            {/* Lo de semanas pasadas sin marcar, en un solo grupo arriba (solo con el dato del servidor). */}
            {loaded && (
              <DiscussGroup
                rows={discuss}
                reader={reader}
                ownerLabels={ownerLabels}
                disabled={disabled}
                onToggleDone={onToggleDone}
                onAssign={onAssign}
                idBase="hoja-comentar"
                bleed={false}
                className="border-b border-line"
              />
            )}
            <TrimesterChecklists
              trimesters={trimesters}
              currentTrimester={currentTrimester}
              ownerLabels={ownerLabels}
              disabled={disabled}
              onToggleDone={onToggleDone}
              onAssign={onAssign}
              groupedIds={loaded ? groupedIds : undefined}
            />
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
