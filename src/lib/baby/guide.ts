// Temas del primer año: sueño, comida, higiene, seguridad, llanto y cuidado de ustedes. Cada bloque dice a qué
// edad aplica (meses cumplidos de la edad de cuidado; `to` no se incluye) y de qué fuentes sale. La pantalla
// muestra primero lo que toca hoy y deja el resto a mano.
//
// Reglas de escritura: una acción por punto, con su porqué cuando ayuda. Sin dosis de medicinas. Lo que no es una
// recomendación oficial (ventanas de sueño, ideas de menú) se dice en el propio texto.
import { inMonths } from "./age";
import type { SourceId } from "./sources";

export type TopicId = "sueno" | "comer" | "higiene" | "seguridad" | "llanto" | "ustedes";

export type GuideBlock = {
  id: string;
  title: string;
  lead?: string;
  points?: readonly string[];
  /** Pasos en orden (se numeran). */
  steps?: readonly string[];
  /** Meses de la edad de cuidado en que aplica: desde (incluido) y hasta (sin incluir). */
  from?: number;
  to?: number;
  /** alarm: cuándo pedir ayuda. avoid: lo que no hay que hacer. */
  kind?: "alarm" | "avoid";
  src: readonly SourceId[];
};

export type Topic = { id: TopicId; title: string; desc: string; blocks: readonly GuideBlock[] };

// --- Sueño --------------------------------------------------------------------------------------------

const SUENO: Topic = {
  id: "sueno",
  title: "Sueño",
  desc: "Cuánto, cómo y dónde duerme",
  blocks: [
    {
      id: "sueno-seguro",
      title: "Dormir seguro, siempre igual",
      lead: "Vale para la noche y para cada siesta, con ustedes, con la abuela o con quien lo cuide.",
      points: [
        "Boca arriba, siempre. Es lo que más baja el riesgo de muerte súbita.",
        "Colchón firme y plano con la sábana bien ajustada, y nada más: sin almohada, cobija suelta, peluches, nido ni protectores.",
        "En el cuarto de ustedes, pero en su propia cuna, al menos los primeros 6 meses.",
        "Si se duerme en la silla del carro, el coche o la mecedora, pásalo a la cuna en cuanto puedas: inclinado, la cabeza se le va hacia adelante y le cierra el paso del aire.",
        "Ropa fresca: como mucho, una capa más de la que llevas tú. Si suda o tiene el pecho caliente, quítale una. En casa, sin gorro.",
        "El chupón al dormir también protege. Si toma pecho, espera a que la lactancia vaya bien, y no lo cuelgues con cordón.",
        "Nunca se duerman con él en un sofá o sillón. Si sientes que te duermes mientras come, pásate a la cama sin almohadas ni cobijas cerca y devuélvelo a su cuna al despertar.",
        "Nadie fuma cerca de él: ni en la casa, ni en el carro.",
      ],
      src: ["aap-sueno", "cdc-sueno"],
    },
    {
      id: "sueno-envolver",
      title: "Si lo envuelven",
      to: 4,
      points: [
        "Solo boca arriba, con una tela delgada, sin tapar la cara y con espacio para que mueva las caderas.",
        "Se deja en cuanto intenta rodar, casi siempre entre los 3 y los 4 meses: envuelto y boca abajo no puede apartar la cara.",
      ],
      src: ["aap-sueno"],
    },
    {
      id: "sueno-dia-noche",
      title: "Enséñale la diferencia entre el día y la noche",
      to: 3,
      points: [
        "De día: cortinas abiertas, ruido normal de la casa, háblale al cambiarlo.",
        "De noche: poca luz, voz baja, cambio y toma sin jugar, y de vuelta a la cuna.",
        "Todavía no hay horario que valga: se guía por el hambre. El orden come, juega un poco y duerme sí se puede empezar.",
      ],
      src: ["aap"],
    },
    {
      id: "sueno-senales",
      title: "Señales de que ya tiene sueño",
      points: [
        "Mirada perdida, bostezos, se frota los ojos o las orejas, voltea la cara, se pone inquieto.",
        "Acuéstalo en las primeras señales. Pasado de sueño cuesta más dormirlo y se despierta antes.",
      ],
      src: ["aap"],
    },
    {
      id: "sueno-rutina",
      title: "La rutina de la noche",
      from: 1,
      lead: "De 20 a 30 minutos, siempre en el mismo orden. Lo que lo duerme es la repetición.",
      steps: [
        "Bajen la luz y apaguen pantallas en el cuarto.",
        "Baño corto o limpieza con un paño.",
        "Pañal limpio y pijama fresca.",
        "Toma tranquila. Si ya tiene dientes, límpialos después de la toma.",
        "Un cuento o una canción, siempre los mismos.",
        "A la cuna con sueño, pero todavía despierto, boca arriba.",
      ],
      src: ["aap"],
    },
    {
      id: "sueno-despierta",
      title: "Si se despierta de noche",
      from: 4,
      points: [
        "Espera uno o dos minutos antes de entrar: muchas veces se vuelve a dormir solo.",
        "Si sigue, entra sin prender la luz: una mano en el pecho, una frase corta y siempre la misma, sin sacarlo de la cuna si no hace falta.",
        "Desde los 6 meses, si sube bien de peso, pregunta al pediatra si todavía necesita comer de noche.",
        "Túrnense: una noche uno, otra noche el otro, o la noche partida a la mitad.",
      ],
      src: ["aap"],
    },
    {
      id: "sueno-cuatro",
      title: "El bajón de los 4 meses",
      from: 3,
      to: 6,
      lead: "Su sueño madura y empieza a despertarse entre ciclos. Suele durar unas semanas; no es un retroceso.",
      points: [
        "Mantengan la rutina aunque parezca que no sirve.",
        "Dale una siesta más temprano si llega agotado a la noche.",
        "No empieces con comida para que duerma más: no funciona, y todavía no le toca.",
      ],
      src: ["aap"],
    },
    {
      id: "sueno-rueda",
      title: "Si rueda dormido",
      from: 4,
      points: [
        "Acuéstalo boca arriba siempre. Si ya sabe rodar solo hacia los dos lados, no hace falta regresarlo.",
        "Revisa que en la cuna no haya nada con lo que pueda taparse la cara.",
      ],
      src: ["aap-sueno"],
    },
    {
      id: "sueno-separacion",
      title: "Cuando llora porque te vas",
      from: 7,
      points: [
        "Ya sabe que existes aunque no te vea, y te reclama. Es apego, no maña.",
        "Jueguen mucho a esconderse y aparecer de día.",
        "De noche: despedida corta, vuelve cada pocos minutos a calmarlo con la voz, sin empezar a jugar.",
      ],
      src: ["aap", "cdc-hitos"],
    },
    {
      id: "sueno-ayuda",
      title: "Háblalo con el pediatra si",
      kind: "alarm",
      points: [
        "Ronca fuerte casi todas las noches o suda mucho al dormir.",
        "Duerme mucho menos o mucho más de lo esperado para su edad y además come poco o está decaído.",
        "Hace pausas al respirar de más de 15 o 20 segundos, o cambia de color: eso es urgencia.",
      ],
      src: ["aap"],
    },
  ],
};

// --- Comer --------------------------------------------------------------------------------------------

const COMER: Topic = {
  id: "comer",
  title: "Comer",
  desc: "Pecho, biberón y primeras comidas",
  blocks: [
    {
      id: "comer-bien",
      title: "Cómo saber que está comiendo bien",
      to: 6,
      points: [
        "Come de 8 a 12 veces en 24 horas las primeras semanas; después, algo menos.",
        "Desde el quinto día moja 6 pañales o más en 24 horas.",
        "Se oye que traga, y termina relajado, con las manos abiertas.",
        "Sube de peso en cada control. Es la prueba que manda.",
        "Las primeras semanas, si pasan 4 horas sin comer, despiértalo. Cuando ya recuperó su peso al nacer, pregunta si pueden dejarlo dormir.",
      ],
      src: ["minsa-146", "aap"],
    },
    {
      id: "comer-agarre",
      title: "El agarre, paso a paso",
      to: 4,
      steps: [
        "Ella cómoda y con la espalda apoyada; el bebé de frente, barriga con barriga, con la cabeza y el cuerpo en línea.",
        "La nariz del bebé a la altura del pezón. Roza su labio y espera a que abra grande la boca.",
        "Acerca el bebé al pecho, no el pecho al bebé.",
        "Debe agarrar gran parte de la areola, no solo la punta: labio de abajo hacia afuera y la barbilla tocando el pecho.",
        "Si duele después de los primeros segundos, mete un dedo limpio en la esquina de su boca, sepáralo y vuelvan a empezar.",
      ],
      src: ["oms", "aap"],
    },
    {
      id: "comer-duele",
      title: "Si duele, se agrieta o parece que no alcanza",
      to: 6,
      points: [
        "Casi siempre es el agarre. Pide que alguien con experiencia mire una toma completa: en el hospital, en el centro de salud o con una asesora de lactancia.",
        "Unas gotas de la misma leche sobre el pezón al terminar, y al aire.",
        "La leche se produce según cuánto se saca: más tomas dan más leche.",
        "Papá: agua y algo de comer para ella en cada toma. Da mucha sed.",
        "Pecho rojo, caliente y duro con fiebre de 38\u00a0°C: puede ser una infección, y se trata hoy mismo, con su médico o en urgencias. Puede seguir dando pecho.",
      ],
      src: ["aap", "cdc-mama"],
    },
    {
      id: "comer-guardar",
      title: "Guardar la leche materna",
      points: [
        "Recién extraída: hasta 4 horas fuera, si no pasa de 25\u00a0°C. Con nuestro calor casi siempre hace más: refrigérala de una vez.",
        "En el refrigerador, al fondo y no en la puerta: hasta 4 días.",
        "En el congelador: lo mejor es usarla antes de 6 meses; aguanta hasta 12.",
        "Descongelada: 24 horas en el refrigerador, o 1 a 2 horas fuera. No se vuelve a congelar.",
        "Lo que sobra en el biberón después de una toma dura 2 horas. Después se bota.",
        "Caliéntala en un recipiente con agua tibia, nunca en microondas: quema por partes. Mézclala girando, sin batir.",
        "Pon fecha y hora a cada bolsa, y usa primero la más vieja.",
      ],
      src: ["cdc-leche"],
    },
    {
      id: "comer-formula",
      title: "Preparar la fórmula sin errores",
      steps: [
        "Lávate las manos y usa un biberón limpio. Esterilízalo una vez al día los primeros 2 o 3 meses: 5 minutos en agua hirviendo.",
        "Hierve el agua 1 minuto. El polvo no es estéril, así que la OMS pide mezclarla todavía caliente, a 70\u00a0°C o más: es lo que mata las bacterias. Importa sobre todo antes de los 2 meses y en prematuros.",
        "Primero el agua, después el polvo, con la cuchara de la lata al ras. Ni más ni menos: aguada no alimenta y espesa puede enfermarlo.",
        "Tapa, gira hasta disolver y enfría bajo el chorro. Prueba unas gotas en tu muñeca: tibia, no caliente.",
        "Úsala antes de 2 horas, o guárdala en el refrigerador hasta 24. Si ya empezó a tomarla, 1 hora y se bota.",
      ],
      src: ["aap-biberon", "oms", "cdc"],
    },
    {
      id: "comer-biberon",
      title: "Cómo darle el biberón",
      points: [
        "Semisentado, con el biberón casi horizontal, para que él marque el ritmo.",
        "Haz pausas. Si voltea la cara o se relaja, ya terminó: no lo obligues a acabarlo.",
        "Nunca lo dejes solo con el biberón apoyado ni se lo dejes en la cuna: puede ahogarse, y daña los dientes.",
        "Si también toma pecho, que se lo des tú y que ella no esté cerca las primeras veces: lo acepta mejor.",
      ],
      src: ["aap"],
    },
    {
      id: "comer-gases",
      title: "Gases, hipo y regurgitación",
      to: 7,
      points: [
        "Sácale el aire a la mitad y al final: contra tu hombro, o sentado en tu pierna sosteniéndole la barbilla.",
        "Déjalo erguido 20 o 30 minutos después de comer.",
        "Regurgitar un poco después de comer es normal si sube de peso y está contento. Mejora cuando se sienta.",
        "El hipo no le molesta y se va solo.",
        "Vómito con fuerza en cada toma, verde o con sangre, o que no sube de peso: que lo vean hoy.",
      ],
      src: ["aap"],
    },
    {
      id: "comer-vitaminas",
      title: "Vitamina D y hierro",
      points: [
        "Vitamina D: el MINSA la indica desde los primeros días (400 UI al día) y la leche materna casi no tiene. Cuántas gotas son depende de la marca: que el pediatra lo escriba.",
        "Hierro: el MINSA lo da desde los 6 meses, junto con vitamina A. Si nació antes de tiempo o con bajo peso, empieza antes: pregunta en el primer control.",
        "No le des vitaminas ni tónicos por tu cuenta: de más también hacen daño.",
      ],
      src: ["minsa-146", "minsa-144"],
    },
    {
      id: "comer-listo",
      title: "¿Ya está listo para comer?",
      from: 5,
      to: 7,
      lead: "Alrededor de los 6 meses, y cuando hace estas tres cosas:",
      points: [
        "Se sienta con apoyo y sostiene bien la cabeza.",
        "Se interesa por tu comida y abre la boca cuando le acercas la cuchara.",
        "Ya no empuja con la lengua todo lo que le pones en la boca.",
      ],
      src: ["unicef-comer", "aap"],
    },
    {
      id: "comer-empezar",
      title: "Las primeras comidas",
      from: 6,
      to: 8,
      points: [
        "Empieza con 2 o 3 cucharadas, 2 veces al día, después de una toma y con él despierto y tranquilo.",
        "Hierro desde el primer día: pollo, carne, hígado, frijoles o huevo, bien cocidos y molidos.",
        "Al principio, un alimento nuevo cada 3 días más o menos, para saber qué le cae mal.",
        "La cara de asco no es un no: puede necesitar probar algo 10 o 15 veces.",
        "La leche materna o la fórmula sigue siendo lo principal hasta el año.",
      ],
      src: ["unicef-comer", "minsa-144", "aap"],
    },
    {
      id: "comer-texturas",
      title: "Texturas: que cambien con él",
      from: 6,
      points: [
        "6 meses: machacado espeso, que no se caiga de la cuchara. No hace falta licuar.",
        "7 a 8 meses: grumos blandos, machacado con tenedor.",
        "9 a 11 meses: trocitos blandos que puedas aplastar entre dos dedos, para que los agarre solo.",
        "12 meses: lo mismo que ustedes, en pedazos pequeños.",
        "Si se queda en papillas lisas después de los 9 meses, le va a costar más masticar.",
      ],
      src: ["unicef-comer", "aap"],
    },
    {
      id: "comer-alergenos",
      title: "Huevo, maní y pescado",
      from: 6,
      points: [
        "Retrasarlos no evita la alergia: se ofrecen desde los 6 meses, ya con otros alimentos encima.",
        "De uno en uno, poca cantidad, en casa y de día, para poder verlo 2 horas.",
        "Maní: nunca entero. Una puntita de mantequilla de maní lisa disuelta en su papilla.",
        "Huevo y pescado, bien cocidos y sin espinas.",
        "Si tiene dermatitis fuerte o ya reaccionó a un alimento, háblalo antes con el pediatra.",
        "Ronchas, labios hinchados, vómitos seguidos o dificultad para respirar: emergencias.",
      ],
      src: ["aap", "cdc"],
    },
    {
      id: "comer-ideas",
      title: "Con lo que hay en casa",
      from: 6,
      lead: "Ideas, no un menú oficial. Sin sal y sin azúcar; cocido y a tibio.",
      points: [
        "Frijoles molidos con un poco de aguacate.",
        "Hígado de pollo con ayote o papa.",
        "Pollo desmenuzado con arroz bien cocido y zanahoria.",
        "Yema y clara bien cocidas con plátano maduro.",
        "Pescado sin espinas con quequisque o yuca, muy blandos.",
        "Avena cocida con banano. De fruta: papaya, mango, melón o sandía sin semillas.",
        "Desde los 9 meses: tortilla blanda en tiritas, gallo pinto machacado sin sal.",
      ],
      src: ["unicef-comer"],
    },
    {
      id: "comer-agua",
      title: "Agua y vaso",
      from: 6,
      points: [
        "Desde los 6 meses, unos tragos de agua hervida o segura con la comida. No sustituye la leche.",
        "En vaso pequeño sin tapa, sostenido por ti. Se va a mojar: así aprende.",
        "Ni jugo, ni fresco, ni gaseosa, ni té, ni café. La fruta, entera o machacada.",
        "La idea es dejar el biberón entre los 12 y los 18 meses.",
      ],
      src: ["cdc", "aap"],
    },
    {
      id: "comer-vaca",
      title: "Leche de vaca",
      from: 11,
      points: [
        "Como bebida, desde los 12 meses: entera, pasteurizada y en vaso.",
        "Unas 2 tazas al día. Más de 3 le quita el hambre y puede causarle anemia.",
        "Si sigue tomando pecho, no la necesita. La OMS recomienda seguir hasta los 2 años o más.",
      ],
      src: ["aap", "oms"],
    },
    {
      id: "comer-todavia-no",
      title: "Todavía no",
      kind: "avoid",
      points: [
        "Antes de los 6 meses: agua, té, jugos, atoles o papillas, aunque haga calor.",
        "Antes del año: miel, ni una gota (puede causar botulismo), ni en el chupón.",
        "Antes del año: leche de vaca como bebida. Queso o yogur pasteurizados, sí, desde los 6 meses.",
        "Sal, azúcar, consomé en cubo, embutidos, gaseosas y golosinas.",
        "Leche, cuajada o queso sin pasteurizar; huevo, carne o pescado crudos o a medio cocer.",
        "Lo que atraganta: uvas enteras, maní y semillas enteras, salchicha en rodajas, palomitas, zanahoria cruda, caramelos, mamones, jocotes.",
      ],
      src: ["unicef-comer", "aap", "cdc"],
    },
    {
      id: "comer-atraganta",
      title: "Arcadas no es atragantarse",
      from: 6,
      points: [
        "Arcada: hace ruido, tose, se pone rojo y saca la comida. Es normal y lo protege. Déjalo y quédate tranquilo.",
        "Atragantamiento: no hace ruido, no puede toser ni llorar, se pone morado. Ahí actúas ya: está en Primeros auxilios.",
        "Siempre sentado, siempre acompañado, sin pantallas y nunca comiendo en el carro.",
      ],
      src: ["aha-2025", "aap"],
    },
  ],
};

// --- Higiene y cuidado diario -------------------------------------------------------------------------

const HIGIENE: Topic = {
  id: "higiene",
  title: "Higiene y cuidado",
  desc: "Ombligo, baño, pañal, piel y dientes",
  blocks: [
    {
      id: "hig-ombligo",
      title: "El ombligo",
      to: 2,
      points: [
        "Manos limpias, y el pañal doblado por debajo para que le dé el aire.",
        "La Academia Americana de Pediatría pide solo mantenerlo limpio y seco. El MINSA indica limpiarlo con clorhexidina al 4 % o alcohol. Hagan lo que les digan en su hospital, y solo eso.",
        "Nunca yodo, café, ceniza, talco, monedas ni fajeros apretados.",
        "Se cae solo entre la primera y la tercera semana. No lo jales, aunque cuelgue de un hilo. Unas gotitas de sangre al caer son normales.",
        "Rojo alrededor, caliente, con pus o mal olor: urgencias el mismo día.",
      ],
      src: ["minsa-146", "aap"],
    },
    {
      id: "hig-bano-esponja",
      title: "Los primeros baños: con esponja",
      to: 1,
      lead: "Hasta que se caiga el cordón y seque el ombligo, sin sumergirlo.",
      points: [
        "Dos o tres veces por semana bastan. A diario, cara, cuello, manos y la zona del pañal.",
        "Destapa solo la parte que limpias y ve de la cara hacia abajo. Ojos: de adentro hacia afuera, con un algodón distinto para cada uno.",
        "Si acaba de nacer, espera al menos 24 horas para el primer baño. La grasa blanca de la piel lo protege.",
      ],
      src: ["oms", "aap"],
    },
    {
      id: "hig-bano",
      title: "El baño en tina",
      lead: "Cuando el cordón ya se cayó y el ombligo está seco.",
      steps: [
        "Ten todo a mano antes de empezar: toalla abierta, pañal, ropa, jabón suave sin perfume.",
        "Agua: 5 a 8 cm, tibia. Pruébala con el codo: ni fría ni caliente (unos 37\u00a0°C).",
        "Entra primero los pies. Un brazo le sostiene la cabeza y los hombros todo el tiempo.",
        "Cara solo con agua. Jabón en pliegues y pañal. El pelo al final, para que no se enfríe.",
        "De 5 a 10 minutos. Sécalo sin frotar, sobre todo los pliegues del cuello, las axilas y las ingles.",
      ],
      src: ["aap"],
    },
    {
      id: "hig-bano-regla",
      title: "La regla del agua",
      kind: "alarm",
      points: [
        "Una mano sobre él siempre. Si suena el teléfono o el timbre, no contestes, o llévatelo contigo envuelto.",
        "Un bebé se ahoga en 5 cm de agua, en silencio y en segundos. El asiento de baño no lo cuida.",
        "Vacía la tina, los baldes y las pilas al terminar.",
      ],
      src: ["aap"],
    },
    {
      id: "hig-panal",
      title: "Cambiar el pañal",
      steps: [
        "Todo a mano, y una mano sobre él. Si rueda, cámbialo en el piso.",
        "Limpia de adelante hacia atrás, siempre, para no llevar bacterias a la orina.",
        "Agua y algodón o toallitas sin perfume. Entre los pliegues también.",
        "Seca a toquecitos y deja la piel al aire un momento.",
        "Capa fina de crema con óxido de zinc si la piel está rosada.",
        "Lávate las manos. Cada vez.",
      ],
      points: [
        "Niña: los primeros días puede salir flujo blanco o unas gotas de sangre. Es por las hormonas de la mamá.",
        "Niño: no le bajes la piel del pene. Se despega sola con los años.",
      ],
      src: ["aap"],
    },
    {
      id: "hig-panales-cuenta",
      title: "Qué dicen los pañales",
      points: [
        "Pipí: uno el primer día, dos el segundo, tres el tercero; desde el quinto, 6 o más en 24 horas, de color claro.",
        "Popó: negro y pegajoso 2 o 3 días (meconio), después verdoso y luego amarillo mostaza con grumos si toma pecho, o más pastoso con fórmula.",
        "Desde el primer mes, con pecho puede hacer en cada toma o cada varios días. Si es blando y está bien, no es estreñimiento.",
        "Blanco, gris o como arcilla: que lo vean hoy. Rojo, o negro después de la primera semana: puede ser sangre, y antes de los 2 meses es urgencia.",
      ],
      src: ["aap", "minsa-146"],
    },
    {
      id: "hig-rozadura",
      title: "Rozadura",
      points: [
        "Cámbialo más seguido, también una vez en la noche. Agua en lugar de toallitas hasta que sane.",
        "Pañal abierto 10 minutos, varias veces al día.",
        "Crema de óxido de zinc en capa gruesa. No hace falta quitarla toda en cada cambio.",
        "Sin talco: si lo respira, le daña los pulmones. Sin maicena ni cremas con cortisona que no te hayan recetado.",
        "Si en 3 días no mejora, o hay puntitos rojos alrededor, ampollas o pus, que lo vea el pediatra: puede ser hongo.",
      ],
      src: ["aap"],
    },
    {
      id: "hig-calor",
      title: "Piel y calor",
      points: [
        "Ropa de algodón, floja y de una sola capa. Tócale el pecho o la nuca para saber si tiene calor: manos y pies fríos no dicen nada.",
        "Sarpullido de calor (granitos rojos en cuello, pecho y pliegues): fresco, baño corto y sin cremas. Se quita solo.",
        "Granitos blancos en la nariz y acné de recién nacido: no se tocan.",
        "Costra láctea: un poco de aceite mineral, 15 minutos, cepillo suave y lavar.",
        "Con mucho calor pide comer más seguido. Antes de los 6 meses, más pecho o fórmula; nunca agua.",
      ],
      src: ["aap"],
    },
    {
      id: "hig-sol",
      title: "Sol",
      points: [
        "Antes de los 6 meses: sombra, sombrero y manga larga delgada. Evita de 10 de la mañana a 4 de la tarde.",
        "El protector solar es para después de los 6 meses: SPF 30 o más, con óxido de zinc. Antes, solo en zonas pequeñas y si no hay sombra.",
        "Los baños de sol no curan el color amarillo. Si está amarillo, lo ve un médico.",
      ],
      src: ["aap"],
    },
    {
      id: "hig-mosquitos",
      title: "Mosquitos y dengue",
      points: [
        "Mosquitero en la cuna y en el coche, de día y de noche: el mosquito del dengue pica de día.",
        "Antes de los 2 meses, ningún repelente. Desde los 2, con DEET (10 a 30 %) o picaridina, una vez al día. Nunca en manos, ojos, boca o heridas.",
        "Aceite de eucalipto limón, no antes de los 3 años.",
        "Ponlo en tus manos y luego en él; al volver a casa, lávalo.",
        "Vacíen cada semana todo lo que junte agua: pilas, floreros, llantas, baldes.",
        "Entre los 4 y los 12 meses el dengue puede ser más grave: con fiebre, que lo vean pronto.",
      ],
      src: ["cdc-dengue", "cdc-repelente", "aap"],
    },
    {
      id: "hig-unas",
      title: "Uñas, nariz, oídos y ojos",
      points: [
        "Uñas: lima suave o cortaúñas de bebé, dormido o después del baño.",
        "Nariz tapada: 2 o 3 gotas de suero fisiológico en cada lado y, si hace falta, aspirador. Antes de comer y de dormir.",
        "Oídos: solo por fuera, con la punta de la toalla. Nada de cotonetes.",
        "Ojos con lagaña: algodón con agua hervida ya fría, de adentro hacia afuera. Si hay pus o el párpado se hincha, hoy al médico.",
      ],
      src: ["minsa-146", "aap"],
    },
    {
      id: "hig-dientes",
      title: "Encías y dientes",
      from: 3,
      points: [
        "Antes del primer diente: un paño húmedo por las encías después de la última toma.",
        "Desde el primer diente (muchas veces entre los 6 y los 10 meses): cepillo blando dos veces al día, con pasta con flúor del tamaño de un grano de arroz.",
        "Nada dulce en el chupón, ni biberón en la cuna.",
        "Primera visita al dentista: cuando salga el primer diente o, a más tardar, al año.",
        "Si le molestan las encías: mordedor frío, no congelado, o tu dedo limpio. Sin geles con benzocaína ni collares de ámbar.",
        "Los dientes no dan fiebre de 38\u00a0°C ni diarrea. Si los tiene, busca otra causa.",
      ],
      src: ["aap"],
    },
    {
      id: "hig-limpieza",
      title: "Lo que toca y se lleva a la boca",
      points: [
        "Manos lavadas con agua y jabón antes de cargarlo, de darle de comer y después de cada pañal. Es lo que más enfermedades evita.",
        "Ropa nueva: lávala antes de estrenarla, con jabón sin perfume.",
        "Chupón: hiérvelo antes del primer uso. No lo limpies con tu boca.",
        "Juguetes que muerde: agua y jabón una vez por semana, o si se caen en la calle.",
      ],
      src: ["aap"],
    },
  ],
};

// --- Seguridad ----------------------------------------------------------------------------------------

const SEGURIDAD: Topic = {
  id: "seguridad",
  title: "Seguridad",
  desc: "En casa, en el carro y con otras personas",
  blocks: [
    {
      id: "seg-carro",
      title: "En el carro",
      points: [
        "Silla mirando hacia atrás, en el asiento de atrás, desde el día que sale del hospital. Así, hasta los 2 años o más.",
        "Nunca adelante si hay bolsa de aire, ni en brazos, ni compartiendo tu cinturón.",
        "Correas a la altura de los hombros o un poco abajo, broche a la altura de las axilas, y tan ajustadas que no puedas pellizcar la cinta.",
        "La silla no debe moverse más de 2 o 3 cm si la jalas de la base. Practica antes de que nazca.",
        "Nunca lo dejes solo en el carro, ni con la ventana abierta: en minutos se vuelve un horno. Deja tu teléfono o tu bolso atrás, junto a él.",
        "En moto, no.",
      ],
      src: ["aap", "cdc"],
    },
    {
      id: "seg-visitas",
      title: "Visitas, besos y salidas",
      to: 3,
      points: [
        "Manos lavadas, sin besos en la cara ni en las manos, y nadie con gripe, fiebre o fuego en la boca: el herpes labial puede ser gravísimo en un recién nacido.",
        "Los primeros 2 meses, evita lugares cerrados y llenos. Un paseo a la sombra, sí.",
        "Quienes lo cuidan deberían tener al día la vacuna de la tos ferina (Tdap) y la de la gripe.",
        "Tú eres el portero: decir que no es cuidarlos.",
      ],
      src: ["aap", "cdc"],
    },
    {
      id: "seg-casa-0",
      title: "La casa, de 0 a 3 meses",
      to: 4,
      points: [
        "Nunca solo en el cambiador, la cama o el sofá. Si tienes que soltarlo: al piso o a la cuna.",
        "Nada de cargar café o sopa con él en brazos.",
        "Calentador de agua a menos de 49\u00a0°C, si tienes.",
        "Nada colgando del cuello: ni cordones, ni cadenas, ni chupón con cinta.",
        "Las mascotas no se quedan solas con él, ni la más mansa.",
      ],
      src: ["aap"],
    },
    {
      id: "seg-casa-4",
      title: "La casa, de 4 a 7 meses",
      from: 3,
      to: 8,
      points: [
        "Revisa el piso a su altura. Lo que cabe por un rollo de papel higiénico lo puede ahogar.",
        "Pilas de botón e imanes, bajo llave. Una pila tragada quema por dentro en 2 horas y dos imanes perforan el intestino.",
        "Baja el colchón de la cuna cuando empiece a apoyarse en las manos. Quita el móvil cuando se siente.",
        "Cables, cortinas con cordón y bolsas plásticas, lejos de la cuna.",
      ],
      src: ["aap"],
    },
    {
      id: "seg-casa-8",
      title: "La casa, desde que se mueve",
      from: 6,
      points: [
        "Barreras arriba y abajo de las escaleras. La de arriba, atornillada a la pared.",
        "Muebles y televisor sujetos a la pared: se trepa y se le vienen encima.",
        "Medicinas, cloro, raticida, gasolina y desinfectante, arriba y con llave, siempre en su envase. Nunca en botella de gaseosa.",
        "En la cocina: mangos de las ollas hacia adentro, y él fuera de la zona donde cocinas.",
        "Tapas en los enchufes, y fuera extensiones y manteles que cuelguen.",
        "Pilas, baldes, barriles y pozos tapados. Baño con la puerta cerrada.",
        "Guarda a mano el número de emergencias y dónde queda el hospital con pediatría más cercano.",
      ],
      src: ["aap"],
    },
    {
      id: "seg-no-compres",
      title: "Mejor no",
      kind: "avoid",
      points: [
        "Andadera con ruedas: caídas graves por las escaleras, y no enseña a caminar.",
        "Protectores de cuna, nidos, cuñas, almohadas para la cabeza y mecedoras para dormir.",
        "Collares de ámbar o cualquier collar.",
        "Pantallas antes del año: la OMS recomienda cero. Una videollamada con los abuelos no cuenta.",
        "Más de una hora seguida amarrado en el coche, la silla o el portabebés, si está despierto.",
      ],
      src: ["aap-sueno", "oms-24h", "aap"],
    },
    {
      id: "seg-humo",
      title: "Humo",
      points: [
        "Ni cigarro, ni vapeador, ni leña cerca de él: sube el riesgo de muerte súbita, bronquitis y otitis.",
        "Quien fumó afuera se cambia la camisa y se lava las manos antes de cargarlo.",
      ],
      src: ["cdc-sueno", "aap"],
    },
  ],
};

// --- Llanto -------------------------------------------------------------------------------------------

const LLANTO: Topic = {
  id: "llanto",
  title: "Llanto",
  desc: "Qué pide y cómo calmarlo",
  blocks: [
    {
      id: "llanto-lista",
      title: "La lista, en orden",
      steps: [
        "¿Tiene hambre? Es lo más común. Se chupa las manos y busca con la boca antes de llorar.",
        "¿Pañal, calor, frío, una etiqueta, un pelo enredado en un dedo?",
        "¿Aire? Ponlo erguido y sácaselo.",
        "¿Sueño? Menos luz, menos ruido, menos gente.",
        "¿Quiere brazos? No se malcría por cargarlo: los primeros meses lo necesita.",
        "Tómale la temperatura si está raro o caliente.",
      ],
      src: ["aap"],
    },
    {
      id: "llanto-calmar",
      title: "Cómo calmarlo",
      to: 5,
      points: [
        "Piel con piel: él en pañal, sobre tu pecho sin camisa, con una manta en la espalda.",
        "Cárgalo boca abajo sobre tu antebrazo, con la cabeza en el codo.",
        "Mécelo despacio y constante, con un «shhh» cerca del oído, más o menos tan fuerte como su llanto.",
        "Un paseo, el ruido de un abanico o un baño tibio.",
        "Prueba cada cosa unos 5 minutos antes de cambiar. Cambiar muy rápido lo altera más.",
      ],
      src: ["aap"],
    },
    {
      id: "llanto-colico",
      title: "Cólico",
      to: 5,
      lead: "Llora 3 horas o más al día, casi siempre en la tarde o la noche, y el resto del tiempo está sano y sube de peso.",
      points: [
        "Empieza hacia las 2 o 3 semanas, tiene su pico a las 6 a 8 y casi siempre se va a los 3 o 4 meses.",
        "No es culpa de nadie, ni de la leche.",
        "No le des anís, tés, agua ni gotas sin preguntar.",
        "Avisa al pediatra para descartar otra causa.",
      ],
      src: ["aap"],
    },
    {
      id: "llanto-pausa",
      title: "Cuando ya no puedes más",
      kind: "alarm",
      lead: "Le pasa a casi todos los papás. Lo que importa es qué haces en ese minuto.",
      steps: [
        "Déjalo boca arriba en su cuna. Ahí está seguro.",
        "Sal del cuarto y cierra la puerta. Respira 5 o 10 minutos.",
        "Llama a tu pareja, a tu mamá o a un amigo y dile: «necesito que vengas».",
        "Vuelve a verlo cuando estés tranquilo.",
      ],
      points: ["Nunca lo sacudas, ni un segundo: causa daño cerebral o la muerte. Si alguien lo sacudió, llévalo a urgencias y dilo, aunque se vea bien."],
      src: ["aap"],
    },
    {
      id: "llanto-raro",
      title: "Llévalo a que lo vean si",
      kind: "alarm",
      points: [
        "El llanto es agudo, muy débil o distinto al de siempre.",
        "Llora sin parar más de 2 horas y nada lo calma.",
        "Llora más cuando lo cargas o al moverle un brazo o una pierna.",
        "Además tiene fiebre, vómito verde, la barriga dura, sangre en el popó, o no quiere comer.",
      ],
      src: ["minsa-146", "aap"],
    },
  ],
};

// --- Ustedes: posparto, ánimo, pareja, trámites -------------------------------------------------------

const USTEDES: Topic = {
  id: "ustedes",
  title: "Ustedes dos",
  desc: "Recuperación, ánimo, trabajo y papeles",
  blocks: [
    {
      id: "ust-recuperacion",
      title: "La recuperación de ella, primeras 6 semanas",
      to: 2,
      points: [
        "Sangrado: rojo los primeros días, después rosado y café. Dura de 4 a 6 semanas y debe ir a menos.",
        "Cólicos al dar pecho los primeros días: el útero está volviendo a su tamaño.",
        "Dormir cuando él duerme no siempre se puede. Un tramo de 4 horas seguidas al día sí: organícenlo entre los dos.",
        "Comer, tomar agua y orinar seguido. Caminar un poco desde el primer día ayuda a evitar coágulos.",
        "Contacto con su médico en las primeras 3 semanas y revisión completa antes de las 12.",
      ],
      src: ["acog", "cdc-mama"],
    },
    {
      id: "ust-parto",
      title: "Puntos o cesárea",
      to: 3,
      points: [
        "Puntos: agua tibia después de orinar, secar a toquecitos, y frío envuelto en tela los primeros días.",
        "Cesárea: no cargar nada más pesado que el bebé hasta que el médico lo autorice, y sostener la herida con una almohada al toser o reír.",
        "Papá: durante esas semanas tú te agachas, tú cargas y tú levantas al bebé de la cuna.",
        "Herida roja, caliente, que se abre o supura, o fiebre de 38\u00a0°C: a urgencias, sin esperar a la cita.",
      ],
      src: ["acog", "cdc-mama"],
    },
    {
      id: "ust-animo",
      title: "Tristeza o depresión: cómo distinguirlas",
      to: 13,
      points: [
        "Los primeros días es común llorar sin motivo y sentirse desbordada. Mejora sola antes de 2 semanas.",
        "Si pasan 2 semanas, o si es muy fuerte antes, ya no es «normal»: tristeza o ansiedad casi todo el día, no poder dormir ni cuando él duerme, no sentir nada por el bebé, creer que es mala madre.",
        "Es una enfermedad frecuente y tiene tratamiento, también dando pecho. Pide la cita tú si ella no puede.",
        "Ideas de hacerse daño o de hacerle daño al bebé: es una emergencia. No la dejes sola.",
      ],
      src: ["cdc-mama", "acog"],
    },
    {
      id: "ust-papa",
      title: "También te puede pasar a ti",
      points: [
        "Cerca de 1 de cada 10 papás se deprime en el primer año. En los hombres suele verse como irritabilidad, encierro en el trabajo o en el teléfono, o beber más.",
        "Pregúntate: en las últimas 2 semanas, ¿casi todos los días sin ganas de nada, o decaído? Si es que sí, cuéntaselo a un médico.",
        "Hablar con otro papá que ya pasó por esto ayuda más de lo que parece.",
      ],
      src: ["aap"],
    },
    {
      id: "ust-equipo",
      title: "Repartirse sin pelear",
      points: [
        "Dividan por tareas completas, no por «ayudar»: el que tiene los pañales también compra los pañales.",
        "Diez minutos al final del día: qué funcionó, qué no, quién toma la noche.",
        "Aprende tú a hacerlo a tu manera. Si lo hace siempre ella, solo ella sabrá.",
        "Una salida de los dos, aunque sea a la esquina, en cuanto se sientan listos.",
      ],
      src: ["aap"],
    },
    {
      id: "ust-intimidad",
      title: "Sexo y otro embarazo",
      to: 13,
      points: [
        "Cuando ella tenga ganas y no le duela; muchos médicos recomiendan esperar a la revisión de las 4 a 6 semanas.",
        "Puede quedar embarazada antes de que le vuelva la regla. Hablen del método anticonceptivo desde el primer control.",
        "Lo recomendado es dejar pasar al menos 18 meses antes del siguiente embarazo.",
      ],
      src: ["acog"],
    },
    {
      id: "ust-tramites",
      title: "Papeles en Nicaragua",
      to: 13,
      points: [
        "Constancia de nacimiento: pídela en el hospital antes de salir y revisa que los nombres estén bien escritos.",
        "Inscripción en el Registro Civil: es gratis y hay hasta 24 meses, pero háganla el primer mes: la piden para casi todo. Si no están casados, van los dos, con su cédula.",
        "Permiso de paternidad: 5 días con goce de sueldo. La ley lo da al esposo o al compañero en unión de hecho estable declarada ante notario. Pregunta en Recursos Humanos qué papeles piden, antes de que nazca.",
        "Lleven la tarjeta de vacunas y el resumen de alta a todos los controles.",
      ],
      src: ["ley-870"],
    },
    {
      id: "ust-trabajo",
      title: "Volver al trabajo",
      to: 13,
      points: [
        "Dos semanas antes: ensayen con la persona que lo va a cuidar, primero una hora, después media jornada.",
        "Déjale por escrito: cómo duerme (boca arriba, cuna vacía), qué toma, a quién llamar y dónde está el hospital.",
        "Si sigue con pecho, extraerse leche cada 3 o 4 horas mantiene la producción.",
        "Los primeros 20 minutos al llegar a casa, sin teléfono y con él.",
      ],
      src: ["aap"],
    },
  ],
};

export const TOPICS: readonly Topic[] = [SUENO, COMER, HIGIENE, SEGURIDAD, LLANTO, USTEDES];

export function topicById(id: TopicId): Topic {
  return TOPICS.find((t) => t.id === id) ?? TOPICS[0];
}

/** Bloques que tocan en un mes y los que no (para «Más adelante» y «Ya pasó»). */
export function blocksFor(topic: Topic, month: number): { now: GuideBlock[]; later: GuideBlock[]; past: GuideBlock[] } {
  const now: GuideBlock[] = [];
  const later: GuideBlock[] = [];
  const past: GuideBlock[] = [];
  for (const b of topic.blocks) {
    if (inMonths(month, b.from, b.to)) now.push(b);
    else if (month < (b.from ?? 0)) later.push(b);
    else past.push(b);
  }
  return { now, later, past };
}

// --- Sueño por edad -----------------------------------------------------------------------------------

export type SleepBand = {
  id: string;
  from: number;
  to: number;
  label: string;
  /** Horas totales en 24 h según la OMS (siestas incluidas). */
  total: readonly [number, number];
  naps: string;
  awake: string;
  night: string;
  /** Rutina orientativa: ratos despierto y siestas, en minutos. Sin ella, todavía no hay horario. */
  plan?: { awake: readonly number[]; naps: readonly number[] };
};

/** Las horas totales son de la OMS. Siestas y ratos despierto son orientativos: ninguna guía oficial los fija. */
export const SLEEP_BANDS: readonly SleepBand[] = [
  { id: "s0", from: 0, to: 2, label: "De 0 a 2 meses", total: [14, 17], naps: "Muchas y cortas, sin horario", awake: "De 45 minutos a 1 hora", night: "Despierta cada 2 o 3 horas para comer" },
  { id: "s2", from: 2, to: 4, label: "De 2 a 4 meses", total: [14, 17], naps: "4 o 5", awake: "De 1 hora a 1 hora y media", night: "Algún tramo de 4 a 6 horas", plan: { awake: [75, 75, 80, 90, 90, 90], naps: [60, 75, 60, 45, 40] } },
  { id: "s4", from: 4, to: 6, label: "De 4 a 6 meses", total: [12, 16], naps: "3 o 4", awake: "De 1 hora y media a 2 horas", night: "Una o dos tomas, o más: todo eso es normal", plan: { awake: [90, 105, 110, 120, 120], naps: [70, 75, 60, 35] } },
  { id: "s6", from: 6, to: 9, label: "De 6 a 9 meses", total: [12, 16], naps: "2 o 3", awake: "De 2 a 3 horas", night: "Muchos ya duermen de 6 a 8 horas seguidas", plan: { awake: [120, 140, 150, 165], naps: [80, 75, 40] } },
  { id: "s9", from: 9, to: 12, label: "De 9 a 12 meses", total: [12, 16], naps: "2", awake: "De 3 a 4 horas", night: "Puede volver a despertarse por la separación", plan: { awake: [180, 200, 220], naps: [80, 80] } },
  { id: "s12", from: 12, to: 24, label: "Desde el año", total: [11, 14], naps: "1 o 2", awake: "De 3 a 5 horas", night: "De 10 a 12 horas", plan: { awake: [195, 215, 235], naps: [70, 70] } },
];

export function sleepBandFor(month: number): SleepBand {
  return SLEEP_BANDS.find((b) => month >= b.from && month < b.to) ?? SLEEP_BANDS[SLEEP_BANDS.length - 1];
}

export type PlanStep = { kind: "despierta" | "siesta" | "noche"; from: number; to: number | null; label: string };

/** Rutina de un día a partir de la hora en que se despierta (minutos desde medianoche). */
export function dayPlan(band: SleepBand, wakeAt: number): PlanStep[] | null {
  if (!band.plan) return null;
  const out: PlanStep[] = [{ kind: "despierta", from: wakeAt, to: null, label: "Se despierta, toma y luz del día" }];
  let t = wakeAt;
  band.plan.naps.forEach((nap, i) => {
    t += band.plan!.awake[i];
    const start = Math.round(t / 5) * 5;
    out.push({ kind: "siesta", from: start, to: start + nap, label: `Siesta ${i + 1}` });
    t = start + nap;
  });
  t += band.plan.awake[band.plan.awake.length - 1];
  const bed = Math.round(t / 5) * 5;
  out.push({ kind: "noche", from: bed - 30, to: bed, label: "Rutina de la noche" });
  out.push({ kind: "noche", from: bed, to: null, label: "A dormir" });
  return out;
}

export const SLEEP_SRC: readonly SourceId[] = ["oms-24h"];

// --- Comida por edad ----------------------------------------------------------------------------------

export type FeedingBand = {
  id: string;
  from: number;
  to: number;
  label: string;
  milk: string;
  formula: string;
  solids?: string;
  src: readonly SourceId[];
};

export const FEEDING_BANDS: readonly FeedingBand[] = [
  { id: "f0", from: 0, to: 1, label: "Primer mes", milk: "De 8 a 12 tomas en 24 horas, cuando lo pida", formula: "Empieza con 30 a 60 ml cada 2 o 3 horas; al mes, 90 a 120 ml cada 3 o 4", src: ["minsa-146", "aap"] },
  { id: "f1", from: 1, to: 4, label: "De 1 a 3 meses", milk: "De 7 a 10 tomas en 24 horas", formula: "De 120 a 150 ml cada 3 o 4 horas", src: ["aap"] },
  { id: "f4", from: 4, to: 6, label: "De 4 a 5 meses", milk: "De 6 a 8 tomas en 24 horas", formula: "De 120 a 180 ml cada 4 horas", src: ["aap"] },
  { id: "f6", from: 6, to: 9, label: "De 6 a 8 meses", milk: "Pecho cuando lo pida", formula: "De 180 a 240 ml, 4 o 5 veces al día", solids: "2 o 3 comidas al día. Empieza con 2 o 3 cucharadas y llega poco a poco a media taza. Si no toma pecho, 4 comidas", src: ["unicef-comer", "minsa-144", "aap"] },
  { id: "f9", from: 9, to: 12, label: "De 9 a 11 meses", milk: "Pecho cuando lo pida", formula: "De 180 a 240 ml, 3 o 4 veces al día", solids: "3 o 4 comidas de media taza, más 1 o 2 meriendas", src: ["unicef-comer", "minsa-144", "aap"] },
  { id: "f12", from: 12, to: 24, label: "Desde el año", milk: "Pecho cuando lo pida, o unas 2 tazas de leche entera", formula: "Ya no la necesita, salvo que el pediatra diga otra cosa", solids: "3 o 4 comidas de la familia, más 1 o 2 meriendas", src: ["minsa-144", "aap"] },
];

export function feedingBandFor(month: number): FeedingBand {
  return FEEDING_BANDS.find((b) => month >= b.from && month < b.to) ?? FEEDING_BANDS[FEEDING_BANDS.length - 1];
}

/**
 * Fórmula orientativa en 24 h: unos 150 ml por kilo, sin pasar de 960 ml. Solo de 1 a 6 meses y si toma nada más
 * que fórmula: antes sube cada día, y después ya come.
 */
export function formulaPerDay(weightG: number | undefined, month: number): number | null {
  if (!weightG || month < 1 || month >= 6) return null;
  return Math.min(960, Math.round(((weightG / 1000) * 150) / 10) * 10);
}
