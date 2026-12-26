import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITIES, activitiesFor, activityOfDay } from "../activities";
import { parseDay, STAGES } from "../age";
import { blocksFor, dayPlan, FEEDING_BANDS, feedingBandFor, formulaPerDay, SLEEP_BANDS, sleepBandFor, TOPICS } from "../guide";
import { CHECKUPS, checkupStatus, doseStatus, NI_VACCINES, vaccineGroups } from "../health";
import { dayTotals, expectedWet, formatSpan, lastDays, logAlerts, medStatus, running, sanitizeEntry, type LogEntry } from "../log";
import { dueMilestones, MILESTONES, milestoneGroupFor } from "../milestones";
import { FIRST_AID } from "../firstAid";
import { MOM_SIGNS } from "../postpartum";
import { SOURCES, type SourceId } from "../sources";
import { STAGE_GUIDE } from "../stages";
import { diaperDays, SUPPLIES, suppliesByGroup } from "../supplies";
import { SYMPTOMS } from "../symptoms";
import { BABY_TASKS, babyTasksFor } from "../tasks";

const day = (s: string) => parseDay(s)!;
const at = (s: string) => new Date(s).getTime();
const HOUR = 3_600_000;

test("un sueño que cruza la medianoche se reparte", () => {
  const e: LogEntry[] = [{ id: "a", kind: "sleep", at: at("2027-05-01T22:00"), end: at("2027-05-02T03:00") }];
  const now = at("2027-05-02T12:00");
  assert.equal(dayTotals(e, day("2027-05-01"), now).sleepMs, 2 * HOUR);
  assert.equal(dayTotals(e, day("2027-05-02"), now).sleepMs, 3 * HOUR);
  assert.equal(lastDays(e, now, 7).length, 7);
});

test("lo que sigue en marcha", () => {
  const e: LogEntry[] = [{ id: "a", kind: "sleep", at: 1_800_000_000_000, end: null }];
  assert.equal(running(e, "sleep")?.id, "a");
  assert.equal(running(e, "feed"), null);
  assert.equal(formatSpan(65 * 60_000), "1 h 05 min");
  assert.equal(formatSpan(180 * 60_000), "3 h");
});

test("pañales esperados", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 20].map(expectedWet), [1, 2, 3, 4, 6, 6]);
});

test("avisos: solo con costumbre de anotar", () => {
  const now = at("2027-05-10T12:00");
  const feeds = (hoursAgo: number[]): LogEntry[] => hoursAgo.map((h, i) => ({ id: `f${i}`, kind: "feed", method: "pecho", at: now - h * HOUR, end: now - h * HOUR + 600_000 }));
  assert.ok(logAlerts(feeds([5, 8, 11, 14]), 10, now).some((a) => a.id === "sin-toma"));
  assert.ok(!logAlerts(feeds([5]), 10, now).some((a) => a.id === "sin-toma"), "una sola anotación no dice nada");
  assert.ok(!logAlerts(feeds([2, 5, 8, 11]), 10, now).some((a) => a.id === "sin-toma"));
  assert.ok(!logAlerts(feeds([5, 8, 11, 14]), 60, now).some((a) => a.id === "sin-toma"));
  const diapers = (hoursAgo: number[]): LogEntry[] => hoursAgo.map((h, i) => ({ id: `d${i}`, kind: "diaper", wet: true, at: now - h * HOUR }));
  assert.ok(logAlerts(diapers([2, 8, 15, 30]), 10, now).some((a) => a.id === "pocos-panales"));
  assert.ok(!logAlerts(diapers([2, 5, 8, 11, 14, 18, 30]), 10, now).some((a) => a.id === "pocos-panales"));
  assert.ok(!logAlerts(diapers([2, 5]), 10, now).some((a) => a.id === "pocos-panales"), "acaban de empezar a anotar");
  assert.equal(logAlerts([{ id: "x", kind: "diaper", dirty: true, color: "blanco", at: now - HOUR }], 200, now)[0]?.level, "today");
  assert.equal(logAlerts([{ id: "x", kind: "diaper", dirty: true, color: "rojo", at: now - HOUR }], 200, now)[0]?.level, "red");
  assert.equal(logAlerts([{ id: "x", kind: "diaper", dirty: true, color: "meconio", at: now - HOUR }], 2, now).length, 0);
});

test("medicinas: avisa si todavía no toca", () => {
  const now = at("2027-05-10T12:00");
  const med = { id: "m1", name: "Lo que indicó", dose: "La del pediatra", everyH: 6 };
  const given = (h: number): LogEntry[] => [{ id: "g", kind: "med", medId: "m1", at: now - h * HOUR }];
  assert.equal(medStatus(med, given(3), now).tooSoon, true);
  assert.equal(medStatus(med, given(6), now).tooSoon, false);
  assert.equal(medStatus(med, [], now).last, null);
});

test("anotaciones remotas: se validan", () => {
  assert.equal(sanitizeEntry("a", { kind: "otra", at: 1_800_000_000_000 }), null);
  assert.equal(sanitizeEntry("a", { kind: "feed", at: "ayer" }), null);
  assert.deepEqual(sanitizeEntry("a", { kind: "feed", at: 1_800_000_000_000, method: "biberon", ml: 90, wet: false, x: 1 }), { id: "a", kind: "feed", at: 1_800_000_000_000, method: "biberon", ml: 90 });
});

test("vacunas del MINSA: las que tocan y cuándo", () => {
  const names = (m: number) => NI_VACCINES.filter((v) => v.month === m).map((v) => v.id);
  assert.deepEqual(names(0), ["bcg"]);
  assert.deepEqual(names(2), ["penta-1", "ipv-1", "rota-1", "neumo-1"]);
  assert.deepEqual(names(4), ["penta-2", "ipv-2", "rota-2", "neumo-2"]);
  assert.deepEqual(names(6), ["penta-3", "opv-1", "neumo-3"]);
  assert.deepEqual(names(12), ["srp-1"]);
  assert.deepEqual(names(18), ["srp-2", "dpt-r1", "opv-r1"]);
  assert.deepEqual(vaccineGroups().map((g) => g.month), [0, 2, 4, 6, 12]);
  const st = (d: string) => doseStatus("2027-04-02", 2, false, day(d));
  assert.equal(st("2027-05-10"), "later");
  assert.equal(st("2027-05-20"), "soon");
  assert.equal(st("2027-06-02"), "now");
  assert.equal(st("2027-07-02"), "now");
  assert.equal(st("2027-07-03"), "late");
});

test("controles del MINSA", () => {
  assert.deepEqual(CHECKUPS.filter((c) => c.by === "minsa").map((c) => c.id), ["c-3d", "c-2m", "c-4m", "c-6m", "c-8m", "c-10m", "c-12m"]);
  assert.equal(checkupStatus("2027-04-02", CHECKUPS[0], false, day("2027-04-05")), "now");
  assert.equal(checkupStatus("2027-04-02", CHECKUPS[0], false, day("2027-04-12")), "late");
});

test("hitos", () => {
  assert.equal(MILESTONES.reduce((n, g) => n + g.items.length, 0), 59);
  assert.equal(milestoneGroupFor(0).month, 2);
  assert.equal(milestoneGroupFor(7).month, 9);
  assert.deepEqual(dueMilestones(6).map((g) => g.month), [2, 4, 6]);
});

test("cada mes del primer año tiene guía, sueño, comida y juegos", () => {
  for (const s of STAGES) assert.ok(STAGE_GUIDE[s.id].now && STAGE_GUIDE[s.id].forDad && STAGE_GUIDE[s.id].forMom && STAGE_GUIDE[s.id].together && STAGE_GUIDE[s.id].watch);
  for (let m = 0; m <= 12; m++) {
    assert.ok(sleepBandFor(m).from <= m && m < sleepBandFor(m).to);
    assert.ok(feedingBandFor(m).from <= m && m < feedingBandFor(m).to);
    assert.ok(activitiesFor(m).length >= 5);
    for (const topic of TOPICS) assert.ok(blocksFor(topic, m).now.length > 0, `${topic.id} en el mes ${m}`);
  }
});

test("rutina de sueño: orden, y total dentro de lo que dice la OMS", () => {
  for (const b of SLEEP_BANDS) {
    const plan = dayPlan(b, 6 * 60 + 30);
    if (!plan) continue;
    const bed = plan[plan.length - 1].from;
    for (let i = 1; i < plan.length; i++) assert.ok(plan[i].from >= plan[i - 1].from, b.id);
    assert.ok(bed >= 18.5 * 60 && bed <= 20.5 * 60, `${b.id}: ${bed / 60}`);
    const naps = plan.filter((p) => p.kind === "siesta").reduce((n, p) => n + (p.to! - p.from), 0);
    const total = (naps + (24 * 60 - (bed - (6 * 60 + 30)))) / 60;
    assert.ok(total >= b.total[0] - 0.5 && total <= b.total[1] + 0.5, `${b.id}: ${total.toFixed(1)} h`);
  }
});

test("fórmula orientativa", () => {
  assert.equal(formulaPerDay(4200, 2), 630);
  assert.equal(formulaPerDay(7500, 5), 960);
  assert.equal(formulaPerDay(4200, 0), null);
  assert.equal(formulaPerDay(undefined, 3), null);
  assert.equal(FEEDING_BANDS.filter((b) => b.to <= 6).every((b) => !b.solids), true);
});

test("juego de hoy: igual en los dos teléfonos, y cambia", () => {
  const a = activityOfDay(5, "2027-09-10");
  assert.equal(a?.id, activityOfDay(5, "2027-09-10")?.id);
  assert.equal(a?.id, activityOfDay(5, "2027-09-10", { [a!.id]: "2027-09-10" })?.id, "marcarlo no lo cambia el mismo día");
  assert.notEqual(a?.id, activityOfDay(5, "2027-09-11")?.id);
  assert.notEqual(a?.id, activityOfDay(5, "2027-09-10", {}, 1)?.id);
});

test("ids únicos y fuentes que existen", () => {
  const unique = (ids: string[], what: string) => assert.equal(new Set(ids).size, ids.length, what);
  unique(ACTIVITIES.map((x) => x.id), "juegos");
  unique(SUPPLIES.map((x) => x.id), "insumos");
  unique(BABY_TASKS.map((x) => x.id), "tareas");
  unique(NI_VACCINES.map((x) => x.id), "vacunas");
  unique(TOPICS.flatMap((x) => x.blocks.map((b) => b.id)), "bloques");
  const used: SourceId[] = [...TOPICS.flatMap((x) => x.blocks.flatMap((b) => b.src)), ...SYMPTOMS.flatMap((x) => x.src), ...FIRST_AID.flatMap((x) => x.src), ...Object.values(STAGE_GUIDE).flatMap((x) => x.src)];
  for (const id of used) assert.ok(SOURCES[id], id);
});

test("la app no escribe dosis de medicinas ni promete de más", () => {
  const all = JSON.stringify([TOPICS, SYMPTOMS, FIRST_AID, STAGE_GUIDE, MOM_SIGNS, SUPPLIES, ACTIVITIES, BABY_TASKS, CHECKUPS]);
  assert.ok(!/\bmg\b|mg\/kg|miligram|paracetamol|acetamin|amoxic/i.test(all));
  assert.ok(!/avalad|validad|garantiza|aprobado por|recomendado por médicos/i.test(all));
  // «IU» de vitamina D: una sola mención, la cifra oficial del MINSA, y remite al pediatra para las gotas.
  assert.equal((all.match(/\bUI\b/g) ?? []).length, 1);
});

test("insumos y pañales", () => {
  assert.ok(suppliesByGroup(0).every((g) => g.items.every((i) => i.month === 0)));
  assert.equal(diaperDays(40, 8), 5);
  assert.equal(diaperDays(undefined, 8), null);
  assert.ok(babyTasksFor(3, () => false).length >= 4);
});
