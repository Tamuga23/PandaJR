// Primeros auxilios del bebé (menos de 1 año). Texto corto, para leer con una mano y con miedo. Funciona sin señal.
// Atragantamiento y RCP: guías 2025 de la Asociación Americana del Corazón (talón de UNA mano o dos pulgares; la
// técnica de dos dedos ya no se recomienda). Leer esto no sustituye un curso con maniquí, y la pantalla lo dice.
import type { SourceId } from "./sources";

export type FirstAidId = "atraganta" | "rcp" | "convulsion" | "golpe" | "quemadura" | "veneno" | "agua" | "sangra" | "alacran";

export type FirstAid = {
  id: FirstAidId;
  title: string;
  /** Cuándo es esto y no otra cosa. */
  when: string;
  steps: readonly string[];
  never?: readonly string[];
  after?: string;
  /** Lleva a otra ficha («si deja de responder…»). */
  next?: { id: FirstAidId; label: string };
  src: readonly SourceId[];
};

export const FIRST_AID: readonly FirstAid[] = [
  {
    id: "atraganta",
    title: "Se atraganta",
    when: "No puede llorar, toser ni respirar, o se pone morado. Si tose fuerte o llora, el aire pasa: déjalo toser y no metas los dedos.",
    steps: [
      "Grita para que alguien llame a emergencias. Si estás solo, ponlos en altavoz.",
      "Boca abajo sobre tu antebrazo, cabeza más baja que el pecho. Sostén la mandíbula, sin tapar la boca.",
      "5 golpes firmes con el talón de la mano, entre los omóplatos.",
      "Dale vuelta, boca arriba sobre tu otro brazo, cabeza más baja.",
      "5 compresiones con el talón de una mano en el centro del pecho, justo debajo de la línea de los pezones.",
      "Repite 5 y 5 hasta que salga, llore o deje de responder.",
    ],
    never: ["Meter el dedo a ciegas: solo saca lo que veas.", "Apretarle la barriga: en menores de 1 año le daña el hígado.", "Colgarlo de los pies ni sacudirlo."],
    after: "Aunque haya salido, que lo vean hoy.",
    next: { id: "rcp", label: "Si deja de responder, empieza RCP" },
    src: ["aha-2025"],
  },
  {
    id: "rcp",
    title: "No responde y no respira",
    when: "No reacciona cuando le tocas la planta del pie y lo llamas, y no respira o solo da boqueadas.",
    steps: [
      "Que alguien llame a emergencias. Si estás solo, llama en altavoz mientras empiezas.",
      "Boca arriba sobre algo firme: el piso o una mesa.",
      "30 compresiones en el centro del pecho, justo debajo de la línea de los pezones, con el talón de una mano o con los dos pulgares y las manos rodeándolo.",
      "Hunde al menos un tercio del pecho (unos 4 cm) y deja que suba del todo. Rápido: 2 por segundo.",
      "Inclina apenas la cabeza, como si oliera. Cubre con tu boca su nariz y su boca, y sopla 2 veces, 1 segundo cada una, hasta ver que sube el pecho.",
      "Sigue 30 y 2 sin parar hasta que respire o llegue la ayuda. Si se atragantó, mira la boca antes de soplar y saca solo lo que veas.",
    ],
    never: ["Parar para volver a llamar o para trasladarlo tú solo en carro.", "Soplar con toda tu fuerza: basta el aire de tus mejillas."],
    src: ["aha-2025", "aap"],
  },
  {
    id: "convulsion",
    title: "Convulsión",
    when: "Se pone rígido o se sacude, no responde, con los ojos en blanco o fijos.",
    steps: [
      "Mira la hora. Es el dato más importante.",
      "Ponlo de lado en el piso, lejos de lo que pueda golpearlo.",
      "Afloja la ropa del cuello. Deja que pase.",
      "Llama a emergencias si dura más de 5 minutos, respira mal, se pone morado o se repite.",
      "Si puedes, que alguien grabe un video: le sirve al médico.",
    ],
    never: ["Meterle algo en la boca.", "Sujetarlo a la fuerza.", "Echarle agua o darle de beber o medicinas por la boca."],
    after: "Aunque se le pase sola, un bebé que convulsiona va a urgencias.",
    src: ["aap-fiebre-guia", "aap"],
  },
  {
    id: "golpe",
    title: "Caída o golpe en la cabeza",
    when: "Se cayó de la cama, del cambiador o de los brazos, o se pegó contra algo.",
    steps: [
      "Si no responde, no lo muevas y llama a emergencias.",
      "Si llora, cárgalo y cálmalo mientras lo revisas entero: cabeza, brazos, piernas, barriga.",
      "Paño frío envuelto en tela sobre el chichón, 10 minutos.",
      "A urgencias si tiene menos de 3 meses, cayó de más de 1 metro, vomita 2 veces, está muy dormido, no se calma, o tiene un chichón blando a los lados o atrás.",
      "Si está bien, vigílalo 24 horas. Puede dormir: míralo cada 3 o 4 horas.",
    ],
    src: ["aap"],
  },
  {
    id: "quemadura",
    title: "Quemadura",
    when: "Agua, café, plancha, estufa, sol o electricidad.",
    steps: [
      "Quita la ropa y lo que apriete, salvo lo que esté pegado a la piel.",
      "Agua corriente fresca, no helada, de 10 a 20 minutos. Mantén abrigado el resto del cuerpo.",
      "Cubre con una gasa o tela limpia, sin apretar.",
      "En un bebé, toda quemadura con ampollas, o en cara, manos, pies o genitales, o más grande que su mano, va a urgencias. También cualquiera por electricidad o químicos.",
    ],
    never: ["Hielo, pasta de dientes, mantequilla, aceite, huevo o café.", "Reventar las ampollas."],
    src: ["aap"],
  },
  {
    id: "veneno",
    title: "Se tragó algo peligroso",
    when: "Medicinas, cloro, raticida, gasolina o keroseno, una pila de botón, un imán o una planta.",
    steps: [
      "Quítale lo que quede en la boca y en las manos.",
      "Pila de botón o imán: directo al hospital, aunque se vea bien. Cada minuto cuenta.",
      "Lleva el envase, o una foto de la etiqueta, y piensa cuánto pudo tomar y a qué hora.",
      "Si está dormido, convulsiona o respira mal, llama a emergencias.",
      "Si le cayó en los ojos o la piel: quita la ropa y lava con agua corriente 15 minutos.",
    ],
    never: ["Hacerlo vomitar.", "Darle leche, aceite, agua o carbón sin que lo indique un médico."],
    src: ["aap"],
  },
  {
    id: "agua",
    title: "Estuvo bajo el agua",
    when: "Tina, balde, pila, piscina, río o mar.",
    steps: ["Sácalo y mira si respira.", "Si no respira, empieza RCP ya. Primero dale 2 soplos.", "Que alguien llame a emergencias.", "Si respira, quítale la ropa mojada, sécalo y abrígalo."],
    never: ["Colgarlo de cabeza o apretarle la barriga para sacar el agua."],
    after: "Aunque respire y se vea bien, va a urgencias: puede empeorar horas después.",
    next: { id: "rcp", label: "Ver los pasos de RCP" },
    src: ["aap", "aha-2025"],
  },
  {
    id: "sangra",
    title: "Sangra una herida",
    when: "Un corte, un golpe en la boca o la nariz.",
    steps: ["Aprieta con una gasa o tela limpia 10 minutos seguidos, sin levantar para mirar.", "Si sigue, pon otra encima y sigue apretando camino a urgencias.", "Si para: lava con agua y jabón, y cubre.", "Nariz: sentado, inclinado hacia adelante, aprieta la parte blanda 10 minutos."],
    after: "Que lo vean si el corte es profundo, tiene los bordes abiertos, está en la cara, o lo mordió un animal.",
    src: ["aap"],
  },
  {
    id: "alacran",
    title: "Alacrán, culebra o araña",
    when: "Sabes o sospechas que lo picó o lo mordió.",
    steps: ["Al hospital de inmediato: en un bebé puede ser grave en minutos.", "Quieto y en brazos. Quita lo que apriete la zona.", "Lava con agua y jabón y, si es alacrán, paño frío.", "Si puedes sin riesgo, tómale una foto al animal."],
    never: ["Cortar, chupar, quemar o hacer torniquete.", "Perder tiempo en buscar al animal."],
    src: ["aap"],
  },
];

export function firstAidById(id: FirstAidId): FirstAid {
  return FIRST_AID.find((f) => f.id === id) ?? FIRST_AID[0];
}
