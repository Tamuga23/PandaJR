// Guía por etapa del primer año: qué está pasando, qué hace papá, qué hace mamá, qué hacen juntos y de qué
// estar pendientes. Mismo criterio que weeks.ts: un verbo, una acción y su porqué, en una o dos frases.
// La edad es la de cuidado (corregida si nació antes de la semana 37). Fuentes: ids de sources.ts.
import { stageForAge, type AgeParts, type StageId } from "./age";
import type { SourceId } from "./sources";

export type StageGuide = {
  now: string;
  forDad: string;
  forMom: string;
  together: string;
  watch: string;
  src: readonly SourceId[];
};

export const STAGE_GUIDE: Record<StageId, StageGuide> = {
  rn: {
    now: "Duerme casi todo el día en tramos cortos y come de 8 a 12 veces en 24 horas. Es normal que baje un poco de peso los primeros días y que lo recupere hacia las 2 semanas.",
    forDad: "Hazte cargo de los pañales y anótalos: los mojados dicen si está comiendo bien. Uno el primer día, dos el segundo, tres el tercero; desde el quinto, 6 o más.",
    forMom: "Ofrécele el pecho cada vez que busque, sin esperar a que llore. Si duele toda la toma o no se agarra, pide que te ayuden antes de salir del hospital.",
    together: "Antes del alta pregunten tres cosas: cómo limpiar el ombligo, si ya le pusieron la BCG y la vitamina K, y qué día es su primer control (entre los 3 y los 7 días).",
    watch: "Ve a urgencias si no quiere comer, si cuesta despertarlo, si el color amarillo baja del ombligo o si tiene 38\u00a0°C o más.",
    src: ["minsa-144", "minsa-146", "aap-fiebre", "aap"],
  },
  s2: {
    now: "Está más tiempo despierto y mira caras de cerca, a unos 20 o 30 cm. El cordón se seca y se cae solo, casi siempre antes de las 3 semanas.",
    forDad: "Toma un turno fijo de noche: cámbialo, sácale los gases y acuéstalo boca arriba en su cuna. Así ella duerme un tramo seguido, que es lo que más ayuda a recuperarse.",
    forMom: "El sangrado debe ir a menos. Si empapas una toalla en una hora o salen coágulos más grandes que un huevo, vayan a urgencias.",
    together: "Acepten a quien venga a cocinar o a lavar, y digan que no a quien esté enfermo. Todos se lavan las manos antes de cargarlo.",
    watch: "Fiebre de 38\u00a0°C o más es urgencia a esta edad, aunque se vea bien.",
    src: ["aap-fiebre", "cdc-mama", "aap"],
  },
  m1: {
    now: "Levanta la cabeza por momentos cuando está boca abajo y sigue una cara con la mirada. El llanto va en aumento: suele llegar a su punto más alto entre las 6 y las 8 semanas y después baja.",
    forDad: "Si llora y ya comió, está limpio y no tiene fiebre, prueba en orden: piel con piel, mecerlo, un ruido suave, salir a caminar. Si sientes que pierdes la paciencia, déjalo boca arriba en su cuna, sal 5 minutos y respira. Nunca lo sacudas.",
    forMom: "La tristeza de los primeros días ya debería haber pasado. Si llevas 2 semanas o más triste, ansiosa o sin ganas de nada, cuéntaselo a tu médico: tiene tratamiento.",
    together: "Empiecen una rutina corta de noche, siempre en el mismo orden: limpiarlo o bañarlo, pijama, toma, una canción y a la cuna.",
    watch: "Un llanto distinto, agudo o que no para, con fiebre, vómito verde o que no quiere comer: urgencias.",
    src: ["cdc-hitos", "minsa-146", "aap"],
  },
  m2: {
    now: "Aparece la sonrisa que responde a la tuya. Hace ruidos que no son llanto, reacciona a los sonidos fuertes y abre las manos por momentos.",
    forDad: "Lleva tú la cita de las vacunas: a los 2 meses toca el primer grupo grande. Deja libre la tarde, porque puede estar molesto y querer que lo carguen.",
    forMom: "Si vuelves pronto al trabajo, empieza a guardar leche un par de semanas antes: 4 horas fuera del refrigerador si no pasa de 25\u00a0°C, 4 días dentro.",
    together: "Conversen con él por turnos: hace un ruido, le responden y esperan. Así empieza a aprender a hablar.",
    watch: "Si no reacciona a los ruidos fuertes o no te mira a la cara, dilo en el control de los 2 meses.",
    src: ["cdc-hitos", "minsa-vacunas", "cdc-leche"],
  },
  m3: {
    now: "Sostiene mejor la cabeza, se mira las manos y llora menos. Algunos ya hacen un tramo largo de sueño en la noche; otros todavía no, y también es normal.",
    forDad: "El tiempo boca abajo es tuyo: acuéstate frente a él, cara a cara, 3 a 5 minutos cada vez. Sumen al menos 30 minutos repartidos en el día.",
    forMom: "Si aún no has ido a tu revisión completa después del parto, agéndala ya: debería quedar hecha antes de las 12 semanas.",
    together: "Revisen la cuna: colchón firme y sábana ajustada, nada más. Sin almohada, cobijas, peluches ni protectores.",
    watch: "Si ya intenta rodar, deja de envolverlo para dormir: podría quedar boca abajo sin poder mover los brazos.",
    src: ["oms-24h", "aap-sueno", "cdc-hitos", "acog"],
  },
  m4: {
    now: "Se ríe bajito, agarra lo que le pones en la mano y se lleva todo a la boca. El sueño puede volverse más cortado unas semanas: es parte de su desarrollo.",
    forDad: "En la primera dormida de la noche, acuéstalo con sueño pero despierto. Así aprende a dormirse sin que lo carguen.",
    forMom: "Pregunta en el control por el hierro, sobre todo si solo toma pecho: la reserva con la que nació empieza a bajar a esta edad.",
    together: "Todavía nada de comida, agua, té ni jugo. Hasta los 6 meses, solo leche materna o fórmula, también cuando hace calor.",
    watch: "Rodar llega de un día para otro. No lo dejes solo en la cama, el sofá o el cambiador, ni un segundo.",
    src: ["cdc-hitos", "minsa-144", "aap"],
  },
  m5: {
    now: "Alcanza juguetes, juega con los sonidos y se apoya en los brazos cuando está boca abajo. Se prepara para rodar y para sentarse.",
    forDad: "Tírate al piso y mira la casa a su altura: cables, monedas, pilas de botón, bolsas. Todo lo que quepa por un rollo de papel higiénico va arriba.",
    forMom: "Turnen la toma de la madrugada si toma biberón o leche extraída. Dormir un tramo de 4 o 5 horas cambia el día.",
    together: "Consigan lo mínimo para empezar a comer el próximo mes: silla con respaldo recto y correa, una cuchara blanda y un vasito sin tapa.",
    watch: "Una pila de botón o un imán tragados son una emergencia aunque se vea bien: ve al hospital de inmediato.",
    src: ["cdc-hitos", "aap"],
  },
  m6: {
    now: "Se sienta apoyándose en las manos, rueda y se interesa por tu plato. Ya puede empezar a comer; la leche sigue siendo lo principal.",
    forDad: "Dale tú la primera comida: 2 o 3 cucharadas de algo con hierro bien molido (pollo, carne, hígado o frijoles), cuando esté despierto y sin mucha hambre. Si escupe, no es que no le guste: está aprendiendo a tragar.",
    forMom: "Sigue con el pecho o la fórmula como hasta ahora. La comida se suma; no reemplaza la leche todavía.",
    together: "Aprendan hoy qué hacer si se atraganta: 5 golpes en la espalda y 5 compresiones en el pecho. Está en Primeros auxilios, y funciona sin señal.",
    watch: "Ronchas, hinchazón de labios o cara, vómitos repetidos o que le cueste respirar después de comer algo nuevo: urgencias.",
    src: ["unicef-comer", "minsa-144", "aha-2025", "cdc-hitos"],
  },
  m7: {
    now: "Se sienta cada vez con menos apoyo, pasa cosas de una mano a la otra y repite sonidos. Muchos empiezan a extrañar a los desconocidos.",
    forDad: "Siéntate con él a comer lo mismo que ustedes, sin sal: machacado con tenedor, ya no licuado. Los grumos blandos le enseñan a masticar.",
    forMom: "Si se despierta más de noche, puede ser que te extrañe. Una frase corta y una mano en el pecho suelen bastar, sin sacarlo de la cuna.",
    together: "Lean un cuento corto cada noche, aunque muerda el libro. Es el mejor hábito para su lenguaje, y dura años.",
    watch: "Baja el colchón de la cuna al nivel más bajo antes de que se siente solo o se pare.",
    src: ["unicef-comer", "cdc-hitos", "aap"],
  },
  m8: {
    now: "Muchos se arrastran o gatean a su manera; otros se saltan el gateo. Busca lo que se le cae y golpea dos objetos entre sí.",
    forDad: "Pon barreras en las escaleras, traba los muebles a la pared y guarda con llave limpiadores, medicinas y venenos. Hazlo este fin de semana: ya se mueve.",
    forMom: "Ofrécele agua en vasito con la comida, unos tragos. El jugo no hace falta.",
    together: "Jueguen a esconder un juguete bajo un trapo y dejen que lo encuentre. Aprende que las cosas siguen ahí aunque no las vea.",
    watch: "Nada de andaderas con ruedas: causan caídas graves y no enseñan a caminar.",
    src: ["cdc-hitos", "aap"],
  },
  m9: {
    now: "Se sienta solo, responde a su nombre y protesta cuando te vas. Dice sílabas repetidas, como «mamama» o «bababa», y empieza a agarrar comida con los dedos.",
    forDad: "Déjalo comer con las manos: trocitos blandos que puedas aplastar entre dos dedos. Ensucia, pero así aprende. Siempre sentado y contigo enfrente.",
    forMom: "Despídete siempre, aunque llore. Irte a escondidas lo asusta más que un adiós corto.",
    together: "Dile qué hacer en lugar de qué no hacer: «siéntate» funciona mejor que «no te pares».",
    watch: "Si no se sienta sin ayuda, no responde a su nombre o no hace sonidos con sílabas, coméntalo en el control.",
    src: ["cdc-hitos", "unicef-comer"],
  },
  m10: {
    now: "Se para agarrado de los muebles, señala o estira los brazos para pedir y entiende más de lo que dice.",
    forDad: "Nómbrale todo lo que señala: «el perro», «la luz». Cada vez que respondes a lo que le interesa, suma palabras.",
    forMom: "Revisa los pies: descalzo en casa se equilibra mejor. Los zapatos son para salir.",
    together: "Pónganse de acuerdo en dos o tres límites (cocina, enchufes, escaleras) y respondan los dos igual.",
    watch: "Un balde, una pila de agua o una tina con pocos centímetros bastan para ahogarse. Vacíalos y no lo dejes solo ni un segundo.",
    src: ["cdc-hitos", "aap"],
  },
  m11: {
    now: "Camina agarrado de los muebles, mete cosas en un recipiente y las saca, y dice adiós con la mano. Imita todo lo que haces.",
    forDad: "Inventa un ritual que sea solo de ustedes dos: el baño, el cuento o el paseo de la tarde. Lo va a esperar.",
    forMom: "Vayan pasando el biberón al vaso: la idea es dejarlo entre los 12 y los 18 meses.",
    together: "Agenden desde ya el control y las vacunas del año, y una primera visita al dentista.",
    watch: "Atragantamiento: nada de uvas enteras, maní entero, salchicha en rodajas, palomitas ni caramelos.",
    src: ["cdc-hitos", "minsa-144", "aap"],
  },
  m12: {
    now: "Da pasos agarrado o solo, dice «mamá» o «papá» con intención, entiende un «no» y agarra cositas con el índice y el pulgar.",
    forDad: "Tírate al piso a jugar 15 minutos sin teléfono. A esta edad, tu atención completa enseña más que cualquier juguete.",
    forMom: "Si quieres seguir dando pecho, sigue: la recomendación es hasta los 2 años o más. Ya puede tomar leche de vaca entera en vaso.",
    together: "Celebren. Pasaron un año aprendiendo a cuidarlo y a cuidarse.",
    watch: "Si perdió algo que ya hacía (balbucear, sentarse, mirarte), llama al pediatra sin esperar al control.",
    src: ["cdc-hitos", "minsa-144", "oms", "aap"],
  },
};

/** Prematuro que aún no llega a su fecha probable, o acaba de llegar: lo del alta y el cordón ya quedó atrás. */
export const PRETERM_GUIDE: StageGuide = {
  now: "Nació antes de tiempo: hasta su fecha probable crece como si siguiera adentro. Duerme más, come poco y seguido, y se cansa rápido. No lo compares con otros de su edad.",
  forDad: "Piel con piel todo lo que puedas, también tú: le ayuda a mantener el calor, a respirar tranquilo y a subir de peso.",
  forMom: "Si todavía se cansa al mamar, sácate leche 8 veces al día o más: así no baja la producción y es lo que mejor le cae.",
  together: "Manos lavadas siempre, pocas visitas y nadie con gripe cerca. Pregunten qué controles extra necesita: ojos, oído y peso.",
  watch: "Ve a urgencias si hace pausas al respirar, cambia de color, no quiere comer, cuesta despertarlo, o tiene menos de 36\u00a0°C o más de 37.5\u00a0°C en la axila.",
  src: ["minsa-146", "oms", "aap"],
};

/** La guía que le toca hoy. `care`: edad de cuidado (corregida si fue prematuro). */
export function guideFor(age: AgeParts, care: AgeParts): StageGuide {
  if (care.days < age.days && care.days < 7 && age.days >= 7) return PRETERM_GUIDE;
  return STAGE_GUIDE[stageForAge(care).id];
}
