import assert from "node:assert/strict";
import { test } from "node:test";
import { ageLabel, babyAge, careAge, gestationAtBirth, monthsBetween, parseDay, plusMonths, dayKey, sanitizeBabyProfile, stageForAge } from "../age";
import { curveValue, growthNote, newbornWeightNote, percentileLabel, percentileOf, zScore, zWeightForLength } from "../growth";

const day = (s: string) => parseDay(s)!;
const near = (a: number | null, b: number, tol = 0.011) => assert.ok(a !== null && Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

test("meses de calendario, también a fin de mes", () => {
  assert.equal(dayKey(plusMonths(day("2027-01-31"), 1)), "2027-02-28");
  assert.deepEqual(monthsBetween(day("2027-01-31"), day("2027-02-28")), { months: 1, days: 0 });
  assert.deepEqual(monthsBetween(day("2027-04-02"), day("2027-08-01")), { months: 3, days: 30 });
});

test("edad y su texto", () => {
  const b = { birthDate: "2027-04-02" };
  const at = (d: string) => ageLabel(babyAge(b, day(d))!);
  assert.equal(at("2027-04-02"), "Nació hoy");
  assert.equal(at("2027-04-03"), "1 día");
  assert.equal(at("2027-04-18"), "2 semanas y 2 días");
  assert.equal(at("2027-06-02"), "2 meses");
  assert.equal(at("2028-04-02"), "1 año");
  assert.equal(babyAge(b, day("2027-04-01")), null);
});

test("etapas", () => {
  const st = (d: string) => stageForAge(babyAge({ birthDate: "2027-04-02" }, day(d))!).id;
  assert.equal(st("2027-04-08"), "rn");
  assert.equal(st("2027-04-09"), "s2");
  assert.equal(st("2027-05-02"), "m1");
  assert.equal(st("2027-10-02"), "m6");
  assert.equal(st("2028-03-02"), "m11");
  assert.equal(st("2028-04-02"), "m12");
  assert.equal(st("2029-04-02"), "m12");
});

test("prematuro: edad corregida para el cuidado, cronológica para lo demás", () => {
  const a = babyAge({ birthDate: "2027-02-05", gestationDays: 32 * 7 }, day("2027-06-05"))!;
  assert.equal(a.months, 4);
  assert.equal(a.preterm, true);
  assert.equal(careAge(a).months, 2);
  const early = babyAge({ birthDate: "2027-02-05", gestationDays: 32 * 7 }, day("2027-02-20"))!;
  assert.equal(careAge(early).days, 0);
  assert.equal(babyAge({ birthDate: "2027-02-05", gestationDays: 37 * 7 }, day("2027-06-05"))!.corrected, null);
  assert.equal(gestationAtBirth("2027-04-02", "2027-04-02"), 280);
  assert.equal(gestationAtBirth("2027-04-02", "2027-03-12"), 259);
});

test("ficha: descarta lo que no cuadra", () => {
  assert.equal(sanitizeBabyProfile({ birthDate: "2027-02-30" }), null);
  assert.deepEqual(sanitizeBabyProfile({ birthDate: "2027-04-02", birthWeightG: 32, name: "  Leo  ", sex: "x", birthTime: "25:00" }), { birthDate: "2027-04-02", name: "Leo" });
});

test("z de la OMS: medianas y ±DE de las tablas publicadas", () => {
  // Niño: 3.3 kg y 49.9 cm al nacer; 7.9 kg a los 6 meses (182 días); 9.6 kg y 75.7 cm al año (365 días).
  near(zScore("weight", "nino", 0, 3.3464), 0);
  near(zScore("length", "nino", 0, 49.8842), 0);
  near(zScore("weight", "nino", 182, 7.934), 0, 0.02);
  near(zScore("weight", "nino", 365, 9.646), 0, 0.02);
  near(zScore("length", "nina", 365, 74.0), 0, 0.03);
  near(zScore("weight", "nino", 0, 2.459), -2, 0.02);
  near(zScore("head", "nino", 0, 34.4618), 0);
  assert.equal(zScore("weight", "nino", 731, 12), null);
  assert.equal(zScore("weight", "nino", -3, 3), null);
  near(zWeightForLength("nino", 60, 5.98), 0, 0.05);
});

test("las curvas van en orden a cualquier edad", () => {
  for (const d of [0, 10, 33, 100, 200, 365, 700]) {
    const v = [-1.88079, -1.03643, 0, 1.03643, 1.88079].map((z) => curveValue("weight", "nina", d, z)!);
    assert.ok(v.every((x, i) => i === 0 || x > v[i - 1]));
  }
});

test("percentiles", () => {
  near(percentileOf(0), 50, 0.01);
  near(percentileOf(-1.88079), 3, 0.01);
  near(percentileOf(1.03643), 85, 0.01);
  assert.equal(percentileLabel(-0.25), "Percentil 40");
  assert.equal(percentileLabel(-3), "Por debajo del percentil 1");
});

test("peso del recién nacido", () => {
  const p = { birthDate: "2027-04-02", birthWeightG: 3400 };
  const at = (d: string, weightG: number) => newbornWeightNote(p, [{ id: "a", at: d, weightG }])?.level;
  assert.equal(at("2027-04-05", 3230), "ok"); // −5 %
  assert.equal(at("2027-04-05", 3120), "ask"); // −8 %
  assert.equal(at("2027-04-05", 3000), "today"); // −12 %
  assert.equal(at("2027-04-17", 3350), "today"); // 15 días sin recuperarlo
  assert.equal(at("2027-04-17", 3700), "ok");
  assert.equal(at("2027-06-02", 3000), undefined); // ya manda la curva
});

test("lectura de la curva", () => {
  assert.equal(growthNote("weight", { z: 0.2, days: 60 }).level, "ok");
  assert.equal(growthNote("weight", { z: -2.3, days: 60 }).level, "ask");
  assert.equal(growthNote("head", { z: 3.4, days: 60 }).level, "today");
  assert.equal(growthNote("weight", { z: -1.2, days: 90 }, { z: 0.4, days: 60 }).level, "ask");
  assert.equal(growthNote("weight", { z: -1.2, days: 64 }, { z: 0.4, days: 60 }).level, "ok");
});
