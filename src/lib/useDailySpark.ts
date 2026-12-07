"use client";

/**
 * Estado local y compartido de «Pregunta para hoy» (shared_data/daily_spark).
 * - Sin vínculo: guarda respuestas por día ("aaaa-mm-dd") en localStorage.
 * - Con vínculo: escucha `listenToDailySpark` y escribe únicamente desde el toque (`answer` / `clear`)
 *   en la ranura propia `entries.{dateKey}.{myUid}`, sin pisar jamás la respuesta de la pareja.
 * - Al vincular un teléfono que ya respondió hoy en local, traspasa la respuesta de hoy una sola vez.
 */

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  currentUid,
  listenToDailySpark,
  logActivity,
  setDailySparkAnswer,
  type DailySparkAnswer,
  type DailySparkEntries,
  type MemberRole,
} from "@/lib/firebase/pairing";
import { linkedFromLocalKey, localToSharedFlag } from "@/lib/seeds";

export const LOCAL_SPARK_KEY = "pandajr_daily_spark_local";

export type LocalSparkEntry = {
  promptId: string;
  text: string;
  at: number;
};

type LocalSparkMap = Record<string, LocalSparkEntry>;
const EMPTY_LOCAL: LocalSparkMap = {};

let localCache: LocalSparkMap | null = null;
let localRaw: string | null = null;
const listeners = new Set<() => void>();

function sanitizeLocal(v: unknown): LocalSparkMap {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: LocalSparkMap = {};
  for (const [day, raw] of Object.entries(v as Record<string, unknown>)) {
    if (!day || day.length > 16 || !raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    const promptId = typeof item.promptId === "string" ? item.promptId.trim().slice(0, 60) : "";
    const text = typeof item.text === "string" ? item.text.trim().slice(0, 140) : "";
    const at = typeof item.at === "number" && Number.isFinite(item.at) ? item.at : 0;
    if (promptId && text) out[day] = { promptId, text, at };
  }
  return out;
}

export function readLocalSparks(): LocalSparkMap {
  let raw: string | null;
  try {
    raw = typeof window === "undefined" ? null : window.localStorage.getItem(LOCAL_SPARK_KEY);
  } catch {
    raw = localRaw;
  }
  if (localCache && raw === localRaw) return localCache;
  localRaw = raw;
  try {
    localCache = raw ? sanitizeLocal(JSON.parse(raw)) : {};
  } catch {
    localCache = {};
  }
  return localCache;
}

function writeLocalSparks(next: LocalSparkMap) {
  // Mantener como máximo los últimos 45 días en localStorage.
  const trimmed: LocalSparkMap = { ...next };
  const keys = Object.keys(trimmed).sort();
  while (keys.length > 45) {
    const oldest = keys.shift();
    if (oldest) delete trimmed[oldest];
  }
  const json = JSON.stringify(trimmed);
  let stored: string | null = json;
  try {
    window.localStorage.setItem(LOCAL_SPARK_KEY, json);
  } catch {
    try {
      stored = window.localStorage.getItem(LOCAL_SPARK_KEY);
    } catch {
      stored = localRaw;
    }
  }
  localCache = trimmed;
  localRaw = stored;
  listeners.forEach((l) => l());
}

function subscribeLocal(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_SPARK_KEY || e.key === null) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function setFlag(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    /* modo privado */
  }
}

export type DailySparkState = {
  loaded: boolean;
  linked: boolean;
  myAnswer: DailySparkAnswer | null;
  partnerAnswer: DailySparkAnswer | null;
  submit: (promptId: string, text: string) => void;
};

export function useDailySpark({
  pid,
  dateKey,
  myUid,
  name,
  role,
  onWriteError,
}: {
  pid?: string;
  dateKey: string;
  myUid: string | null;
  name?: string;
  role: MemberRole;
  onWriteError?: (retry: () => void) => void;
}): DailySparkState {
  const local = useSyncExternalStore(subscribeLocal, readLocalSparks, () => EMPTY_LOCAL);
  const [remote, setRemote] = useState<{ pid: string; entries: DailySparkEntries } | null>(null);
  const [optimistic, setOptimistic] = useState<{ key: string; value: DailySparkAnswer | null } | null>(null);

  useEffect(() => {
    if (!pid) return;
    let migrated = false;
    return listenToDailySpark(pid, (entries, meta) => {
      if (meta.fromCache && !meta.exists) return;
      setRemote({ pid, entries });
      if (migrated || meta.fromCache) return;
      migrated = true;

      const flag = localToSharedFlag("daily_spark", pid);
      if (readFlag(flag)) return;
      const uid = currentUid();
      const localMap = readLocalSparks();
      const pendingDays = Object.entries(localMap).filter(([day]) => !(uid && entries[day]?.[uid]));
      if (!readFlag(linkedFromLocalKey(pid)) || !uid || pendingDays.length === 0) {
        if (uid) setFlag(flag);
        return;
      }
      Promise.all(
        pendingDays.map(([day, entry]) =>
          setDailySparkAnswer(pid, day, { uid, name, role }, { promptId: entry.promptId, text: entry.text })
        )
      ).then(
        () => setFlag(flag),
        () => {
          /* se reintentará en la siguiente apertura */
        }
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid]);

  const linked = Boolean(pid);
  const loaded = !linked || (remote?.pid === pid && Boolean(myUid));
  const dayRemote = useMemo(
    () => (linked && remote && remote.pid === pid ? remote.entries[dateKey] ?? {} : {}),
    [linked, remote, pid, dateKey]
  );
  const optKey = `${pid ?? "local"}:${dateKey}`;

  const serverMine = linked && myUid ? dayRemote[myUid] ?? null : null;
  const localMineRaw = !linked ? local[dateKey] : undefined;
  const localMine: DailySparkAnswer | null = localMineRaw
    ? { promptId: localMineRaw.promptId, text: localMineRaw.text, name, role, at: new Date(localMineRaw.at) }
    : null;

  const myAnswer =
    optimistic && optimistic.key === optKey
      ? optimistic.value
      : linked
        ? serverMine
        : localMine;

  const partnerEntry =
    linked && myUid
      ? Object.entries(dayRemote).find(([uid]) => uid !== myUid)?.[1] ?? null
      : null;

  const submit = useCallback(
    (promptId: string, rawText: string) => {
      const text = rawText.trim().slice(0, 140);
      if (!text || !promptId) return;

      if (!pid) {
        writeLocalSparks({
          ...readLocalSparks(),
          [dateKey]: { promptId, text, at: Date.now() },
        });
        return;
      }

      const uid = myUid ?? currentUid();
      if (!uid) return;
      const hadPrevious = Boolean(dayRemote[uid]);
      const partnerAlreadyAnswered = Object.keys(dayRemote).some((u) => u !== uid);
      const nextVal: DailySparkAnswer = { promptId, text, name, role, at: new Date() };
      setOptimistic({ key: optKey, value: nextVal });

      const attempt = () => {
        setDailySparkAnswer(pid, dateKey, { uid, name, role }, { promptId, text }).then(
          () => {
            setOptimistic((curr) => (curr && curr.key === optKey && curr.value === nextVal ? null : curr));
            if (!hadPrevious) {
              logActivity(
                pid,
                { uid, name, role },
                "spark",
                partnerAlreadyAnswered
                  ? "respondió la pregunta de hoy: ya pueden ver las dos respuestas"
                  : "respondió la pregunta de hoy: responde tú para descubrir qué puso"
              );
            }
          },
          () => {
            setOptimistic((curr) => (curr && curr.key === optKey ? null : curr));
            onWriteError?.(attempt);
          }
        );
      };
      attempt();
    },
    [pid, dateKey, myUid, name, role, dayRemote, optKey, onWriteError]
  );

  return {
    loaded,
    linked,
    myAnswer,
    partnerAnswer: partnerEntry,
    submit,
  };
}
