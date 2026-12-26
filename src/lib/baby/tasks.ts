// Lo que hay que hacer en el primer año, con dueño y ventana en días de vida. Son pocas a propósito: las vacunas,
// los controles y los hitos salen de sus propias listas. Los ids se guardan con lo que marcaron: no los cambies.
import type { SourceId } from "./sources";

export type BabyTask = {
  id: string;
  /** Días de vida en que se muestra: desde (incluido) y hasta (incluido). */
  from: number;
  to: number;
  who: "papa" | "mama" | "ambos";
  text: string;
  why: string;
  /** A dónde lleva el botón de la tarea. */
  open?: BabyLink;
  src?: SourceId;
};

export type BabyLink =
  | "b-registro" | "b-vacunas" | "b-controles" | "b-crecimiento" | "b-desarrollo" | "b-sueno" | "b-comer" | "b-higiene"
  | "b-insumos" | "b-auxilios" | "b-seguridad" | "b-ustedes" | "b-juegos" | "b-medicinas" | "b-llanto";

/** Herramientas del bebé en «Juntos» (ToolId de src/lib/tools.ts las incluye). */
export type BabyToolId = BabyLink | "b-resumen" | "b-sintomas" | "b-ano";
export const BABY_TOOL_IDS: readonly BabyToolId[] = [
  "b-registro", "b-vacunas", "b-controles", "b-crecimiento", "b-desarrollo", "b-sueno", "b-comer", "b-higiene", "b-insumos", "b-auxilios",
  "b-seguridad", "b-ustedes", "b-juegos", "b-medicinas", "b-llanto", "b-resumen", "b-sintomas", "b-ano",
];
export const isBabyTool = (id: string | null | undefined): id is BabyToolId => !!id && (BABY_TOOL_IDS as readonly string[]).includes(id);

const t = (id: string, from: number, to: number, who: BabyTask["who"], text: string, why: string, open?: BabyLink, src?: SourceId): BabyTask => ({ id, from, to, who, text, why, ...(open ? { open } : {}), ...(src ? { src } : {}) });

export const BABY_TASKS: readonly BabyTask[] = [
  t("alta-preguntas", 0, 3, "ambos", "Antes del alta, pregunten por la BCG, la vitamina K, el tamizaje y el ombligo", "Es el mejor momento: tienen al personal al lado.", "b-vacunas", "minsa-146"),
  t("constancia", 0, 7, "papa", "Pide la constancia de nacimiento y revisa que los nombres estén bien", "Corregirla después cuesta mucho más.", "b-ustedes", "ley-870"),
  t("primer-control", 0, 7, "papa", "Lleva al bebé a su primer control, entre el día 3 y el 7", "Comparan su peso con el del nacimiento y miran si está amarillo.", "b-controles", "minsa-144"),
  t("toma-vista", 1, 14, "mama", "Pide que alguien con experiencia vea una toma completa", "Un buen agarre evita las grietas y asegura que suba de peso.", "b-comer", "oms"),
  t("vitamina-d", 3, 30, "ambos", "Pregunten qué vitamina D darle y cuántas gotas de esa marca", "Se empieza en los primeros días y la leche materna casi no tiene.", "b-comer", "minsa-146"),
  t("paternidad", 0, 14, "papa", "Entrega en Recursos Humanos los papeles del permiso de paternidad", "Son 5 días con goce de sueldo. La ley pide matrimonio o unión de hecho ante notario.", "b-ustedes", "ley-870"),
  t("registro-civil", 7, 60, "ambos", "Inscríbanlo en el Registro Civil", "Es gratis. Sin partida no hay cédula, seguro ni pasaporte.", "b-ustedes", "ley-870"),
  t("cuna-segura", 0, 30, "papa", "Deja la cuna vacía: colchón firme, sábana ajustada y nada más", "Es lo que más baja el riesgo de muerte súbita, junto con dormir boca arriba.", "b-sueno", "aap-sueno"),
  t("auxilios", 0, 60, "ambos", "Practiquen con un muñeco qué hacer si se atraganta", "Leerlo una vez no basta: las manos tienen que saberlo.", "b-auxilios", "aha-2025"),
  t("control-ella", 7, 24, "mama", "Habla con tu médico en estas 3 semanas, aunque te sientas bien", "La presión alta y las infecciones pueden aparecer después del parto.", "b-ustedes", "acog"),
  t("animo-2s", 14, 45, "ambos", "Pregúntense cómo están de ánimo, en serio", "Si la tristeza pasa de 2 semanas, tiene tratamiento y no se quita aguantando.", "b-ustedes", "cdc-mama"),
  t("boca-abajo", 7, 120, "papa", "Boca abajo despierto, todos los días, desde minutos hasta media hora", "Fortalece el cuello y evita que se le aplane la cabeza.", "b-juegos", "oms-24h"),
  t("vac-2m", 50, 90, "papa", "Lleva al bebé a las vacunas de los 2 meses", "Es el primer grupo grande, y la del rotavirus tiene edad límite.", "b-vacunas", "minsa-vacunas"),
  t("control-12s", 40, 90, "mama", "Haz tu revisión completa antes de las 12 semanas", "Herida, presión, ánimo, anticoncepción y hierro.", "b-ustedes", "acog"),
  t("vac-4m", 110, 150, "papa", "Lleva al bebé a las vacunas de los 4 meses", "Segunda dosis: la protección se completa con la serie.", "b-vacunas", "minsa-vacunas"),
  t("piso", 120, 200, "papa", "Revisa la casa de rodillas: cables, monedas, pilas, bolsas", "En unas semanas se va a mover solo.", "b-seguridad", "aap"),
  t("equipo-comer", 140, 190, "ambos", "Consigan silla con correa, cuchara blanda y vaso sin tapa", "Empieza a comer a los 6 meses.", "b-insumos", "unicef-comer"),
  t("repasar-auxilios", 165, 215, "ambos", "Repasen el atragantamiento antes de la primera comida", "Es cuando más se necesita.", "b-auxilios", "aha-2025"),
  t("vac-6m", 175, 215, "papa", "Lleva al bebé a las vacunas de los 6 meses", "Tercera dosis. Pregunta también por la vitamina A y el hierro.", "b-vacunas", "minsa-vacunas"),
  t("barreras", 190, 270, "papa", "Pon barreras, traba los muebles y guarda con llave limpiadores y medicinas", "Está por gatear y por pararse agarrado.", "b-seguridad", "aap"),
  t("dentista", 300, 400, "ambos", "Agenden la primera visita al dentista", "Con el primer diente o, a más tardar, al año.", "b-higiene", "aap"),
  t("vac-12m", 350, 400, "papa", "Lleva al bebé a la vacuna de los 12 meses", "Sarampión, rubéola y paperas.", "b-vacunas", "minsa-vacunas"),
  t("hierro-12", 350, 400, "ambos", "Pregunten si conviene un examen por la anemia", "Es común al año y afecta su aprendizaje. Se corrige fácil.", "b-controles", "aap"),
];

/** Tareas de su edad: pendientes primero, las que vencen antes arriba. */
export function babyTasksFor(ageDays: number, done: (id: string) => boolean): BabyTask[] {
  return BABY_TASKS.filter((x) => ageDays >= x.from && ageDays <= x.to).sort((a, b) => Number(done(a.id)) - Number(done(b.id)) || a.to - b.to);
}
