// Señales de alarma de la mamá después del parto (hasta un año). Fuente: CDC, «Signos de advertencia de urgencia
// materna». Textos en segunda persona para ella y en tercera para él (urgencyCopy hace lo mismo en el embarazo).
import { URGENT_SIGNS, type AlarmSign } from "../urgency";
import type { SourceId } from "./sources";

type Copy = { title: string; detail: string };
export type MomSign = { id: string; ella: Copy; el: Copy; keywords: readonly string[] };

const reuse = (id: string): readonly string[] => URGENT_SIGNS.find((s) => s.id === id)?.keywords ?? [];

export const MOM_SIGNS: readonly MomSign[] = [
  {
    id: "pp-sangrado",
    ella: { title: "Sangrado abundante", detail: "Empapas una toalla en una hora o menos, o salen coágulos más grandes que un huevo." },
    el: { title: "Sangrado abundante", detail: "Empapa una toalla en una hora o menos, o le salen coágulos más grandes que un huevo." },
    keywords: [
      "hemorrag", "sangr+mucho|muchisimo|mucha|muchisima|abundante|demasiad|no para|no se detiene|chorro|horrible|empap|una hora|cada hora",
      "empap+toalla|cama|ropa|sabana", "toalla+cada hora|en una hora|en menos de una hora", "coagulo+grande|gigante|enorme|huevo|pelota|puno|muchos",
      "volvi+sangrar", "volvio+sangrar",
    ],
  },
  {
    id: "pp-cabeza",
    ella: { title: "Dolor de cabeza fuerte o cambios en la visión", detail: "No se quita o empeora, ves borroso, destellos o manchas, o se te hinchan de golpe la cara y las manos. La preeclampsia también aparece después del parto." },
    el: { title: "Dolor de cabeza fuerte o cambios en la visión", detail: "No se le quita o empeora, ve borroso, destellos o manchas, o se le hinchan de golpe la cara y las manos. La preeclampsia también aparece después del parto." },
    keywords: reuse("preeclampsia"),
  },
  {
    id: "pp-respira",
    ella: { title: "Te cuesta respirar o te duele el pecho", detail: "También si el corazón te late muy rápido." },
    el: { title: "Le cuesta respirar o le duele el pecho", detail: "También si el corazón le late muy rápido." },
    keywords: reuse("respiracion-pecho"),
  },
  {
    id: "pp-fiebre",
    ella: { title: "Fiebre de 38\u00a0°C o más", detail: "Puede ser una infección de la herida, del útero o del pecho." },
    el: { title: "Fiebre de 38\u00a0°C o más", detail: "Puede ser una infección de la herida, del útero o del pecho." },
    keywords: reuse("fiebre"),
  },
  {
    id: "pp-mental",
    ella: { title: "Ideas de hacerte daño o de hacerle daño al bebé", detail: "No es tu culpa y tiene tratamiento. No te quedes sola: llama ahora." },
    el: { title: "Ideas de hacerse daño o de hacerle daño al bebé", detail: "No es su culpa y tiene tratamiento. No la dejes sola ni un momento y llama ahora. Si eres tú quien las tiene, es igual de urgente." },
    keywords: [...reuse("salud-mental"), "oye|escucha+voces", "lo sacud|la sacud", "voy a sacudir", "ganas de sacudir"],
  },
  {
    id: "pp-desmayo",
    ella: { title: "Desmayo, mareo fuerte o convulsión", detail: "No manejes: que te lleven." },
    el: { title: "Desmayo, mareo fuerte o convulsión", detail: "Llévala tú; que no maneje." },
    keywords: ["desmay", "desvaneci", "perdi el conocimiento", "perdio el conocimiento", "mareo intenso", "mareo fuerte", "muy mareada", "convuls"],
  },
  {
    id: "pp-barriga",
    ella: { title: "Dolor de barriga fuerte que no se quita", detail: "O que empieza de golpe o va a más." },
    el: { title: "Dolor de barriga fuerte que no se le quita", detail: "O que empieza de golpe o va a más." },
    keywords: reuse("dolor-abdominal"),
  },
  {
    id: "pp-pierna",
    ella: { title: "Una pierna o un brazo hinchado, rojo o con dolor", detail: "Puede ser un coágulo, más si te duele al tocar o caminar." },
    el: { title: "Una pierna o un brazo hinchado, rojo o con dolor", detail: "Puede ser un coágulo, más si le duele al tocar o caminar." },
    keywords: [...reuse("trombo-pierna"), "brazo+hinch"],
  },
  {
    id: "pp-flujo",
    ella: { title: "Flujo con mal olor, o la herida roja, abierta o con pus", detail: "De la cesárea o de los puntos." },
    el: { title: "Flujo con mal olor, o la herida roja, abierta o con pus", detail: "De la cesárea o de los puntos." },
    keywords: ["flujo+olor|huele|feo|pus", "huele mal+abajo|flujo|sangr|vagina|herida", "herida|cesarea|puntos|cicatriz+pus|abri|roj|supur|huele|calient|infect"],
  },
  {
    id: "pp-cansancio",
    ella: { title: "Un cansancio que no te deja cuidar al bebé", detail: "Tan fuerte que no puedes levantarte, aunque duermas." },
    el: { title: "Un cansancio que no la deja cuidar al bebé", detail: "Tan fuerte que no puede levantarse, aunque duerma." },
    keywords: ["no me puedo levantar", "no puedo levantarme", "no se puede levantar", "no puede levantarse", "sin fuerzas para nada"],
  },
];

export const MOM_SRC: readonly SourceId[] = ["cdc-mama"];

export const momSignCopy = (s: MomSign, isMom: boolean): Copy => (isMom ? s.ella : s.el);

/** Las mismas señales con la forma que usa el detector de texto (urgency.ts). */
export function momAlarmSigns(isMom: boolean): AlarmSign[] {
  return MOM_SIGNS.map((s) => ({ id: s.id, ...momSignCopy(s, isMom), keywords: [...s.keywords] }));
}
