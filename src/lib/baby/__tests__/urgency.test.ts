import assert from "node:assert/strict";
import { test } from "node:test";
import { detectCareAlarm, subjectOf, temperatureIn } from "../babyUrgency";
import { breathingAdvice, dangerSignsFor, homeFor, levelByAge, signsFor, symptomById, SYMPTOMS, tempAdvice, triage, WHILE_GOING } from "../symptoms";
import { detectAlarm } from "../../urgency";

const at = (text: string, ageDays = 20, isMom = false, babyName?: string) => detectCareAlarm(text, { ageDays, isMom, babyName });
const ids = (r: ReturnType<typeof at>) => [...r.baby, ...r.mom].map((s) => s.id);

const URGENT: [string, string, number?][] = [
  ["el bebé tiene fiebre", "fiebre"],
  ["tiene 38.2 en la axila", "fiebre"],
  ["le marcó 37.8 en la axila", "fiebre"],
  ["no quiere mamar desde la mañana", "no-come"],
  ["no se despierta para comer", "dormido"],
  ["está muy flojito y casi no llora", "dormido"],
  ["respira muy rápido y se le hunden las costillas", "respira"],
  ["se puso morado de los labios", "color"],
  ["está amarillo hasta los pies", "amarillo"],
  ["se ve amarillo de la barriga y las piernas", "amarillo"],
  ["vomitó verde", "vomito"],
  ["hay sangre en el pañal", "sangre"],
  ["el ombligo huele mal y está rojo", "ombligo"],
  ["se me cayó de la cama", "golpe", 150],
  ["se tragó una pila de botón", "trago", 280],
  ["se atragantó con una uva y no respira", "atora", 300],
  ["convulsionó", "convulsion", 200],
  ["lleva 8 horas sin orinar", "seco", 120],
  ["le salieron ronchas y se le hincharon los labios", "alergia", 200],
  ["lo picó un alacrán", "picadura", 200],
  ["se quemó la mano con café", "quemadura", 250],
  ["tiene 40.2 de fiebre", "fiebre", 250],
  ["tiene la mollera hundida", "seco", 100],
  ["le di doble dosis de la medicina", "trago", 200],
  ["lo sacudí porque no paraba de llorar", "sacudido", 40],
  ["no quiere pecho ni biberón", "no-bebe", 200],
];

test("urgencias del bebé", () => {
  for (const [text, id, age] of URGENT) {
    const r = at(text, age);
    assert.ok(r.urgent && r.confidence === "high" && ids(r).includes(id), `${text} → ${JSON.stringify(ids(r))} ${r.confidence}`);
  }
});

const MOM: [string, string][] = [
  ["mi esposa empapa una toalla cada hora", "pp-sangrado"],
  ["me salió un coágulo enorme", "pp-sangrado"],
  ["mi pareja tiene fiebre", "pp-fiebre"],
  ["tengo un dolor de cabeza fuerte que no se quita", "pp-cabeza"],
  ["ella dice que el bebé estaría mejor sin ella y no quiere vivir", "pp-mental"],
  ["tengo miedo de hacerle daño al bebé", "pp-mental"],
  ["tengo ganas de sacudir al bebé", "pp-mental"],
  ["la herida de la cesárea tiene pus", "pp-flujo"],
  ["me duele la pantorrilla y está roja", "pp-pierna"],
  ["su presión está en 150/95", "pp-cabeza"],
];

test("urgencias de la mamá", () => {
  for (const [text, id] of MOM) {
    const r = at(text, 12);
    assert.ok(r.urgent && r.confidence === "high" && r.mom.some((s) => s.id === id), `${text} → ${JSON.stringify(ids(r))} ${r.confidence}`);
  }
});

test("la fiebre de una no se le cuelga al otro", () => {
  assert.deepEqual(at("mi esposa tiene fiebre").baby, []);
  assert.deepEqual(at("el bebé tiene fiebre").mom, []);
  assert.equal(subjectOf("Leo tiene fiebre", "Leo Martín"), "bebe");
});

test("no hay tarjeta por preguntas generales ni por negaciones", () => {
  for (const text of ["¿qué es la fiebre?", "no tiene fiebre", "¿cuándo debo ir a urgencias por fiebre?", "¿cómo saber si le cuesta respirar?"]) {
    const r = at(text);
    assert.ok(!(r.urgent && r.confidence === "high"), `${text} → ${JSON.stringify(ids(r))}`);
  }
});

test("lo cotidiano no dispara nada", () => {
  const calm = [
    "¿cuántas horas debe dormir?", "el popó es amarillo con grumos", "ya se le cayó el cordón", "¿qué juego le hago hoy?", "tiene 37.1 de temperatura",
    "no quiere comer la papilla de zanahoria", "¿cómo guardo la leche?", "hoy se rió por primera vez", "¿cuándo le salen los dientes?", "ya no se despierta de noche",
    "tiene los ojos azules", "¿cuánto pesa un bebé de 6 meses?", "no responde a su nombre", "mañana le tocan las vacunas",
  ];
  for (const text of calm) {
    const r = at(text, 200);
    assert.ok(!r.urgent && r.baby.length === 0, `${text} → ${JSON.stringify(ids(r))}`);
  }
});

test("llama hoy", () => {
  const cases: [string, string, number][] = [
    ["tiene fiebre desde ayer", "h-fiebre", 200],
    ["tiene 38.5 de temperatura", "h-fiebre", 120],
    ["el popó salió blanco", "h-blanco", 30],
    ["tiene diarrea", "h-diarrea", 200],
    ["dejó de balbucear", "h-regresion", 300],
    ["tiene tos", "h-tos", 40],
  ];
  for (const [text, id, age] of cases) {
    const r = at(text, age);
    assert.ok(!r.urgent && r.baby.some((s) => s.id === id), `${text} → ${JSON.stringify(ids(r))} ${r.urgent}`);
  }
});

test("temperatura en el texto", () => {
  assert.equal(temperatureIn("le tomé y marca 38,4"), 38.4);
  assert.equal(temperatureIn("38 grados"), 38);
  assert.equal(temperatureIn("nació a las 39 semanas"), null);
  assert.equal(temperatureIn("hace 38 grados afuera"), null);
  assert.equal(temperatureIn("tomó 40 ml"), null);
});

test("temperatura por edad: ante la duda, sube de nivel", () => {
  const lv = (days: number, t: number, site?: "axila" | "recto") => tempAdvice(days, t, site).level;
  assert.equal(lv(10, 38, "recto"), "red");
  assert.equal(lv(10, 37.6), "red");
  assert.equal(lv(10, 37.6, "recto"), "home");
  assert.equal(lv(10, 37.3), "today");
  assert.equal(lv(10, 35.8), "red");
  assert.equal(lv(10, 36.8), "home");
  assert.equal(lv(80, 38), "red");
  assert.equal(lv(80, 37.6), "today");
  assert.equal(lv(120, 38.3), "today");
  assert.equal(lv(120, 38.1), "home");
  assert.equal(lv(250, 39), "home");
  assert.equal(lv(250, 39.4), "today");
  assert.equal(lv(250, 40), "red");
});

test("respiraciones", () => {
  assert.equal(breathingAdvice(20, 58).level, "home");
  assert.equal(breathingAdvice(20, 60).level, "red");
  assert.equal(breathingAdvice(20, 28).level, "red");
  assert.equal(breathingAdvice(200, 50).level, "red");
  assert.equal(breathingAdvice(200, 28).level, "home");
});

test("lista de síntomas: el nivel más alto manda y solo cuentan las de su edad", () => {
  const f = symptomById("fiebre");
  assert.equal(triage(f, { month: 1, days: 40 }, new Set(["f-3m", "f-24h"]), false), "red");
  assert.equal(triage(f, { month: 5, days: 160 }, new Set(["f-3m"]), false), null);
  assert.equal(triage(f, { month: 5, days: 160 }, new Set(["f-24h"]), false), "today");
  assert.equal(triage(f, { month: 5, days: 160 }, new Set(), true), "home");
  assert.ok(signsFor(f, 0).red.some((s) => s.id === "f-3m"));
  assert.ok(dangerSignsFor(0).some((s) => s.id === "fiebre-rn") && !dangerSignsFor(5).some((s) => s.id === "fiebre-rn"));
  const all = SYMPTOMS.flatMap((s) => [...s.red, ...s.today].map((x) => x.id));
  assert.equal(all.length, new Set(all).size);
});

test("el detector del embarazo no cambió", () => {
  assert.equal(detectAlarm("no siento al bebé", 30).urgent, true);
  assert.equal(detectAlarm("tengo fiebre", 20).confidence, "high");
  assert.equal(detectAlarm("no tengo fiebre", 20).confidence, "low");
  assert.equal(detectAlarm("¿qué puedo comer?", 20).urgent, false);
});

test("lo que ya dice su edad no depende de que lo marquen", () => {
  const golpe = symptomById("golpe");
  assert.equal(triage(golpe, { month: 1, days: 40 }, new Set(), false), "red", "un golpe antes de los 3 meses");
  assert.equal(triage(golpe, { month: 1, days: 40 }, new Set(), true), "red", "ni con «ninguna de estas»");
  assert.equal(triage(golpe, { month: 6, days: 190 }, new Set(), true), "home");
  const tos = symptomById("tos");
  assert.equal(triage(tos, { month: 2, days: 70 }, new Set(), true), "today");
  assert.equal(triage(tos, { month: 2, days: 70 }, new Set(["t-respira"]), false), "red");
  const amarillo = symptomById("amarillo");
  assert.equal(levelByAge(amarillo, 0)?.level, "red");
  assert.equal(levelByAge(amarillo, 5)?.level, "today");
  assert.match(levelByAge(amarillo, 20)!.why, /2 semanas/);
});

test("fiebre antes de los 3 meses: nada de cuidados en casa", () => {
  const f = symptomById("fiebre");
  assert.match(homeFor(f, 1)[0], /ve a urgencias/);
  assert.match(homeFor(f, 4)[0], /Ropa ligera/);
  assert.ok(WHILE_GOING.length >= 4);
});

test("amarillo leve es para hoy; el primer día de vida, urgencia", () => {
  for (const t of ["tiene los ojitos amarillos", "está un poco amarillo en la cara", "sigue amarillo", "le dijeron ictericia"]) {
    const a = detectCareAlarm(t, { ageDays: 12, isMom: false });
    assert.equal(a.urgent, false, t);
    assert.equal(a.baby[0]?.id, "h-amarillo", t);
    assert.equal(detectCareAlarm(t, { ageDays: 0, isMom: false }).urgent, true, `${t} (primer día)`);
  }
  assert.equal(detectCareAlarm("el popó está amarillo", { ageDays: 12, isMom: false }).baby.length, 0);
});
