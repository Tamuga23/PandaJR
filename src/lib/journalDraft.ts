// Puente ligero en memoria para llevar una semilla de escritura desde la Guía («La Hoja del Día»)
// hasta Juntos › Diario sin tocar Firebase ni ensuciar la URL.

import { useSyncExternalStore } from "react";

export type JournalDraftRequest = {
  nonce: number;
  prompt: string;
  tag: string | null;
};

let currentDraft: JournalDraftRequest | null = null;
let nonceCounter = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Envía una idea o semilla al editor del Diario para que aparezca lista al abrirse. */
export function requestJournalDraft(prompt: string, tag: string | null = "Pensamiento"): void {
  nonceCounter += 1;
  currentDraft = { nonce: nonceCounter, prompt, tag };
  emit();
}

export function clearJournalDraft(nonce: number): void {
  if (currentDraft && currentDraft.nonce === nonce) {
    currentDraft = null;
    emit();
  }
}

export function useJournalDraft(): JournalDraftRequest | null {
  return useSyncExternalStore(subscribe, () => currentDraft, () => null);
}
