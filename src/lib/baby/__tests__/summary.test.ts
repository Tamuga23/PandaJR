import assert from "node:assert/strict";
import { test } from "node:test";
import { babyAge, parseDay } from "../age";
import { buildSummary } from "../summary";
import { formatWeight, fromLbOz, parseNumber, toLbOz } from "../units";

test("libras y onzas", () => {
  assert.deepEqual(toLbOz(3250), { lb: 7, oz: 3 });
  assert.equal(fromLbOz(7, 3), 3260);
  assert.equal(formatWeight(3250), "3.25 kg (7 lb 3 oz)");
  assert.equal(parseNumber("3,25"), 3.25);
  assert.equal(parseNumber("siete"), null);
});

test("resumen: dice lo que hay y nombra lo que falta", () => {
  const baby = { birthDate: "2027-04-02", sex: "nino" as const, name: "Prueba", birthWeightG: 3300, gestationDays: 275 };
  const today = parseDay("2027-06-12")!;
  const age = babyAge(baby, today)!;
  const base = { baby, age, now: today.getTime(), entries: [], measurements: [], vaccines: {}, extraVaccines: [], scheduleApplies: true, marks: {}, meds: [], questions: "" };
  const empty = buildSummary(base);
  assert.match(empty, /^Prueba, 2 meses y 10 días/);
  assert.match(empty, /Sin medidas anotadas/);
  assert.match(empty, /Sin suficientes anotaciones/);
  assert.match(empty, /Sin anotar para su edad: BCG, al nacer; Pentavalente, 2 meses/);
  assert.doesNotMatch(empty, /undefined|NaN|Preguntas|Medicinas/);
  const full = buildSummary({
    ...base,
    measurements: [{ id: "a", at: "2027-06-02", weightG: 5600, lengthCm: 58.4 }],
    vaccines: { bcg: { at: "2027-04-03" } },
    marks: { "h2-4": { mark: "todavia" } },
    questions: "¿Le damos vitamina D?\n\n",
    meds: [{ id: "m", name: "Gotas", dose: "Las que indicó", everyH: 24 }],
    entries: [{ id: "t", kind: "temp", at: today.getTime() - 3_600_000, tempC: 37.9, site: "axila" }],
  });
  assert.match(full, /Peso: 5\.60 kg \(12 lb 6 oz\) el 2\/6\/2027, percentil \d+ \(OMS\)/);
  assert.match(full, /Puestas: BCG \(3\/4\/2027\)/);
  assert.match(full, /37\.9 °C/);
  assert.match(full, /Sonríe cuando le hablas/);
  assert.match(full, /Preguntas\n- ¿Le damos vitamina D\?/);
});
