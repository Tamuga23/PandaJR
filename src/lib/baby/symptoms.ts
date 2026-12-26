// Guía de síntomas del bebé (0 a 12 meses): qué es urgencia, qué se llama hoy y qué se hace en casa. Funciona sin
// señal y sin IA. Es determinista a propósito: la familia marca lo que ve y la respuesta sale de aquí.
//
// Regla de seguridad: ante la duda, sube de nivel. Nunca se escribe una dosis de medicina.
// Umbrales: AIEPI del MINSA (Normativa 146) para menores de 2 meses y signos de peligro; fiebre según la Academia
// Americana de Pediatría. Donde difieren, se usa el más prudente.
import type { SourceId } from "./sources";

export type TriageLevel = "red" | "today" | "home";

export const LEVEL_LABEL: Record<TriageLevel, string> = {
  red: "Ve a urgencias ahora",
  today: "Llama hoy al pediatra",
  home: "Puedes cuidarlo en casa",
};

/** Señal que se marca. Los meses son de edad cronológica: `to` no se incluye. */
export type Sign = { id: string; text: string; from?: number; to?: number };

export type SymptomId =
  | "fiebre" | "respirar" | "tos" | "vomito" | "diarrea" | "estrenido" | "no-come" | "llanto" | "amarillo" | "ombligo"
  | "piel" | "rozadura" | "golpe" | "ojos" | "boca" | "alergia" | "oido";

export type SymptomGuide = {
  id: SymptomId;
  title: string;
  lead: string;
  /** Edad en meses en que se muestra en la lista. */
  from?: number;
  to?: number;
  red: readonly Sign[];
  today: readonly Sign[];
  home: readonly string[];
  /** Los más pequeños se cuidan de otra forma: antes de `to` meses, esto en lugar de `home`. */
  young?: { to: number; home: readonly string[] };
  /** Lo que ya se sabe por su edad, sin que marquen nada. En días de vida, los dos incluidos. */
  byAge?: readonly { fromDay?: number; toDay?: number; level: "red" | "today"; why: string }[];
  avoid?: readonly string[];
  src: readonly SourceId[];
};

const sign = (id: string, text: string, from?: number, to?: number): Sign => ({ id, text, ...(from !== undefined ? { from } : {}), ...(to !== undefined ? { to } : {}) });

// --- Señales de peligro generales: cualquiera, urgencias ----------------------------------------------

export const DANGER_SIGNS: readonly Sign[] = [
  sign("no-come", "No quiere comer, o mama mucho menos de lo normal", 0, 3),
  sign("no-bebe", "No puede mamar ni beber, o vomita todo lo que toma", 3),
  sign("dormido", "Cuesta despertarlo, está flojo como trapo o llora muy débil"),
  sign("fiebre-rn", "38\u00a0°C o más (en la axila, más de 37.5\u00a0°C), o menos de 36\u00a0°C", 0, 2),
  sign("fiebre-3m", "38\u00a0°C o más, aunque se vea bien", 2, 3),
  sign("respira", "Respira muy rápido, se le hunden las costillas, abre la nariz o se queja al respirar"),
  sign("color", "Labios, lengua o cara morados o grises, o está muy pálido"),
  sign("convulsion", "Convulsión, o temblores que no paran al sujetarle el brazo o la pierna"),
  sign("amarillo", "Color amarillo que baja del ombligo, o que empezó en las primeras 24 horas", 0, 2),
  sign("vomito", "Vómito verde o con sangre"),
  sign("sangre", "Sangre en el popó"),
  sign("barriga", "Barriga hinchada y dura"),
  sign("mollera", "Mollera abultada, o muy hundida"),
  sign("seco", "Lleva 6 a 8 horas sin orinar, llora sin lágrimas o tiene los ojos hundidos", 1),
  sign("seco-rn", "Lleva 6 horas o más sin orinar", 0, 1),
  sign("manchas", "Manchas moradas o rojas que no se borran al apretarlas con un vaso"),
  sign("ombligo", "Ombligo con la piel de alrededor roja o caliente, con pus o mal olor", 0, 2),
];

export const DANGER_SRC: readonly SourceId[] = ["minsa-146", "aap-fiebre", "aap"];

const appliesAt = (month: number) => (s: { from?: number; to?: number }) => month >= (s.from ?? 0) && (s.to === undefined || month < s.to);

export function dangerSignsFor(month: number): Sign[] {
  return DANGER_SIGNS.filter(appliesAt(month));
}

// --- Por síntoma --------------------------------------------------------------------------------------

export const SYMPTOMS: readonly SymptomGuide[] = [
  {
    id: "fiebre",
    title: "Fiebre",
    lead: "Es fiebre desde 38\u00a0°C. Tómala con termómetro digital: la mano no sirve. En la axila marca menos, así que suma cuidado desde 37.2\u00a0°C.",
    red: [
      sign("f-3m", "Tiene menos de 3 meses y 38\u00a0°C o más", 0, 3),
      sign("f-axila", "Más de 37.5\u00a0°C en la axila", 0, 2),
      sign("f-baja", "Menos de 36\u00a0°C aunque lo abrigues piel con piel", 0, 3),
      sign("f-40", "40\u00a0°C o más"),
      sign("f-convulsion", "Convulsionó"),
      sign("f-decaido", "Está muy decaído, cuesta despertarlo o no deja de llorar"),
      sign("f-cuello", "Mollera abultada, o llora al moverle el cuello"),
      sign("f-manchas", "Manchas moradas o rojas que no se borran al apretarlas"),
      sign("f-respira", "Le cuesta respirar"),
    ],
    today: [
      sign("f-383", "Tiene de 3 a 6 meses y 38.3\u00a0°C o más", 3, 6),
      sign("f-394", "39.4\u00a0°C o más", 6),
      sign("f-24h", "Lleva más de 24 horas con fiebre", 3),
      sign("f-oido", "Se jala la oreja, le duele al orinar o la orina huele muy fuerte", 3),
      sign("f-come", "Come o moja menos de lo normal", 3),
      sign("f-vuelve", "Se le había quitado y volvió", 3),
      sign("f-dengue", "Hay dengue en la zona o en la casa, o le salieron ronchas", 3),
    ],
    home: [
      "Ropa ligera, cuarto fresco y pecho o biberón más seguido.",
      "Tómala cada 4 horas y anótala aquí. Importa más cómo se ve que el número.",
      "Si el pediatra ya les indicó algo para la fiebre, usen la dosis que él escribió para su peso.",
      "Si suena a dengue, nada de ibuprofeno ni aspirina, y ojo cuando baja la fiebre: ahí es cuando se puede complicar.",
    ],
    young: {
      to: 3,
      home: [
        "Con 38\u00a0°C o más, o más de 37.5\u00a0°C en la axila, no se cuida en casa: ve a urgencias aunque se vea bien.",
        "Si marcó entre 37.2 y 37.5\u00a0°C en la axila: quítale una capa de ropa, espera 15 minutos y repite.",
        "Pecho o biberón más seguido. Si come mal o cuesta despertarlo, no esperes al termómetro.",
      ],
    },
    avoid: [
      "Aspirina: nunca en niños.",
      "Baños con agua fría o alcohol en la piel.",
      "Darle algo para la fiebre a un menor de 3 meses antes de que lo vean: esconde la señal.",
      "Abrigarlo de más «para que sude».",
    ],
    src: ["aap-fiebre", "aap-fiebre-guia", "minsa-146", "cdc-dengue"],
  },
  {
    id: "respirar",
    title: "Respira raro o le cuesta",
    lead: "Un recién nacido respira a ratos rápido y hace pausas de unos segundos: es normal. Cuéntalas un minuto entero, dormido o tranquilo.",
    red: [
      sign("r-60", "60 respiraciones o más por minuto, contadas dos veces", 0, 2),
      sign("r-50", "50 respiraciones o más por minuto, contadas dos veces", 2),
      sign("r-hunde", "Se le hunde la piel entre las costillas o debajo de ellas"),
      sign("r-nariz", "Abre las alas de la nariz, se queja o ronca al tomar aire estando tranquilo"),
      sign("r-color", "Labios o cara morados o grises"),
      sign("r-pausa", "Deja de respirar más de 15 segundos"),
      sign("r-come", "No puede comer por la falta de aire"),
      sign("r-atora", "Empezó de golpe, después de atorarse con algo"),
    ],
    today: [sign("r-silba", "Le silba el pecho al sacar el aire, pero come y está tranquilo"), sign("r-ronca", "Ronca o suena congestionado hace más de una semana")],
    home: ["Nariz tapada: gotas de suero fisiológico, aspirador y pecho o biberón en tomas más cortas y seguidas.", "Vuelve a contar en una hora."],
    avoid: ["Humo, mentol, vaporub o eucalipto en menores de 2 años.", "Inclinar la cuna o ponerle almohada."],
    src: ["minsa-146", "aap"],
  },
  {
    id: "tos",
    title: "Tos, mocos o gripe",
    lead: "La mayoría son virus y duran de 7 a 14 días. Lo peor suele ser del tercero al quinto.",
    red: [
      sign("t-respira", "Le cuesta respirar o respira muy rápido"),
      sign("t-color", "Se pone morado al toser, o tose hasta quedarse sin aire"),
      sign("t-3m", "Menos de 3 meses y 38\u00a0°C o más", 0, 3),
      sign("t-no-come", "No puede comer, o toma menos de la mitad"),
    ],
    today: [
      sign("t-10", "Lleva más de 10 días, o mejoró y volvió a empeorar"),
      sign("t-fiebre", "Fiebre que dura más de 24 horas", 3),
      sign("t-perro", "Tos ronca, como ladrido"),
    ],
    byAge: [{ toDay: 91, level: "today", why: "Antes de los 3 meses, una gripe se consulta hoy aunque no tenga fiebre: se complica más rápido." }],
    home: ["Suero fisiológico y aspirador antes de comer y de dormir.", "Más tomas, más cortas.", "Si tienes humidificador, de vapor frío y limpio a diario. Vapor caliente, nunca: quema."],
    avoid: ["Jarabes para la tos o la gripe: no sirven y son peligrosos en menores de 6 años.", "Miel antes del año.", "Antibiótico guardado de otra vez."],
    src: ["aap", "minsa-146"],
  },
  {
    id: "vomito",
    title: "Vómito o regurgitación",
    lead: "Regurgitar es que se le salga un poco sin esfuerzo. Vomitar es expulsar con fuerza.",
    red: [
      sign("v-verde", "Es verde, con sangre o como café molido"),
      sign("v-todo", "Vomita todo lo que toma"),
      sign("v-chorro", "Sale en chorro después de cada toma, y tiene entre 2 semanas y 4 meses", 0, 4),
      sign("v-barriga", "Barriga hinchada y dura, o dolor fuerte"),
      sign("v-seco", "Lleva 6 a 8 horas sin orinar, boca seca o sin lágrimas"),
      sign("v-golpe", "Se golpeó la cabeza en los últimos 2 días"),
      sign("v-dormido", "Está muy dormido o muy irritable"),
    ],
    today: [sign("v-24", "Lleva más de 12 horas vomitando", 1), sign("v-rn", "Es vómito con fuerza y tiene menos de 1 mes", 0, 1), sign("v-peso", "Regurgita mucho y no sube de peso, o llora y se arquea al comer")],
    home: [
      "Pecho: tomas más cortas y seguidas. Fórmula: poca cantidad cada vez, bien preparada.",
      "Si vomitó, espera de 15 a 30 minutos y vuelve a ofrecer de a poquitos.",
      "Suero oral a cucharaditas, solo si el pediatra lo indica para su edad.",
      "Si solo regurgita: sácale los gases, déjalo erguido 20 a 30 minutos y no le aprietes el pañal.",
    ],
    avoid: ["Medicinas para el vómito sin receta.", "Agua sola, té, gaseosa o suero de deportistas."],
    src: ["minsa-146", "aap"],
  },
  {
    id: "diarrea",
    title: "Diarrea",
    lead: "Es popó mucho más aguado y más seguido de lo suyo. Con pecho, que sea blando y frecuente es normal.",
    red: [
      sign("d-seco", "Lleva 6 a 8 horas sin orinar, ojos hundidos, boca seca o llora sin lágrimas"),
      sign("d-dormido", "Está muy dormido, flojo o muy irritable"),
      sign("d-sangre", "Hay sangre o moco con sangre"),
      sign("d-bebe", "No puede beber, o vomita todo"),
      sign("d-pliegue", "Si le pellizcas la piel de la barriga, tarda en volver a su lugar"),
      sign("d-rn", "Es claramente diarrea y tiene menos de 2 meses", 0, 2),
    ],
    today: [
      sign("d-6m", "Es claramente diarrea y tiene menos de 6 meses", 2, 6),
      sign("d-8", "Más de 6 a 8 popós aguados en un día"),
      sign("d-fiebre", "También tiene fiebre"),
      sign("d-7", "Lleva varios días y no mejora"),
    ],
    home: [
      "Lo que importa es que no se seque: pecho o fórmula más seguido, sin diluir.",
      "Suero oral después de cada popó aguado, a cucharaditas, en la cantidad que diga el pediatra.",
      "Si ya come, sigue dándole de comer lo de siempre.",
      "Cuenta pañales mojados: es la mejor señal de que va bien.",
      "Lávate las manos después de cada pañal. Se contagia fácil.",
    ],
    avoid: ["Medicinas para cortar la diarrea.", "Jugos, gaseosas, tés o suero casero.", "Dejarlo sin comer."],
    src: ["minsa-146", "aap"],
  },
  {
    id: "estrenido",
    title: "Estreñimiento",
    lead: "Cuenta la dureza, no los días. Pujar y ponerse rojo es normal si el popó sale blando.",
    red: [
      sign("e-rn", "No hizo popó en sus primeras 48 horas de vida", 0, 1),
      sign("e-vomito", "Vomita y tiene la barriga hinchada y dura"),
      sign("e-flojo", "Está flojo, succiona débil o se le caen los párpados: puede ser botulismo"),
      sign("e-sangre-rn", "Hay sangre en el popó", 0, 2),
    ],
    today: [sign("e-duro", "Popó en bolitas duras, o llora de dolor al hacer"), sign("e-sangre", "Hay unas gotas de sangre roja por fuera del popó", 2), sign("e-1m", "Tiene menos de 1 mes y hace menos de una vez al día", 0, 1)],
    home: ["Bicicleta con las piernas y masaje en la barriga, varias veces al día.", "Revisa que la fórmula lleve la cantidad exacta de agua.", "Si ya come: papaya, ciruela, mango, frijoles y agua en vaso."],
    avoid: ["Laxantes, supositorios, enemas, termómetro para estimular o aceites sin que lo indique el pediatra.", "Agua o jugo antes de los 6 meses.", "Miel."],
    src: ["aap"],
  },
  {
    id: "no-come",
    title: "No quiere comer",
    lead: "Un bebé sano puede tener un día de menos hambre. Un recién nacido que deja de comer necesita que lo vean.",
    red: [
      sign("n-rn", "Tiene menos de 3 meses y rechaza dos tomas seguidas", 0, 3),
      sign("n-debil", "Succiona débil, se cansa, suda o se pone morado al comer"),
      sign("n-seco", "Lleva 6 a 8 horas sin orinar"),
      sign("n-dormido", "No se despierta para comer", 0, 6),
    ],
    today: [sign("n-24", "Come menos de la mitad desde hace un día", 3), sign("n-fiebre", "Tiene fiebre", 3), sign("n-llora", "Llora al tragar o al acostarse"), sign("n-peso", "No está subiendo de peso")],
    home: ["Cuarto tranquilo, poca luz, piel con piel, y ofrece cuando empieza a despertarse.", "Destapa la nariz antes de comer.", "Si ya come sólidos: la leche primero, porciones pequeñas y sin pelear. Mañana será otro día."],
    avoid: ["Obligarlo o distraerlo con pantallas."],
    src: ["minsa-146", "aap"],
  },
  {
    id: "llanto",
    title: "Llora sin parar",
    lead: "Primero revisa hambre, pañal, calor, gases, sueño, y que no tenga un pelo enredado en un dedo o en el pene.",
    red: [
      sign("l-agudo", "El llanto es agudo o muy débil, distinto al de siempre"),
      sign("l-3m", "Tiene menos de 3 meses y 38\u00a0°C o más", 0, 3),
      sign("l-mover", "Llora más al cargarlo o al moverle un brazo o una pierna"),
      sign("l-barriga", "Barriga dura, vómito verde o sangre en el popó"),
      sign("l-ingle", "Tiene una bolita dura en la ingle o los testículos hinchados"),
      sign("l-sacudio", "Alguien lo sacudió o se cayó"),
    ],
    today: [sign("l-2h", "Lleva más de 2 horas y nada lo calma"), sign("l-colico", "Llora 3 horas o más casi todos los días", 0, 5), sign("l-come", "También come menos o vomita")],
    home: ["Piel con piel, mecerlo, «shhh» cerca del oído, un paseo, un baño tibio. Cinco minutos cada cosa.", "Túrnense cada 20 minutos.", "Si sientes que pierdes la paciencia: déjalo boca arriba en su cuna y sal 5 minutos."],
    avoid: ["Sacudirlo, nunca.", "Gotas, anís o tés sin preguntar."],
    src: ["aap", "minsa-146"],
  },
  {
    id: "amarillo",
    title: "Está amarillo",
    lead: "Míralo con luz del día y aprieta la piel con un dedo. Empieza en la cara y baja. Un poco, entre el segundo y el séptimo día, es común.",
    to: 3,
    red: [
      sign("a-24", "Empezó en las primeras 24 horas de vida", 0, 1),
      sign("a-baja", "Ya pasó del ombligo, o llegó a brazos, piernas, manos o pies"),
      sign("a-dormido", "Está muy dormido o come mal"),
      sign("a-blanco", "El popó es blanco o gris, o la orina muy oscura"),
      sign("a-fiebre", "Tiene fiebre"),
    ],
    today: [sign("a-cara", "Solo en la cara y el pecho")],
    byAge: [
      { toDay: 0, level: "red", why: "Amarillo en sus primeras 24 horas de vida es urgencia." },
      { fromDay: 1, toDay: 14, level: "today", why: "Que lo vean hoy aunque sea leve: puede hacer falta un examen de sangre rápido." },
      { fromDay: 15, level: "today", why: "Amarillo después de las 2 semanas necesita un examen de sangre, sobre todo si el popó es claro." },
    ],
    home: ["Pecho o fórmula al menos 8 a 12 veces al día: el amarillo sale en el popó."],
    avoid: ["Baños de sol en lugar de consulta: no lo curan y lo queman.", "Agua o suero."],
    src: ["minsa-146", "aap"],
  },
  {
    id: "ombligo",
    title: "El ombligo",
    lead: "Se seca, se pone negro y se cae entre la primera y la tercera semana. Unas gotitas de sangre al caer son normales.",
    to: 3,
    red: [
      sign("o-rojo", "La piel de alrededor está roja, caliente o dura, y se extiende"),
      sign("o-pus", "Sale pus o huele mal"),
      sign("o-fiebre", "Tiene fiebre, está decaído o come mal"),
      sign("o-sangra", "Sangra y no para después de 10 minutos apretando con una gasa"),
    ],
    today: [sign("o-humedo", "Sigue húmedo o con una bolita rosada una semana después de caerse"), sign("o-3s", "Tiene más de 3 semanas y no se ha caído")],
    home: ["Limpio, seco y con el pañal doblado por debajo.", "Limpieza con esponja, sin sumergirlo, hasta que seque."],
    avoid: ["Fajas, monedas, café, yodo o talco.", "Jalarlo."],
    src: ["minsa-146", "aap"],
  },
  {
    id: "piel",
    title: "Ronchas o granitos",
    lead: "La mayoría de las manchas de los primeros meses se quitan solas. Prueba del vaso: aprieta un vaso transparente sobre la mancha; si no se borra, es urgencia.",
    red: [
      sign("p-vaso", "No se borran al apretarlas con un vaso"),
      sign("p-hincha", "Ronchas con hinchazón de labios, cara o lengua, vómito o dificultad para respirar"),
      sign("p-ampollas", "Ampollas con líquido o muchos granos con pus", 0, 3),
      sign("p-fiebre", "Se ve enfermo, o tiene menos de 3 meses con fiebre"),
    ],
    today: [
      sign("p-pus", "Granos con pus, costras amarillas o piel caliente"),
      sign("p-fiebre3", "Sarpullido con fiebre", 3),
      sign("p-pica", "Piel seca y roja que pica y no lo deja dormir"),
      sign("p-dias", "Lleva más de una semana y va a más"),
    ],
    home: ["Granitos rojos con calor: fresco, ropa floja, sin cremas.", "Piel seca: baño corto y crema sin perfume después, todos los días.", "Tómale una foto con luz natural: ayuda mucho en la consulta."],
    avoid: ["Cremas con cortisona, antibióticos o remedios caseros sin que lo vean.", "Apretar los granitos."],
    src: ["aap", "minsa-146"],
  },
  {
    id: "rozadura",
    title: "Rozadura",
    lead: "Piel roja donde toca el pañal. Mejora en 2 o 3 días con aire y crema.",
    red: [sign("z-ampollas", "Ampollas, piel que se pela o llagas con fiebre")],
    today: [sign("z-3d", "No mejora en 3 días"), sign("z-puntos", "Puntitos rojos alrededor, o rojo intenso en los pliegues: puede ser hongo"), sign("z-sangra", "Sangra o tiene pus")],
    home: ["Cambios más seguidos, agua en lugar de toallitas y 10 minutos al aire varias veces al día.", "Óxido de zinc en capa gruesa."],
    avoid: ["Talco y maicena.", "Cremas combinadas con cortisona sin receta."],
    src: ["aap"],
  },
  {
    id: "golpe",
    title: "Se cayó o se golpeó la cabeza",
    lead: "Si llora enseguida, se calma en 10 minutos y sigue como siempre, casi siempre está bien.",
    red: [
      sign("g-altura", "Cayó de más de 1 metro, por las escaleras o de los brazos de alguien"),
      sign("g-desmayo", "Se desmayó, convulsionó o estuvo ido"),
      sign("g-vomita", "Vomitó 2 veces o más"),
      sign("g-dormido", "Cuesta despertarlo, o no para de llorar"),
      sign("g-chichon", "Chichón blando en los lados o atrás, o se le hunde"),
      sign("g-liquido", "Sale sangre o líquido claro de la nariz o los oídos"),
      sign("g-mueve", "No mueve igual un brazo o una pierna"),
    ],
    today: [sign("g-1a", "Tiene menos de 1 año y un golpe que te dejó dudas"), sign("g-raro", "Está más irritable o come menos que siempre")],
    home: ["Paño frío envuelto, 10 minutos.", "Puede dormir. Las primeras 24 horas revísalo cada 3 o 4: que respire bien y reaccione cuando lo tocas.", "Ve a urgencias si aparece cualquiera de las señales de arriba."],
    byAge: [{ toDay: 91, level: "red", why: "Antes de los 3 meses, todo golpe en la cabeza se revisa en urgencias, aunque se vea bien." }],
    src: ["aap"],
  },
  {
    id: "ojos",
    title: "Ojos con lagaña",
    lead: "Un ojo que llora y amanece pegado, sin estar rojo, suele ser el lagrimal tapado. Es muy común el primer año.",
    red: [sign("j-hincha", "El párpado está hinchado, rojo y caliente, o no puede abrir el ojo"), sign("j-pus", "Sale mucho pus", 0, 1), sign("j-blanco", "La pupila se ve blanca, también en fotos")],
    today: [sign("j-rojo", "Lo blanco del ojo está rojo"), sign("j-amarillo", "Lagaña amarilla o verde que vuelve todo el día"), sign("j-bizco", "Desvía un ojo casi siempre", 4)],
    home: ["Agua hervida ya fría y un algodón para cada ojo, de adentro hacia afuera.", "Masaje suave desde la esquina del ojo hacia la nariz, 5 veces, dos veces al día, con las manos lavadas."],
    avoid: ["Gotas de otra persona, leche materna o manzanilla."],
    src: ["minsa-146", "aap"],
  },
  {
    id: "boca",
    title: "Placas blancas en la boca",
    lead: "Si la capa blanca de la lengua se quita con una gasa, es leche. Si no se quita y hay placas en las mejillas, puede ser algodoncillo, un hongo.",
    red: [sign("b-no-come", "No puede comer o tragar"), sign("b-fiebre", "Tiene menos de 3 meses y fiebre", 0, 3)],
    today: [sign("b-placas", "Placas blancas que no se quitan"), sign("b-pezon", "A ella le arde o le duele el pezón, rosado y brillante"), sign("b-ampollas", "Ampollas o llagas en la boca, las manos o los pies")],
    home: ["Hierve chupones y tetinas cada día.", "Si toma pecho, se tratan los dos al mismo tiempo: díselo al médico."],
    avoid: ["Raspar las placas.", "Bicarbonato o miel."],
    src: ["minsa-146", "aap"],
  },
  {
    id: "oido",
    title: "Se jala la oreja",
    lead: "Muchas veces es sueño o que descubrió su oreja. Preocupa si además está enfermo.",
    from: 3,
    red: [sign("i-atras", "Hinchado y rojo detrás de la oreja, o la oreja se ve empujada hacia afuera"), sign("i-dormido", "Está muy decaído")],
    today: [sign("i-fiebre", "Tiene fiebre"), sign("i-llora", "Llora al acostarse o al tragar"), sign("i-pus", "Le sale líquido o pus del oído")],
    home: ["Observa un día si está contento y sin fiebre."],
    avoid: ["Gotas, aceites o cotonetes dentro del oído."],
    src: ["aap", "minsa-146"],
  },
  {
    id: "alergia",
    title: "Reacción a una comida, una picadura o una vacuna",
    lead: "Casi siempre aparece en los primeros minutos y hasta 2 horas después.",
    red: [
      sign("x-respira", "Le cuesta respirar, silba o tose sin parar"),
      sign("x-hincha", "Se le hinchan los labios, la lengua o la cara"),
      sign("x-dos", "Ronchas y además vómito, diarrea o decaimiento"),
      sign("x-palido", "Está pálido, flojo o se desmaya"),
      sign("x-alacran", "Lo picó un alacrán, o lo mordió una culebra o una araña"),
    ],
    today: [sign("x-ronchas", "Solo ronchas o rojo alrededor de la boca"), sign("x-pica", "Una picadura muy hinchada o caliente al día siguiente")],
    home: ["Deja de darle ese alimento y anota qué fue, cuánto y a qué hora.", "Tómale foto a las ronchas.", "Vigílalo 4 horas."],
    avoid: ["Volver a probar en casa el alimento que le hizo daño.", "En mordeduras de culebra: cortar, chupar o hacer torniquete."],
    src: ["aap"],
  },
];

export function symptomsFor(month: number): SymptomGuide[] {
  return SYMPTOMS.filter(appliesAt(month));
}

export function symptomById(id: SymptomId): SymptomGuide {
  return SYMPTOMS.find((s) => s.id === id) ?? SYMPTOMS[0];
}

/** Señales de un síntoma que aplican a su edad. */
export function signsFor(g: SymptomGuide, month: number): { red: Sign[]; today: Sign[] } {
  return { red: g.red.filter(appliesAt(month)), today: g.today.filter(appliesAt(month)) };
}

/** Lo que ya se sabe solo por su edad (un golpe antes de los 3 meses, por ejemplo). */
export function levelByAge(g: SymptomGuide, ageDays: number): { level: "red" | "today"; why: string } | null {
  const hit = (g.byAge ?? []).filter((x) => ageDays >= (x.fromDay ?? 0) && ageDays <= (x.toDay ?? Number.POSITIVE_INFINITY));
  return hit.find((x) => x.level === "red") ?? hit[0] ?? null;
}

/** Resultado de su edad y lo marcado. null: su edad no dice nada, y no marcó nada ni dijo «ninguna». */
export function triage(g: SymptomGuide, age: { month: number; days: number }, ticked: ReadonlySet<string>, none: boolean): TriageLevel | null {
  const s = signsFor(g, age.month);
  const base = levelByAge(g, age.days)?.level;
  if (base === "red" || s.red.some((x) => ticked.has(x.id))) return "red";
  if (base === "today" || s.today.some((x) => ticked.has(x.id))) return "today";
  return none ? "home" : null;
}

/** Con una señal de urgencia marcada: lo que sí se hace mientras salen o llega la ambulancia (AIEPI, antes de referir). */
export const WHILE_GOING: readonly string[] = [
  "Uno maneja y el otro va atrás con él, mirando cómo respira.",
  "Si está despierto y puede tragar, sigue dándole pecho o biberón. Si está muy dormido, se ahoga o vomita verde, nada por la boca.",
  "Abrígalo sin exagerar. Si es recién nacido, piel con piel.",
  "No le des medicinas por tu cuenta.",
  "Lleva su tarjeta y el resumen de la app. Si tomó o tocó algo, lleva también el envase.",
];
export const homeFor = (g: SymptomGuide, month: number): readonly string[] => (g.young && month < g.young.to ? g.young.home : g.home);

// --- Temperatura --------------------------------------------------------------------------------------

export type TempSite = "axila" | "recto" | "oido" | "frente";
export const TEMP_SITE_LABEL: Record<TempSite, string> = { axila: "Axila", recto: "Recto", oido: "Oído", frente: "Frente" };

export type TempAdvice = { level: TriageLevel; title: string; text: string };

/** Qué hacer con una temperatura según los días de vida (edad cronológica) y dónde se tomó. */
export function tempAdvice(ageDays: number, tempC: number, site: TempSite = "axila"): TempAdvice {
  const months = ageDays / 30.4375;
  if (tempC < 36) {
    return months < 3
      ? { level: "red", title: "Está muy frío", text: "Menos de 36\u00a0°C a esta edad es una señal de alarma. Ponlo piel con piel, tápale la espalda y llévalo a urgencias." }
      : { level: "today", title: "Está frío", text: "Abrígalo, repite la toma en 15 minutos con el termómetro bien puesto y, si sigue debajo de 36\u00a0°C, llama hoy al pediatra." };
  }
  if (tempC >= 40) return { level: "red", title: "Fiebre muy alta", text: "Con 40\u00a0°C o más, que lo vean ahora." };
  if (months < 3) {
    if (tempC >= 38 || (months < 2 && site === "axila" && tempC > 37.5)) {
      return { level: "red", title: "Fiebre antes de los 3 meses", text: "A esta edad es urgencia aunque se vea bien. No le des nada para bajarla antes de que lo vean: esconde la señal." };
    }
    if (site === "axila" && tempC >= 37.2) {
      return { level: "today", title: "Un poco alta para la axila", text: "Quítale una capa de ropa y repite en 15 minutos. Si pasa de 37.5\u00a0°C en la axila, o llega a 38\u00a0°C en el recto, ve a urgencias. Si se queda igual, llama hoy al pediatra." };
    }
  } else if (months < 6) {
    if (tempC >= 38.3) return { level: "today", title: "Fiebre", text: "De 3 a 6 meses, con 38.3\u00a0°C o más, llama hoy al pediatra. Si está decaído, no come o le cuesta respirar, ve a urgencias." };
  } else if (tempC >= 39.4) {
    return { level: "today", title: "Fiebre alta", text: "Con 39.4\u00a0°C o más, llama hoy al pediatra. Si está decaído, no bebe o le cuesta respirar, ve a urgencias." };
  }
  if (tempC >= 38) return { level: "home", title: "Fiebre", text: "Ropa ligera, líquidos seguidos y repite en 4 horas. Si pasa de 24 horas, llama al pediatra. Si lo ves mal, no esperes." };
  if (tempC < 36.5) return { level: "home", title: "Un poco baja", text: "Piel con piel o una capa más, y repite en 30 minutos." };
  return { level: "home", title: "Sin fiebre", text: "Está dentro de lo normal." };
}

// --- Respiraciones ------------------------------------------------------------------------------------

/** Respiraciones por minuto desde las que se considera rápida (AIEPI, menores de 1 año). */
export function fastBreathingFrom(ageDays: number): number {
  return ageDays < 61 ? 60 : 50;
}

export function breathingAdvice(ageDays: number, perMinute: number): TempAdvice {
  const limit = fastBreathingFrom(ageDays);
  if (perMinute >= limit) {
    return { level: "red", title: "Respira rápido", text: `${limit} o más por minuto a su edad es respiración rápida. Espera a que esté tranquilo y cuenta otra vez un minuto entero. Si vuelve a salir igual, o se le hunden las costillas, ve a urgencias.` };
  }
  const slow = ageDays < 61 ? 30 : 20;
  if (perMinute < slow) {
    return { level: "red", title: "Muy pocas", text: `Menos de ${slow} por minuto a su edad es señal de alarma. Si no se te pasó ninguna, ve a urgencias. Si dudas, cuenta otra vez un minuto entero.` };
  }
  return { level: "home", title: "Dentro de lo esperado", text: "Si lo ves esforzarse para respirar, el número no importa: ve a urgencias." };
}
