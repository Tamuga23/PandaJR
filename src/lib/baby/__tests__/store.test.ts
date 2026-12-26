// El registro compartido: que nada anotado se pierda (sin señal, al cerrar la app, con los dos teléfonos a la vez).
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { server } from "./fakes/pairing";
import type * as StoreModule from "../store";

// --- Un teléfono mínimo: window y localStorage ---------------------------------------------------------
class Memory {
  [key: string]: unknown;
  getItem(k: string) { return Object.prototype.hasOwnProperty.call(this, k) ? String(this[k]) : null; }
  setItem(k: string, v: string) { this[k] = String(v); }
  removeItem(k: string) { delete this[k]; }
}
const phone = globalThis as unknown as { window: unknown; localStorage: Memory; addEventListener: unknown; removeEventListener: unknown };
phone.localStorage = new Memory();
phone.window = phone;
phone.addEventListener ??= () => {};
phone.removeEventListener ??= () => {};

const { usePandaStore } = await import("../../../store/usePandaStore");
let boots = 0;
/** Abre la app de nuevo: módulo recién cargado, el mismo almacenamiento del teléfono. */
const boot = async (): Promise<typeof StoreModule> => (await import(`../store.ts?arranque=${++boots}`)) as typeof StoreModule;
const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const PID = "embarazo-1";
const DOC = "baby_log_2027-04-22" as const;
const link = (pid: string) => usePandaStore.setState((s) => ({ profile: { ...s.profile, role: "papa", name: "Papá", pregnancyId: pid } }));

beforeEach(() => {
  server.reset();
  for (const k of Object.keys(phone.localStorage)) delete phone.localStorage[k];
  link(PID);
});

test("anotar con señal: llega al servidor firmado y no queda nada pendiente", async () => {
  const app = await boot();
  app.internals.openStream(PID, DOC);
  await settle();
  assert.equal(await app.putItem(DOC, "a", { kind: "diaper", wet: true, at: 1 }), true);
  const saved = server.read(PID, DOC).a;
  assert.equal(saved.wet, true);
  assert.equal(saved.byRole, "papa");
  assert.equal(saved.byName, "Papá");
  assert.equal(app.internals.pendingCount(PID), 0);
});

test("los dos anotan a la vez: quedan las dos anotaciones", async () => {
  const app = await boot();
  app.internals.openStream(PID, DOC);
  await settle();
  const mine = app.putItem(DOC, "mio", { kind: "feed", at: 1 });
  server.other(PID, DOC, "suyo", { kind: "feed", at: 2, u: 5 });
  await mine;
  await settle();
  assert.deepEqual(Object.keys(server.read(PID, DOC)).sort(), ["mio", "suyo"]);
  assert.deepEqual(Object.keys(app.internals.entryOf(PID, DOC).items).sort(), ["mio", "suyo"]);
});

test("sin señal y cerrando la app: se ve al volver y se manda solo cuando hay red", async () => {
  server.setOnline(false);
  const night = await boot();
  void night.putItem(DOC, "tres-am", { kind: "feed", at: 3 });
  await settle();
  assert.equal(night.internals.pendingCount(PID), 1);
  assert.deepEqual(server.read(PID, DOC), {});

  server.forgetQueue(); // cierra la app: Firestore olvida lo que tenía en cola
  const morning = await boot();
  assert.equal((morning.internals.entryOf(PID, DOC).items["tres-am"] as { at: number }).at, 3, "se ve aunque no haya red");
  morning.internals.openStream(PID, DOC);
  await settle();
  assert.equal(morning.internals.entryOf(PID, DOC).items["tres-am"]?.at, 3);

  server.setOnline(true);
  await settle();
  assert.equal(server.read(PID, DOC)["tres-am"]?.at, 3, "llegó al servidor");
  assert.equal(morning.internals.pendingCount(PID), 0);
});

test("sin señal, anotar algo no hace desaparecer lo que ya se veía", async () => {
  server.other(PID, DOC, "de-ella", { kind: "med", name: "Vitamina D", at: 1, u: 1 });
  const day = await boot();
  day.internals.openStream(PID, DOC);
  await settle();
  server.setOnline(false);
  server.forgetQueue(); // se cerró la app; de noche se abre sin señal
  const night = await boot();
  night.internals.openStream(PID, DOC);
  await settle();
  void night.putItem(DOC, "mia", { kind: "diaper", at: 2 });
  await settle();
  assert.deepEqual(Object.keys(night.internals.entryOf(PID, DOC).items).sort(), ["de-ella", "mia"]);
  assert.equal(night.internals.entryOf(PID, DOC).status, "cached");
  // Y otra vez, abriendo de nuevo: la copia del teléfono sigue completa.
  server.forgetQueue();
  const later = await boot();
  assert.deepEqual(Object.keys(later.internals.entryOf(PID, DOC).items).sort(), ["de-ella", "mia"]);
});

test("una copia vacía se distingue de no saber nada", async () => {
  const app = await boot();
  app.internals.openStream(PID, "baby_vaccines");
  await settle();
  server.setOnline(false);
  server.forgetQueue();
  const again = await boot();
  assert.equal(again.internals.entryOf(PID, "baby_vaccines").status, "cached");
  assert.equal(again.internals.entryOf(PID, "baby_growth").status, "loading");
});

test("lo pendiente no pisa algo más nuevo del otro teléfono", async () => {
  server.other(PID, "baby_meds", "vit-d", { name: "Vitamina D", dose: "vieja", u: 1 });
  server.setOnline(false);
  const app = await boot();
  void app.putItem("baby_meds", "vit-d", { name: "Vitamina D", dose: "la mía" });
  server.forgetQueue();
  server.other(PID, "baby_meds", "vit-d", { name: "Vitamina D", dose: "la más nueva", u: Date.now() + 60_000 });
  const again = await boot();
  again.internals.openStream(PID, "baby_meds");
  server.setOnline(true);
  await settle();
  assert.equal(server.read(PID, "baby_meds")["vit-d"].dose, "la más nueva");
  assert.equal(again.internals.entryOf(PID, "baby_meds").items["vit-d"].dose, "la más nueva");
  assert.equal(again.internals.pendingCount(PID), 0);
});

test("borrar sin señal también se manda después", async () => {
  server.other(PID, DOC, "x", { kind: "diaper", at: 1, u: 1 });
  const app = await boot();
  app.internals.openStream(PID, DOC);
  await settle();
  server.setOnline(false);
  void app.putItem(DOC, "x", null);
  server.forgetQueue();
  const again = await boot();
  assert.equal(again.internals.entryOf(PID, DOC).items.x, undefined);
  again.internals.openStream(PID, DOC);
  server.setOnline(true);
  await settle();
  assert.deepEqual(server.read(PID, DOC), {});
});

test("si el servidor lo rechaza, se deshace y se ofrece reintentar", async () => {
  const app = await boot();
  app.internals.openStream(PID, DOC);
  await settle();
  let retry: (() => void) | null = null;
  app.internals.onError((r) => { retry = r; });
  server.reject = true;
  assert.equal(await app.putItem(DOC, "a", { kind: "temp", tempC: 38.4, at: 1 }), false);
  await settle();
  assert.equal(app.internals.entryOf(PID, DOC).items.a, undefined, "no se muestra como guardado lo que no se guardó");
  assert.ok(retry);
  server.reject = false;
  (retry as () => void)();
  await settle();
  assert.equal(server.read(PID, DOC).a.tempC, 38.4);
});

test("sin red y sin copia: «no se sabe», nunca «no hay nada»", async () => {
  server.setOnline(false);
  const app = await boot();
  app.internals.openStream(PID, DOC);
  await settle();
  assert.equal(app.internals.entryOf(PID, DOC).status, "loading");
  server.setOnline(true);
  await settle();
  assert.equal(app.internals.entryOf(PID, DOC).status, "ready");
});

test("al vincularse, lo anotado solo en este teléfono se suma sin pisar lo compartido", async () => {
  link("");
  const alone = await boot();
  await alone.putItem("baby", "profile", { birthDate: "2027-04-02", name: "Mío" });
  await alone.putItem(DOC, "mia", { kind: "feed", at: 1 });
  server.other(PID, "baby", "profile", { birthDate: "2027-04-02", name: "Suyo", u: 9 });
  phone.localStorage.setItem(`pandajr_linked_from_local_${PID}`, "1");
  link(PID);
  const app = await boot();
  await app.internals.migrateLocal(PID);
  assert.equal(server.read(PID, "baby").profile.name, "Suyo", "la ficha que ya estaba manda");
  assert.equal(server.read(PID, DOC).mia.at, 1);
  // Una sola vez: lo que borren después no vuelve.
  server.other(PID, DOC, "mia", null);
  await app.internals.migrateLocal(PID);
  assert.equal(server.read(PID, DOC).mia, undefined);
});

test("corregir una anotación a otro día la mueve, sin duplicarla", async () => {
  const app = await boot();
  const at = new Date("2027-04-22T00:20:00").getTime();
  const id = await app.addLog({ kind: "feed", method: "pecho", at, end: at + 600_000 });
  assert.ok(id);
  const entry = { id, kind: "feed" as const, method: "pecho" as const, at, end: at + 600_000 };
  await app.updateLog(entry, { at: at - 3_600_000 });
  await settle();
  assert.deepEqual(server.read(PID, "baby_log_2027-04-22"), {});
  assert.equal(server.read(PID, "baby_log_2027-04-21")[id].at, at - 3_600_000);
  assert.equal(server.read(PID, "baby_log_2027-04-21")[id].byRole, "papa", "sigue firmada por quien la anotó");
});
