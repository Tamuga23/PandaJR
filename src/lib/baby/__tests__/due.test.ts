import assert from "node:assert/strict";
import { test } from "node:test";
import { babyAge, careAge } from "../age";
import { dueRows, presetFor, relativeDay } from "../due";
import { guideFor, PRETERM_GUIDE, STAGE_GUIDE } from "../stages";

const day = (s: string) => new Date(`${s}T12:00:00`);
const none = { vaccines: {}, checkups: {} };
const BIRTH = "2027-04-02";

test("a los 4 meses: vacunas y control tocan ahora", () => {
  const done = { vaccines: { bcg: 1, "penta-1": 1, "ipv-1": 1, "rota-1": 1, "neumo-1": 1 }, checkups: { "c-3d": 1, "c-2m": 1 } };
  const rows = dueRows(BIRTH, done, day("2027-08-14"));
  assert.deepEqual(rows.map((r) => r.kind).sort(), ["control", "vacuna"]);
  assert.ok(rows.every((r) => r.now && !r.booked));
  assert.match(rows.find((r) => r.kind === "vacuna")!.meta, /Pentavalente.*Ya le tocan/);
});

test("con cita en la agenda no se pide otra vez: dice el día y baja al final", () => {
  const today = day("2027-08-14");
  const preset = presetFor("v4", BIRTH, today)!;
  const rows = dueRows(BIRTH, none, today, { bookings: [{ title: preset.title.toUpperCase(), rawDate: "2027-08-20" }] });
  const v4 = rows.find((r) => r.id === "v4")!;
  assert.equal(v4.booked?.day, "2027-08-20");
  assert.equal(v4.meta, "Cita el 20 ago");
  assert.equal(rows.at(-1)!.id, "v4");
  // Una cita que ya pasó, o de otra cosa, no cuenta.
  assert.equal(dueRows(BIRTH, none, today, { bookings: [{ title: preset.title, rawDate: "2027-08-01" }] }).find((r) => r.id === "v4")!.booked, undefined);
  assert.equal(dueRows(BIRTH, none, today, { bookings: [{ title: "Dentista", rawDate: "2027-08-20" }, { title: null }] }).some((r) => r.booked), false);
});

test("en otro país no se dice qué vacuna toca", () => {
  const rows = dueRows(BIRTH, none, day("2027-08-14"), { vaccineSchedule: false });
  assert.equal(rows.some((r) => r.kind === "vacuna"), false);
  assert.ok(rows.some((r) => r.kind === "control"));
});

test("la fecha de la cita sugerida nunca es pasada", () => {
  assert.equal(presetFor("v4", BIRTH, day("2027-08-14"))!.rawDate, undefined);
  assert.equal(presetFor("v6", BIRTH, day("2027-08-14"))!.rawDate, "2027-10-02");
  assert.equal(presetFor("v0", BIRTH, day("2027-04-02")), null);
  assert.equal(relativeDay(day("2027-08-14"), day("2027-08-14")), "hoy");
  assert.equal(relativeDay(day("2027-08-15"), day("2027-08-14")), "en 1 día");
});

test("un prematuro antes de su fecha probable no recibe consejos del alta", () => {
  const age = babyAge({ birthDate: "2027-03-05", gestationDays: 238 }, day("2027-04-10"))!;
  assert.ok(age.corrected!.days < 0);
  assert.equal(guideFor(age, careAge(age)), PRETERM_GUIDE);
  const term = babyAge({ birthDate: BIRTH, gestationDays: 277 }, day("2027-04-05"))!;
  assert.equal(guideFor(term, careAge(term)), STAGE_GUIDE.rn);
  const later = babyAge({ birthDate: "2027-03-05", gestationDays: 238 }, day("2027-06-20"))!;
  assert.notEqual(guideFor(later, careAge(later)), PRETERM_GUIDE);
});
