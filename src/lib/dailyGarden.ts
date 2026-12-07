// Jardín diario de PandaJr: 294 cápsulas deterministas (semanas 1–42 × 7 días) + 14 cápsulas
// generales para cuando la semana aún no está confirmada, más el atlas sensorial por semana.
//
// Criterios (PRODUCT.md y DESIGN.md):
// - Español neutro latinoamericano con tuteo; voz adaptada a quien lee (`mama` o `papa`).
// - Cero emojis, cero jerga alarmista, cero afirmación de validación médica («alineado con guías
//   públicas como ACOG, MedlinePlus y AAP; no reemplaza la valoración de tu obstetra»).
// - Respeto biológico estricto: en las semanas 1–2 todavía no hay embrión (ciclo y ovulación);
//   en las 3–4 ocurren fecundación e implantación; ninguna regla contradice 5-1-1 (37+), alerta
//   pretérmino (<37 con 4 contracciones/h) ni conteo Cardiff (28+).

import { clampWeek, getWeek } from "./weeks";
import type { ToolId } from "./tools";

export type DailyRole = "mama" | "papa";

/** Los 7 ritmos que recorren cada semana de embarazo (día +0 al día +6). */
export type DailyKind =
  | "estreno"
  | "cuerpo"
  | "adentro"
  | "claridad"
  | "equipo"
  | "futuro"
  | "cierre";

export type DailyAction =
  | { kind: "ask-ai"; label: string; prompt: string }
  | { kind: "journal"; label: string; prompt: string; tag: string }
  | { kind: "tool"; label: string; tool: ToolId };

export type DailyLeaf = {
  id: string;
  kind: DailyKind;
  /** Índice dentro de la semana (0..6). */
  dayIndex: number;
  /** Nota serena debajo del título («Día 3 de la semana 24 · Qué pasa adentro», «Hoy en la semana 24» o «Para hoy»). */
  subtitle: string;
  /** Titular en Alegreya (habla por sí solo, sin eyebrow arriba). */
  title: string;
  /** Cuerpo cálido y concreto de 2–3 frases en la voz de quien lee. */
  body: string;
  /** Invitación opcional de un toque para interactuar hoy. */
  action: DailyAction;
};

export type WeekSensoryInfo = {
  week: number;
  /** Qué ocurre ahora mismo en una frase clara y humana. */
  doingNow: string;
  /** 2 o 3 procesos o capacidades activas en esta semana (texto plano, sin iconos ni emojis). */
  capabilities: readonly string[];
  /** Proporción respecto a la talla promedio a término (51.7 cm) para la escala botánica; null en semanas 1–3. */
  fullTermRatio: number | null;
};

type WeekGardenSeed = {
  week: number;
  doingNow: string;
  capabilities: readonly [string, string] | readonly [string, string, string];
  estrenoTitle: string;
  estrenoMom: string;
  estrenoDad: string;
  cuerpoTitle: string;
  cuerpoMom: string;
  cuerpoDad: string;
  adentroTitle: string;
  adentroBody: string;
  claridadTitle: string;
  claridadBody: string;
  equipoTitle: string;
  equipoMom: string;
  equipoDad: string;
  futuroTitle: string;
  futuroBody: string;
  cierrePrompt: string;
  cierreTool?: ToolId;
};

const FULL_TERM_CM = 51.7;

const KIND_LABEL: Record<DailyKind, string> = {
  estreno: "Inicio de semana",
  cuerpo: "Cuerpo y calma",
  adentro: "Qué pasa adentro",
  claridad: "Mitos y claridad",
  equipo: "En equipo",
  futuro: "Mirando adelante",
  cierre: "Recuerdo de la semana",
};

const WEEK_SEEDS: readonly WeekGardenSeed[] = [
  {
    week: 1,
    doingNow: "El cuerpo inicia un ciclo nuevo desde el primer día de la última regla y prepara el endometrio.",
    capabilities: ["Inicio del ciclo menstrual", "Maduración folicular en marcha"],
    estrenoTitle: "El punto cero desde el que se cuenta todo",
    estrenoMom: "Aunque suene curioso, la obstetricia cuenta el embarazo desde el primer día de tu última regla. Tomar ácido fólico cada día desde ahora prepara tus reservas desde antes de la concepción.",
    estrenoDad: "Las semanas se cuentan desde el primer día de la última regla de {{her}}, antes incluso de la concepción. Tener el ácido fólico en casa desde hoy es el primer paso real de equipo.",
    cuerpoTitle: " Energía que se renueva poco a poco",
    cuerpoMom: "Durante los días de regla puede bajar el hierro y aparecer algo de cansancio. Hidratarte bien y sumar legumbres o verduras de hoja verde te ayuda a empezar el ciclo con buen piso.",
    cuerpoDad: "Estos primeros días del ciclo pueden traer cólicos o cansancio en {{her}}. Preparar una comida rica en hierro o encargarte de los pendientes pesados de hoy suma calma real.",
    adentroTitle: "Varias semillas compiten, una sola avanzará",
    adentroBody: "En los ovarios empiezan a madurar varios folículos al mismo tiempo, aunque normalmente solo uno llegará a liberar un óvulo la próxima semana. Mientras tanto, el útero renueva por completo su capa interna.",
    claridadTitle: "¿Por qué ya se llama semana 1 si aún no hay embrión?",
    claridadBody: "Porque casi nadie sabe el día exacto en que ocurrió la fecundación, pero sí el primer día de la última menstruación. Por convención clínica universal, las 40 semanas se miden desde esa fecha.",
    equipoTitle: "Un lugar fijo para la vitamina de cada día",
    equipoMom: "Dejar el ácido fólico junto al cepillo de dientes o la cafetera evita tener que recordarlo de memoria a mitad del día.",
    equipoDad: "Pon el frasco de ácido fólico donde {{her}} desayuna o se lava los dientes: un recordatorio visual quita una tarea mental todos los días.",
    futuroTitle: "Cuidar el nido empieza por quienes viven en él",
    futuroBody: "Las guías públicas coinciden en que dejar el tabaco, moderar la cafeína y dormir mejor antes de concebir beneficia tanto a la mamá como a la calidad espermática del papá.",
    cierrePrompt: "¿Qué es lo que más nos ilusiona de empezar esta etapa juntos?",
  },
  {
    week: 2,
    doingNow: "Un folículo dominante alcanza su madurez y se prepara para liberar el óvulo al final de la semana.",
    capabilities: ["Pico hormonal ovulatorio", "Endometrio receptivo"],
    estrenoTitle: "La semana en que todo puede ponerse en marcha",
    estrenoMom: "Tu cuerpo eleva los estrógenos para engrosar el tejido uterino y preparar la ovulación hacia el final de estos siete días.",
    estrenoDad: "Al final de esta semana suele ocurrir la ovulación. Más que mirar el reloj, lo que más ayuda estos días es mantener la casa tranquila y sin presiones.",
    cuerpoTitle: "Señales sutiles de los días fértiles",
    cuerpoMom: "Algunas mujeres notan cambios en el flujo cervical o una molestia leve en un lado del abdomen bajo cerca de la ovulación; también es completamente normal no sentir nada distinto.",
    cuerpoDad: "En estos días {{her}} puede notar más sensibilidad o cambios de energía. Mantener horarios de descanso amables y cenas ligeras acompaña sin agobiar.",
    adentroTitle: "Una ventana de apenas veinticuatro horas",
    adentroBody: "Una vez liberado, el óvulo vive entre 12 y 24 horas en la trompa de Falopio, mientras que los espermatozoides pueden sobrevivir varios días esperando ese encuentro.",
    claridadTitle: "El estrés cotidiano no arruina tus probabilidades",
    claridadBody: "Sentir nervios o tener una semana laboral movida es parte de la vida real y no impide concebir. No hace falta exigirse una calma artificial.",
    equipoTitle: "Bajar media revolución el ritmo de hoy",
    equipoMom: "Regálate hoy diez minutos lejos del teléfono antes de dormir; descansar bien sostiene todo tu equilibrio hormonal.",
    equipoDad: "Propón hoy cenar sin pantallas y encargarte tú de recoger la cocina para cerrar el día conversando tranquilos.",
    futuroTitle: "Hablar de expectativas antes de que empiece la prisa",
    futuroBody: "Conversar con calma sobre cómo imaginan repartirse los tiempos y apoyos familiares les dará mucha ventaja cuando lleguen las primeras citas médicas.",
    cierrePrompt: "Un acuerdo sencillo que queremos cuidar en casa desde esta semana:",
  },
  {
    week: 3,
    doingNow: "Si hubo fecundación, el cigoto se divide célula a célula mientras viaja por la trompa hacia el útero.",
    capabilities: ["División celular rápida", "Viaje hacia la cavidad uterina"],
    estrenoTitle: "Un viaje silencioso e invisible",
    estrenoMom: "Por fuera todo parece igual que ayer, pero si hubo fecundación, una esfera microscópica de células ya camina hacia tu útero.",
    estrenoDad: "Aún no hay síntomas ni pruebas que lo confirmen, pero si hubo concepción el viaje hacia el útero ya empezó. Paciencia: aún toca esperar unos días para el test.",
    cuerpoTitle: "Todavía es pronto para notar cambios claros",
    cuerpoMom: "En esta semana el cuerpo aún no produce suficiente hormona hCG como para dar síntomas claros. Seguir con tu ácido fólico y evitar el alcohol es todo lo que necesitas hoy.",
    cuerpoDad: "Evita preguntarle a {{her}} a cada rato si siente algo distinto: en la semana 3 el cuerpo todavía guarda el secreto en silencio.",
    adentroTitle: "De una sola célula a un blastocisto",
    adentroBody: "En apenas cuatro o cinco días, aquella primera célula única se multiplica hasta formar dos grupos: uno dará origen al embrión y el otro se convertirá en la placenta.",
    claridadTitle: "¿Sirve hacerse una prueba de embarazo hoy?",
    claridadBody: "Todavía no: antes de la implantación la hormona del embarazo aún no pasa a la sangre ni a la orina, así que un resultado hoy sería un falso negativo.",
    equipoTitle: "Mirar el botiquín con anticipación",
    equipoMom: "Si sueles tomar analgésicos para el dolor de cabeza, ten presente que el paracetamol suele preferirse sobre el ibuprofeno; consúltalo siempre con tu médico.",
    equipoDad: "Revisa que en casa haya agua fresca, infusiones suaves permitidas y ningún humo cerca de {{her}}.",
    futuroTitle: "La paciencia como primer ejercicio de maternidad y paternidad",
    futuroBody: "Esperar dos semanas sin certezas enseña algo que acompañará todo el embarazo: confiar en los procesos que ocurren sin hacer ruido.",
    cierrePrompt: "Cómo nos gustaría celebrar el momento en que veamos un resultado positivo:",
  },
  {
    week: 4,
    doingNow: "El blastocisto se anida en la pared del útero y empieza a liberar la hormona hCG.",
    capabilities: ["Implantación en el útero", "Inicio de la placenta primitiva"],
    estrenoTitle: "Llegar a casa: la implantación",
    estrenoMom: "Esta es la semana en que suele faltar la regla y una prueba casera ya puede detectar la hormona hCG en la primera orina de la mañana.",
    estrenoDad: "Esta semana ya puede confirmarse el embarazo con una prueba casera. Si sale positiva, tu primer rol de copiloto es celebrar con {{her}} y empezar a buscar fecha para el primer control.",
    cuerpoTitle: "Sensaciones muy parecidas a cuando va a bajar la regla",
    cuerpoMom: "Tensión en el pecho, sueño o cólicos suaves son frecuentes al implantarse el embrión. Un manchado mínimo puede ocurrir; si hay sangrado abundante o dolor intenso, usa «Síntomas» para llamar.",
    cuerpoDad: "Es común que {{her}} sienta pesadez parecida a la premenstrual o mucho sueño de golpe. Déjale espacio para descansar temprano hoy.",
    adentroTitle: "Un milímetro que ya organiza su propio refugio",
    adentroBody: "Del tamaño de una semilla de amapola, el embrión forma el saco amniótico que lo envolverá en líquido tibio durante los próximos ocho meses.",
    claridadTitle: "Una línea tenue en el test también suele ser positiva",
    claridadBody: "Las pruebas de orina reaccionan solo cuando detectan hCG; si aparece una segunda línea clara dentro del tiempo que indica la caja, aunque sea suave, suele indicar embarazo.",
    equipoTitle: "Sin prisa para contarlo al mundo",
    equipoMom: "Ustedes deciden si prefieren guardar la noticia unas semanas entre los dos o compartirla ya con alguien muy cercano.",
    equipoDad: "Pregúntale a {{her}} a quién le haría ilusión contárselo primero y a quién prefiere esperar; que el ritmo sea de los dos.",
    futuroTitle: "El primer control prenatal suele agendarse entre las semanas 6 y 10",
    futuroBody: "Llamar desde ahora permite conseguir un horario cómodo para que puedan asistir juntos a esa primera consulta.",
    cierrePrompt: "Qué pasó por nuestra cabeza cuando pensamos por primera vez «vamos a tener un bebé»:",
    cierreTool: "story",
  },
  {
    week: 5,
    doingNow: "Se pliega el tubo neural —futuro cerebro y médula— y un corazón microscópico empieza a contraerse.",
    capabilities: ["Formación del tubo neural", "Primeros impulsos del corazón primitivo"],
    estrenoTitle: "Los cimientos invisibles más importantes",
    estrenoMom: "En apenas dos milímetros están naciendo la columna, el cerebro y el sistema circulatorio inicial. Por eso tu cuerpo gasta tanta energía incluso estando sentada.",
    estrenoDad: "Aunque por fuera aún no se note nada, el cuerpo de {{her}} trabaja a toda máquina formando el sistema nervioso del bebé. El cansancio extremo de estos días es cien por ciento físico.",
    cuerpoTitle: "Cuando el sueño llega a mitad de la tarde",
    cuerpoMom: "El aumento rápido de progesterona actúa como un sedante natural. Dormir veinte minutos o acostarte más temprano hoy no es pereza: es fisiología pura.",
    cuerpoDad: "Hoy asume tú las compras pesadas y la limpieza fuerte: la progesterona da mucho sueño y ciertos olores químicos ya pueden revolverle el estómago a {{her}}.",
    adentroTitle: "Tres capas que lo formarán todo",
    adentroBody: "Las células del embrión se ordenan en tres láminas: una formará la piel y el sistema nervioso; la del medio, huesos, músculos y corazón; y la interna, pulmones y sistema digestivo.",
    claridadTitle: "¿Qué pasa si un día olvidé el ácido fólico o comí algo dudoso?",
    claridadBody: "Un olvido aislado no daña el embarazo: simplemente retoma tu toma habitual hoy. Si tienes dudas sobre un alimento o medicamento habitual, anótalo para comentarlo en tu consulta.",
    equipoTitle: "Dejar listo el teléfono de su obstetra",
    equipoMom: "Guardar los teléfonos médicos en Ajustes hace que en cualquier duda nocturna no tengas que buscar papeles ni correos.",
    equipoDad: "Entra hoy a Ajustes y deja guardado el teléfono de la clínica u obstetra: toma un minuto y les da tranquilidad a los dos.",
    futuroTitle: "Dos teléfonos conectados, una sola lista mental",
    futuroBody: "Vincular la app permite que cuando uno anota una cita o marca una tarea, el otro lo vea al instante sin tener que recordárselo por mensaje.",
    cierrePrompt: "Una pequeña señal de esta semana que nos hizo sentir que esto ya es real:",
  },
  {
    week: 6,
    doingNow: "El corazón late con ritmo propio y asoman pequeños brotes donde crecerán brazos y piernas.",
    capabilities: ["Latido rítmico inicial", "Vesículas ópticas y auditivas en formación"],
    estrenoTitle: "Un pulso diminuto que ya marca su propio compás",
    estrenoMom: "Con unos cinco milímetros, el corazón embrionario ya late más rápido que el tuyo; entre esta semana y la próxima suele poder verse en una ecografía transvaginal.",
    estrenoDad: "Su corazón diminuto late ya al doble de velocidad que el tuyo. Si estos días aparecen náuseas en {{her}}, tu mejor aporte es anticiparte con agua fría y comida sencilla.",
    cuerpoTitle: "Mañanas sensibles al olor y al estómago vacío",
    cuerpoMom: "Las náuseas pueden aparecer a cualquier hora, no solo al despertar. Comer dos galletas saladas antes de levantar la cabeza de la almohada suele amortiguar ese vacío.",
    cuerpoDad: "Deja esta noche unas galletas saladas y agua junto al lado de la cama de {{her}}, y ventila bien la cocina después de preparar comida caliente.",
    adentroTitle: "Los primeros trazos de ojos y oídos",
    adentroBody: "A los lados de la cabeza aparecen dos pequeñas hendiduras que darán forma a los oídos internos y dos puntos oscuros donde se desarrollarán las retinas.",
    claridadTitle: "No tener náuseas también es señal de un embarazo sano",
    claridadBody: "Cada cuerpo responde distinto a las hormonas: alrededor de una de cada cuatro embarazadas apenas siente náuseas y su embarazo avanza igual de bien.",
    equipoTitle: "El mapa de comidas amigas de esta semana",
    equipoMom: "Hoy no busques platos elaborados: elige tres alimentos sencillos que te caigan bien (arroz, fruta fría, pan tostado, yogur pasteurizado) y tenlos a mano.",
    equipoDad: "Pregúntale hoy a {{her}} qué olor de la casa le incomoda más y encárgate de sacarlo del menú por unas semanas.",
    futuroTitle: "Anotar dudas en frío para aprovechar la primera consulta",
    futuroBody: "En el consultorio es fácil quedarse en blanco por la emoción; llevar tres o cuatro preguntas escritas en la preparación de la cita marca la diferencia.",
    cierrePrompt: "Qué comida salvó el día esta semana (y cuál no queremos ni ver por ahora):",
  },
  {
    week: 7,
    doingNow: "El cerebro genera miles de neuronas nuevas por minuto y las manos parecen pequeñas paletas.",
    capabilities: ["Crecimiento cerebral acelerado", "Esbozos de manos y pies", "Cordón umbilical funcional"],
    estrenoTitle: "Un centímetro de pura actividad neuronal",
    estrenoMom: "Ya mide cerca de un centímetro —como un arándano— y la mayor parte de ese crecimiento ocurre hoy en su cerebro en formación.",
    estrenoDad: "En la semana 7 el embrión duplica su tamaño respecto a la semana pasada. {{her}} puede necesitar ir al baño más seguido incluso de noche porque sus riñones ya filtran más volumen sanguíneo.",
    cuerpoTitle: "Más sed y visitas más seguidas al baño",
    cuerpoMom: "Tu volumen de sangre empieza a subir y el útero crece justo detrás de la vejiga. Sigue bebiendo agua durante el día, aunque bajes un poco los líquidos justo antes de acostarte.",
    cuerpoDad: "Asegúrate de que {{her}} tenga siempre una botella de agua fresca a la mano cuando salgan o mientras trabaja.",
    adentroTitle: "Manos diminutas que aún no separan sus dedos",
    adentroBody: "Los brazos se alargan un poco más que las piernas y terminan en pequeñas placas redondeadas donde ya se dibujan los surcos de los cinco dedos.",
    claridadTitle: "Seguridad alimentaria sin obsesionarse",
    claridadBody: "Basta con cuatro reglas claras de la FDA y MedlinePlus: carnes y huevos bien cocidos, lácteos siempre pasteurizados, embutidos solo si se recalientan hasta humear, y verdura bien lavada.",
    equipoTitle: "Reunir juntos la historia médica familiar",
    equipoMom: "Pregunta en tu familia si hay antecedentes de presión alta, diabetes o gemelos: es una de las primeras cosas que consulta el obstetra.",
    equipoDad: "Revisa también los antecedentes de salud de tu propia familia y déjenlos anotados para el primer control prenatal.",
    futuroTitle: "Ir juntos al primer control cambia la experiencia de los dos",
    futuroBody: "Cuando el copiloto escucha directamente al obstetra, entiende qué es normal, qué vigilar y deja de depender de que la mamá le resuma cada indicación.",
    cierrePrompt: "Una pregunta que queremos llevar anotada a nuestra próxima consulta:",
  },
  {
    week: 8,
    doingNow: "Se separan los dedos de las manos y el embrión hace pequeños movimientos espontáneos imperceptibles.",
    capabilities: ["Dedos diferenciados", "Primeros micromovimientos espontáneos", " Vías respiratorias iniciales"],
    estrenoTitle: "Pequeños movimientos que solo la ecografía alcanza a ver",
    estrenoMom: "Su tronco y extremidades ya dan breves sacudidas dentro del saco amniótico, aunque faltan todavía muchas semanas para que puedas sentirlas.",
    estrenoDad: "Si esta semana les toca la primera ecografía, prepárate para un momento grande: ver ese latido en pantalla suele ser cuando todo aterriza de golpe.",
    cuerpoTitle: "Pechos más sensibles y olfato de radar",
    cuerpoMom: "El tejido mamario empieza a prepararse desde el primer trimestre. Usar ropa interior suave, sin costuras duras ni aros apretados, alivia mucho la molestia diaria.",
    cuerpoDad: "Un gesto sencillo de hoy: evita perfumes intensos o desodorantes ambientales fuertes cerca de {{her}}, que en esta etapa suelen disparar náuseas.",
    adentroTitle: "El paladar, la punta de la nariz y los párpados",
    adentroBody: "En su rostro microscópico ya asoma la punta de la nariz, se pliegan los párpados finísimos y los bronquios empiezan a ramificarse como un árbol diminuto.",
    claridadTitle: "¿Por qué la fecha de la ecografía puede diferir de la última regla?",
    claridadBody: "Porque no todas las mujeres ovulan el día 14 del ciclo. La medición del primer trimestre es la referencia más exacta para fijar la fecha probable de parto.",
    equipoTitle: "Confirmar su fecha probable en la app",
    equipoMom: "Si ya te dieron tu fecha probable de parto en la ecografía, guárdala en Ajustes como «Según la ecografía» para que toda la Guía avance con precisión.",
    equipoDad: "Apenas salgan de la ecografía, guarda en Ajustes la fecha probable que indique el informe médico.",
    futuroTitle: "Guardar la primera impresión antes de que se olvide",
    futuroBody: "Con el paso de los meses los detalles de las primeras semanas se vuelven borrosos; escribir dos líneas el mismo día los conserva intactos.",
    cierrePrompt: "Lo que sentimos al escuchar o imaginar por primera vez su latido:",
    cierreTool: "diario",
  },
  {
    week: 9,
    doingNow: "Aparecen codos, rodillas y músculos tempranos; el corazón ya tiene sus cuatro cavidades divididas.",
    capabilities: ["Corazón de cuatro cámaras", "Articulaciones en codos y rodillas", "Músculos en formación"],
    estrenoTitle: "Cuatro cavidades latiendo sin descanso",
    estrenoMom: "Del tamaño aproximado de una cereza, su corazón ya separó sus cuatro cámaras y sus brazos pueden doblarse por el codo.",
    estrenoDad: "En la semana 9 la placenta asume cada vez más trabajo hormonal. Aunque por fuera todo luzca tranquilo, {{her}} puede sentir agotamiento intenso al final de la tarde.",
    cuerpoTitle: "Digestión más lenta e hinchazón por la tarde",
    cuerpoMom: "La misma hormona que relaja el útero vuelve más lenta la digestión, provocando gases o sensación de llenura temprano. Caminar suave diez minutos después de comer suele aliviar.",
    cuerpoDad: "Si por la noche {{her}} se siente muy llena o con digestión pesada, ofrécele cenas sencillas y tempranas y salgan a dar una vuelta corta a paso tranquilo.",
    adentroTitle: "Los lóbulos de las orejas y los dedos de los pies",
    adentroBody: "Su cabeza aún es grande respecto al cuerpo —casi la mitad de su longitud—, pero esta semana ya se perfilan los lóbulos de las orejas y los dedos de los pies.",
    claridadTitle: "Ardor al orinar nunca es «solo parte del embarazo»",
    claridadBody: "Orinar más veces sí es normal; sentir ardor, dolor o fiebre no lo es. Las infecciones urinarias en el embarazo se tratan pronto y de forma segura avisando el mismo día al obstetra.",
    equipoTitle: "Sumar omega-3 bien cocido al menú",
    equipoMom: "Dos porciones por semana de pescado bajo en mercurio y bien cocido —como salmón, sardina o trucha— aportan DHA valioso para su desarrollo cerebral.",
    equipoDad: "Revisa para las compras de esta semana opciones ricas en omega-3 y bajas en mercurio (evitando atún rojo grande, pez espada o tiburón).",
    futuroTitle: "Construir su red de calma cotidiana",
    futuroBody: "Aprender desde el primer trimestre a bajar la autoexigencia en casa hace mucho más llevaderos los meses que vienen.",
    cierrePrompt: "Algo cotidiano en lo que esta semana hicimos buen equipo:",
  },
  {
    week: 10,
    doingNow: "Culmina la etapa embrionaria: todos los órganos vitales existen ya en miniatura y ahora crecerán y madurarán.",
    capabilities: ["Órganos vitales formados", "Brotes dentales bajo las encías", "Riñones produciendo líquido"],
    estrenoTitle: "El gran cierre de la etapa embrionaria",
    estrenoMom: "Terminar la semana 10 es un hito biológico enorme: la estructura básica de sus órganos principales ya está en su lugar y desde ahora se dedicará a madurar y ganar tamaño.",
    estrenoDad: "Al cerrar esta semana termina el periodo embrionario: los órganos esenciales ya se formaron. Es un gran momento para informarse juntos sobre los estudios del primer trimestre.",
    cuerpoTitle: "Venas más visibles y mayor flujo sanguíneo",
    cuerpoMom: "Quizá notes más marcadas las venas en el pecho o las piernas y sientas más calor de lo habitual: tu corazón bombea bastante más sangre para nutrir la placenta.",
    cuerpoDad: "Acompaña a {{her}} revisando qué estudios y ecografías cubre su seguro o sistema de salud para evitar sorpresas administrativas.",
    adentroTitle: "Dientes diminutos escondidos bajo las encías",
    adentroBody: "Aunque su primer diente asomará varios meses después de nacer, esta misma semana ya se forman los veinte brotes de sus dientes de leche dentro de la mandíbula.",
    claridadTitle: "Pruebas de tamizaje vs. pruebas diagnósticas",
    claridadBody: "Los tamizajes del primer trimestre (ecografía nucal o ADN fetal en sangre materna) no tienen riesgo para el bebé y estiman probabilidades; el obstetra explica cuáles aplican en su caso.",
    equipoTitle: "Hablar sin prisa de los estudios opcionales",
    equipoMom: "Conversar con tu pareja sobre qué estudios prenatales les interesan les permite llegar al consultorio con preguntas claras y compartidas.",
    equipoDad: "Dediquen diez minutos hoy a hablar de las pruebas del primer trimestre para llevar una sola voz y todas sus dudas anotadas a la cita.",
    futuroTitle: "Empezar una vista general del presupuesto sin abrumarse",
    futuroBody: "Anotar primero solo los gastos médicos cercanos —controles, análisis, ecografías— ordena el panorama mucho mejor que intentar cotizar toda la habitación de golpe.",
    cierrePrompt: "Cómo nos sentimos al saber que sus órganos principales ya están formados:",
    cierreTool: "story",
  },
  {
    week: 11,
    doingNow: "Comienza oficialmente la etapa fetal; estira el cuerpo, da pequeñas patadas al flotar y abre la ventana de la translucencia nucal.",
    capabilities: ["Inicio del periodo fetal", "Diafragma formado (primeros hipos invisibles)", "Lechos ungueales en los dedos"],
    estrenoTitle: "Bienvenido a la etapa fetal",
    estrenoMom: "Desde la semana 11 hablamos médicamente de un feto: mide unos cuatro centímetros, como un higo, y se estira con soltura en el líquido amniótico.",
    estrenoDad: "Se abre la ventana de la ecografía de translucencia nucal (semanas 11 a 13 + 6). Confirma que esté agendada a tiempo porque pasada la semana 13 ya no se mide igual.",
    cuerpoTitle: "Cuando las náuseas empiezan a dar tregua (o todavía no)",
    cuerpoMom: "La placenta toma el relevo hormonal y en muchas mujeres las náuseas empiezan a ceder pronto. Si aún siguen presentes, come raciones pequeñas y no te presiones con platos grandes.",
    cuerpoDad: "Aunque el primer trimestre esté cerca de terminar, la energía de {{her}} sube y baja por días. Pregúntale cómo amaneció hoy antes de armar planes largos.",
    adentroTitle: "Un diafragma nuevo que ya ensaya pequeños hipos",
    adentroBody: "Su músculo diafragma acaba de completarse, por lo que puede tener episodios breves de hipo fetal muchísimo antes de que sean lo bastante fuertes para notarse por fuera.",
    claridadTitle: "Por qué la ecografía de las semanas 11 a 13 tiene fecha límite",
    claridadBody: "El pliegue detrás de la nuca se reabsorbe de forma natural después de la semana 13 + 6 días; por eso esa medición específica tiene una ventana precisa.",
    equipoTitle: "Una cita que no tenga nada que ver con médicos",
    equipoMom: "Cuando todo gira en torno a síntomas y análisis, reservar una tarde para una película o un paseo corto devuelve aire fresco.",
    equipoDad: "Invita hoy o este fin de semana a {{her}} a un plan sencillo donde no hablen de trámites ni pendientes del embarazo.",
    futuroTitle: "La ropa cómoda también es bienestar diario",
    futuroBody: "Aunque la barriga apenas asome al final del día, soltar botones o elásticos apretados en la cintura alivia de inmediato la distensión abdominal.",
    cierrePrompt: "Un momento de tranquilidad que disfrutamos juntos esta semana:",
  },
  {
    week: 12,
    doingNow: "Aparecen sus primeros reflejos: abre y cierra los dedos de las manos y frunce los labios.",
    capabilities: ["Reflejo de prensión palmar", "Movimiento de succión en los labios", " Médula ósea produciendo glóbulos blancos"],
    estrenoTitle: "Reflejos diminutos que practicará hasta nacer",
    estrenoMom: "Con el tamaño de una ciruela, si algo roza la palma de su mano dentro del útero, sus dedos ya tienden a cerrarse por reflejo.",
    estrenoDad: "En la semana 12 el útero empieza a asomar justo por encima del hueso púbico. Es buen momento para averiguar con calma cómo funciona tu licencia de paternidad.",
    cuerpoTitle: "Encías más sensibles al cepillarse",
    cuerpoMom: "El aumento de circulación hace que las encías se inflamen o sangren un poco al pasar el cepillo o el hilo dental. Usa un cepillo de cerdas suaves y no dejes tu higiene diaria.",
    cuerpoDad: "Si notas que {{her}} tiene dolor de cabeza leve por cambios hormonales o postura, un paño fresco, agua e iluminación suave al final del día ayudan mucho.",
    adentroTitle: "Sus primeras defensas propias empiezan a fabricarse",
    adentroBody: "Su médula ósea comienza a producir glóbulos blancos, las células que después del nacimiento lo ayudarán a defenderse del mundo exterior.",
    claridadTitle: "¿Cuándo es «correcto» dar la noticia a la familia y amigos?",
    claridadBody: "Muchas parejas esperan alrededor de la semana 12 porque el riesgo de pérdida disminuye tras el primer trimestre, pero no existe una regla obligatoria: el mejor momento es el que ustedes elijan.",
    equipoTitle: "Planear juntos cómo contarlo (y a quién todavía no)",
    equipoMom: "Decidir de antemano cómo responderán a consejos no pedidos les ahorra incomodidades cuando empiece a correr la voz.",
    equipoDad: "Acuerden hoy cuándo avisarán en sus respectivos trabajos y qué prefieren mantener privado por ahora.",
    futuroTitle: "Conocer tus derechos laborales con meses de margen",
    futuroBody: "Revisar con tiempo los días de licencia materna y paterna permite organizar ahorros y vacaciones sin correr en el tercer trimestre.",
    cierrePrompt: "A quién nos hace más ilusión darle la noticia y cómo queremos contársela:",
    cierreTool: "story",
  },
  {
    week: 13,
    doingNow: "En las yemas de sus dedos empiezan a grabarse las huellas dactilares únicas que tendrá toda la vida.",
    capabilities: ["Huellas dactilares únicas en formación", "Cuerdas vocales en desarrollo", "Tragado inicial de líquido amniótico"],
    estrenoTitle: "Últimos siete días del primer trimestre",
    estrenoMom: "Cierras el primer tercio del embarazo mientras en las yemas de sus dedos ya se dibujan remolinos irrepetibles: sus huellas dactilares.",
    estrenoDad: "Están cerrando juntos el primer trimestre. Reconoce todo lo que el cuerpo de {{her}} atravesó estas trece semanas, aunque gran parte haya sido invisible desde fuera.",
    cuerpoTitle: "El regreso gradual del apetito y el ánimo",
    cuerpoMom: "Muchas mamás sienten al acercarse la semana 14 que la neblina de sueño afloja y vuelve el gusto por la comida. Aprovecha para sumar frutas frescas, agua y fibra.",
    cuerpoDad: "Si {{her}} empieza a sentirse con mejor ánimo y menos náuseas, acompáñala sumando comidas ricas en fibra y agua para prevenir el estreñimiento, muy común desde ahora.",
    adentroTitle: "Cuerdas vocales listas en silencio",
    adentroBody: "Dentro de su cuello se modelan las cuerdas vocales; como está rodeado de líquido y no de aire, guardará su primer sonido para el instante de nacer.",
    claridadTitle: "¿Es seguro ir al dentista estando embarazada?",
    claridadBody: "Sí: las guías de ACOG y MedlinePlus recomiendan la limpieza dental durante el embarazo (avisando siempre que estás embarazada), y el inicio del segundo trimestre suele ser la etapa más cómoda.",
    equipoTitle: "Celebrar el cierre de la primera gran etapa",
    equipoMom: "Tomar una primera foto tranquila o escribir un recuerdo en el Diario marca el paso hacia el segundo trimestre.",
    equipoDad: "Propón hoy guardar un recuerdo del cierre del primer trimestre en el Diario o preparar su tarjeta de la semana.",
    futuroTitle: "El segundo trimestre suele ser el más amable para organizarse",
    futuroBody: "Entre las semanas 14 y 27 suele haber más energía y todavía buena movilidad: el tramo ideal para conversaciones tranquilas y preparativos sin prisa.",
    cierrePrompt: "Lo más valioso que aprendimos el uno del otro en este primer trimestre:",
    cierreTool: "diario",
  },
  {
    week: 14,
    doingNow: "Entran al segundo trimestre; el feto ejercita los músculos de la cara haciendo pequeñas muecas.",
    capabilities: ["Expresiones faciales tempranas", "Lanugo fino cubriendo la piel", "Tiroides produciendo hormonas"],
    estrenoTitle: "Se abre la puerta del segundo trimestre",
    estrenoMom: "Bienvenida a la semana 14: tu útero sale ya de la pelvis hacia el abdomen y para muchas mamás empieza la etapa más luminosa y estable del embarazo.",
    estrenoDad: "Arranca el segundo trimestre. Es la ventana perfecta para retomar caminatas suaves juntos y empezar a disfrutar el embarazo con menos incertidumbre.",
    cuerpoTitle: "Mover el cuerpo veinte minutos cambia el día",
    cuerpoMom: "Salvo que tu obstetra indique reposo por algún motivo específico, caminar 20 a 30 minutos a ritmo conversacional mejora la circulación, el sueño y el ánimo.",
    cuerpoDad: "Aparta en tu agenda tres caminatas cortas de veinte minutos con {{her}} esta semana: sin prisa, para platicar y estirar las piernas juntos.",
    adentroTitle: "Fruncir el ceño y entrecerrar los ojos",
    adentroBody: "Los impulsos del cerebro ya mueven los músculos diminutos de su cara: frunce el ceño, hace pucheros y mueve los labios por puro entrenamiento neurológico.",
    claridadTitle: "Congestión nasal sin estar resfriada",
    claridadBody: "El mayor flujo sanguíneo y los estrógenos inflaman un poco las mucosas de la nariz (rinitis del embarazo). Un humidificador o solución salina simple suelen aliviar sin medicamentos.",
    equipoTitle: "Hidratar la piel como momento de pausa",
    equipoMom: "Aplicar crema hidratante sin fragancias fuertes después del baño alivia la tirantez de la piel conforme crece el abdomen.",
    equipoDad: "Ofrecer un masaje suave en hombros o pies al final del día toma cinco minutos y descarga toda la tensión acumulada.",
    futuroTitle: "Pensar en un día especial solo para los dos",
    futuroBody: "Planear una escapada cercana o un sábado sin compromisos durante este trimestre recarga la complicidad de pareja antes de que lleguen los meses finales.",
    cierrePrompt: "Cómo se siente empezar por fin el segundo trimestre:",
    cierreTool: "story",
  },
  {
    week: 15,
    doingNow: "Sus huesos ganan calcio con rapidez y sus piernas ya son más largas que los brazos.",
    capabilities: ["Osificación activa del esqueleto", "Percepción difusa de claridad a través de los párpados", "Movimientos amplios de piernas"],
    estrenoTitle: "Piernas largas y piruetas en gravedad cero",
    estrenoMom: "Con unos diez centímetros —como una manzana—, sus piernas ya superaron en longitud a los brazos y pedalea en el líquido amniótico sin que aún choque fuerte contra la pared uterina.",
    estrenoDad: "En la semana 15 su esqueleto está endureciéndose día a día. Asegurar alimentos ricos en calcio, hierro y vitamina C en casa apoya tanto al bebé como a las reservas de {{her}}.",
    cuerpoTitle: "Hierro + vitamina C: una pareja sencilla en el plato",
    cuerpoMom: "Acompañar lentejas, espinacas o carnes bien cocidas con unas gotas de limón, naranja o pimiento ayuda a tu cuerpo a absorber mucho mejor el hierro.",
    cuerpoDad: "Si estamos en temporada de influenza, revisen vacunarse los dos: protege a {{her}} durante el embarazo y pasa anticuerpos al bebé.",
    adentroTitle: "Aunque tiene los párpados cerrados, ya distingue la luz fuerte",
    adentroBody: "Sus ojos siguen sellados bajo los párpados para terminar de formarse, pero sus fotorreceptores ya captan un resplandor cálido si una luz intensa ilumina el abdomen.",
    claridadTitle: "¿Por qué algunas personas dicen sentir al bebé tan pronto y otras no?",
    claridadBody: "En un primer embarazo lo habitual es notar los primeros movimientos entre las semanas 18 y 22 (y aún después si la placenta está en la pared frontal). No sentir nada en la 15 es lo más común.",
    equipoTitle: "Una primera charla ligera sobre la vida en casa",
    equipoMom: "Hablar sin presión de qué tareas domésticas prefiere cada uno ayudará mucho cuando el sueño escasee los primeros meses.",
    equipoDad: "Conversen diez minutos sobre cómo imaginan organizarse en las noches y en la casa cuando llegue el bebé, como lluvia de ideas abierta.",
    futuroTitle: "Cuidar las encías y agendar limpieza dental",
    futuroBody: "Si aún no pasaron por revisión dental, estas semanas intermedias son las más cómodas para recostarse en el sillón odontológico.",
    cierrePrompt: "Algo de nuestra rutina futura con el bebé que hoy conversamos por primera vez:",
  },
  {
    week: 16,
    doingNow: "Los huesecillos del oído interno empiezan a formarse y el cuello sostiene la cabeza más erguida.",
    capabilities: ["Huesecillos del oído medio formándose", "Movimientos oculares bajo los párpados", "Bombeo de ~25 litros de sangre al día"],
    estrenoTitle: "Una postura más erguida y un corazón incansable",
    estrenoMom: "Sus músculos de la espalda toman fuerza para enderezar la cabeza y el cuello, mientras su pequeño corazón bombea ya varios litros de sangre al día.",
    estrenoDad: "La semana 16 es ideal para abrir juntos el votador de nombres en «Juntos»: cada uno vota a su ritmo y la app les avisa solo cuando coinciden.",
    cuerpoTitle: "Ese brillo en la piel y cambios en el cabello",
    cuerpoMom: "Las hormonas prolongan la fase de crecimiento del pelo —por eso suele caerse menos ahora— y el aumento de circulación da más color a las mejillas.",
    cuerpoDad: "Agrega hoy tres nombres que te gusten en la herramienta Nombres para sorprender a {{her}} cuando entre a votar.",
    adentroTitle: "Ojos que ya se mueven de un lado a otro",
    adentroBody: "Debajo de los párpados cerrados, sus ojos hacen pequeños desplazamientos laterales coordinados con el sistema nervioso en maduración.",
    claridadTitle: "Teñirse el cabello o usar cremas: qué conviene mirar",
    claridadBody: "En productos de piel conviene evitar retinoides (retinol/tretinoína); para otras dudas cosméticas puntuales, consultar con tu obstetra te deja tranquila en dos minutos.",
    equipoTitle: "Empezar el juego de los nombres sin debatir todavía",
    equipoMom: "Votar primero por separado evita descartar ideas antes de tiempo y hace mucho más emocionante descubrir en cuáles coincidieron sin ponerse de acuerdo.",
    equipoDad: "Pruébenlo hoy: voten cinco nombres cada uno en su teléfono y miren si salta su primera coincidencia.",
    futuroTitle: "Tradiciones familiares que sí quieren heredar",
    futuroBody: "Elegir qué costumbres de ambas familias quieren mantener en su propio hogar les da identidad como nueva familia.",
    cierrePrompt: "Una tradición o recuerdo de nuestra infancia que queremos regalarle a nuestro bebé:",
    cierreTool: "nombres",
  },
  {
    week: 17,
    doingNow: "Empieza a depositarse tejido adiposo pardo bajo la piel para regular su temperatura al nacer.",
    capabilities: ["Primeras reservas de grasa parda", "Reflejo coordinado de deglución", "Placenta en plena expansión"],
    estrenoTitle: "El abrigo natural que lo mantendrá tibio al nacer",
    estrenoMom: "Esta semana empieza a formarse la grasa parda bajo su piel, una reserva especial que transformará energía en calor durante sus primeros días fuera del útero.",
    estrenoDad: "Conforme crece el abdomen de {{her}}, dormir boca arriba o encontrar postura empieza a costar más. Conseguir una almohada larga o extra esta semana mejora sus noches de inmediato.",
    cuerpoTitle: "Acostumbrarse poco a poco a dormir de lado",
    cuerpoMom: "Colocar una almohada entre las rodillas y otra detrás de la espalda te ayuda a descansar de lado sin que sufra la cadera ni la zona lumbar.",
    cuerpoDad: "Ayuda a {{her}} a armar un rincón cómodo en la cama con almohadas de apoyo lateral: descansar bien cambia toda la semana.",
    adentroTitle: "Una placenta que crece al ritmo del bebé",
    adentroBody: "La placenta ya tiene un grosor notable y miles de vasos microscópicos que filtran oxígeno, agua, anticuerpos y nutrientes minuto a minuto.",
    claridadTitle: "Si te despiertas boca arriba a mitad de la noche, no te asustes",
    claridadBody: "Cambiar de postura dormida es normal: simplemente vuelve a acomodarte de lado con calma. El propio cuerpo suele avisar mucho antes de que disminuya el retorno venoso.",
    equipoTitle: "Darle un primer vistazo tranquilo al Presupuesto",
    equipoMom: "Separar lo esencial de los primeros meses (silla de auto, lugar seguro para dormir, pañales) quita presión frente a listas comerciales enormes.",
    equipoDad: "Anota en el Presupuesto un estimado inicial de los tres artículos esenciales para que tengan claro el mapa financiero.",
    futuroTitle: "Menos objetos, más espacio y calma",
    futuroBody: "Un recién nacido necesita brazos, alimento, pañales, ropa cómoda y un colchón firme y despejado; casi todo lo demás puede esperar.",
    cierrePrompt: "Qué cambio pequeño en casa nos está haciendo sentir más cómodos estos días:",
    cierreTool: "presupuesto",
  },
  {
    week: 18,
    doingNow: "Sus cuerdas nerviosas se recubren de mielina y empieza a percibir vibraciones internas del cuerpo de mamá.",
    capabilities: ["Mielinización de nervios", "Percepción del latido y la digestión materna", "Bostezos dentro del útero"],
    estrenoTitle: "Se abre la ventana de la ecografía morfológica",
    estrenoMom: "Entre las semanas 18 y 22 toca el estudio anatómico más detallado del embarazo. Si eres primeriza, también te acercas a las semanas en que suelen asomar las primeras burbujitas.",
    estrenoDad: "Se abre la ventana de la ecografía morfológica (18 a 22). Asegúrate de que esté agendada y bloquea esa hora en tu trabajo: es una cita larga y emocionante.",
    cuerpoTitle: "Mareo leve al levantarte demasiado rápido",
    cuerpoMom: "En el segundo trimestre la presión arterial suele ser un poco más baja porque tus vasos sanguíneos están relajados. Incorporarte en dos tiempos —primero sentarte y luego ponerte de pie— evita mareos.",
    cuerpoDad: "Recuerda que en esta etapa {{her}} puede marearse si se levanta de golpe o pasa mucho rato de pie en un lugar caluroso; llevar agua siempre ayuda.",
    adentroTitle: "El sonido constante que lo arrulla todo el día",
    adentroBody: "Su oído interno empieza a captar el paisaje sonoro del cuerpo materno: el pulso rítmico de la sangre, el aire en los pulmones y la vibración grave de la voz.",
    claridadTitle: "¿Qué revisa exactamente la ecografía morfológica?",
    claridadBody: "Recorre con calma el cerebro, el corazón, la columna, los riñones, las extremidades, la posición de la placenta y el líquido amniótico; y, si ustedes quieren saberlo, suele mostrar el sexo.",
    equipoTitle: "Ponerse de acuerdo antes de entrar al ecógrafo",
    equipoMom: "Conviene avisarle al especialista apenas empieza el estudio si desean saber el sexo ahí mismo o prefieren no verlo.",
    equipoDad: "Hablen hoy sobre si quieren saber el sexo del bebé en la consulta morfológica o guardarlo como sorpresa.",
    futuroTitle: "Anotar tus dudas hace más clara la cita anatómica",
    futuroBody: "Usar «Preparar cita» en la Agenda les permite llevar juntas las preguntas de los dos en la pantalla.",
    cierrePrompt: "Lo que más curiosidad o ilusión nos da antes de la ecografía morfológica:",
    cierreTool: "story",
  },
  {
    week: 19,
    doingNow: "Su piel fina se cubre de vérnix caseosa, una crema protectora natural blanca.",
    capabilities: ["Capa protectora de vérnix caseosa", "Áreas sensoriales del cerebro activándose", "Ciclos breves de reposo y movimiento"],
    estrenoTitle: "Una crema natural hecha a medida para el agua",
    estrenoMom: "Para que su piel delicada no se irrite tras meses sumergida en líquido amniótico, su cuerpo la recubre desde esta semana con vérnix caseosa.",
    estrenoDad: "En la semana 19 el útero crece rápido y estira los ligamentos que lo sostienen. Si {{her}} nota un tirón breve al girar o levantarse, suele ser ese estiramiento muscular.",
    cuerpoTitle: "Esas punzadas breves a los costados de la barriga",
    cuerpoMom: "El dolor del ligamento redondo se siente como un tirón corto en la ingle o el costado al toser, girar en la cama o pararte rápido. Si en cambio el dolor es fuerte, continuo o con sangrado, consulta enseguida.",
    cuerpoDad: "Esta semana es ideal para dejar anotadas en la Agenda las ventanas que siguen: morfológica, curva de glucosa (24–28) y vacuna Tdap (desde la 27).",
    adentroTitle: "Cinco sentidos trazando sus mapas en el cerebro",
    adentroBody: "En su corteza cerebral se especializan ya las regiones dedicadas al tacto, el gusto, el olfato, la vista y la audición.",
    claridadTitle: "Última semana en que se mide de la coronilla a la rabadilla",
    claridadBody: "Hasta hoy lleva las piernas tan encogidas que se mide sentado; desde la semana 20 se mide de la cabeza a los talones, por eso verás un salto numérico la próxima semana.",
    equipoTitle: "Buscar con tiempo su curso de preparación al parto",
    equipoMom: "Inscribirse ahora les permite elegir horarios cómodos y terminar las sesiones con calma antes de la semana 36.",
    equipoDad: "Busca dos opciones de curso prenatal —presencial o en línea— para que elijan juntos esta semana.",
    futuroTitle: "Aprender técnicas de alivio antes del día del parto",
    futuroBody: "Conocer las etapas del parto y practicar respiración en pareja reduce notablemente la incertidumbre del tercer trimestre.",
    cierrePrompt: "Qué cambio físico o emocional nos ha sorprendido más al acercarnos a la mitad:",
  },
  {
    week: 20,
    doingNow: "Mitad exacta de las 40 semanas; medido de cabeza a talón ronda los 25.6 cm y reacciona cada vez más.",
    capabilities: ["Medición completa cabeza-talón", "Deglución regular de líquido amniótico", "Movimientos perceptibles (aleteos o toques)"],
    estrenoTitle: "La mitad del camino: veinte semanas recorridas",
    estrenoMom: "Tu útero llega ya a la altura del ombligo y cumples la mitad exacta de las 40 semanas. Detente un segundo a mirar todo lo que ya han construido.",
    estrenoDad: "Llegaron al ecuador del embarazo. Hoy merece una pausa especial: felicita a {{her}} y celebren haber recorrido juntos la primera mitad.",
    cuerpoTitle: "Cuidado especial con los antiinflamatorios desde la semana 20",
    cuerpoMom: "La FDA y las guías obstétricas recuerdan evitar desde la semana 20 antiinflamatorios como ibuprofeno o naproxeno salvo indicación médica expresa (si te recetaron aspirina en dosis baja, síguela tal cual).",
    cuerpoDad: "Después de la mitad del embarazo la postura al caminar empieza a cambiar. Un calzado cómodo y descansar los pies en alto por la tarde alivian mucho la espalda de {{her}}.",
    adentroTitle: "Burbujas, peces pequeños o toquecitos suaves",
    adentroBody: "Las primeras patadas rara vez se sienten como un golpe claro: al principio parecen pequeñas burbujas o un roce leve, sobre todo al recostarte en silencio por la noche.",
    claridadTitle: "La ubicación de la placenta cambia cuánto se notan los golpes",
    claridadBody: "Si en tu ecografía dice «placenta anterior», significa que está apoyada en la pared frontal del útero y actúa como un cojín que amortigua los primeros movimientos: es completamente normal.",
    equipoTitle: "Una carta breve en el ecuador del viaje",
    equipoMom: "Escribir hoy tres líneas para tu bebé en la mitad del embarazo deja una huella preciosa en el Diario.",
    equipoDad: "Escríbele hoy unas líneas cortas al bebé en el Diario contando cómo los encuentra esta semana 20.",
    futuroTitle: "La segunda mitad avanza con más presencia física",
    futuroBody: "De aquí en adelante el vínculo se vuelve táctil: pronto el copiloto también podrá sentir los movimientos poniendo la mano con paciencia sobre la barriga.",
    cierrePrompt: "Carta corta en la mitad del embarazo — lo que hoy soñamos para cuando estés aquí:",
    cierreTool: "diario",
  },
  {
    week: 21,
    doingNow: "Sus papilas gustativas captan los matices de sabor que pasan de la comida materna al líquido amniótico.",
    capabilities: ["Papilas gustativas funcionales", "Cejas y párpados bien definidos", "Movimientos más vigorosos"],
    estrenoTitle: "Sabores de casa que ya llegan hasta adentro",
    estrenoMom: "Las moléculas aromáticas de lo que comes —vainilla, ajo, frutas, especias suaves— viajan al líquido amniótico, y tu bebé ya lo traga y percibe esos matices.",
    estrenoDad: "En la semana 21 el bebé ya saborea matices de lo que come {{her}}. También es la semana ideal para dejar confirmados los datos del hospital en su equipo de salud.",
    cuerpoTitle: "Tobillos algo cansados al caer la tarde",
    cuerpoMom: "Una hinchazón leve en pies y tobillos al final del día o con calor es frecuente; descansa con las piernas algo elevadas. Si en cambio se hinchan de golpe la cara o las manos, o duele fuerte la cabeza, ve a urgencias.",
    cuerpoDad: "Aprende esta distinción clave: pies un poco hinchados de noche suele ser común; hinchazón repentina de cara/manos, dolor de cabeza intenso o visión borrosa requiere ir a urgencias.",
    adentroTitle: "Cejas finas y ciclos propios de actividad",
    adentroBody: "Suele moverse más justo cuando tú te acuestas a descansar: durante el día tu propio balanceo al caminar lo mece y lo invita a dormir.",
    claridadTitle: "Por qué el bebé parece despertarse apenas apagas la luz",
    claridadBody: "Al caminar, tu movimiento funciona como una cuna; cuando por fin te tiendes quieta en la cama, deja de sentir ese vaivén y aprovecha para estirarse.",
    equipoTitle: "Imaginar juntos el ambiente del parto",
    equipoMom: "Conversar desde ahora sobre qué te daría tranquilidad en el hospital prepara el terreno sin prisas para tu plan de parto.",
    equipoDad: "Guarda hoy en Ajustes › Equipo de salud el nombre y dirección del hospital o clínica donde planean que nazca.",
    futuroTitle: "El sabor familiar continúa en la lactancia y la mesa",
    futuroBody: "Varios estudios muestran que los bebés reconocen después de nacer algunos aromas alimentarios que ya conocieron durante el embarazo.",
    cierrePrompt: "Qué comida disfrutamos mucho esta semana sabiendo que sus sabores llegan adentro:",
  },
  {
    week: 22,
    doingNow: "Su sentido del tacto madura: se toca la cara, sujeta el cordón umbilical y explora las paredes de su espacio.",
    capabilities: ["Tacto activo (explora su rostro)", "Pestañas incipientes", "Agarre más firme de las manos"],
    estrenoTitle: "Manos curiosas explorando su primer mundo",
    estrenoMom: "Ya pesa alrededor de 430 gramos y pasa ratos tocándose las mejillas, juntando las manos y empujando suavemente con los pies.",
    estrenoDad: "Alrededor de estas semanas, con un poco de paciencia por la noche, muchas veces ya se alcanza a sentir algún movimiento suave poniendo la palma quieta sobre el abdomen de {{her}}.",
    cuerpoTitle: "El centro de gravedad empieza a desplazarse",
    cuerpoMom: "A medida que crece el útero, la curvatura lumbar trabaja distinto. Evita cargar bolsas de un solo lado y dobla las rodillas —no la cintura— al recoger algo del suelo.",
    cuerpoDad: "Si todavía quedaba pendiente la ecografía morfológica, esta semana se cierra su ventana habitual; si ya la hicieron, guarden el informe en un lugar fijo.",
    adentroTitle: "Pestañas nuevas y proporción cada vez más de recién nacido",
    adentroBody: "Sus cejas y pestañas ya asoman sin pigmento definitivo y su cuerpo empieza a verse mucho más proporcionado, aunque todavía delgado.",
    claridadTitle: "Las estrías dependen sobre todo de la genética y la elasticidad",
    claridadBody: "Ninguna crema milagrosa las impide al cien por ciento, pero mantener la piel bien hidratada e hidratarte por dentro alivia la picazón del estiramiento.",
    equipoTitle: "Acordar a quién avisarán el día del parto",
    equipoMom: "Definir hoy una lista corta evita que tú tengas que responder decenas de mensajes cuando estés concentrada en el trabajo de parto.",
    equipoDad: "Toma tú el rol de portavoz para el día del parto: acuerden hoy a quién avisarás al salir al hospital y a quién una vez que haya nacido.",
    futuroTitle: "Proteger la intimidad de las primeras horas",
    futuroBody: "Hablar con meses de anticipación sobre las visitas en el hospital les permite poner límites amables sin improvisar cansados.",
    cierrePrompt: "Cómo nos imaginamos las primeras horas los tres solos después de nacer:",
    cierreTool: "story",
  },
  {
    week: 23,
    doingNow: "Su oído ya capta voces y música del exterior; las frecuencias graves viajan con especial claridad.",
    capabilities: ["Audición de voces externas", "Movimiento rápido de ojos en sueño", "Vasos pulmonares en desarrollo"],
    estrenoTitle: "Ahora sí: tu voz ya llega hasta sus oídos",
    estrenoMom: "Los huesecillos de su oído interno se han endurecido lo suficiente para captar sonidos de fuera, filtrados por el agua como cuando te sumerges en una piscina.",
    estrenoDad: "Noticia especial para ti: los tonos graves atraviesan mejor la pared abdominal y el líquido amniótico, así que tu voz le llega con muchísima nitidez cuando le hablas de cerca.",
    cuerpoTitle: "Línea alba y pequeños cambios de pigmentación",
    cuerpoMom: "Es normal que aparezca una línea vertical más oscura en el abdomen o manchas suaves en el rostro (melasma). Usar protector solar diario a la sombra o al salir las mantiene a raya.",
    cuerpoDad: "Empieza un ritual nocturno de dos minutos: acércate a la barriga de {{her}} y cuéntale cómo fue tu día o ponle una canción suave.",
    adentroTitle: "Pulmones ensayando el árbol donde entrará el aire",
    adentroBody: "Dentro de sus pulmones crecen capilares diminutos que más adelante permitirán pasar el oxígeno a la sangre en su primera inspiración.",
    claridadTitle: "No necesitas audífonos especiales pegados a la barriga",
    claridadBody: "La Academia Americana de Pediatría recuerda que el sonido ambiente normal —hablarle, cantarle o escuchar música a volumen tranquilo en la habitación— es suficiente y seguro.",
    equipoTitle: "Elegir la canción oficial de este embarazo",
    equipoMom: "Escuchar a menudo una misma melodía tranquila crea una huella auditiva que muchos bebés reconocen y los calma al nacer.",
    equipoDad: "Abran hoy Panda Audio en «Juntos» o elijan una canción propia para que se vuelva la melodía de ustedes tres.",
    futuroTitle: "Leerle o cantarle fortalece el vínculo desde antes de verlo",
    futuroBody: "Al principio da algo de timidez hablarle a la barriga, pero en pocos días se transforma en uno de los recuerdos más entrañables de la espera.",
    cierrePrompt: "La canción que elegimos (o queremos elegir) para que reconozca al nacer:",
    cierreTool: "reproductor",
  },
  {
    week: 24,
    doingNow: "Alcanza unos 30 cm y 600 g; sus pulmones inician los sacos de aire y se abre la ventana de la prueba de glucosa.",
    capabilities: ["Sacos alveolares primitivos", "Equilibrio vestibular (sabe si está arriba o abajo)", "Respuesta a ruidos repentinos"],
    estrenoTitle: "Treinta centímetros y sentido del equilibrio",
    estrenoMom: "Su oído interno ya no solo escucha: también registra los giros y la posición en el espacio. Además, entre las semanas 24 y 28 se abre la ventana para la prueba de glucosa.",
    estrenoDad: "En la semana 24 se abre la ventana del estudio de glucosa (24 a 28). Revisa que quede agendado y planea acompañarla con un desayuno nutritivo para cuando salga del laboratorio.",
    cuerpoTitle: "Ojos un poco más secos o sensibles a las pantallas",
    cuerpoMom: "Los cambios hormonales pueden disminuir ligeramente la lágrima natural. Parpadear seguido, descansar la vista de las pantallas y mantener buena hidratación ayuda.",
    cuerpoDad: "Como la prueba de glucosa dura al menos una hora de espera sentada, acompañar a {{her}} a platicar hace el trámite mucho más ligero.",
    adentroTitle: "Un pequeño sobresalto ante un ruido inesperado",
    adentroBody: "Si una puerta se cierra fuerte o ladra un perro cerca, es posible que notes un pequeño salto dentro de la barriga un segundo después: su reflejo de sobresalto ya funciona.",
    claridadTitle: "La diabetes gestacional no significa que «comiste mal»",
    claridadBody: "Ocurre porque las hormonas de la placenta dificultan la acción de la insulina en algunas mujeres. Detectarla a tiempo entre las semanas 24 y 28 permite cuidarla con excelentes resultados.",
    equipoTitle: "Diez minutos de conversación real sin pantallas",
    equipoMom: "A mitad del segundo trimestre vienen nuevos análisis; contarse con honestidad qué los tiene tranquilos y qué les inquieta afloja cualquier nudo.",
    equipoDad: "Hoy deja el celular en otra habitación diez minutos y pregúntale a {{her}} cómo se está sintiendo de ánimo esta semana.",
    futuroTitle: "Vigilar también el hierro en este tramo",
    futuroBody: "Junto con la prueba de glucosa suele revisarse un hemograma para descartar anemia del segundo trimestre y ajustar suplementos si hace falta.",
    cierrePrompt: "Qué movimiento o reacción del bebé nos llamó más la atención estos días:",
    cierreTool: "story",
  },
  {
    week: 25,
    doingNow: "Sus fosas nasales se abren y sus pulmones empiezan a producir surfactante, clave para respirar fuera.",
    capabilities: ["Inicio de producción de surfactante pulmonar", "Apertura de fosas nasales", "Capilares dando tono rosado a la piel"],
    estrenoTitle: "La sustancia invisible que prepara su primer respiro",
    estrenoMom: "En sus pulmones empieza a fabricarse surfactante, el recubrimiento que impedirá que los pequeños sacos de aire se peguen cuando respire por primera vez.",
    estrenoDad: "En la semana 25 ya conviene comparar con calma opciones de silla de auto en el Presupuesto: es el artículo de seguridad número uno para volver del hospital.",
    cuerpoTitle: "Calambres nocturnos en las pantorrillas",
    cuerpoMom: "Si te despierta un calambre en la gemela, estira la pierna llevando la punta del pie suavemente hacia tu espinilla (nunca en punta hacia abajo) y camina unos pasos cuando ceda.",
    cuerpoDad: "Si a {{her}} le da un calambre nocturno en la pantorrilla, ayúdala flexionando suavemente la punta de su pie hacia arriba y masajeando el músculo cuando relaje.",
    adentroTitle: "Practicando inhalar a través de las fosas nasales",
    adentroBody: "Sus fosas nasales, que estaban selladas hasta ahora, se abren y le permiten hacer movimientos respiratorios de práctica con líquido amniótico.",
    claridadTitle: "Qué cosas conviene comprar nuevas y cuáles se pueden heredar",
    claridadBody: "Ropa, bañera o muebles firmes suelen heredarse perfecto; la silla de auto, en cambio, debe ser nueva o de historia 100 % conocida (sin choques ni fecha de caducidad vencida).",
    equipoTitle: "Repartir qué investigar para no saturarse",
    equipoMom: "Delegar la comparativa técnica de silla de auto o cochecito libera horas de lectura repetitiva.",
    equipoDad: "Toma tú la misión de comparar dos modelos seguros de silla de auto y anota sus precios en el Presupuesto.",
    futuroTitle: "Dormir ligero y cenar un poco antes",
    futuroBody: "Conforme el útero sube por encima del ombligo, dejar pasar un par de horas entre la cena y la cama previene el reflujo nocturno.",
    cierrePrompt: "Algo práctico que resolvimos o decidimos juntos esta semana:",
    cierreTool: "presupuesto",
  },
  {
    week: 26,
    doingNow: "Sus párpados se separan por primera vez tras meses cerrados y empieza a abrir y cerrar los ojos.",
    capabilities: ["Apertura de párpados", "Ondas cerebrales ante sonidos y tacto", "Contracciones de práctica ocasionales"],
    estrenoTitle: "Abrir los ojos por primera vez en la penumbra",
    estrenoMom: "Después de permanecer sellados durante meses para proteger la retina, esta semana sus párpados se separan y ensaya sus primeros parpadeos.",
    estrenoDad: "En la semana 26 sus ojos se abren por primera vez. Además, su cerebro ya responde cuando apoyas una mano cálida sobre el lugar donde acaba de patear.",
    cuerpoTitle: "Diferenciar contracciones de práctica de las que requieren llamada",
    cuerpoMom: "A veces el abdomen se pone duro unos segundos sin dolor, de forma irregular, y cede al hidratarte o descansar (Braxton Hicks). Si antes de la 37 son rítmicas, dolorosas o llegan 4 o más en una hora, llama ya.",
    cuerpoDad: "Explora hoy con {{her}} el contador de contracciones y la hoja «Síntomas»: saber desde ahora que antes de la semana 37 cuatro contracciones en una hora exigen llamar da seguridad total.",
    adentroTitle: "Un diálogo táctil a través de la piel",
    adentroBody: "Cuando empujas muy suavemente con las yemas de los dedos donde sientes un pie o un codo, muchas veces responde moviéndose al otro lado.",
    claridadTitle: "De qué color son sus ojos ahora mismo",
    claridadBody: "El iris aún tiene muy poco pigmento; incluso después de nacer, la melanina definitiva de los ojos tarda varios meses de exposición a la luz suave en asentarse.",
    equipoTitle: "Verificar teléfonos médicos en ambos celulares",
    equipoMom: "Tener el número de tu obstetra y del hospital sincronizado en el equipo de salud de la app hace que ambos tengan el mismo botón de llamada.",
    equipoDad: "Revisa hoy en «Síntomas» que el número de emergencias de su país y el del obstetra aparezcan listos para marcar a un toque.",
    futuroTitle: "Recta final del segundo trimestre",
    futuroBody: "Solo queda una semana antes de entrar al tercer trimestre: buen momento para cerrar pendientes de agenda sin prisas.",
    cierrePrompt: "Qué se siente pensar que hoy ya abre y cierra sus ojos ahí dentro:",
    cierreTool: "story",
  },
  {
    week: 27,
    doingNow: "Cierra el segundo trimestre con unos 875 g; duerme y despierta en ciclos más regulares y se abre la ventana de la vacuna Tdap.",
    capabilities: ["Ciclos regulares de sueño y vigilia", "Hipo fetal rítmico perceptible", "Red neuronal del sueño activa"],
    estrenoTitle: "Última semana del segundo trimestre y ventana de Tdap",
    estrenoMom: "Entre las semanas 27 y 36 se recomienda en cada embarazo la vacuna Tdap para pasarle a tu bebé anticuerpos directos contra la tos ferina antes de nacer.",
    estrenoDad: "Se abre la ventana de la vacuna Tdap (27 a 36) para {{her}}, y también conviene que tú y quienes cuidarán de cerca al bebé la tengan al día.",
    cuerpoTitle: "Ese golpecito rítmico que no es una patada: el hipo",
    cuerpoMom: "Si sientes pequeños toques suaves cada pocos segundos en el mismo punto durante varios minutos, suele ser hipo fetal: una señal normal de maduración neurológica y del diafragma.",
    cuerpoDad: "Si {{her}} te llama porque siente golpecitos rítmicos como un reloj, pon la mano: probablemente sea el primer hipo del bebé que notan juntos.",
    adentroTitle: "Horarios propios que no siempre coinciden con los tuyos",
    adentroBody: "Alterna siestas de 20 a 40 minutos con ratos de estiramientos y giros; ir conociendo sus horas favoritas del día te servirá muchísimo desde la próxima semana.",
    claridadTitle: "¿Por qué la vacuna Tdap se repite en cada embarazo?",
    claridadBody: "Porque el objetivo principal es elevar al máximo tus anticuerpos ahora mismo para cruzar la placenta y proteger al recién nacido durante sus primeros dos meses de vida.",
    equipoTitle: "Armar el escudo familiar con cariño y anticipación",
    equipoMom: "Avisar con tiempo a los abuelos o cuidadores cercanos sobre tener al día Tdap e influenza les da margen para vacunarse al menos dos semanas antes del parto.",
    equipoDad: "Encárgate tú de comentar con la familia cercana la recomendación de tener al día la vacuna de tos ferina (Tdap) e influenza antes de visitar al recién nacido.",
    futuroTitle: "A un paso del tercer trimestre",
    futuroBody: "La próxima semana arranca el último tramo del embarazo y el hábito tranquilo de observar sus movimientos diarios.",
    cierrePrompt: "Lo mejor que nos llevamos de este segundo trimestre que hoy termina:",
  },
  {
    week: 28,
    doingNow: "Empieza el tercer trimestre (~1 kg); presenta sueño REM y se inicia el conteo diario de movimientos.",
    capabilities: ["Fase de sueño REM activa", "Pestañas completas y parpadeo", "Patrón diario reconocible de movimientos"],
    estrenoTitle: "Tercer trimestre y el ritual diario de escucharlo moverse",
    estrenoMom: "Alcanza cerca de un kilo y entra al último trimestre. Desde esta semana puedes usar el contador de patadas una vez al día en una hora en que suela estar despierto.",
    estrenoDad: "Bienvenidos al tercer trimestre. Desde la semana 28 pueden contar juntos 10 movimientos al día con el contador de patadas: en pocos días conocerán perfecto su horario activo.",
    cuerpoTitle: "¿Sangre Rh negativo? Una pregunta oportuna para esta semana",
    cuerpoMom: "Si tu grupo sanguíneo es Rh negativo, alrededor de la semana 28 suele indicarse la inmunoglobulina anti-D. Si ya conoces tu grupo, confírmalo en tu control.",
    cuerpoDad: "Acompañar a {{her}} diez o quince minutos por la noche mientras cuentan las diez patadas convierte un chequeo clínico en el momento más tranquilo del día.",
    adentroTitle: "Soñar antes de conocer el mundo exterior",
    adentroBody: "Sus ondas cerebrales ya muestran fases de sueño REM —movimiento rápido de ojos—, la etapa asociada con la consolidación de conexiones sensoriales y los primeros sueños.",
    claridadTitle: "Cómo funciona la regla Cardiff de 10 movimientos",
    claridadBody: "Eliges una hora habitual de actividad y marcas cada patada, giro o empuje (sin contar el hipo): lo esperado es llegar a 10 en menos de 2 horas, y casi siempre ocurre mucho antes.",
    equipoTitle: "Estrenar juntos su primera sesión en el Contador de patadas",
    equipoMom: "Hacerlo recostada sobre tu lado izquierdo después de cenar o tomar algo fresco suele coincidir con su rato más despierto.",
    equipoDad: "Abre hoy el Contador de patadas en «Juntos» con {{her}} y guarden su primera sesión del tercer trimestre.",
    futuroTitle: "Controles prenatales cada dos semanas",
    futuroBody: "En este tramo las consultas suelen pasar de mensuales a quincenales para vigilar de cerca presión arterial, crecimiento y bienestar.",
    cierrePrompt: "Qué sentimos al entrar oficialmente al tercer y último trimestre:",
    cierreTool: "patadas",
  },
  {
    week: 29,
    doingNow: "Gana músculo y grasa blanca subcutánea; sus patadas y estiramientos se sienten firmes y definidos.",
    capabilities: ["Depósito rápido de calcio y hierro", "Termorregulación en progreso", "Empujes firmes de pies y codos"],
    estrenoTitle: "Más fuerza en cada estiramiento",
    estrenoMom: "Supera el kilo cien gramos y, como tiene músculos más tonificados y algo menos de holgura, sus movimientos empiezan a notarse incluso a través de la ropa.",
    estrenoDad: "En la semana 29 muchas veces ya puedes **ver** cómo se mueve la barriga de {{her}} cuando el bebé estira una pierna o cambia de costado.",
    cuerpoTitle: "Acidez al acostarte y falta de aire al subir escaleras",
    cuerpoMom: "El útero empuja un poco el estómago y el diafragma hacia arriba. Comer porciones pequeñas y esperar un par de horas antes de acostarte alivia el reflujo; si falta el aire en reposo o con dolor de pecho, ve a urgencias.",
    cuerpoDad: "Colocar una almohada extra para elevar suavemente el respaldo de {{her}} y cenar temprano ayuda muchísimo contra la acidez del tercer trimestre.",
    adentroTitle: "Guardando hierro para sus primeros seis meses de vida",
    adentroBody: "Durante el tercer trimestre el bebé absorbe de la placenta las reservas de hierro que usará durante sus primeros meses fuera del útero.",
    claridadTitle: "Sentir que te falta un poco el aliento al caminar rápido",
    claridadBody: "Subir escaleras y notar que necesitas ir más despacio es habitual porque tus pulmones tienen menos espacio vertical; la falta de aire súbita o intensa en reposo, en cambio, siempre se evalúa en urgencias.",
    equipoTitle: "Acordar cómo quieren las primeras semanas en casa",
    equipoMom: "Decidir entre ustedes horarios de descanso, visitas cortas y qué ayuda real sí agradecerán —como comida casera— evita malentendidos familiares.",
    equipoDad: "Averigua esta semana si el hospital ofrece recorrido previo o registro anticipado para conocer la entrada antes del gran día.",
    futuroTitle: "Pedir ayuda concreta funciona mejor que decir «cualquier cosa avisen»",
    futuroBody: "A los familiares que quieren apoyar les encanta recibir encargos claros: traer un guiso, pasear a la mascota o hacer una compra.",
    cierrePrompt: "El horario del día en que nuestro bebé se pone más bailarín:",
  },
  {
    week: 30,
    doingNow: "Su corteza cerebral forma pliegues profundos para albergar miles de millones de conexiones nuevas.",
    capabilities: ["Circunvoluciones cerebrales (pliegues)", "Médula ósea asumiendo producción de glóbulos rojos", "Agarre firme de manos"],
    estrenoTitle: "Diez semanas para la fecha probable",
    estrenoMom: "Ronda los 40 centímetros y el kilo trescientos gramos, mientras su cerebro pasa de ser liso a formar los pliegues característicos que multiplican su capacidad.",
    estrenoDad: "Quedan unas diez semanas para la fecha probable. Armar la cuna con tiempo y sin prisas esta semana deja uno de los pendientes grandes resuelto.",
    cuerpoTitle: "Piernas en alto veinte minutos al caer la tarde",
    cuerpoMom: "El peso del útero ralentiza el retorno venoso desde los pies. Descansar de costado o con las piernas ligeramente elevadas descarga tobillos y espalda baja.",
    cuerpoDad: "Al armar la cuna recuerda la regla de sueño seguro de la AAP: colchón firme, sábana bajera bien ajustada y absolutamente nada suelto dentro (sin almohadas, chichoneras ni peluches).",
    adentroTitle: "El lanugo fino empieza a despedirse poco a poco",
    adentroBody: "Como ya cuenta con más grasa propia para conservar el calor, aquel vello suavísimo que recubría su piel comienza a desprenderse gradualmente.",
    claridadTitle: "Por qué los protectores acolchados de cuna ya no se recomiendan",
    claridadBody: "Aunque se vendan como decoración, la Academia Americana de Pediatría desaconseja protectores, almohadas y cobijas sueltas para mantener siempre despejada la respiración del bebé.",
    equipoTitle: "Empezar a buscar al pediatra del bebé",
    equipoMom: "Conocer quién recibirá al bebé en su primera consulta —que suele ser a los pocos días del alta— les quita una búsqueda de encima en pleno posparto.",
    equipoDad: "Pide un par de recomendaciones de pediatra cerca de casa y anoten sus datos para elegir juntos.",
    futuroTitle: "Abrir el Plan de parto como guía de conversación",
    futuroBody: "Un plan de parto no es un contrato rígido, sino una forma serena de conversar sus preferencias con el equipo médico antes de que empiecen las contracciones.",
    cierrePrompt: "Cómo se ve el rincón de la casa que estamos preparando para recibirte:",
    cierreTool: "parto",
  },
  {
    week: 31,
    doingNow: "Sus cinco sentidos están operativos: sus pupilas se contraen ante la luz tenue y procesa voces familiares.",
    capabilities: ["Reflejo pupilar a la luz", "Cinco sentidos integrados", "Giro libre de cuello y cabeza"],
    estrenoTitle: "Cinco sentidos despiertos al mismo tiempo",
    estrenoMom: "Con litro y medio de peso aproximado, ya integra sonido, tacto, sabor, equilibrio y cambios de luz, alternando siestas profundas con ratos de mucha atención.",
    estrenoDad: "En la semana 31 ya reconoce patrones de entonación de las voces que escucha todos los días —incluida la tuya—. Es una gran semana para revisar juntos el Plan de parto.",
    cuerpoTitle: "Despertarse varias veces en la noche y soñar más vívido",
    cuerpoMom: "Ir al baño, acomodar la almohada y las propias emociones de la recta final hacen que el sueño sea más fragmentado y los sueños muy intensos.",
    cuerpoDad: "Lee con {{her}} el Plan de parto en «Juntos» para tener clarísimo qué preferencias son importantes para ella sobre movimiento, manejo del dolor y piel con piel.",
    adentroTitle: "Pupilas que ya se ajustan a la penumbra rojiza",
    adentroBody: "Si la luz del sol da sobre el abdomen descubierto, sus pupilas ya son capaces de contraerse y dilatarse igual que lo harán fuera.",
    claridadTitle: "¿Qué es el contacto piel con piel en la primera hora?",
    claridadBody: "Si mamá y bebé están estables al nacer, colocar al recién nacido desnudo sobre el pecho materno ayuda a regular su temperatura, su glucemia, su ritmo cardiaco y el inicio de la lactancia.",
    equipoTitle: "Cinco minutos practicando Respirar juntos",
    equipoMom: "Entrenar la respiración lenta (inhalar en 4, exhalar en 6) cuando todo está en calma hace que el cuerpo la recuerde solo el día del parto.",
    equipoDad: "Abran hoy Modo parto en «Juntos» solo para probar juntos dos minutos el círculo de respiración guiada.",
    futuroTitle: "Si ocurre una cesárea, muchas preferencias también cuentan",
    futuroBody: "Acompañamiento en quirófano y piel con piel temprano (con mamá o con papá mientras terminan la cirugía) también pueden conversarse de antemano con el obstetra.",
    cierrePrompt: "Lo que más tranquilidad nos daría vivir durante la hora del nacimiento:",
    cierreTool: "parto",
  },
  {
    week: 32,
    doingNow: "Las uñas llegan a la punta de los dedos y muchos bebés empiezan a orientarse cabeza abajo.",
    capabilities: ["Movimientos respiratorios rítmicos de práctica", "Uñas completas en las manos", "Orientación cefálica frecuente"],
    estrenoTitle: "Ensayando respirar y buscando su posición de salida",
    estrenoMom: "Ronda el kilo setecientos y muchos bebés empiezan por estas semanas a acomodarse cabeza abajo, aunque aún tienen margen para girar.",
    estrenoDad: "Entre las semanas 32 y 36 está la ventana de prevención contra el VSR, y es el momento ideal para dejar instalada sin prisas la silla de auto.",
    cuerpoTitle: "Sentir patadas arriba, cerca de las costillas",
    cuerpoMom: "Cuando el bebé se coloca cabeza abajo, sus pies quedan apuntando hacia el fondo del útero bajo tus costillas, mientras abajo en la pelvis notas golpecitos más finos de sus manos.",
    cuerpoDad: "Prueba la firmeza de la silla de auto desde la base por donde pasa el cinturón o ISOFIX/LATCH: no debería moverse más de 2.5 cm hacia los lados ni hacia adelante.",
    adentroTitle: "Piel más suave y mejillas que empiezan a redondearse",
    adentroBody: "Gracias al aumento constante de peso de estas semanas, su piel deja de verse traslúcida y sus mejillas ganan la redondez con la que nacerá.",
    claridadTitle: "Si hoy está sentado (de nalgas), ¿significa cesárea segura?",
    claridadBody: "En la semana 32 todavía una proporción importante de bebés aún no se ha girado y lo hace sola antes de la 36 o 37; tu obstetra vigilará su posición más adelante.",
    equipoTitle: "Preguntar por la protección frente al virus sincitial (VSR)",
    equipoMom: "Anota para tu control preguntar cómo se maneja en tu país la protección frente al VSR (vacuna materna entre 32 y 36 o anticuerpo al recién nacido).",
    equipoDad: "Deja agendados los próximos controles quincenales en la Agenda para no perder ritmo en este último tramo.",
    futuroTitle: "La regla de oro en la silla de auto: sin abrigos inflados debajo del arnés",
    futuroBody: "Las correas deben quedar pegadas al cuerpo del bebé; si hace frío, la manta va siempre por encima del arnés ya abrochado.",
    cierrePrompt: "Cómo han cambiado sus movimientos ahora que ocupa casi todo su espacio:",
    cierreTool: "story",
  },
  {
    week: 33,
    doingNow: "Recibe oleadas diarias de anticuerpos maternos y los huesos del cráneo se mantienen flexibles para el parto.",
    capabilities: ["Paso activo de inmunidad materna", "Fontanelas flexibles para el canal de parto", "Reconocimiento de melodías repetidas"],
    estrenoTitle: "Huesos firmes y un sistema inmune prestado por mamá",
    estrenoMom: "Sus huesos largos ya están endurecidos, pero las placas del cráneo permanecen separadas por zonas blandas flexibles (fontanelas) diseñadas para adaptarse suavemente al nacer.",
    estrenoDad: "En la semana 33 el bebé recibe cada día defensas directas de {{her}}. Hoy es excelente momento para empezar a empacar las dos listas de la Maleta del hospital.",
    cuerpoTitle: "Manos algo entumecidas al despertar",
    cuerpoMom: "La retención normal de líquidos puede presionar ligeramente el túnel carpiano en las muñecas y dar hormigueo matutino. Evita dormir doblando las muñecas bajo la almohada.",
    cuerpoDad: "En «Juntos › Maleta», tu pestaña («Para papá») aparece primera: empieza hoy separando un cargador de cable largo, ropa cómoda y tus documentos.",
    adentroTitle: "Menos líquido relativo, contacto más directo contigo",
    adentroBody: "El volumen de líquido amniótico llega cerca de su máximo mientras el bebé sigue creciendo, por lo que cada giro de su espalda u hombro se dibuja con claridad.",
    claridadTitle: "Por qué los recién nacidos tienen «mollera» (fontanelas)",
    claridadBody: "Esos espacios blandos entre los huesos del cráneo permiten primero atravesar el canal de parto y después dejan espacio para que el cerebro crezca rápido durante el primer año.",
    equipoTitle: "Organizar quién cuida la casa, mascotas o hermanos mayores",
    equipoMom: "Tener confirmado con nombre y teléfono quién acudirá si el parto empieza a las tres de la mañana quita una enorme preocupación logística.",
    equipoDad: "Deja escritas en una nota las instrucciones para quien cuide sus mascotas o casa cuando salgan hacia el hospital.",
    futuroTitle: "Empacar en pareja hace que el papá sepa dónde está cada cosa",
    futuroBody: "En la sala de parto será el copiloto quien abra la maleta a buscar gorro, documentos o muda: si la armó él mismo, lo encuentra en segundos.",
    cierrePrompt: "Lo primero que guardamos (o queremos guardar) en la maleta del hospital:",
    cierreTool: "maleta",
  },
  {
    week: 34,
    doingNow: "Sus pulmones y sistema nervioso central alcanzan un grado alto de madurez; supera los dos kilos.",
    capabilities: ["Coordinación progresiva de succión y deglución", "Pulmones mucho más maduros", "Uñas y vernix abundantes"],
    estrenoTitle: "Más de dos kilos y pulmones casi listos",
    estrenoMom: "Alcanzar la semana 34 tranquiliza a todos los obstetras: sus pulmones y su sistema nervioso han dado un salto enorme de madurez.",
    estrenoDad: "En la semana 34 conviene hacer un ensayo real del trayecto al hospital, sobre todo ubicando por qué puerta se ingresa a urgencias obstétricas de noche.",
    cuerpoTitle: "Fatiga que regresa en la recta final",
    cuerpoMom: "Llevas más de dos kilos entre bebé, placenta y líquido, además de dormir por tramos. Bajar el ritmo de compromisos sociales ahora es cuidarte con inteligencia.",
    cuerpoDad: "Recorre la ruta al hospital fijándote dónde estacionar y cuánto toma en hora pico y de noche; guarda la dirección exacta en Equipo de salud.",
    adentroTitle: "Entrenando el trío más difícil: chupar, tragar y respirar",
    adentroBody: "Durante estas semanas perfecciona el reflejo coordinado de succión y deglución que le permitirá alimentarse apenas esté en tus brazos.",
    claridadTitle: "Los movimientos cambian de forma, pero NO deben disminuir",
    claridadBody: "Con menos espacio verás más rodamientos y estiramientos que volteretas completas, pero su frecuencia y fuerza habituales deben mantenerse todos los días. Si baja, llama ya.",
    equipoTitle: "Carpeta única de documentos médicos e identificaciones",
    equipoMom: "Reunir tus últimos análisis, ecografías, carné prenatal e identificación en un solo sobre ahorra vueltas el día de ingreso.",
    equipoDad: "Arma hoy el sobre con copias de identificaciones, carné de seguro y últimos estudios médicos, y déjalo dentro de la maleta.",
    futuroTitle: "Pre-registro hospitalario cuando existe",
    futuroBody: "Muchos hospitales permiten llenar formularios administrativos en la semana 34 o 35 para no firmar papelería entre contracciones.",
    cierrePrompt: "Qué detalle nos hace sentir cada día más cerca de conocerte:",
    cierreTool: "story",
  },
  {
    week: 35,
    doingNow: "Sus riñones están completamente desarrollados y gana alrededor de 200 gramos de peso por semana.",
    capabilities: ["Riñones plenamente formados", "Hígado procesando desechos iniciales", "Aumento rápido de reservas de grasa"],
    estrenoTitle: "Últimos toques antes de entrar a las semanas finales",
    estrenoMom: "Sus órganos internos están prácticamente listos y dedica estas semanas finales a ganar peso —unos 30 gramos diarios— y madurar su cerebro.",
    estrenoDad: "En el próximo control suele indicarse el cultivo de estreptococo del grupo B (semanas 36 a 37). Anótalo para confirmarlo con su obstetra.",
    cuerpoTitle: "Más presión baja en la pelvis y ganas constantes de orinar",
    cuerpoMom: "A medida que la cabeza apoya más abajo, la vejiga tiene muy poca capacidad. Inclinar ligeramente el tronco hacia adelante al orinar ayuda a vaciarla mejor.",
    cuerpoDad: "Conversen hoy sin presiones sobre cómo desean encarar la alimentación del recién nacido y tengan a mano el contacto de apoyo en lactancia del hospital.",
    adentroTitle: "Brazos y piernas rellenos que ya buscan estirarse",
    adentroBody: "Sus extremidades ya tienen pliegues suaves en muñecas y rodillas; a veces puedes distinguir con la mano el contorno redondo de un talón o de su espalda.",
    claridadTitle: "La lactancia se aprende: pedir apoyo temprano es normal",
    claridadBody: "Aunque sea fisiológica, el agarre sin dolor en los primeros días suele requerir guía práctica; saber a quién consultar en el hospital evita frustraciones innecesarias.",
    equipoTitle: "Revisar su conteo diario de patadas en un rato sereno",
    equipoMom: "Dedica hoy un rato tranquilo después de comer para marcar sus 10 movimientos en el contador y disfrutar ese diálogo silencioso.",
    equipoDad: "Acompaña hoy el conteo de movimientos y comprueben que la maleta vaya quedando por encima de la mitad.",
    futuroTitle: "A una semana de los controles semanales y del Modo parto",
    futuroBody: "A partir de la próxima semana (36), la Guía pondrá a mano arriba «¿Es la hora?» y el acceso directo a Modo parto.",
    cierrePrompt: "Cómo te imaginamos ahora que ya casi tienes tu peso de nacimiento:",
    cierreTool: "patadas",
  },
  {
    week: 36,
    doingNow: "Ronda los 2.6 kg; se realiza el cultivo de estreptococo B y en la Guía se activa «¿Es la hora?».",
    capabilities: ["Pulmones en recta final de madurez", "Encajamiento progresivo en pelvis", "Sistema digestivo listo para calostro/leche"],
    estrenoTitle: "Controles semanales y todo a mano en la puerta",
    estrenoMom: "Entras en la semana 36: los controles suelen pasar a semanales y toca el hisopado rápido de estreptococo del grupo B. Recuerda que hasta cumplir la 37 sigue vigente la regla pretérmino.",
    estrenoDad: "Desde esta semana deja la maleta cerrada cerca de la puerta o en el auto, el tanque con gasolina y el teléfono siempre con sonido.",
    cuerpoTitle: "Cuando el bebé «baja» y se respira un poco mejor arriba",
    cuerpoMom: "En un primer embarazo el bebé suele encajarse en la pelvis unas semanas antes del parto: alivia la presión en las costillas y el estómago, aunque aumenta al caminar.",
    cuerpoDad: "Verifica hoy que en «Síntomas» y en «Modo parto» estén el teléfono del obstetra y el hospital: desde hoy cualquier duda se resuelve a un toque.",
    adentroTitle: "Desprendiendo vérnix y preparando el primer alimento",
    adentroBody: "El bebé traga líquido con restos de vérnix y lanugo que formarán el meconio —su primera deposición oscura tras nacer—, mientras su intestino madura.",
    claridadTitle: "Salir positivo en estreptococo del grupo B es común y manejable",
    claridadBody: "Cerca de una de cada cuatro embarazadas lleva esta bacteria de forma natural sin síntomas; simplemente se administra un antibiótico intravenoso durante el parto para proteger al bebé.",
    equipoTitle: "Repasar el plan del día D hasta saberlo sin mirar",
    equipoMom: "Saber que tu pareja conoce el camino, los documentos y las señales de salida te permite soltar el control logístico.",
    equipoDad: "Lee hoy de principio a fin la «Guía del acompañante» dentro de Modo parto para tener fresco qué hacer antes, durante y entre contracciones.",
    futuroTitle: "Antes de la 37: cuatro contracciones en una hora piden llamar",
    futuroBody: "Falta solo una semana para llegar a término temprano; ante salida de líquido, sangrado, menos movimientos o 4 contracciones en 1 hora, se llama sin esperar a la 5-1-1.",
    cierrePrompt: "Qué ya dejamos listo en casa para poder salir tranquilos en cualquier momento:",
    cierreTool: "modoparto",
  },
  {
    week: 37,
    doingNow: "Alcanza el término temprano (~2.85 kg); el parto ya puede iniciar de forma fisiológica en cualquier momento.",
    capabilities: ["Término temprano alcanzado", "Coordinación respiratoria avanzada", "Capacidad de agarre y succión madura"],
    estrenoTitle: "Término temprano: oficialmente listos para el encuentro",
    estrenoMom: "Cumplir 37 semanas cambia el escenario: si el trabajo de parto empieza desde hoy, ya no se considera prematuro y entra en juego la regla 5-1-1 (salvo que tu obstetra indique otra pauta).",
    estrenoDad: "Desde hoy están en término temprano. Avisa en tu trabajo que puedes salir en cualquier momento y ten tu teléfono con batería y timbre activo día y noche.",
    cuerpoTitle: "El «instinto del nido» sin agotar tus reservas",
    cuerpoMom: "Muchas mujeres sienten un impulso repentino de ordenar y limpiar toda la casa. Cuida tu energía: si mañana empezara el parto, agradecerás haber llegado descansada.",
    cuerpoDad: "Si aparece el impulso de ordenar toda la casa, toma tú la parte física pesada para que {{her}} guarde fuerzas para el trabajo de parto.",
    adentroTitle: "Seguirá sumando madurez cerebral y pulmonar cada día extra",
    adentroBody: "Aunque ya esté en término temprano, cada día adicional entre la semana 37 y la 39 afina su regulación de temperatura, su succión y la madurez de sus pulmones.",
    claridadTitle: "Recordar en tres segundos la regla 5-1-1",
    claridadBody: "En embarazos de término sin riesgos especiales: contracciones cada **5** minutos, que duran **1** minuto completo, sostenidas durante **1** hora (y siempre llamar de inmediato si hay sangrado, rotura de bolsa o menos movimientos).",
    equipoTitle: "Conocer también las señales posparto para la mamá",
    equipoMom: "Después de nacer el bebé, tu cuerpo también merece vigilancia atenta durante las semanas siguientes.",
    equipoDad: "Aprende desde hoy las señales de alarma posparto de CDC «Hear Her»: dolor de cabeza intenso, sangrado muy abundante, fiebre, falta de aire o tristeza profunda requieren atención inmediata.",
    futuroTitle: "El cronómetro de Modo parto mantiene la pantalla encendida",
    futuroBody: "Cuando llegue el momento, un solo botón gigante registra inicio y descanso sin que tengas que desbloquear el teléfono en cada ola.",
    cierrePrompt: "Cómo se siente saber que desde esta semana cualquier día puede ser tu cumpleaños:",
    cierreTool: "modoparto",
  },
  {
    week: 38,
    doingNow: "Supera los tres kilos en promedio; sus órganos están listos para la vida fuera del útero y afina reflejos.",
    capabilities: ["Reflejo de búsqueda y succión listo", "Pulmones produciendo surfactante abundante", "Tono muscular firme en flexión"],
    estrenoTitle: "Tres kilos de espera tranquila",
    estrenoMom: "Ronda los 50 centímetros y tres kilos cien gramos. Ahora el mejor trabajo que puedes hacer es descansar en ratos cortos, hidratarte y seguir sintiendo sus movimientos diarios.",
    estrenoDad: "Esta semana tu mejor misión es dejar comida casera congelada en porciones individuales: sus «yo del futuro» a las dos de la tarde con un recién nacido te lo van a agradecer infinito.",
    cuerpoTitle: "Calambres pélvicos breves y tapón mucoso",
    cuerpoMom: "Perder el tapón mucoso indica que el cuello uterino se ablanda, pero el parto aún puede tardar horas, días o más de una semana. En cambio, si sale líquido claro continuo o en chorro, llama a tu obstetra.",
    cuerpoDad: "Prepara la logística de la primera noche de regreso en casa: pañales etapa RN/1, mudas lavadas con jabón neutro y cuna despejada.",
    adentroTitle: "Cerca de trescientas neuronas conectándose a toda velocidad",
    adentroBody: "Su cerebro pesa ya una cuarta parte del de un adulto y seguirá triplicando su tamaño durante el primer año gracias al sueño y al contacto cercano.",
    claridadTitle: "Tapón mucoso vs. rotura de fuente",
    claridadBody: "El tapón es espeso y gelatinoso y por sí solo sin contracciones ni sangrado vivo no exige correr; la rotura de bolsa es líquido acuoso que no puedes contener y sí requiere llamar ya.",
    equipoTitle: "Dejar lista la estación de cambio en casa",
    equipoMom: "Tener pañales, algodón o toallitas al agua y dos mudas a mano a la altura cómoda de la cintura ahorra paseos nocturnos recién llegada del hospital.",
    equipoDad: "Cocina hoy una tanda doble y congela al menos tres comidas listas para calentar en cinco minutos cuando vuelvan del hospital.",
    futuroTitle: "Las siestas cortas ahora valen oro",
    futuroBody: "No importa si son a las once de la mañana o a las cuatro de la tarde: todo descanso previo suma.",
    cierrePrompt: "Un detalle de casa que ya está esperándote listo:",
    cierreTool: "story",
  },
  {
    week: 39,
    doingNow: "Alcanza el término completo (~3.3 kg); renueva las capas externas de su piel y espera la señal hormonal del parto.",
    capabilities: ["Término completo (ACOG)", "Reservas óptimas de glucógeno y grasa", "Coordinación madura para alimentarse"],
    estrenoTitle: "Término completo: en el punto óptimo de madurez",
    estrenoMom: "A partir de la semana 39 los obstetras hablan de embarazo a término completo. Respira hondo: todo lo que dependía de esperar y nutrirlo ya está hecho.",
    estrenoDad: "Semana 39, término completo. Repasa dónde hacer presión firme en la parte baja de la espalda (sacro) de {{her}}: en muchas contracciones alivia muchísimo.",
    cuerpoTitle: "Contracciones irregulares que van preparando el cuello uterino",
    cuerpoMom: "Puedes notar tardes con varias contracciones molestas que luego se apagan al darte una ducha tibia o acostarte: es el preparto haciendo camino. Cuando sean regulares y cada vez más intensas, abre Modo parto.",
    cuerpoDad: "En las fases iniciales, tu calma marca el tono de la habitación: luz tenue, agua a sorbos entre contracciones y tú llevando el reloj para que {{her}} no tenga que mirar números.",
    adentroTitle: "Quién da realmente la orden de empezar el parto",
    adentroBody: "La ciencia apunta a que cuando los pulmones y el cerebro del bebé alcanzan su madurez, liberan señales químicas hacia la placenta que desatan en cascada el inicio del trabajo de parto.",
    claridadTitle: "Caminar suave acompaña, pero agotarse no adelanta el parto",
    claridadBody: "Dar paseos cortos y cómodos ayuda a la movilidad pélvica y al ánimo, pero hacer caminatas extenuantes solo te resta energía para cuando empiecen las contracciones reales.",
    equipoTitle: "Una cita tranquila de despedida de la etapa de dos",
    equipoMom: "Cenar algo rico en casa o dar una vuelta cerca con el teléfono cargado celebra todo lo que vivieron juntos antes de convertirse en tres.",
    equipoDad: "Prepara esta noche una cena tranquila en casa solo para ustedes dos: sin pendientes, celebrando el equipo que ya son.",
    futuroTitle: "En el parto tú marcas el ritmo, él cuida el entorno",
    futuroBody: "Tener roles claros reduce el ruido: mamá escucha su cuerpo y respira; copiloto protege el ambiente, hidrata y cronometra.",
    cierrePrompt: "Lo que queremos decirnos el uno al otro justo antes de ser tres:",
    cierreTool: "modoparto",
  },
  {
    week: 40,
    doingNow: "Llega la fecha probable de parto (~3.45 kg); mantiene su actividad diaria habitual mientras aguarda nacer.",
    capabilities: ["Visión enfocada a ~20–30 cm (la distancia a tu rostro)", "Reflejos neonatales completos", "Reconocimiento inmediato de tu voz y olor"],
    estrenoTitle: "La fecha en el calendario es un horizonte, no un reloj exacto",
    estrenoMom: "Llegaste a la semana 40. Solo alrededor del 4 al 5 % de los bebés nacen el día exacto de la fecha probable; pasar de hoy en un primer embarazo es sumamente común.",
    estrenoDad: "En la semana 40 los mensajes de «¿ya nació?» se multiplican. Toma tú el escudo digital para responder con cariño y proteger la calma de {{her}}.",
    cuerpoTitle: "Pesadez física y ganas comprensibles de que empiece ya",
    cuerpoMom: "Sentir impaciencia, cansancio y emoción mezclados cada mañana es lo más humano del mundo en estos días. Sigue contando sus movimientos cada día: esa es tu brújula de bienestar.",
    cuerpoDad: "Propón planes muy cortos y agradables cerca de casa —un helado, una serie juntos, una siesta— para que las horas no se hagan eternas mirando el reloj.",
    adentroTitle: "Ve nítido exactamente a la distancia entre tus brazos y tu cara",
    adentroBody: "Al nacer, su vista enfoca con mayor nitidez entre los 20 y 30 centímetros: justo la distancia que hay desde tu pecho o el hueco de tu brazo hasta tus ojos.",
    claridadTitle: "Remedios caseros virales para «provocar» el parto",
    claridadBody: "Evita aceite de ricino o infusiones concentradas sin aval médico: pueden causar deshidratación o contracciones bruscas. Cualquier método para estimular el parto se conversa siempre con tu obstetra.",
    equipoTitle: "Redactar una respuesta amable lista para copiar",
    equipoMom: "Tener una frase acordada evita sentir presión cada vez que suena el celular preguntando si hay novedades.",
    equipoDad: "Acuerden hoy su frase corta para familiares y amigos («Seguimos tranquilos esperando su momento, nosotros les avisamos apenas nazca»).",
    futuroTitle: "Todo está listo: solo falta su señal",
    futuroBody: "Cada hora tranquila hoy es descanso acumulado para la bienvenida más importante de sus vidas.",
    cierrePrompt: "Aquí te esperamos: cómo son estos días justo en tu fecha probable:",
    cierreTool: "diario",
  },
  {
    week: 41,
    doingNow: "Embarazo de término tardío (~3.6 kg); permanece activo bajo vigilancia cercana de líquido amniótico y latidos.",
    capabilities: ["Alerta sensorial plena", "Movimientos firmes diarios", "Uñas largas y piel limpia de lanugo"],
    estrenoTitle: "Término tardío: acompañados muy de cerca por su equipo médico",
    estrenoMom: "Entrar a la semana 41 es frecuente, sobre todo en un primer bebé. En estos días tu obstetra suele indicar monitoreos más seguidos y conversar sobre cuándo y cómo inducir si no arranca solo.",
    estrenoDad: "Acompaña a {{her}} a cada monitoreo de esta semana: llevar agua, algo de comer y tomar nota de las opciones que explique el obstetra quita toda carga.",
    cuerpoTitle: "Cuidar el ánimo cuando cada mañana parece repetirse",
    cuerpoMom: "Despertar un día más sin contracciones puede frustrar; permítete sentirlo sin culpa. Tu cuerpo no «está fallando»: muchos primeros partos simplemente necesitan unos días más o un empujón médico seguro.",
    cuerpoDad: "Valida la impaciencia de {{her}} sin frases vacías: escucharla, acompañarla a caminar despacio y encargarte de toda la casa vale más que cualquier consejo.",
    adentroTitle: "Qué revisan el monitoreo fetal y la ecografía de esta semana",
    adentroBody: "El equipo de salud comprueba dos señales clave: que el corazón del bebé acelere bien cada vez que se mueve y que el volumen de líquido amniótico siga siendo cómodo.",
    claridadTitle: "Preguntar sin miedo cómo funciona una inducción",
    claridadBody: "Una inducción suele hacerse por etapas graduales (maduración del cuello uterino primero y luego contracciones) y puede tomar varias horas; entender el paso a paso da muchísima serenidad.",
    equipoTitle: "Mantener el conteo diario de movimientos sin falta",
    equipoMom: "En la semana 41 tus conteos diarios siguen siendo la señal cotidiana más valiosa; ante cualquier disminución, llama sin esperar al próximo control.",
    equipoDad: "Revisa que los cargadores, documentos y maleta sigan juntos por si en el próximo control deciden ingresar.",
    futuroTitle: "Sea espontáneo o inducido, el encuentro ya está a la vuelta",
    futuroBody: "En muy pocos días tendrás en brazos a la persona que llevan meses cuidando juntos.",
    cierrePrompt: "Lo que le contamos hoy mientras esperamos estos días extra:",
    cierreTool: "patadas",
  },
  {
    week: 42,
    doingNow: "Semana 42 (~3.7 kg); el nacimiento suele ocurrir en estos días con acompañamiento obstétrico directo.",
    capabilities: ["Madurez neonatal completa", "Fuerte reflejo de succión y agarre", "Listo para el contacto piel con piel"],
    estrenoTitle: "La última estación antes de tenerlo en brazos",
    estrenoMom: "En la semana 42 prácticamente todos los equipos obstétricos acompañan de forma activa el nacimiento mediante monitoreo estrecho o inducción programada.",
    estrenoDad: "Están a horas o pocos días de conocerlo. Confirma horarios de ingreso, ten el auto listo y cuida que {{her}} descanse e hidrate bien.",
    cuerpoTitle: "Conservar energía e hidratación antes del ingreso",
    cuerpoMom: "Si tienes una inducción programada, pregunta a tu equipo médico qué puedes cenar o desayunar antes de entrar al hospital y procura descansar todo lo posible.",
    cuerpoDad: "Revisa tu propia mochila: snacks, botella de agua, cargador largo y abrigo ligero (las salas de hospital suelen ser frescas).",
    adentroTitle: "Piel despierta esperando el calor de tu pecho",
    adentroBody: "Como ya perdió casi toda la capa de vérnix, los bebés de 42 semanas suelen nacer con la piel un poco seca en manos y tobillos —algo normal que se hidrata solo en pocos días— y los ojos muy abiertos.",
    claridadTitle: "Las señales para ir antes de la hora citada siguen vigentes",
    claridadBody: "Aunque tengas cita mañana a primera hora, si hoy se rompe la fuente, hay sangrado, contracciones regulares o menos movimientos del bebé, llama o acude al hospital enseguida.",
    equipoTitle: "Respirar hondo los dos: ya están al final de la espera",
    equipoMom: "Has sostenido y nutrido esta vida durante cuarenta y dos semanas. Confía en tu cuerpo y en el equipo que los acompaña.",
    equipoDad: "Dile hoy a {{her}} con palabras claras lo orgulloso que estás de cómo han transitado este camino juntos.",
    futuroTitle: "El fin del embarazo es apenas la primera página",
    futuroBody: "Muy pronto esta espera será una anécdota que le contarán cuando crezca.",
    cierrePrompt: "Nuestro último mensaje en el Diario antes de vernos cara a cara:",
    cierreTool: "modoparto",
  },
];

type GeneralCapsule = {
  id: string;
  kind: DailyKind;
  title: string;
  bodyMom: string;
  bodyDad: string;
  action: DailyAction;
};

/** Cápsulas honestas cuando la semana aún no está confirmada (nunca inventan edad gestacional). */
const GENERAL_CAPSULES: readonly GeneralCapsule[] = [
  {
    id: "gen-1",
    kind: "cuerpo",
    title: "Un hábito pequeño que protege desde el principio",
    bodyMom: "Las guías públicas recomiendan tomar al menos 400 mcg de ácido fólico cada día durante el embarazo. Atarlo a un gesto fijo de la mañana evita tener que pensarlo.",
    bodyDad: "Tener el ácido fólico en un sitio visible del desayuno ayuda a que nunca falte en la rutina diaria de tu pareja.",
    action: { kind: "ask-ai", label: "Preguntar a PandaIA", prompt: "¿Por qué es importante el ácido fólico y qué alimentos también aportan folatos?" },
  },
  {
    id: "gen-2",
    kind: "equipo",
    title: "Dejar listos los teléfonos que importan a medianoche",
    bodyMom: "Guardar el número de tu obstetra y el hospital en tu equipo de salud hace que el botón «Síntomas» quede listo para llamar en un toque incluso sin internet.",
    bodyDad: "Guardar hoy el teléfono de su obstetra y del hospital en Ajustes deja lista la ruta rápida de llamadas para los dos.",
    action: { kind: "tool", label: "Ver señales en Síntomas", tool: "sos" },
  },
  {
    id: "gen-3",
    kind: "claridad",
    title: "Cuatro reglas sencillas para comer con tranquilidad",
    bodyMom: "Carnes, pescados y huevos bien cocidos; lácteos siempre pasteurizados; embutidos solo recalentados hasta humear; y frutas y verduras bien lavadas bajo el chorro.",
    bodyDad: "Al cocinar o hacer las compras, cuidar que los quesos sean pasteurizados y las carnes vayan bien cocidas le quita una preocupación diaria a tu pareja.",
    action: { kind: "tool", label: "Explorar Lecturas", tool: "lecturas" },
  },
  {
    id: "gen-4",
    kind: "equipo",
    title: "Anotar dudas cuando aparecen, no en la sala de espera",
    bodyMom: "Tener una cita registrada en la Agenda te permite ir sumando preguntas toda la semana para no olvidar ninguna frente al obstetra.",
    bodyDad: "Crear la próxima consulta en la Agenda les permite a los dos anotar preguntas compartidas antes de entrar al consultorio.",
    action: { kind: "journal", label: "Anotar un recuerdo hoy", prompt: "Lo que hoy queremos recordar de estos primeros pasos:", tag: "Pensamiento" },
  },
  {
    id: "gen-5",
    kind: "futuro",
    title: "Votar nombres por separado y descubrir coincidencias",
    bodyMom: "En «Juntos › Nombres» cada uno marca los que le gustan sin condicionar al otro, y la app reúne solo aquellos en los que coincidieron.",
    bodyDad: "Agrega tres nombres que te gusten en «Juntos › Nombres» para empezar a descubrir cuáles les suenan bien a los dos.",
    action: { kind: "tool", label: "Abrir Nombres", tool: "nombres" },
  },
  {
    id: "gen-6",
    kind: "cuerpo",
    title: "Cinco minutos de pausa sonora antes de dormir",
    bodyMom: "Bajar la luz de las pantallas y escuchar ruido marrón o piano suave unos minutos ayuda al cuerpo a soltar las vueltas del día.",
    bodyDad: "Probar juntos unos minutos de música tranquila o ruido marrón sin anuncios ayuda a cerrar el día con menos ruido mental.",
    action: { kind: "tool", label: "Abrir Panda Audio", tool: "reproductor" },
  },
  {
    id: "gen-7",
    kind: "cierre",
    title: "Empezar su bitácora antes de que pasen las semanas",
    bodyMom: "No hace falta escribir páginas enteras: dos frases honestas en el Diario guardan detalles que meses después da mucha emoción releer.",
    bodyDad: "Escribir dos líneas desde tu mirada de copiloto en el Diario construye un recuerdo a dos voces para cuando su bebé crezca.",
    action: { kind: "journal", label: "Escribir en el Diario", prompt: "Hoy quiero dejar escrito para cuando llegues:", tag: "Mensaje al bebé" },
  },
];

function fillHer(text: string, partnerName?: string): string {
  const her = partnerName?.trim() || "tu pareja";
  return text.replaceAll("{{her}}", her);
}

/** Día del año local (0..365) para rotar sin azar y sin desfase de zona horaria. */
export function localDayOrdinal(d: Date = new Date()): number {
  const start = Date.UTC(d.getFullYear(), 0, 1);
  const now = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.floor((now - start) / 86_400_000));
}

/** Datos sensoriales y proporción de escala para `FetalCard`. */
export function getWeekSensory(week: number): WeekSensoryInfo {
  const w = clampWeek(week);
  const seed = WEEK_SEEDS[w - 1];
  const info = getWeek(w);
  const ratio =
    w <= 3 || info.lengthCm === null || !Number.isFinite(info.lengthCm)
      ? null
      : Math.min(1, Math.max(0.012, info.lengthCm / FULL_TERM_CM));
  return {
    week: w,
    doingNow: seed.doingNow,
    capabilities: seed.capabilities,
    fullTermRatio: ratio,
  };
}

/** Construye la hoja de un día concreto (`0..6`) de una semana confirmada (`1..42`). */
export function buildWeekDailyLeaf(opts: {
  week: number;
  dayIndex: number;
  /** true cuando la edad gestacional viene de FPP real (`Semana 24 + 3 días`), false cuando es semana manual. */
  exactDay: boolean;
  reader: DailyRole;
  partnerName?: string;
}): DailyLeaf {
  const w = clampWeek(opts.week);
  const d = Math.min(6, Math.max(0, Math.floor(opts.dayIndex)));
  const seed = WEEK_SEEDS[w - 1];
  const isMama = opts.reader === "mama";
  const prefix = opts.exactDay ? `Día ${d + 1} de la semana ${w}` : `Hoy en la semana ${w}`;

  switch (d) {
    case 0:
      return {
        id: `w${w}-d0`,
        kind: "estreno",
        dayIndex: 0,
        subtitle: `${prefix} · ${KIND_LABEL.estreno}`,
        title: seed.estrenoTitle,
        body: isMama ? seed.estrenoMom : fillHer(seed.estrenoDad, opts.partnerName),
        action:
          w >= 4
            ? { kind: "tool", label: "Ver tarjeta de la semana", tool: "story" }
            : {
                kind: "ask-ai",
                label: "Preguntar más a PandaIA",
                prompt: `Estamos empezando la semana ${w}. ¿Qué es lo más importante que debemos tener en mente esta semana?`,
              },
      };
    case 1:
      return {
        id: `w${w}-d1`,
        kind: "cuerpo",
        dayIndex: 1,
        subtitle: `${prefix} · ${KIND_LABEL.cuerpo}`,
        title: seed.cuerpoTitle.trim(),
        body: isMama ? seed.cuerpoMom : fillHer(seed.cuerpoDad, opts.partnerName),
        action: {
          kind: "ask-ai",
          label: "Consultar cuidados en PandaIA",
          prompt: isMama
            ? `Estoy en la semana ${w}. Dame consejos prácticos y seguros sobre: «${seed.cuerpoTitle.trim()}».`
            : `Estamos en la semana ${w}. ¿Cómo puedo apoyar mejor a mi pareja hoy con «${seed.cuerpoTitle.trim()}»?`,
        },
      };
    case 2:
      return {
        id: `w${w}-d2`,
        kind: "adentro",
        dayIndex: 2,
        subtitle: `${prefix} · ${KIND_LABEL.adentro}`,
        title: seed.adentroTitle,
        body: seed.adentroBody,
        action: {
          kind: "ask-ai",
          label: "Curiosear más en PandaIA",
          prompt: `Cuéntame con más detalle y sencillez cómo es el desarrollo en la semana ${w}: «${seed.adentroTitle}».`,
        },
      };
    case 3:
      return {
        id: `w${w}-d3`,
        kind: "claridad",
        dayIndex: 3,
        subtitle: `${prefix} · ${KIND_LABEL.claridad}`,
        title: seed.claridadTitle,
        body: seed.claridadBody,
        action: { kind: "tool", label: "Ver fuentes en Lecturas", tool: "lecturas" },
      };
    case 4:
      return {
        id: `w${w}-d4`,
        kind: "equipo",
        dayIndex: 4,
        subtitle: `${prefix} · ${KIND_LABEL.equipo}`,
        title: seed.equipoTitle,
        body: isMama ? seed.equipoMom : fillHer(seed.equipoDad, opts.partnerName),
        action: seed.cierreTool
          ? { kind: "tool", label: toolActionLabel(seed.cierreTool), tool: seed.cierreTool }
          : {
              kind: "journal",
              label: "Dejar una nota en el Diario",
              prompt: seed.cierrePrompt,
              tag: "Recuerdo",
            },
      };
    case 5:
      return {
        id: `w${w}-d5`,
        kind: "futuro",
        dayIndex: 5,
        subtitle: `${prefix} · ${KIND_LABEL.futuro}`,
        title: seed.futuroTitle,
        body: seed.futuroBody,
        action: {
          kind: "ask-ai",
          label: "Hablarlo con PandaIA",
          prompt: `Estamos en la semana ${w}. Oriéntanos de forma práctica sobre «${seed.futuroTitle}».`,
        },
      };
    default:
      return {
        id: `w${w}-d6`,
        kind: "cierre",
        dayIndex: 6,
        subtitle: `${prefix} · ${KIND_LABEL.cierre}`,
        title: w < 42 ? `Último día antes de cumplir la semana ${w + 1}` : "Un día para guardar en su historia",
        body: `Mañana cambia la semana. Si hoy les nace guardar dos líneas en el Diario, aquí tienen una semilla pensada para este momento: «${seed.cierrePrompt}»`,
        action: {
          kind: "journal",
          label: "Escribir este recuerdo",
          prompt: `${seed.cierrePrompt}\n`,
          tag: w <= 4 ? "Pensamiento" : "Mensaje al bebé",
        },
      };
  }
}

function toolActionLabel(tool: ToolId): string {
  switch (tool) {
    case "story":
      return "Abrir tarjeta de la semana";
    case "diario":
      return "Abrir el Diario";
    case "nombres":
      return "Votar nombres juntos";
    case "presupuesto":
      return "Revisar Presupuesto";
    case "patadas":
      return "Contar movimientos";
    case "modoparto":
      return "Abrir Modo parto";
    case "parto":
      return "Ver Plan de parto";
    case "maleta":
      return "Revisar la Maleta";
    case "reproductor":
      return "Abrir Panda Audio";
    case "lecturas":
      return "Ver Lecturas";
    default:
      return "Abrir herramienta";
  }
}

/** Hoja para hoy cuando la semana aún no está confirmada (rota cada día de calendario). */
export function buildUnconfirmedDailyLeaf(reader: DailyRole, partnerName?: string, today: Date = new Date()): DailyLeaf {
  const idx = localDayOrdinal(today) % GENERAL_CAPSULES.length;
  const item = GENERAL_CAPSULES[idx];
  return {
    id: item.id,
    kind: item.kind,
    dayIndex: idx % 7,
    subtitle: `Para hoy · ${KIND_LABEL[item.kind]}`,
    title: item.title,
    body: reader === "mama" ? item.bodyMom : fillHer(item.bodyDad, partnerName),
    action: item.action,
  };
}

// =====================================================================================
// Registro ligero local de «jardín regado hoy» (alimenta la gota de rocío en la planta,
// sin rachas ni reproches si un día no entran).
// =====================================================================================

const LS_GARDEN_DEW = "pandajr_garden_dew";

function todayKeyLocal(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function readWateredLeaves(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LS_GARDEN_DEW);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof k === "string" && typeof v === "string") out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function isWateredToday(map: Readonly<Record<string, string>>, today: Date = new Date()): boolean {
  return Boolean(map[todayKeyLocal(today)]);
}

export function toggleWateredToday(leafId: string, today: Date = new Date()): Record<string, string> {
  const key = todayKeyLocal(today);
  const current = { ...readWateredLeaves() };
  if (current[key] === leafId) {
    delete current[key];
  } else {
    current[key] = leafId;
  }
  // Conservar como máximo los últimos 30 días.
  const keys = Object.keys(current).sort();
  while (keys.length > 30) {
    const oldest = keys.shift();
    if (oldest) delete current[oldest];
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LS_GARDEN_DEW, JSON.stringify(current));
    } catch {
      /* almacenamiento restringido: vive en memoria durante la sesión */
    }
  }
  return current;
}
