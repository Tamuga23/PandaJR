// Servidor de mentira para las pruebas del registro compartido: hace lo que Firestore promete (escuchas con y sin
// red, cola en memoria, transacciones) sin red ni Firebase. El cargador de pruebas lo pone en lugar de pairing.ts.
export type BabyItems = Record<string, Record<string, unknown>>;
type Meta = { exists: boolean; fromCache: boolean };
type Listener = (items: BabyItems, meta: Meta) => void;

const docs = new Map<string, BabyItems>();
/** La caché en memoria de Firestore: lo que llegó del servidor más lo escrito en esta sesión. */
const memory = new Map<string, BabyItems>();
const listeners = new Map<string, Set<Listener>>();
let waiting: (() => void)[] = [];

export const server = {
  online: true,
  /** El servidor rechaza las escrituras (permisos). */
  reject: false,
  uid: "uid-papa" as string | null,
  activity: [] as string[],
  key: (pid: string, doc: string) => `${pid}/${doc}`,
  read: (pid: string, doc: string): BabyItems => structuredClone(docs.get(`${pid}/${doc}`) ?? {}),
  /** Escribe como si fuera el otro teléfono. */
  other(pid: string, doc: string, id: string, value: Record<string, unknown> | null) {
    apply(`${pid}/${doc}`, id, value);
  },
  setOnline(on: boolean) {
    server.online = on;
    if (!on) return;
    const go = waiting;
    waiting = [];
    go.forEach((f) => f());
    for (const k of listeners.keys()) deliver(k);
  },
  /** Cerrar la app: la cola en memoria de Firestore se pierde. */
  forgetQueue() {
    waiting = [];
    listeners.clear();
    memory.clear();
  },
  reset() {
    docs.clear();
    memory.clear();
    listeners.clear();
    waiting = [];
    server.online = true;
    server.reject = false;
    server.activity = [];
  },
};

const withItem = (items: BabyItems | undefined, id: string, value: Record<string, unknown> | null): BabyItems => {
  const next = { ...(items ?? {}) };
  if (value === null) delete next[id];
  else next[id] = structuredClone(value);
  return next;
};
function deliver(key: string) {
  const items = docs.get(key) ?? {};
  memory.set(key, structuredClone(items));
  listeners.get(key)?.forEach((l) => l(structuredClone(items), { exists: docs.has(key), fromCache: false }));
}
function apply(key: string, id: string, value: Record<string, unknown> | null) {
  docs.set(key, withItem(docs.get(key), id, value));
  if (server.online) deliver(key);
}
const whenOnline = (f: () => void) =>
  new Promise<void>((ok, fail) => {
    const run = () => {
      if (server.reject) return fail(Object.assign(new Error("denegado"), { code: "permission-denied" }));
      f();
      ok();
    };
    if (server.online) queueMicrotask(run);
    else waiting.push(run);
  });

export const currentUid = () => server.uid;
export function setBabyItem(pid: string, doc: string, id: string, value: Record<string, unknown> | null) {
  const key = server.key(pid, doc);
  // Como Firestore: la escritura se ve enseguida en la escucha, con lo poco que haya en memoria.
  memory.set(key, withItem(memory.get(key), id, value));
  const known = structuredClone(memory.get(key)!);
  queueMicrotask(() => listeners.get(key)?.forEach((l) => l(known, { exists: true, fromCache: true })));
  return whenOnline(() => apply(key, id, value)).catch((e) => {
    // Rechazada: Firestore quita la escritura de su memoria y avisa a la escucha.
    queueMicrotask(() => deliver(key));
    throw e;
  });
}
export async function replayBabyItem(pid: string, doc: string, id: string, value: Record<string, unknown> | null, u: number) {
  if (!server.online) throw Object.assign(new Error("sin red"), { code: "unavailable" });
  if (server.reject) throw Object.assign(new Error("denegado"), { code: "permission-denied" });
  const current = docs.get(server.key(pid, doc))?.[id];
  if (typeof current?.u === "number" && current.u > u) return;
  apply(server.key(pid, doc), id, value);
}
export async function mergeBabyDoc(pid: string, doc: string, incoming: BabyItems) {
  if (!server.online) throw Object.assign(new Error("sin red"), { code: "unavailable" });
  const current = docs.get(server.key(pid, doc)) ?? {};
  for (const [id, v] of Object.entries(incoming)) if (!current[id]) apply(server.key(pid, doc), id, v);
}
export function listenToBabyDoc(pid: string, doc: string, cb: Listener): () => void {
  const key = server.key(pid, doc);
  const set = listeners.get(key) ?? new Set();
  set.add(cb);
  listeners.set(key, set);
  queueMicrotask(() => {
    if (!set.has(cb)) return;
    if (server.online) deliver(key);
    else cb(structuredClone(memory.get(key) ?? {}), { exists: memory.has(key), fromCache: true });
  });
  return () => set.delete(cb);
}
export const logActivity = (_pid: string, _who: unknown, _kind: string, text: string) => void server.activity.push(text);
