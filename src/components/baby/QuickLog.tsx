"use client";

/** Anotar en uno o dos toques: toma, pañal y sueño, con lo último a la vista. Lo usan «Hoy» y el Registro. */

import React, { useState } from "react";
import { Baby, Droplets, Milk, Moon, Pill, Sun, Thermometer } from "lucide-react";
import { usePandaStore } from "@/store/usePandaStore";
import type { AgeParts, BabyFeeding } from "@/lib/baby/age";
import { useOnline } from "@/components/SyncBadge";
import { agoText, durationMs, FORGOTTEN_MS, formatSpan, isMilk, lastOf, running, SIDE_LABEL, type LogEntry, type Med } from "@/lib/baby/log";
import { nowMs, removeLog, updateLog } from "@/lib/baby/store";
import { DiaperSheet, FeedSheet, logAndToast, MedDoseSheet, PastSleepSheet, PumpSheet, TempSheet } from "./LogSheets";
import { atClock, chip, cx, focusRing, tight, type ShowToast } from "./ui";

type SheetId = "feed" | "diaper" | "temp" | "med" | "pump" | "sleep";

function BigButton({ icon, label, status, on, onClick, haspopup = false }: { icon: React.ReactNode; label: string; status: string; on?: boolean; onClick: () => void; haspopup?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup={haspopup ? "dialog" : undefined}
      className={cx(
        "flex min-h-28 min-w-0 flex-col items-start gap-3 rounded-2xl border px-3 py-3 text-left transition-colors",
        focusRing,
        on ? "border-transparent bg-sage-ink text-on-accent hover:bg-sage-ink-hover" : "border-line-strong bg-surface text-ink hover:bg-surface-hover"
      )}
    >
      <span aria-hidden="true" className={on ? "text-on-accent" : "text-sage-ink"}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-body font-bold leading-tight break-words">{label}</span>
        <span className={cx("mt-0.5 block text-micro leading-tight tabular-nums break-words", on ? "text-on-accent" : "text-ink-muted")}>{tight(status)}</span>
      </span>
    </button>
  );
}

const napText = (state: string, justNow: string, ms: number) => (ms < 60_000 ? justNow : `${state} ${agoText(ms)}`);

export function QuickLog({
  entries,
  ready,
  synced,
  now,
  age,
  month,
  feeding,
  meds,
  showToast,
  onManageMeds,
}: {
  entries: readonly LogEntry[];
  /** Ya se sabe qué hay anotado (si no, no se afirma «sin anotar»). */
  ready: boolean;
  /** Lo que se ve viene del servidor, no solo de la copia de este teléfono. */
  synced: boolean;
  now: number;
  age: AgeParts;
  /** Mes de la edad de cuidado. */
  month: number;
  feeding?: BabyFeeding;
  meds: readonly Med[];
  showToast: ShowToast;
  onManageMeds: () => void;
}) {
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const online = useOnline();
  const linked = usePandaStore((s) => !!s.profile.pregnancyId);
  const close = () => setSheet(null);

  const feedNow = running(entries, "feed");
  const sleepNow = running(entries, "sleep");
  const lastFeed = lastOf(entries, "feed", isMilk);
  const lastDiaper = lastOf(entries, "diaper");
  const lastSleep = lastOf(entries, "sleep", (e) => e.end !== null);
  const ago = (ms: number) => { const t = agoText(now - ms); return t.charAt(0).toUpperCase() + t.slice(1); };
  const nothing = ready ? "Sin anotar" : "…";

  const toggleSleep = () => {
    const at = nowMs();
    if (!sleepNow) {
      logAndToast({ kind: "sleep", at, end: null }, `Se durmió ${atClock(at)}`, showToast);
      return;
    }
    if (at - sleepNow.at > FORGOTTEN_MS.sleep) {
      // Más de 14 horas seguidas: casi seguro nadie lo paró. Se quita y se dice.
      showToast("Llevaba más de 14 horas contando: quitamos ese sueño. Anótalo desde el Registro.", removeLog(sleepNow), { duration: 9000 });
      return;
    }
    void updateLog(sleepNow, { end: at });
    showToast(`Durmió ${formatSpan(at - sleepNow.at)}`, () => void updateLog({ ...sleepNow, end: at }, { end: null }));
  };

  return (
    <div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(6.25rem,100%),1fr))] gap-2.5">
        <BigButton
          haspopup
          on={!!feedNow}
          icon={<Milk size={24} strokeWidth={1.75} />}
          label={feedNow ? "Tomando" : "Toma"}
          status={feedNow ? `${SIDE_LABEL[feedNow.lastSide ?? feedNow.side ?? "izq"]} · ${formatSpan(durationMs(feedNow, now))}` : lastFeed ? ago(lastFeed.end ?? lastFeed.at) : nothing}
          onClick={() => setSheet("feed")}
        />
        <BigButton haspopup icon={<Baby size={24} strokeWidth={1.75} />} label="Pañal" status={lastDiaper ? ago(lastDiaper.at) : nothing} onClick={() => setSheet("diaper")} />
        <BigButton
          on={!!sleepNow}
          icon={sleepNow ? <Sun size={24} strokeWidth={1.75} /> : <Moon size={24} strokeWidth={1.75} />}
          label={sleepNow ? "Despertó" : "Se durmió"}
          status={sleepNow ? napText("Duerme", "Acaba de dormirse", durationMs(sleepNow, now)) : lastSleep?.end ? napText("Despierto", "Acaba de despertar", now - lastSleep.end) : nothing}
          onClick={toggleSleep}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" aria-haspopup="dialog" onClick={() => setSheet("temp")} className={chip(false)}><Thermometer size={16} aria-hidden="true" /> Temperatura</button>
        <button type="button" aria-haspopup="dialog" onClick={() => setSheet("med")} className={chip(false)}><Pill size={16} aria-hidden="true" /> Medicina</button>
        {feeding !== "formula" && <button type="button" aria-haspopup="dialog" onClick={() => setSheet("pump")} className={chip(false)}><Droplets size={16} aria-hidden="true" /> Leche extraída</button>}
        <button type="button" aria-haspopup="dialog" onClick={() => setSheet("sleep")} className={chip(false)}><Moon size={16} aria-hidden="true" /> Sueño anterior</button>
      </div>

      {sheet === "feed" && <FeedSheet entries={entries} now={now} month={month} feeding={feeding} onClose={close} showToast={showToast} />}
      {sheet === "diaper" && <DiaperSheet ageDays={age.days} onClose={close} showToast={showToast} />}
      {sheet === "temp" && <TempSheet age={age} onClose={close} showToast={showToast} />}
      {sheet === "med" && <MedDoseSheet meds={meds} entries={entries} fresh={!linked || (synced && online)} now={now} onClose={close} showToast={showToast} onManage={() => { close(); onManageMeds(); }} />}
      {sheet === "pump" && <PumpSheet onClose={close} showToast={showToast} />}
      {sheet === "sleep" && <PastSleepSheet onClose={close} showToast={showToast} />}
    </div>
  );
}
