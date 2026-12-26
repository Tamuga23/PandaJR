import assert from "node:assert/strict";
import { test } from "node:test";
import { babyAge, parseDay } from "../age";
import { babyChips, babySystemPrompt, babyWelcome, DOSE_NOTE, givesDose, maskName, sanitizeBabyChat, stripDoses } from "../prompt";

test("candado de dosis: quita lo que sea dosis y deja lo demás", () => {
  const bad = [
    "Dale 2.5 ml de paracetamol cada 6 horas.",
    "La dosis es de 15 mg/kg.",
    "Puedes darle 10 gotas de acetaminofén.",
    "El ibuprofeno se da cada 8 horas.",
    "Son 80 mg por toma.",
    "Una medicina cada seis horas.",
  ];
  for (const s of bad) assert.ok(givesDose(s), s);
  const fine = [
    "Ofrécele 60 a 90 ml de fórmula cada 3 horas.",
    "A su edad come cada 2 o 3 horas.",
    "Dale el pecho cada 2 horas y cuenta 6 pañales.",
    "El paracetamol baja la fiebre, pero la dosis la da el pediatra.",
    "Suero oral a cucharaditas, si el pediatra lo indica.",
    "Crema de óxido de zinc en cada cambio.",
    "Duerme de 14 a 17 horas.",
  ];
  for (const s of fine) assert.ok(!givesDose(s), s);
  const r = stripDoses("Es una fiebre leve.\n- Ropa ligera.\n- Dale 2.5 ml de paracetamol cada 6 horas. Repite la temperatura en 4 horas.\n- Ibuprofeno, 5 ml.\n\n### Cuándo llamar\n- Más de 24 horas.");
  assert.equal(r.removed, true);
  assert.ok(!/2\.5 ml|5 ml|cada 6/.test(r.text), r.text);
  assert.match(r.text, /Ropa ligera/);
  assert.match(r.text, /Repite la temperatura/);
  assert.equal(r.text.split(DOSE_NOTE).length, 2);
  assert.deepEqual(stripDoses("Come 90 ml cada 3 horas."), { text: "Come 90 ml cada 3 horas.", removed: false });
});

test("contexto del chat: validado, y sin nombre ni fecha de nacimiento", () => {
  assert.equal(sanitizeBabyChat({}), null);
  assert.equal(sanitizeBabyChat({ ageDays: "20" }), null);
  const c = sanitizeBabyChat({ ageDays: 20, sex: "nina", log: ["a", 3, "b"], name: "Ana", birthDate: "2027-04-02", x: 1 })!;
  assert.deepEqual(c.log, ["a", "b"]);
  assert.ok(!("name" in c) && !("birthDate" in c));
});

test("instrucciones: edad, candados y umbrales de este bebé", () => {
  const p = babySystemPrompt(sanitizeBabyChat({ ageDays: 20, feeding: "pecho", weight: "3.40 kg" })!, { role: "papa", userName: "", today: "2027-04-22", alarmNotice: "" });
  assert.match(p, /2 semanas y 6 días/);
  assert.match(p, /nunca escribas una dosis/);
  assert.match(p, /Sin agua, tés, jugos/);
  assert.match(p, /Pentavalente \(1\.ª de 3\): 2 meses/);
  assert.doesNotMatch(p, /undefined|NaN|\[object/);
  const pre = babySystemPrompt(sanitizeBabyChat({ ageDays: 120, correctedDays: 64, gestationDays: 224 })!, { role: "mama", userName: "", today: "2027-08-01", alarmNotice: "" });
  assert.match(pre, /Edad corregida: 2 meses/);
});

test("saludo y sugerencias a cualquier edad", () => {
  for (const d of ["2027-04-02", "2027-04-20", "2027-06-10", "2027-08-10", "2027-10-20", "2028-03-01", "2029-01-01"]) {
    const baby = { birthDate: "2027-04-02" };
    const age = babyAge(baby, parseDay(d)!)!;
    assert.equal(babyChips(age, false).length, 4);
    assert.doesNotMatch(babyWelcome(baby, age, true), /undefined| {2}/);
  }
});

test("el nombre del bebé no sale hacia el modelo", () => {
  assert.equal(maskName("Mateo tiene fiebre y mateo no come", "Mateo José"), "mi bebé tiene fiebre y mi bebé no come");
  assert.equal(maskName("Mateos no es él", "Mateo"), "Mateos no es él");
  assert.equal(maskName("Leo está raro. ¿Leo más sobre eso? leo mucho", "Leo"), "mi bebé está raro. ¿mi bebé más sobre eso? leo mucho");
  assert.equal(maskName("¿Íñigo come bien?", "Íñigo"), "¿mi bebé come bien?");
  assert.equal(maskName("no come", undefined), "no come");
});
