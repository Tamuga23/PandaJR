// Detector local de señales de alarma en texto libre cuando el bebé ya nació: las del bebé, según su edad, y las de
// la mamá después del parto. Es el candado de PandaIA en crianza: corre en el teléfono y en el servidor, sin IA y
// sin red, y manda sobre lo que conteste el modelo. Prioriza no fallar: un aviso de más es aceptable, uno de menos no.
//
// `minWeek` / `maxWeek` son aquí semanas de VIDA del bebé (cronológicas, incluidas). 12 = menos de 13 semanas.
import { createSignMatcher, normalizeText, type AlarmSign } from "../urgency";
import { momAlarmSigns } from "./postpartum";
import { tempAdvice } from "./symptoms";
import type { FirstAidId } from "./firstAid";

const BABY = "bebe|bebita|bebito|beba|nino|nina|hij";
const STOOL = "popo|caca|heces|panal|deposicion|evacu|pupu";

type BabySign = AlarmSign & { aid?: FirstAidId };

export const BABY_URGENT: readonly BabySign[] = [
  {
    id: "atora", title: "Se atora o no respira", detail: "Si no puede llorar, toser ni respirar: 5 golpes en la espalda y 5 compresiones en el pecho, ya.", aid: "atraganta",
    keywords: ["atragant", "se ahoga", "se esta ahogando", "se me ahoga", "se me esta ahogando", "se ahogo", "se atoro", "se me atoro", "atorad+garganta|comida|algo", "no puede respirar", "no respira", "dejo de respirar", "no esta respirando", "no+esta respirando"],
  },
  {
    id: "respira", title: "Le cuesta respirar", detail: "Respira muy rápido, se le hunden las costillas, abre la nariz o se queja al respirar.",
    keywords: ["cuesta respirar", "cuesta+respirar", "dificultad+respir", "respira|respirando+rapid|agitad|raro|mal|dificil|dificultad|trabajo|esfuerzo", "respiracion+rapid|agitad|rara|acelerad|dificil", "falta+aire", "hunde+costilla|pecho|cuello|barriga|pancita|panza", "aletea", "silb+pecho|respir", "quej+respir", "pausa+respir"],
  },
  {
    id: "color", title: "Cambió de color", detail: "Labios, lengua o cara morados o grises, o muy pálido.",
    keywords: ["morad|morit+labio|boca|cara|lengua|manos|pies|se puso|se pone|esta|quedo|se me puso", "azul|gris+labio|boca|cara|lengua|piel|se puso|se pone|se me puso", "palid+muy|esta|se puso|se ve|bebe|labio|cara"],
  },
  {
    id: "dormido", title: "Cuesta despertarlo o está muy flojo", detail: "No reacciona como siempre, se siente como trapo o llora muy débil.",
    keywords: ["no despierta", "no se despierta", "cuesta+despertar", "no lo puedo despertar", "no la puedo despertar", "no puedo despertar", "no logro despertar", "muy dormid", "flojo|floja|flojit|aguadit|desguanz+cuerpo|muy|bebe|como trapo|brazos|cabeza|se siente|lo siento|la siento", "como trapo", "no reacciona", "no responde", "letarg", "inconsciente", "desmay", "decaid", "sin fuerza", "llora+muy debil|debilit|sin fuerza"],
  },
  {
    id: "convulsion", title: "Convulsión", detail: "Ponlo de lado, no le metas nada en la boca y mira la hora. A urgencias aunque se le pase.", aid: "convulsion",
    keywords: ["convuls", "ataque+epilep", "tiembla|temblando|temblor+no para|todo|cuerpo|brazos|sin parar|piernas", "ojos en blanco", "se puso|se pone|se quedo+ties|rigid"],
  },
  {
    id: "fiebre", title: "Fiebre antes de los 3 meses", detail: "A esta edad, 38 °C o más es urgencia aunque se vea bien. No le des nada para bajarla antes de que lo vean.", maxWeek: 12,
    keywords: ["fiebre", "calentura", "temperatura alta", "febril", "esta+hirviendo|ardiendo"],
  },
  {
    id: "frio", title: "Está muy frío", detail: "Menos de 36 °C. Ponlo piel con piel, tápale la espalda y ve a urgencias.", maxWeek: 12,
    keywords: ["hipotermia", "esta+helad", "muy frio+cuerpo|pecho|barriga|espalda", "temperatura+muy baja|bajo mucho"],
  },
  {
    // Solo la cara o los ojos, o «un poco»: es para hoy (h-amarillo). El primer día de vida, cualquiera es urgencia.
    id: "amarillo", title: "El color amarillo ya bajó", detail: "Si baja del ombligo, llega a brazos, piernas o pies, empezó en las primeras 24 horas o está muy dormido, es urgencia.", maxWeek: 8,
    keywords: ["amarill+cuerpo|barriga|pancita|panza|estomago|ombligo|pies|piernas|brazos|manos|entero|toda la piel", "muy amarill", "super amarill", "bien amarill"],
  },
  {
    id: "no-come", title: "No quiere comer", detail: "Antes de los 3 meses, rechazar dos tomas seguidas es motivo para que lo vean ya.", maxWeek: 12,
    keywords: ["no quiere+comer|mamar|pecho|leche|biberon|tomar|toma", "no ha comido", "no ha querido+comer|mamar|pecho|biberon", "no mama", "no esta mamando", "no come", "no agarra el pecho", "rechaza+pecho|biberon|leche|toma", "dejo de+comer|mamar", "no succiona", "succiona+debil|sin fuerza"],
  },
  {
    id: "no-bebe", title: "No puede beber o vomita todo", detail: "Rechaza hasta la leche, o no retiene nada.", minWeek: 13,
    keywords: ["no quiere+pecho|biberon|leche|tomar nada|comer nada", "no bebe nada", "no toma nada", "no come nada", "no retiene", "no ha tomado nada", "no ha comido nada", "rechaza+pecho|biberon|leche"],
  },
  {
    id: "vomito", title: "Vómito verde, con sangre o que no para", detail: "O sale en chorro después de cada toma.",
    keywords: ["vomit+verde|sangre|bilis|cafe molido|todo|toda|chorro|no para|no paran|sin parar|cada toma|cada vez que come|cada vez que toma"],
  },
  {
    id: "sangre", title: "Sangre en el popó", detail: "Rojo, o negro después de la primera semana. Guarda el pañal o tómale una foto.",
    keywords: [`sangre+${STOOL}|trasero|colita`, `${STOOL}+roj`],
  },
  {
    id: "negro", title: "Popó negro", detail: "Después de la primera semana puede ser sangre. Guarda el pañal o tómale una foto.", minWeek: 1, maxWeek: 8,
    keywords: ["popo|caca|heces|deposicion+negr"],
  },
  {
    id: "seco", title: "Señales de deshidratación", detail: "Muchas horas sin orinar, ojos hundidos, boca seca o llanto sin lágrimas.",
    keywords: ["no ha orinado", "no orina", "sin orinar", "no ha hecho pipi", "no hace pipi", "sin hacer pipi", "no moja", "no ha mojado", "panal seco", "panales secos", "panal+sigue seco", "ojos hundidos", "ojitos hundidos", "mollera|fontanela+hund", "sin lagrimas", "deshidrat"],
  },
  {
    id: "mollera", title: "Mollera abultada", detail: "Hinchada o tensa cuando está tranquilo y sentado.",
    keywords: ["mollera|fontanela+abult|hinch|salid|dur|sobresal|tens|levantad"],
  },
  {
    id: "manchas", title: "Manchas que no se borran", detail: "Moradas o rojas, que siguen ahí al apretarlas con un vaso.",
    keywords: ["mancha|puntito|puntos|roncha+no se borra|no desaparece|no se quita al apretar|vaso", "manchas+morad", "petequia"],
  },
  {
    id: "golpe", title: "Caída o golpe en la cabeza", detail: "Con menos de 3 meses, caída de más de 1 metro, vómitos o sueño raro: urgencias.", aid: "golpe",
    keywords: ["se cayo", "se me cayo", "se nos cayo", "cayo+cama|cuna|sofa|sillon|cambiador|brazos|escalera|silla|mesa|piso|suelo|cabeza", "golpe|golpeo|golpeado|pego+cabeza|cabecita|frente", "se golpeo", "chichon"],
  },
  {
    id: "sacudido", title: "Lo sacudieron", detail: "Puede haber daño aunque se vea bien. Llévalo y cuéntalo tal como pasó.",
    keywords: ["lo sacudi", "la sacudi", "lo sacudio", "la sacudio", "lo sacudieron", "la sacudieron", `sacudi|sacudio|sacudieron+${BABY}`],
  },
  {
    id: "trago", title: "Se tragó algo peligroso", detail: "No lo hagas vomitar. Pila de botón o imán: directo al hospital. Lleva el envase.", aid: "veneno",
    keywords: ["trago|tomo|comio|bebio|ingirio|chupo+pila|bateria|iman|cloro|detergente|veneno|raticida|gasolina|kerosen|queros|desinfectante|limpiador|jabon|moneda|tornillo|boton|alfiler|aguja|vidrio|perfume|alcohol", "trago|ingirio|agarro+pastilla|medicin|medicamento", "envenen", "intoxic", "dosis+doble|de mas|equivoc|por error|dos veces", "le di+de mas|doble dosis|equivocad"],
  },
  {
    id: "quemadura", title: "Quemadura", detail: "Agua corriente fresca de 10 a 20 minutos, sin hielo ni pasta. En un bebé, con ampollas va a urgencias.", aid: "quemadura",
    keywords: ["se quemo", "se me quemo", "lo queme", "la queme", "quemadura", "quemado+agua|cafe|sopa|plancha|aceite|sol|mano|cara|brazo"],
  },
  {
    id: "agua", title: "Estuvo bajo el agua", detail: "Aunque respire bien, va a urgencias.", aid: "agua",
    keywords: ["cayo+agua|pila|piscina|balde|rio|tina|pozo", "trago agua+piscina|pila|tina|bano|rio|mar", "se hundio+agua|tina|pila|piscina"],
  },
  {
    id: "alergia", title: "Reacción alérgica", detail: "Hinchazón de labios o cara, o ronchas con vómito o dificultad para respirar.",
    keywords: ["hinch+labio|cara|lengua|parpado|ojos|boca", "ronchas+todo el cuerpo|hinch|respir|vomit", "reaccion alergica", "alergia+fuerte|respir|hinch"],
  },
  {
    id: "picadura", title: "Lo picó o lo mordió un animal", detail: "Alacrán, culebra o araña: al hospital de inmediato. Mordida de perro, gato o murciélago: hoy, por la rabia.", aid: "alacran",
    keywords: ["pico|picadura|picado|mordio|mordedura|mordida|mordido+alacran|escorpion|culebra|serpiente|vibora|arana|perro|gato|murcielago|rata|raton|mono"],
  },
  {
    id: "ombligo", title: "Ombligo infectado", detail: "Piel roja o caliente alrededor, pus o mal olor.", maxWeek: 8,
    keywords: ["ombligo|cordon+roj|pus|huele|olor|infect|calient|supur|sangra mucho|no para de sangrar"],
  },
  {
    id: "ingle", title: "Bulto en la ingle o los testículos", detail: "Duro, con dolor o que no entra: es una hernia que hay que ver ya.",
    keywords: ["bolita|bulto|hernia+ingle|testiculo", "testiculo+hinch|dur|roj|morad"],
  },
];

export const BABY_TODAY: readonly BabySign[] = [
  { id: "h-fiebre", title: "Fiebre", detail: "Tómale la temperatura y anótala. Con 38.3 °C o más antes de los 6 meses, 39.4 °C después, o más de 24 horas con fiebre, llama hoy.", minWeek: 13, keywords: ["fiebre", "calentura", "temperatura alta", "febril"] },
  { id: "h-amarillo", title: "Está amarillo", detail: "Que lo vean hoy aunque sea leve: puede hacer falta un examen de sangre rápido. Si ya bajó del ombligo o está muy dormido, ve a urgencias.", maxWeek: 12, keywords: ["amarill+piel|ojos|ojitos|cara|carita|pecho|blanco del ojo", "esta amarill", "esta un poco amarill", "algo amarill", "poco amarill", "se ve amarill", "se puso amarill", "lo veo amarill", "la veo amarill", "sigue amarill", "ictericia"] },
  { id: "h-negro", title: "Popó negro", detail: "Puede ser sangre: que lo vean hoy. Si toma gotas de hierro puede ser por eso; pregúntalo igual.", minWeek: 9, keywords: ["popo|caca|heces|deposicion+negr"] },
  { id: "h-blanco", title: "Popó blanco o gris", detail: "Puede ser el hígado y el tiempo importa: que lo vean hoy. Guarda una foto.", keywords: ["popo|caca|heces|deposicion+blanc|gris|arcilla|sin color"] },
  { id: "h-diarrea", title: "Diarrea", detail: "Cuenta los pañales mojados y dale de tomar más seguido.", keywords: ["diarrea", "popo+aguad|liquid|como agua"] },
  { id: "h-llanto", title: "Llanto que no para", detail: "Si lleva más de 2 horas y nada lo calma, que lo vean.", keywords: ["no para de llorar", "no deja de llorar", "llora|llorando+horas|sin parar|inconsolable|toda la noche|todo el dia"] },
  { id: "h-tos", title: "Tos o congestión antes de los 3 meses", detail: "A esta edad que lo vean, aunque no tenga fiebre.", maxWeek: 12, keywords: ["tos", "gripe", "resfri", "congestion", "mocos"] },
  { id: "h-ojos", title: "Ojos con pus o hinchados", detail: "", keywords: ["ojo|ojito+pus|lagan|hinch|roj|pegad"] },
  { id: "h-boca", title: "Placas blancas en la boca", detail: "", keywords: ["algodoncillo", "candid", "muguet", "blanc+boca|lengua"] },
  { id: "h-peso", title: "No sube de peso", detail: "", keywords: ["no sube de peso", "no ha subido de peso", "no gana peso", "bajo de peso", "perdio peso", "bajando de peso"] },
  { id: "h-oido", title: "Dolor de oído", detail: "", keywords: ["oido|oreja+pus|liquido|dolor|duele"] },
  { id: "h-regresion", title: "Dejó de hacer algo que ya hacía", detail: "Perder una habilidad se consulta sin esperar al control.", keywords: ["dejo de+balbucear|sentarse|mirar|sonreir|gatear|hablar|gorjear", "ya no+balbucea|sonrie|me mira|se sienta|gatea", "perdio+habilidad"] },
];

const BENIGN = [
  "no responde a su nombre", "no responde cuando lo llamo", "no responde cuando le digo su nombre", "no se despierta de noche", "no se despierta en la noche", "no se despierta en toda la noche",
  "popo flojo", "popo esta flojo", "caca floja", "panal flojo", "popo amarill", "popo esta amarill", "popo muy amarill", "popo es amarill", "caca amarill", "caca esta amarill",
  "se cayo el cordon", "se le cayo el cordon", "se cayo el ombligo", "se le cayo el ombligo", "se le cayo el pelo", "se cayo el pelo", "se le cayo el chupon", "se cayo el chupon", "se le cayo el diente",
  "ojos azules", "mocos amarill", "leche amarill",
];

/** ¿De quién habla? «nadie»: no lo dice («tiene fiebre»); en esta etapa se entiende que es el bebé. */
export function subjectOf(text: string, babyName?: string): "bebe" | "mama" | "ambos" | "nadie" {
  const t = ` ${normalizeText(text).replace(/[.,;:!?]/g, " ").replace(/\s+/g, " ")} `;
  const name = babyName ? normalizeText(babyName).split(" ")[0] : "";
  const baby = /\s(?:bebe|bebes|bebita|bebito|beba|nino|nina|hij[oa]|recien nacid[oa]|chiquit[oa]|criatura)\s/.test(t) || (name.length > 1 && t.includes(` ${name} `));
  const mom =
    /\s(?:mi (?:esposa|pareja|mujer|novia|senora|companera)|ella|la mama|su mama)\s/.test(t) ||
    /\s(?:tengo|tuve|siento) (?!al |a la |a mi |a el |una duda|una pregunta|miedo|que )/.test(t) ||
    /\s(?:me (?:duele|siento|arde|sale|salio|dio|cuesta|maree|desmaye|falta|baja|empape)|estoy (?:sangrando|mareada|con|hinchada|triste)|empapo|empape|sangro|sangre mucho|mi (?:herida|cesarea|pecho|seno|pierna|cabeza))\s/.test(t);
  if (baby && !mom) return "bebe";
  if (mom && !baby) return "mama";
  return baby ? "ambos" : "nadie";
}

export type CareAlarm = {
  /** Hay algo que no espera. */
  urgent: boolean;
  baby: AlarmSign[];
  mom: AlarmSign[];
  /** low: pregunta general o negada («no tiene fiebre»): aviso discreto, no tarjeta. */
  confidence: "high" | "low";
  /** Ficha de primeros auxilios que conviene abrir. */
  aid?: FirstAidId;
};

/** Señales que existen en las dos listas: si no se dice de quién habla, son del bebé. */
const SHARED = new Set(["pp-fiebre", "pp-respira", "pp-desmayo", "pp-barriga"]);

const NONE: CareAlarm = { urgent: false, baby: [], mom: [], confidence: "high" };

/** Temperatura corporal escrita con número: «38.5», «38,2 grados», «marca 37.8». null si no la hay. */
export function temperatureIn(text: string): number | null {
  const t = normalizeText(text);
  const num = "(3[4-9]|4[0-2])(?:[.,](\\d))?(?!\\d|\\s*(?:semana|dia|mes|minuto|hora|ml|onza|cm))";
  const m =
    new RegExp(`(?:^|[^\\d])${num}\\s*(?:°|º|grados|gr\\b|c\\b|(?:de )?(?:temperatura|fiebre|calentura)|en (?:la |el )?(?:axila|recto|oido|frente))`).exec(t) ??
    /(?:^|\s)(?:tiene|tenia|le marco|le sale|le salio|salio|esta en|anda en)\s(3[4-9]|4[0-2])[.,](\d)(?!\d|\s*(?:cm|ml|kilo|kg|semana))/.exec(t) ??
    new RegExp(`(?:temperatura|fiebre|calentura|termometro|marca|marco|axila|recto)[^\\d]{0,24}${num}`).exec(t);
  if (!m || /(?:hace|hay|estamos a|afuera|clima)[^\d]{0,12}$/.test(t.slice(0, m.index + 1))) return null;
  return Number(`${m[1]}.${m[2] ?? "0"}`);
}

let babyUrgent: ReturnType<typeof createSignMatcher> | null = null;
let babyToday: ReturnType<typeof createSignMatcher> | null = null;
const momMatchers = new Map<boolean, ReturnType<typeof createSignMatcher>>();

/**
 * Busca señales del bebé y de la mamá en un texto. `ageDays`: días de vida (cronológicos). `isMom`: quien escribe es
 * la mamá (cambia solo la redacción).
 */
export function detectCareAlarm(text: string, opts: { ageDays: number; isMom: boolean; babyName?: string }): CareAlarm {
  if (!text.trim()) return NONE;
  const weeks = Math.floor(opts.ageDays / 7);
  babyUrgent ??= createSignMatcher(BABY_URGENT, BENIGN);
  babyToday ??= createSignMatcher(BABY_TODAY, BENIGN);
  const momMatcher = momMatchers.get(opts.isMom) ?? createSignMatcher(momAlarmSigns(opts.isMom), BENIGN);
  momMatchers.set(opts.isMom, momMatcher);

  const who = subjectOf(text, opts.babyName);
  const b = babyUrgent(text, weeks);
  const m = momMatcher(text);
  const strong: BabySign[] = who === "mama" ? [] : [...(b.strong as BabySign[])];
  const weak: BabySign[] = who === "mama" ? [] : [...(b.weak as BabySign[])];
  // Con el bebé como único sujeto, lo que también existe en la lista de ella (fiebre, respirar…) no se le atribuye.
  // La salud mental y el riesgo de daño se miran siempre, hable de quien hable.
  const ofMom = (list: AlarmSign[]) =>
    who === "bebe" ? list.filter((s) => s.id === "pp-mental") : who === "nadie" ? list.filter((s) => !SHARED.has(s.id)) : [...list];
  let momStrong = ofMom(m.strong);
  const momWeak = who === "bebe" ? [] : ofMom(m.weak);

  // Número de temperatura: decide la edad, no la palabra «fiebre».
  const temp = temperatureIn(text);
  let feverToday = false;
  if (temp !== null && who !== "mama") {
    const advice = tempAdvice(opts.ageDays, temp);
    const at = strong.findIndex((s) => s.id === "fiebre");
    if (advice.level === "red") {
      const id = temp < 36 ? "frio" : "fiebre";
      const sign = BABY_URGENT.find((s) => s.id === id)!;
      if (!strong.some((s) => s.id === id)) strong.push(temp >= 40 && weeks > 12 ? { ...sign, title: "Fiebre de 40 °C o más", detail: "Que lo vean ahora." } : sign);
    } else {
      // «Tiene 37.4 de temperatura»: no es fiebre aunque se nombre.
      if (at >= 0) strong.splice(at, 1);
      feverToday = advice.level === "today";
    }
  }
  // Amarillo en sus primeras 24 horas de vida: urgencia aunque sea solo la cara.
  if (opts.ageDays < 1 && who !== "mama" && !strong.some((s) => s.id === "amarillo") && babyToday(text, weeks).strong.some((s) => s.id === "h-amarillo")) {
    const yellow = BABY_URGENT.find((s) => s.id === "amarillo")!;
    strong.push({ ...yellow, title: "Amarillo en su primer día" });
  }
  if (temp !== null && who === "mama" && temp < 38) momStrong = momStrong.filter((s) => s.id !== "pp-fiebre");
  if (temp !== null && who === "mama" && temp >= 38 && !momStrong.some((s) => s.id === "pp-fiebre")) {
    const fever = momAlarmSigns(opts.isMom).find((s) => s.id === "pp-fiebre");
    if (fever) momStrong.push(fever);
  }
  // Presión escrita con números: 140/90 o más.
  const bp = /presion|tension/.test(m.whole) ? m.whole.match(/(^|[^\d])(\d{2,3})\s*\/\s*(\d{2,3})(?!\d)/) : null;
  if (bp && (Number(bp[2]) >= 140 || Number(bp[3]) >= 90) && !momStrong.some((s) => s.id === "pp-cabeza")) {
    const head = momAlarmSigns(opts.isMom).find((s) => s.id === "pp-cabeza");
    if (head) momStrong.push(head);
  }

  if (strong.length > 0 || momStrong.length > 0) {
    const always = momStrong.some((s) => s.id === "pp-mental");
    const aid = strong.find((s) => s.aid)?.aid;
    return { urgent: true, baby: strong, mom: momStrong, confidence: b.informational && !always ? "low" : "high", ...(aid ? { aid } : {}) };
  }
  if (weak.length > 0 || momWeak.length > 0) return { urgent: true, baby: weak, mom: momWeak, confidence: "low" };

  if (who === "mama") return NONE;
  const t = babyToday(text, weeks);
  const today = temp !== null && !feverToday ? t.strong.filter((s) => s.id !== "h-fiebre") : [...t.strong];
  if (feverToday && !today.some((s) => s.id === "h-fiebre")) {
    const f = BABY_TODAY.find((s) => s.id === "h-fiebre")!;
    today.unshift(weeks <= 12 ? { ...f, detail: "Quítale una capa, repite en 15 minutos y llama hoy al pediatra. Con 38 °C, o más de 37.5 °C en la axila antes de los 2 meses, ve a urgencias." } : f);
  }
  return { urgent: false, baby: today, mom: [], confidence: t.informational ? "low" : "high" };
}
