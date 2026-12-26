// Insumos del primer año: qué, cuánto, para qué y desde cuándo. Tres niveles honestos: hace falta, ayuda, y lo que
// no conviene comprar. Los ids se guardan con lo que marcó la familia: no los cambies.
import type { SourceId } from "./sources";

export type SupplyGroupId = "dormir" | "panal" | "ropa" | "comer" | "salud" | "salir" | "mama" | "seis" | "casa";
export type SupplyNeed = "must" | "nice";

export type Supply = {
  id: string;
  group: SupplyGroupId;
  label: string;
  qty: string;
  why: string;
  need: SupplyNeed;
  /** Mes desde el que hace falta (0 = tenerlo antes del parto). */
  month: number;
  /** Mes desde el que ya no: con el bebé más grande no se ofrece (salvo que ya lo tengan marcado). */
  until?: number;
};

/** Lo que deja de hacer falta con las semanas. */
const UNTIL: Record<string, number> = { "panales-rn": 1, "panales-1": 5, gasas: 2, "toallas-pp": 3, "ropa-int": 3, botella: 3, frio: 2, cuna: 13, mantas: 13 };

export const SUPPLY_GROUPS: readonly { id: SupplyGroupId; label: string }[] = [
  { id: "dormir", label: "Dormir" },
  { id: "panal", label: "Pañales y baño" },
  { id: "ropa", label: "Ropa" },
  { id: "comer", label: "Pecho y biberón" },
  { id: "salud", label: "Botiquín" },
  { id: "salir", label: "Salir de casa" },
  { id: "mama", label: "Para ella, después del parto" },
  { id: "casa", label: "Casa segura" },
  { id: "seis", label: "Empezar a comer" },
];

const s = (group: SupplyGroupId, month: number, need: SupplyNeed, rows: readonly (readonly [string, string, string, string])[]): Supply[] =>
  rows.map(([id, label, qty, why]) => ({ id, group, label, qty, why, need, month, ...(UNTIL[id] ? { until: UNTIL[id] } : {}) }));

export const SUPPLIES: readonly Supply[] = [
  ...s("dormir", 0, "must", [
    ["cuna", "Cuna o moisés firme y plano", "1", "Con el colchón a la medida: que no quepan dos dedos entre el colchón y el borde."],
    ["sabanas", "Sábanas ajustables", "3", "Una puesta, una lavándose y una para la madrugada."],
    ["mosquitero", "Mosquitero para la cuna", "1", "Antes de los 2 meses no se puede usar repelente, y el mosquito del dengue pica de día."],
    ["protector", "Protector de colchón impermeable", "2", "Delgado y ajustado, debajo de la sábana."],
  ]),
  ...s("dormir", 0, "nice", [
    ["abanico", "Abanico o aire", "1", "Que mueva el aire del cuarto sin darle directo."],
    ["luz", "Luz tenue", "1", "Para las tomas y los cambios de la madrugada."],
    ["saco", "Saco de dormir delgado", "2", "Reemplaza la cobija si el cuarto es fresco."],
  ]),
  ...s("panal", 0, "must", [
    ["panales-rn", "Pañales de recién nacido", "1 o 2 paquetes", "Usará de 8 a 12 al día, pero la talla le queda pocas semanas: no acumules."],
    ["panales-1", "Pañales talla 1", "2 paquetes", "Si nace de más de 4 kilos, puede ir directo a esta."],
    ["toallitas", "Toallitas sin perfume o algodón", "4 paquetes", "Las primeras semanas, algodón con agua tibia es lo más suave."],
    ["crema", "Crema con óxido de zinc", "1", "Para la rozadura."],
    ["tina", "Tina de baño", "1", "Con base que no resbale."],
    ["jabon", "Jabón suave sin perfume", "1", "Sirve para cuerpo y pelo."],
    ["toallas", "Toallas suaves", "3", "Con capucha si puedes."],
    ["cambiador", "Cambiador portátil impermeable", "1", "Sirve en la casa y en la calle. En el piso no se cae."],
  ]),
  ...s("panal", 0, "nice", [
    ["basurero", "Basurero con tapa", "1", "Con bolsa. Sácalo a diario."],
    ["panales-tela", "Pañales de tela", "6 a 10", "Para sacar aire, limpiar y poner debajo. Los vas a usar para todo."],
  ]),
  ...s("ropa", 0, "must", [
    ["bodies", "Camisetas o bodies de algodón", "6 a 8", "Con broches al frente o de sobre: los primeros días no querrás pasarlos por la cabeza."],
    ["pijamas", "Pijamas o mamelucos delgados", "5", "De algodón, sin cordones ni botones sueltos."],
    ["mantas", "Mantas delgadas de algodón", "4", "Para envolver, limpiar y poner en el piso. No tapes el coche con ellas: adentro se vuelve un horno."],
    ["gorro", "Gorro de algodón", "2", "Para las primeras horas y para salir. Dentro de casa y dormido, no."],
    ["calcetines", "Calcetines", "4 pares", "Zapatos no necesita hasta que camine afuera."],
  ]),
  ...s("comer", 0, "must", [
    ["almohada-lact", "Almohada para apoyar los brazos", "1", "Una de la casa sirve. Nunca para que él duerma."],
    ["biberones", "Biberones", "2 si toma pecho, 6 si toma fórmula", "Con tetina de flujo lento."],
    ["cepillo-bib", "Cepillo para biberones", "1", "Solo para eso."],
  ]),
  ...s("comer", 0, "nice", [
    ["extractor", "Extractor de leche", "1", "Si vuelve al trabajo o si tú vas a dar un biberón de noche. Manual o eléctrico."],
    ["bolsas-leche", "Bolsas para guardar leche", "1 caja", "Con espacio para fecha y hora."],
    ["discos", "Discos absorbentes", "1 caja", "Se cambian en cuanto se mojan."],
    ["lanolina", "Crema de lanolina", "1", "Para grietas. No hay que quitarla antes de dar pecho."],
    ["chupon", "Chupón de una sola pieza", "2", "De la talla de su edad, sin cordón."],
  ]),
  ...s("salud", 0, "must", [
    ["termometro", "Termómetro digital", "1", "De punta flexible. De mercurio, no. El de oído no sirve antes de los 6 meses."],
    ["suero-nasal", "Suero fisiológico en gotas", "1 caja", "Para la nariz tapada."],
    ["aspirador", "Aspirador nasal", "1", "De pera o de manguerita. Lávalo después de cada uso."],
    ["lima", "Lima o cortaúñas de bebé", "1", "Nace con las uñas largas."],
    ["gasas", "Gasas estériles", "1 caja", "Para el ombligo y cualquier herida."],
    ["vit-d", "Vitamina D en gotas", "1", "La marca y las gotas, las que indique el pediatra."],
  ]),
  ...s("salud", 0, "nice", [
    ["suero-oral", "Suero oral en sobres", "4 sobres", "Para diarrea o vómito, si el pediatra lo indica. Fíjate en la fecha de vencimiento."],
    ["jeringa", "Jeringa dosificadora", "2", "Las cucharas de cocina miden mal."],
  ]),
  ...s("salud", 2, "nice", [["repelente", "Repelente con DEET (10 a 30 %) o picaridina", "1", "Desde los 2 meses, no antes."]]),
  ...s("salud", 6, "nice", [
    ["protector-solar", "Protector solar mineral, SPF 30 o más", "1", "Desde los 6 meses. Antes: sombra y ropa."],
    ["cepillo-dientes", "Cepillo de dientes blando y pasta con flúor", "1", "Desde el primer diente, un grano de arroz de pasta."],
  ]),
  ...s("salir", 0, "must", [
    ["silla-carro", "Silla para el carro, mirando hacia atrás", "1", "Sin ella no sale del hospital. Usada, solo si sabes que no estuvo en un choque y no ha vencido."],
    ["panalera", "Bolso con lo del bebé", "1", "Pañales, muda, bolsa plástica, manta y agua para ustedes."],
  ]),
  ...s("salir", 0, "nice", [
    ["coche", "Coche que se recline plano", "1", "Los primeros meses no puede ir sentado."],
    ["portabebe", "Portabebés o fular", "1", "Cara visible, vía de aire libre, barbilla lejos del pecho y rodillas más altas que la cadera."],
  ]),
  ...s("mama", 0, "must", [
    ["toallas-pp", "Toallas grandes posparto", "3 paquetes", "Tampones y copa, no hasta que el médico lo diga."],
    ["ropa-int", "Ropa interior alta y floja", "6", "Que no roce la herida si hay cesárea."],
    ["bra", "Brasier de lactancia", "3", "Sin varilla. Cómprenlo al final del embarazo."],
    ["botella", "Botella para echarse agua", "1", "Agua tibia al orinar arde menos que el papel."],
  ]),
  ...s("mama", 0, "nice", [
    ["frio", "Compresas frías", "2", "Envueltas en tela, 10 minutos."],
    ["termo", "Termo grande", "1", "Lleno y a su lado en cada toma."],
  ]),
  ...s("casa", 6, "must", [
    ["barreras", "Barreras para escaleras", "Una arriba y una abajo", "La de arriba, atornillada."],
    ["anclajes", "Anclajes para muebles y televisor", "Uno por mueble", "Antes de que se pare agarrado."],
    ["seguros", "Seguros para gavetas y puertas", "Los que hagan falta", "Limpiadores, medicinas y cuchillos."],
    ["tapas", "Tapas para enchufes", "Todas las bajas", "Que no pueda quitarlas."],
  ]),
  ...s("casa", 5, "nice", [["piso", "Alfombra de piso lavable", "1", "Para rodar y gatear."]]),
  ...s("seis", 6, "must", [
    ["silla-comer", "Silla de comer con correa", "1", "Espalda recta y pies apoyados. Las que se cuelgan de la mesa, no."],
    ["cucharas", "Cucharas blandas", "3", "Pequeñas y poco hondas."],
    ["vaso", "Vaso pequeño sin tapa", "2", "Mejor que el de boquilla."],
    ["baberos", "Baberos", "6", "Quítaselo para dormir."],
  ]),
];

/** Lo que se vende para bebés y conviene no comprar. */
export const DONT_BUY: readonly { label: string; why: string }[] = [
  { label: "Andadera con ruedas", why: "Causa caídas graves y no enseña a caminar." },
  { label: "Protectores de cuna, nidos, almohadas y cuñas", why: "Aumentan el riesgo de asfixia mientras duerme." },
  { label: "Mecedoras o sillas inclinadas para dormir", why: "La cabeza cae hacia adelante y cierra el paso del aire." },
  { label: "Collar de ámbar o cualquier collar", why: "Estrangula o atraganta. No calma las encías." },
  { label: "Gel para las encías con benzocaína", why: "Puede impedir que la sangre lleve oxígeno." },
  { label: "Talco", why: "Lo respira y le daña los pulmones." },
  { label: "Termómetro de mercurio", why: "Si se quiebra, es tóxico." },
  { label: "Monitores que prometen evitar la muerte súbita", why: "No la evitan. Lo que protege es dormir boca arriba en una cuna vacía." },
];

export const SUPPLY_SRC: readonly SourceId[] = ["aap", "aap-sueno", "cdc-dengue", "minsa-146"];

/** ¿Hace falta a esta edad? `month`: mes de vida (0 antes de nacer). */
export const neededAt = (s: Supply, month: number) => s.month <= month && (s.until === undefined || month < s.until);

/** Grupos con sus insumos, los que hacen falta primero. Lo que ya no sirve a su edad no sale, salvo que lo tengan. */
export function suppliesByGroup(upToMonth = 12, month = 0, have: ReadonlySet<string> = new Set()): { id: SupplyGroupId; label: string; items: Supply[] }[] {
  return SUPPLY_GROUPS.map((g) => ({
    ...g,
    items: SUPPLIES.filter((x) => x.group === g.id && x.month <= upToMonth && (x.until === undefined || month < x.until || have.has(x.id))).sort((a, b) => a.month - b.month || (a.need === b.need ? 0 : a.need === "must" ? -1 : 1)),
  })).filter((g) => g.items.length > 0);
}

/** Pañales al día según la edad, si todavía no hay suficientes anotados para usar los de ustedes. */
export function diapersPerDay(month: number): number {
  if (month < 1) return 10;
  if (month < 6) return 8;
  return 6;
}

/** Días que alcanza lo que hay en casa. null si no se sabe cuántos quedan. */
export function diaperDays(stock: number | undefined, perDay: number): number | null {
  if (stock === undefined || !(stock >= 0) || !(perDay > 0)) return null;
  return Math.floor(stock / perDay);
}
