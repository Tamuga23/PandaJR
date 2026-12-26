// Indicadores del desarrollo de los CDC («Aprenda los signos. Reaccione pronto.»), a los 2, 4, 6, 9 y 12 meses:
// lo que la mayoría de los niños (75 % o más) ya hace a esa edad. No es una prueba ni una nota: sirve para saber
// qué mirar y cuándo hablarlo. Los ids se guardan con lo que marcó la familia: no los cambies.
import type { SourceId } from "./sources";

export type MilestoneArea = "social" | "lenguaje" | "pensar" | "mover";
export const AREA_LABEL: Record<MilestoneArea, string> = {
  social: "Con las personas",
  lenguaje: "Para comunicarse",
  pensar: "Para entender y jugar",
  mover: "Con su cuerpo",
};

export type Milestone = { id: string; area: MilestoneArea; text: string };
export type MilestoneGroup = { month: 2 | 4 | 6 | 9 | 12; label: string; items: readonly Milestone[] };

const g = (month: MilestoneGroup["month"], rows: readonly (readonly [MilestoneArea, string])[]): MilestoneGroup => ({
  month,
  label: month === 12 ? "1 año" : `${month} meses`,
  items: rows.map(([area, text], i) => ({ id: `h${month}-${i + 1}`, area, text })),
});

export const MILESTONES: readonly MilestoneGroup[] = [
  g(2, [
    ["social", "Se calma cuando le hablas o lo cargas"],
    ["social", "Te mira a la cara"],
    ["social", "Se alegra cuando te acercas"],
    ["social", "Sonríe cuando le hablas o le sonríes"],
    ["lenguaje", "Hace sonidos que no son llanto"],
    ["lenguaje", "Reacciona a los ruidos fuertes"],
    ["pensar", "Te sigue con la mirada cuando te mueves"],
    ["pensar", "Mira un juguete por varios segundos"],
    ["mover", "Levanta la cabeza cuando está boca abajo"],
    ["mover", "Mueve los dos brazos y las dos piernas"],
    ["mover", "Abre las manos por momentos"],
  ]),
  g(4, [
    ["social", "Sonríe por su cuenta para llamar tu atención"],
    ["social", "Suelta una risita cuando intentas hacerlo reír"],
    ["social", "Te mira, se mueve o hace sonidos para que le hagas caso"],
    ["lenguaje", "Hace sonidos de vocales, como «aaa» o «agú»"],
    ["lenguaje", "Te responde con sonidos cuando le hablas"],
    ["lenguaje", "Voltea la cabeza hacia tu voz"],
    ["pensar", "Abre la boca al ver el pecho o el biberón si tiene hambre"],
    ["pensar", "Se mira las manos con interés"],
    ["mover", "Sostiene firme la cabeza cuando lo cargas"],
    ["mover", "Agarra un juguete que le pones en la mano"],
    ["mover", "Mueve el brazo para golpear un juguete"],
    ["mover", "Se lleva las manos a la boca"],
    ["mover", "Se apoya en codos y antebrazos cuando está boca abajo"],
  ]),
  g(6, [
    ["social", "Reconoce a las personas de siempre"],
    ["social", "Le gusta mirarse en el espejo"],
    ["social", "Se ríe"],
    ["lenguaje", "Se turna contigo para hacer sonidos"],
    ["lenguaje", "Saca la lengua y sopla haciendo trompetillas"],
    ["lenguaje", "Da grititos"],
    ["pensar", "Se lleva cosas a la boca para conocerlas"],
    ["pensar", "Estira el brazo para agarrar lo que quiere"],
    ["pensar", "Cierra los labios cuando ya no quiere comer"],
    ["mover", "Rueda de boca abajo a boca arriba"],
    ["mover", "Se levanta con los brazos estirados cuando está boca abajo"],
    ["mover", "Se apoya en las manos cuando está sentado"],
  ]),
  g(9, [
    ["social", "Se pone tímido o se asusta con desconocidos"],
    ["social", "Muestra varias expresiones: alegre, triste, enojado, sorprendido"],
    ["social", "Voltea cuando lo llamas por su nombre"],
    ["social", "Reacciona cuando te vas: mira, te busca o llora"],
    ["social", "Sonríe o se ríe cuando juegan a taparse la cara"],
    ["lenguaje", "Hace sonidos con sílabas, como «mamama» o «bababa»"],
    ["lenguaje", "Levanta los brazos para que lo carguen"],
    ["pensar", "Busca las cosas que se le caen de la vista"],
    ["pensar", "Golpea un objeto contra otro"],
    ["mover", "Se sienta por sí mismo"],
    ["mover", "Se mantiene sentado sin apoyo"],
    ["mover", "Usa los dedos para acercarse la comida"],
    ["mover", "Pasa las cosas de una mano a la otra"],
  ]),
  g(12, [
    ["social", "Juega contigo, por ejemplo a las palmitas"],
    ["lenguaje", "Dice adiós con la mano"],
    ["lenguaje", "Te dice «mamá», «papá» u otro nombre especial"],
    ["lenguaje", "Entiende «no»: se detiene un momento cuando se lo dices"],
    ["pensar", "Mete algo en un recipiente, como un cubo en una taza"],
    ["pensar", "Busca lo que te vio esconder"],
    ["mover", "Se para agarrándose de algo"],
    ["mover", "Camina agarrado de los muebles"],
    ["mover", "Bebe de un vaso sin tapa mientras se lo sostienes"],
    ["mover", "Agarra cosas pequeñas con el pulgar y el índice"],
  ]),
];

export const MILESTONE_SRC: readonly SourceId[] = ["cdc-hitos"];

export type MilestoneMark = "si" | "todavia" | "no-se";

/** La lista que toca mirar: la próxima que aún no llega (o la última). */
export function milestoneGroupFor(month: number): MilestoneGroup {
  return MILESTONES.find((m) => month <= m.month) ?? MILESTONES[MILESTONES.length - 1];
}

/** Listas cuya edad ya se cumplió: lo que siga en «todavía no» se habla con el pediatra, sin esperar. */
export function dueMilestones(month: number): MilestoneGroup[] {
  return MILESTONES.filter((m) => month >= m.month);
}

export function findMilestone(id: string): { group: MilestoneGroup; item: Milestone } | null {
  for (const group of MILESTONES) {
    const item = group.items.find((i) => i.id === id);
    if (item) return { group, item };
  }
  return null;
}
