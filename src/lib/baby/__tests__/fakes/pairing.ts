// Servidor de mentira para las pruebas del registro compartido: hace lo que Firestore promete (escuchas con y sin
// red, cola en memoria, transacciones) sin red ni Firebase. El cargador de pruebas lo pone en lugar de pairing.ts.
export type BabyItems = Record<string, Record<string, unknown>>;
type Meta = { exists: boolean; fromCache: boolean };
type Listener = (items: BabyItems, meta: Meta) => void;

const docs = new Map<string, BabyItems>();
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
    for (const [k, set] of listeners) set.forEach((l) => l(structuredClone(docs.get(k) ?? {}), { exists: docs.has(k), fromCache: false }));
  },
  /** Cerrar la app: la cola en memoria de Firestore se pierde. */
  forgetQueue() {
    waiting = [];
    listeners.clear();
  },
  reset() {
    docs.clear();
    listeners.clear();
    waiting = [];
    server.online = true;
    server.reject = false;
    server.activity = [];
  },
};

function apply(key: string, id: string, value: Record<string, unknown> | null) {
  const items = { ...(docs.get(key) ?? {}) };
  if (value === null) delete items[id];
  else items[id] = structuredClone(value);
  docs.set(key, items);
  if (server.online) listeners.get(key)?.forEach((l) => l(structuredClone(items), { exists: true, fromCache: false }));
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
export const setBabyItem = (pid: string, doc: string, id: string, value: Record<string, unknown> | null) => whenOnline(() => apply(server.key(pid, doc), id, value));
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
    if (server.online) cb(structuredClone(docs.get(key) ?? {}), { exists: docs.has(key), fromCache: false });
    else cb({}, { exists: false, fromCache: true });
  });
  return () => set.delete(cb);
}
export const logActivity = (_pid: string, _who: unknown, _kind: string, text: string) => void server.activity.push(text);
