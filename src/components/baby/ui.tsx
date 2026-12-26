"use client";

/**
 * Piezas de las pantallas del bebé, con el mismo vocabulario del resto de la app (DESIGN.md): secciones con título,
 * listas con divisores, terracota para actuar y alarmar, sage para crecer y completar. Sin tarjetas anidadas.
 */

import React, { useCallback, useId, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, Minus, Plus, X } from "lucide-react";
import { ModalPortal } from "@/components/ModalPortal";
import { useOnline } from "@/components/SyncBadge";
import { useModalDialog } from "@/lib/useModalDialog";
import { Z_CLASS } from "@/lib/layers";
import { sourcesOf, SOURCES_CHECKED, type SourceId } from "@/lib/baby/sources";
import type { GuideBlock } from "@/lib/baby/guide";
import type { TriageLevel } from "@/lib/baby/symptoms";
import { shortDate } from "@/lib/baby/units";

export type ShowToast = (message: string, onAction?: () => void, labelOrOpts?: string | { actionLabel?: string; duration?: number }) => void;

export const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta-ink";
export const insetFocus = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-terracotta-ink";
const btnBase = `inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 py-2 text-center text-body font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`;
export const btnPrimary = `${btnBase} bg-terracotta-ink text-on-accent hover:bg-terracotta-ink-hover`;
export const btnSage = `${btnBase} bg-sage-ink text-on-accent hover:bg-sage-ink-hover`;
export const btnOutline = `${btnBase} border border-line-control text-ink hover:bg-surface-hover`;
export const btnQuiet = `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-center text-meta font-bold text-terracotta-ink transition-colors hover:bg-surface-hover ${focusRing}`;
/** Igual, en tinta neutra: volver, plegar, detalles. */
export const btnPlain = `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-center text-meta font-bold text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink ${focusRing}`;
export const chip = (on: boolean) =>
  `inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-3.5 py-1.5 text-center text-meta font-bold transition-colors ${focusRing} ${
    on ? "border-transparent bg-sage-ink text-on-accent" : "border-line-control text-ink-muted hover:bg-surface-hover hover:text-ink"
  }`;
export const field =
  "w-full min-h-12 rounded-2xl border border-line-control bg-surface-sunken px-4 py-2.5 text-body text-ink transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta-ink aria-[invalid=true]:border-terracotta-ink disabled:opacity-60";
export const labelClass = "mb-1.5 block text-meta font-bold text-ink";
export const helpClass = "mt-1.5 text-meta text-ink-muted";
export const errorClass = "mt-1.5 text-meta font-medium text-terracotta-ink";

/* --------------------------------- Hoja --------------------------------- */

/** Hoja que sube desde abajo (centrada desde `sm`). `footer` queda siempre a la vista. */
export function Sheet({
  title,
  description,
  onClose,
  children,
  footer,
  stacked = false,
  returnFocusRef,
}: {
  title: string;
  description?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Se abre encima de otra hoja (Ajustes → ficha del bebé). */
  stacked?: boolean;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const { dialogProps } = useModalDialog({ open: true, onClose, labelledBy: titleId, initialFocusRef: panelRef, returnFocusRef });
  const { ref: dialogRef, ...rest } = dialogProps;
  const setPanel = useCallback(
    (el: HTMLDivElement | null) => {
      panelRef.current = el;
      dialogRef(el);
    },
    [dialogRef]
  );
  return (
    <ModalPortal>
      <div className={`fixed inset-0 ${stacked ? Z_CLASS.careTeam : Z_CLASS.sheet} flex items-end justify-center sm:items-center sm:p-4`}>
        <div className="absolute inset-0 bg-scrim" onClick={onClose} aria-hidden="true" />
        <div
          ref={setPanel}
          {...rest}
          className="relative flex max-h-[min(92dvh,var(--sheet-max))] w-full max-w-lg flex-col rounded-t-3xl border border-line bg-surface-raised text-ink shadow-sheet outline-none sm:rounded-3xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 pt-5 pb-4">
            <div className="min-w-0">
              <h2 id={titleId} className="font-display text-title text-ink break-words hyphens-auto">{title}</h2>
              {description && <p className="mt-0.5 text-meta text-ink-muted max-[300px]:sr-only">{description}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={`Cerrar ${title}`}
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface-sunken text-ink-muted transition-colors hover:bg-line hover:text-ink ${focusRing}`}
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className={cx("overflow-y-auto overscroll-contain px-5 pt-5 [--gutter:1.25rem]", footer ? "pb-5" : "pb-[calc(1.25rem+var(--safe-bottom))]")}>{children}</div>
          {footer && <div className="border-t border-line px-5 pt-3 pb-[calc(0.75rem+var(--safe-bottom))]">{footer}</div>}
        </div>
      </div>
    </ModalPortal>
  );
}

/* --------------------------------- Elegir --------------------------------- */

/** Opciones en fila (una sola). Con `allowNone`, tocar la elegida la quita. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  allowNone = false,
  hideLabel = false,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T | undefined) => void;
  allowNone?: boolean;
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className={hideLabel ? "sr-only" : labelClass}>{label}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(allowNone && value === o.value ? undefined : o.value)} className={chip(value === o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Control segmentado: pista hundida y opción elegida en sage. */
export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap rounded-2xl bg-surface-sunken p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`flex min-h-11 flex-1 items-center justify-center rounded-xl px-2 py-1.5 text-center text-meta font-bold transition-colors ${focusRing} ${
            value === o.value ? "bg-sage-ink text-on-accent hover:bg-sage-ink-hover" : "text-ink-muted hover:bg-surface-hover hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Número con − y + grandes: se usa con una mano y a oscuras. */
export function Stepper({ label, value, onChange, step, min, max, unit }: { label: string; value: number; onChange: (n: number) => void; step: number; min: number; max: number; unit: string }) {
  const id = useId();
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n / step) * step));
  const round = `grid h-14 w-14 shrink-0 place-items-center rounded-full border border-line-control text-ink transition-colors hover:bg-surface-hover disabled:text-ink-disabled ${focusRing}`;
  return (
    <div>
      <p id={id} className={labelClass}>{label}</p>
      <div role="group" aria-labelledby={id} className="flex items-center justify-between gap-3">
        <button type="button" aria-label={`Quitar ${step} ${unit}`} disabled={value <= min} onClick={() => onChange(clamp(value - step))} className={round}>
          <Minus size={22} aria-hidden="true" />
        </button>
        <output aria-live="polite" className="min-w-0 text-center font-display text-display text-ink tabular-nums">
          {value} <span className="text-subtitle text-ink-muted">{unit}</span>
        </output>
        <button type="button" aria-label={`Sumar ${step} ${unit}`} disabled={value >= max} onClick={() => onChange(clamp(value + step))} className={round}>
          <Plus size={22} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ Fecha y hora ------------------------------ */

const two = (n: number) => String(n).padStart(2, "0");
export const toLocalInput = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
};
export const fromLocalInput = (v: string): number | null => {
  const t = new Date(v).getTime();
  return v && Number.isFinite(t) ? t : null;
};
export const clock = (ms: number) => new Date(ms).toLocaleTimeString("es", { hour: "numeric", minute: "2-digit", hour12: true });
/** «a las 2:30 p. m.», «a la 1:05 a. m.». */
export const atClock = (ms: number) => {
  const t = clock(ms);
  return `${t.startsWith("1:") ? "a la" : "a las"} ${t}`;
};
/** Igual, con el día si no es hoy: «mañana a las 2:30 p. m.», «el 24 abr a las…». */
export const whenText = (ms: number, now: number) => {
  const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(ms) - midnight(now)) / 86_400_000);
  return days === 0 ? atClock(ms) : days === 1 ? `mañana ${atClock(ms)}` : days === -1 ? `ayer ${atClock(ms)}` : `el ${shortDate(new Date(ms), new Date(now))} ${atClock(ms)}`;
};
/** Cierra la frase sin duplicar el punto de «p. m.». */
export const dot = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);
/** Minutos desde medianoche → "7:30 p. m." */
export const clockOf = (minutes: number) => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return clock(new Date(2000, 0, 1, Math.floor(m / 60), m % 60).getTime());
};
/** «2 h 10 min» sin que la unidad se quede sola en la línea siguiente. */
export const tight = (s: string) => s.replace(/(\d) (h|min)\b/g, "$1\u00a0$2");
export { shortDate };

/** Hora de una anotación: «Ahora» o hace un rato con un toque, o la hora exacta. */
export function WhenField({ value, onChange, label = "¿Cuándo?" }: { value: number; onChange: (ms: number) => void; label?: string }) {
  const id = useId();
  const [openedAt] = useState(() => Date.now());
  const quick = [
    { label: "Ahora", ago: 0 },
    { label: "Hace 15 min", ago: 15 },
    { label: "Hace 30 min", ago: 30 },
    { label: "Hace 1 h", ago: 60 },
  ];
  const ago = Math.round((openedAt - value) / 60_000);
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="mb-2 flex flex-wrap gap-2">
        {quick.map((q) => (
          <button key={q.ago} type="button" aria-pressed={ago === q.ago} onClick={() => onChange(openedAt - q.ago * 60_000)} className={chip(ago === q.ago)}>
            {q.label}
          </button>
        ))}
      </div>
      <input
        id={id}
        type="datetime-local"
        value={toLocalInput(value)}
        max={toLocalInput(openedAt + 60_000)}
        onChange={(e) => {
          const t = fromLocalInput(e.target.value);
          if (t !== null) onChange(Math.min(t, Date.now()));
        }}
        className={field}
      />
    </div>
  );
}

/* --------------------------------- Texto --------------------------------- */

export function Bullets({ items, tone = "default" }: { items: readonly string[]; tone?: "default" | "alarm" | "avoid" }) {
  return (
    <ul role="list" className="flex list-none flex-col gap-2 p-0">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5 text-body text-ink">
          <span aria-hidden="true" className={cx("mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full", tone === "alarm" ? "bg-terracotta-ink" : tone === "avoid" ? "bg-line-control" : "bg-sage")} />
          <span className="min-w-0 break-words">{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function Steps({ items, big = false }: { items: readonly string[]; big?: boolean }) {
  return (
    <ol role="list" className={cx("flex list-none flex-col p-0", big ? "gap-4" : "gap-3")}>
      {items.map((t, i) => (
        <li key={t} className="flex gap-3">
          <span aria-hidden="true" className={cx("w-6 shrink-0 text-right font-display font-bold text-sage-ink tabular-nums", big ? "text-title" : "text-subtitle leading-[1.5rem]")}>{i + 1}</span>
          <span className={cx("min-w-0 break-words text-ink", big ? "text-subtitle font-sans font-medium leading-snug" : "text-body")}>{t}</span>
        </li>
      ))}
    </ol>
  );
}

/** Bloque de la guía plegable: una fila que se abre. Lo de alarma nace abierto. */
export function BlockRow({ block, defaultOpen = false }: { block: GuideBlock; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const tone = block.kind === "alarm" ? "alarm" : block.kind === "avoid" ? "avoid" : "default";
  return (
    <li>
      <h4 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className={`flex min-h-14 w-full items-center justify-between gap-3 px-[var(--gutter)] py-3 text-left transition-colors hover:bg-surface-hover ${insetFocus}`}
        >
          <span className={cx("min-w-0 text-body font-bold break-words", block.kind === "alarm" ? "text-terracotta-ink" : "text-ink")}>{block.title}</span>
          <ChevronDown size={18} strokeWidth={1.75} aria-hidden="true" className={cx("shrink-0 text-ink-subtle transition-transform", open && "rotate-180")} />
        </button>
      </h4>
      <div id={id} hidden={!open} className="px-[var(--gutter)] pb-5">
        <BlockBody block={block} tone={tone} />
      </div>
    </li>
  );
}

function BlockBody({ block, tone }: { block: GuideBlock; tone: "default" | "alarm" | "avoid" }) {
  return (
    <div className="flex flex-col gap-3">
      {block.lead && <p className="text-body text-ink-muted">{block.lead}</p>}
      {block.steps && <Steps items={block.steps} />}
      {block.points && <Bullets items={block.points} tone={tone} />}
      <SourceLine ids={block.src} />
    </div>
  );
}

export const blockList = "mx-[calc(var(--gutter)*-1)] m-0 list-none divide-y divide-line border-y border-line p-0";

/* --------------------------------- Fuentes --------------------------------- */

/** Una línea discreta: de quién es lo que se acaba de leer. */
export function SourceLine({ ids }: { ids: readonly SourceId[] }) {
  const orgs = [...new Set(sourcesOf(ids).map((s) => s.source.org))];
  return <p className="text-micro text-ink-subtle">Fuente: {orgs.join(" · ")}</p>;
}

/** Lista completa al final de una pantalla: qué se abrió y se contrastó, y qué es guía general sin enlace. */
export function SourceList({ ids }: { ids: readonly SourceId[] }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const all = sourcesOf(ids);
  const checked = all.filter((s) => s.source.url);
  const general = all.filter((s) => !s.source.url);
  return (
    <div className="border-t border-line pt-3">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className={`${btnPlain} -ms-3`}>
        De dónde sale esto
        <ChevronDown size={16} aria-hidden="true" className={cx("transition-transform", open && "rotate-180")} />
      </button>
      <div id={id} hidden={!open} className="flex flex-col gap-3 pb-2">
        {checked.length > 0 && (
          <div>
            <p className="text-meta text-ink-muted">Revisadas el {SOURCES_CHECKED}:</p>
            <ul role="list" className="list-none p-0">
              {checked.map(({ id: sid, source }) => (
                <li key={sid}>
                  <a href={source.url} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center gap-1 py-1 text-meta text-ink underline decoration-line-control underline-offset-4 hover:decoration-ink ${focusRing}`}>
                    <span>
                      {source.org}: {source.title}
                      <ArrowUpRight size={14} aria-hidden="true" className="ms-1 inline-block align-[-2px] text-ink-subtle" />
                      <span className="sr-only"> (se abre en otra pestaña)</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        {general.length > 0 && (
          <p className="text-meta text-ink-muted">
            Guías generales, sin abrir la página en esta revisión: {general.map((s) => `${s.source.org}, ${s.source.title.charAt(0).toLowerCase()}${s.source.title.slice(1)}`).join("; ")}.
          </p>
        )}
        <p className="text-meta text-ink-muted">Ningún médico revisó esta app. Si su pediatra les dijo otra cosa, vale lo que dijo su pediatra.</p>
      </div>
    </div>
  );
}

/* ------------------------------- Resultado ------------------------------- */

/** Qué hacer ahora. El color nunca va solo: el título lo dice con palabras. */
export function Verdict({ level, title, text, children, live = true }: { level: TriageLevel; title: string; text?: string; children?: React.ReactNode; live?: boolean }) {
  return (
    <div
      role={live ? (level === "red" ? "alert" : "status") : undefined}
      className={cx("rounded-2xl px-4 py-3.5", level === "red" ? "bg-terracotta-wash" : level === "today" ? "bg-surface-sunken" : "bg-sage-wash")}
    >
      <p className={cx("font-display text-subtitle", level === "home" ? "text-sage-ink" : "text-terracotta-ink")}>{title}</p>
      {text && <p className="mt-1 text-body text-ink">{text}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

/** Cargando, sin conexión, vacío: siempre dice la verdad de lo que se sabe. */
export function StatusNote({ children }: { children: React.ReactNode }) {
  return <p className="py-3 text-body text-ink-muted">{children}</p>;
}
/** Mientras no llega el dato. Sin red no se dice «cargando»: no va a llegar hasta que vuelva. */
export function LoadingNote({ children, offline = "Sin conexión: este teléfono todavía no tiene una copia. Aparecerá al volver la señal." }: { children: string; offline?: string }) {
  const online = useOnline();
  return <StatusNote>{online ? children : offline}</StatusNote>;
}
