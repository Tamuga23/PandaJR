// Vacunas y controles del primer año. El esquema es el de Nicaragua (MINSA); para otro país la app no inventa
// uno: se anotan las que le pongan. Puro: sin React ni Firebase.
import { DAY_MS, dayKey, daysFrom, parseDay, plusDays, plusMonths } from "./age";
import type { SourceId } from "./sources";

// --- Vacunas ------------------------------------------------------------------------------------------

export type VaccineDose = {
  id: string;
  name: string;
  /** Contra qué protege, en palabras de todos los días. */
  against: string;
  /** Meses cumplidos en que toca (0 = al nacer). */
  month: number;
  dose?: string;
  route: "inyección" | "gotas en la boca";
  note?: string;
};

/**
 * Esquema del MINSA de Nicaragua, edición 2022: la última publicada en su sitio que encontramos (leída el 25 de
 * diciembre de 2026). El centro de salud manda: si su tarjeta dice otra cosa, vale la tarjeta.
 * Los 18 meses quedan escritos para la siguiente etapa y se muestran aparte.
 */
export const NI_VACCINES: readonly VaccineDose[] = [
  { id: "bcg", name: "BCG", against: "Formas graves de tuberculosis", month: 0, dose: "Dosis única", route: "inyección", note: "Se pone en el hospital. A las pocas semanas sale un granito que puede supurar y deja una cicatriz: es lo esperado. No lo aprietes ni le pongas nada." },
  { id: "penta-1", name: "Pentavalente", against: "Difteria, tos ferina, tétanos, hepatitis B y Haemophilus influenzae tipo b", month: 2, dose: "1.ª de 3", route: "inyección" },
  { id: "ipv-1", name: "Polio inyectada (IPV)", against: "Poliomielitis", month: 2, dose: "1.ª de 2", route: "inyección" },
  { id: "rota-1", name: "Rotavirus", against: "Diarrea grave por rotavirus", month: 2, dose: "1.ª de 2", route: "gotas en la boca", note: "Tiene edad límite para empezar: no la dejes para después." },
  { id: "neumo-1", name: "Neumococo", against: "Neumonía, meningitis y otras infecciones", month: 2, dose: "1.ª de 3", route: "inyección" },
  { id: "penta-2", name: "Pentavalente", against: "Difteria, tos ferina, tétanos, hepatitis B y Haemophilus influenzae tipo b", month: 4, dose: "2.ª de 3", route: "inyección" },
  { id: "ipv-2", name: "Polio inyectada (IPV)", against: "Poliomielitis", month: 4, dose: "2.ª de 2", route: "inyección" },
  { id: "rota-2", name: "Rotavirus", against: "Diarrea grave por rotavirus", month: 4, dose: "2.ª de 2", route: "gotas en la boca", note: "También tiene edad límite: si se atrasó, llévalo cuanto antes." },
  { id: "neumo-2", name: "Neumococo", against: "Neumonía, meningitis y otras infecciones", month: 4, dose: "2.ª de 3", route: "inyección" },
  { id: "penta-3", name: "Pentavalente", against: "Difteria, tos ferina, tétanos, hepatitis B y Haemophilus influenzae tipo b", month: 6, dose: "3.ª de 3", route: "inyección" },
  { id: "opv-1", name: "Polio oral (OPV)", against: "Poliomielitis", month: 6, dose: "Dosis de los 6 meses", route: "gotas en la boca" },
  { id: "neumo-3", name: "Neumococo", against: "Neumonía, meningitis y otras infecciones", month: 6, dose: "3.ª de 3", route: "inyección" },
  { id: "srp-1", name: "Triple viral (SRP o MMR)", against: "Sarampión, rubéola y paperas", month: 12, dose: "1.ª de 2", route: "inyección", note: "Puede dar fiebre o un sarpullido leve entre 1 y 2 semanas después." },
  { id: "srp-2", name: "Triple viral (SRP o MMR)", against: "Sarampión, rubéola y paperas", month: 18, dose: "2.ª de 2", route: "inyección" },
  { id: "dpt-r1", name: "DPT (refuerzo)", against: "Difteria, tos ferina y tétanos", month: 18, dose: "Refuerzo", route: "inyección" },
  { id: "opv-r1", name: "Polio oral (OPV)", against: "Poliomielitis", month: 18, dose: "Refuerzo", route: "gotas en la boca" },
];

export const VACCINE_SRC: readonly SourceId[] = ["minsa-vacunas"];

/** Fuera del esquema público: se consultan con el pediatra (algunas solo hay en clínicas privadas). */
export const EXTRA_VACCINES: readonly { id: string; name: string; when: string; why: string; src: SourceId }[] = [
  { id: "hepb-0", name: "Hepatitis B al nacer", when: "En las primeras 24 horas", why: "La OMS la recomienda a todo recién nacido. En el esquema del MINSA de 2022 no aparece aparte: la hepatitis B va en la pentavalente, desde los 2 meses. Pregunta en el hospital antes del parto.", src: "oms" },
  { id: "influenza", name: "Influenza (gripe)", when: "Desde los 6 meses, cada año", why: "El MINSA la pone de 6 a 23 meses solo si hay una enfermedad crónica. Los CDC la recomiendan a todos desde los 6 meses, con 2 dosis la primera vez.", src: "cdc" },
  { id: "hepa", name: "Hepatitis A", when: "Desde los 12 meses, 2 dosis", why: "No está en el esquema público.", src: "cdc" },
  { id: "varicela", name: "Varicela", when: "Entre los 12 y los 15 meses", why: "No está en el esquema público.", src: "cdc" },
  { id: "meningo", name: "Meningococo", when: "Según lo indique el pediatra", why: "Pregunta si conviene en su caso.", src: "aap" },
  { id: "vsr", name: "Protección contra el VSR", when: "Antes de su primera temporada del virus", why: "El virus respiratorio sincitial es la causa más común de bronquiolitis. Se protege con una vacuna a la mamá en el embarazo o con un anticuerpo al bebé, donde esté disponible.", src: "cdc" },
];

export const AFTER_VACCINE = {
  normal: [
    "Fiebre baja, sueño, menos hambre o estar molesto por 1 o 2 días.",
    "Dolor, rojez o una bolita dura donde fue la inyección. La bolita puede durar semanas.",
  ],
  help: [
    "Dale pecho o biberón durante o justo después: calma el dolor.",
    "Paño fresco sobre la pierna, no hielo directo.",
    "No le des nada para la fiebre «por si acaso». Si el pediatra indicó algo, usa la dosis que él escribió.",
  ],
  call: [
    "Tiene menos de 3 meses y 38 °C o más: a esa edad es urgencia, aunque lo acaben de vacunar.",
    "Ronchas en todo el cuerpo, hinchazón de cara o labios, o le cuesta respirar: emergencias ya.",
    "Llanto que no para por más de 3 horas, convulsión, o está muy flojo: urgencias.",
  ],
  src: ["aap-fiebre", "aap"] as const satisfies readonly SourceId[],
};

/** Cuándo toca una dosis según el nacimiento. Para vacunas cuenta la edad cronológica, también en prematuros. */
export function doseDate(birthDate: string, month: number): Date | null {
  const b = parseDay(birthDate);
  return b ? plusMonths(b, month) : null;
}

export type DoseStatus = "done" | "late" | "now" | "soon" | "later";

/** `now`: desde el día que toca y durante un mes. `late`: pasó ese mes. `soon`: faltan 2 semanas o menos. */
export function doseStatus(birthDate: string, month: number, done: boolean, today: Date): DoseStatus {
  if (done) return "done";
  const due = doseDate(birthDate, month);
  if (!due) return "later";
  const left = daysFrom(today, due);
  if (left <= 0) return daysFrom(plusDays(due, month === 0 ? 28 : 30), today) > 0 ? "late" : "now";
  return left <= 14 ? "soon" : "later";
}

export type VaccineGroup = { month: number; label: string; doses: readonly VaccineDose[] };

export function vaccineGroups(maxMonth = 12): VaccineGroup[] {
  const months = [...new Set(NI_VACCINES.map((v) => v.month))].filter((m) => m <= maxMonth);
  return months.map((month) => ({ month, label: monthLabel(month), doses: NI_VACCINES.filter((v) => v.month === month) }));
}

export function monthLabel(month: number): string {
  if (month === 0) return "Al nacer";
  if (month === 12) return "12 meses (1 año)";
  return `${month} ${month === 1 ? "mes" : "meses"}`;
}

// --- Controles ----------------------------------------------------------------------------------------

export type Checkup = {
  id: string;
  label: string;
  /** Días de vida (primer control) o meses cumplidos. */
  fromDay?: number;
  toDay?: number;
  month?: number;
  /** minsa: Normativa 144. aap: los suma un pediatra particular (calendario de la AAP). */
  by: "minsa" | "aap";
  does: string[];
  ask: string[];
};

const ALWAYS = ["Peso, longitud y tamaño de la cabeza, anotados en las curvas de la OMS", "Examen de pies a cabeza y revisión del desarrollo", "Vacunas que toquen"];

export const CHECKUPS: readonly Checkup[] = [
  {
    id: "c-3d", label: "Primer control", fromDay: 3, toDay: 7, by: "minsa",
    does: ["Peso comparado con el del nacimiento", "Color de la piel (ictericia), ombligo, corazón y caderas", "Cómo está comiendo"],
    ask: ["¿Recuperó peso o cuánto ha bajado?", "¿Le hicieron el tamizaje del talón y el de audición? ¿Dónde veo los resultados?", "¿Le damos vitamina D? ¿Cuántas gotas de esta marca?", "¿Cómo limpiamos el ombligo?"],
  },
  {
    id: "c-1m", label: "1 mes", month: 1, by: "aap",
    does: ALWAYS.slice(0, 2),
    ask: ["¿Va subiendo de peso como debe?", "¿El llanto de la tarde es normal?", "¿Cuánto debería dormir y comer ahora?"],
  },
  {
    id: "c-2m", label: "2 meses", month: 2, by: "minsa",
    does: ALWAYS,
    ask: ["¿Qué vacunas le tocan hoy y qué puede sentir después?", "Si le da fiebre, ¿qué le damos y cuánto?", "¿Cómo ve sus caderas, sus ojos y su cabeza?"],
  },
  {
    id: "c-4m", label: "4 meses", month: 4, by: "minsa",
    does: ALWAYS,
    ask: ["¿Necesita hierro?", "¿Cómo sabremos que está listo para comer?", "Se despierta más de noche: ¿qué hacemos?"],
  },
  {
    id: "c-6m", label: "6 meses", month: 6, by: "minsa",
    does: [...ALWAYS, "Vitamina A y hierro, que el MINSA indica desde esta edad"],
    ask: ["¿Con qué empezamos a darle de comer?", "¿Cómo le damos huevo, maní y pescado la primera vez?", "¿Le toca vitamina A y hierro? ¿Qué dosis?"],
  },
  {
    id: "c-8m", label: "8 meses", month: 8, by: "minsa",
    does: ALWAYS.slice(0, 2),
    ask: ["¿Come lo suficiente para su edad?", "¿Va bien en sentarse y moverse?", "¿Cómo cuidamos sus primeros dientes?"],
  },
  {
    id: "c-9m", label: "9 meses", month: 9, by: "aap",
    does: ["Prueba de desarrollo con un cuestionario", ...ALWAYS.slice(0, 2)],
    ask: ["¿Le hace una evaluación del desarrollo?", "¿Hay que revisar si tiene anemia?"],
  },
  {
    id: "c-10m", label: "10 meses", month: 10, by: "minsa",
    does: ALWAYS.slice(0, 2),
    ask: ["¿Su peso va con su tamaño?", "¿Qué hacemos con el biberón y el chupón?"],
  },
  {
    id: "c-12m", label: "12 meses", month: 12, by: "minsa",
    does: [...ALWAYS, "Antiparasitario, que el MINSA indica desde el año"],
    ask: ["¿Qué vacunas le tocan al año?", "¿Cuánta leche de vaca puede tomar?", "¿Conviene un examen de sangre por la anemia?", "¿Cuándo lo llevamos al dentista?"],
  },
];

export const CHECKUP_SRC: readonly SourceId[] = ["minsa-144", "aap"];
export const CHECKUP_BRING: readonly string[] = [
  "Tarjeta de vacunas y de control",
  "Dos pañales, muda de ropa y una toma lista",
  "Lo que anotaron: tomas, pañales, sueño y temperaturas (el resumen lo junta)",
  "Las medicinas o gotas que toma, con su frasco",
  "Sus preguntas",
];

export type CheckupWindow = { from: Date; to: Date };

export function checkupWindow(birthDate: string, c: Checkup): CheckupWindow | null {
  const b = parseDay(birthDate);
  if (!b) return null;
  if (c.month === undefined) return { from: plusDays(b, c.fromDay ?? 0), to: plusDays(b, c.toDay ?? 7) };
  return { from: plusMonths(b, c.month), to: plusDays(plusMonths(b, c.month), 14) };
}

export function checkupStatus(birthDate: string, c: Checkup, done: boolean, today: Date): DoseStatus {
  if (done) return "done";
  const w = checkupWindow(birthDate, c);
  if (!w) return "later";
  const left = daysFrom(today, w.from);
  if (left <= 0) return daysFrom(w.to, today) > 0 ? "late" : "now";
  return left <= 14 ? "soon" : "later";
}

/** Meses de diferencia (con signo) entre hoy y una fecha, para «en 3 semanas», «hace 5 días». */
export function daysTo(date: Date, today: Date): number {
  return Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / DAY_MS);
}

export const toDay = dayKey;
