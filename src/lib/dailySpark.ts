// Catálogo determinista de «Pregunta para hoy» (conexión diaria en pareja) y «Gestos de cuidado»
// contextuales para responder al estado de ánimo de la mamá.
//
// Criterios (PRODUCT.md y DESIGN.md):
// - Español neutro latinoamericano con tuteo, cálido y sin cursilería genérica.
// - Máximo 3 opciones rápidas por pregunta (+ botón «Escribir la mía…» = 4 decisiones visibles,
//   respetando el límite de carga cognitiva de ≤4 opciones).
// - Determinista por fecha local ("aaaa-mm-dd") y etapa gestacional, para que los dos teléfonos
//   vean exactamente la misma pregunta el mismo día sin llamadas de red.

export type SparkStage = "t1" | "t2" | "t3" | "recta" | "general";

export type DailySparkPrompt = {
  id: string;
  stage: SparkStage;
  question: string;
  options: readonly [string, string, string];
};

const PROMPTS: readonly DailySparkPrompt[] = [
  // --- Primer trimestre (1–13) ---
  {
    id: "t1-ritmo",
    stage: "t1",
    question: "¿Qué es lo que más nos pide el cuerpo o el ánimo para cerrar el día de hoy?",
    options: ["Dormir temprano sin alarma", "Ver algo ligero en el sillón", "Cenar sencillo y platicar"],
  },
  {
    id: "t1-noticia",
    stage: "t1",
    question: "Cuando imaginamos al bebé dentro de un año, ¿qué escena aparece primero?",
    options: ["Sus primeras risas en casa", "Salir a pasear los tres", "Presentarlo a quienes más queremos"],
  },
  {
    id: "t1-antojo",
    stage: "t1",
    question: "¿Qué sabor o comida gana puntos esta semana en casa?",
    options: ["Algo fresco o ácido (fruta)", "Algo salado y casero", "Pan tostado o algo muy suave"],
  },
  {
    id: "t1-parecido",
    stage: "t1",
    question: "¿Qué rasgo bonito del otro te haría ilusión que heredara el bebé?",
    options: ["Su sentido del humor", "Su paciencia y calma", "Su curiosidad por todo"],
  },
  {
    id: "t1-finde",
    stage: "t1",
    question: "¿Qué plan sin prisas nos caería mejor para este fin de semana?",
    options: ["Desayunar rico sin mirar la hora", "Caminar un rato al aire libre", "Quedarnos en casa descansando"],
  },
  {
    id: "t1-equipo",
    stage: "t1",
    question: "¿Qué pequeño gesto te hace sentir más acompañado o acompañada estos días?",
    options: ["Resolver pendientes sin preguntar", "Un abrazo largo al vernos", "Reírnos juntos de lo cotidiano"],
  },
  {
    id: "t1-consulta",
    stage: "t1",
    question: "¿Quién de los dos crees que hará más preguntas en el próximo control médico?",
    options: ["Mamá lleva la lista mental", "Papá va a preguntar todo", "Empate técnico entre los dos"],
  },
  {
    id: "t1-musica",
    stage: "t1",
    question: "¿Qué tipo de ambiente queremos que se respire más en casa durante esta espera?",
    options: ["Mucha calma y cero prisas", "Música suave y buena charla", "Orden sencillo paso a paso"],
  },

  // --- Segundo trimestre (14–27) ---
  {
    id: "t2-cancion",
    stage: "t2",
    question: "Si hoy le pusiéramos una canción cerca de la barriga, ¿de qué estilo sería?",
    options: ["Una canción tranquila que amamos", "Un clásico alegre de nuestra historia", "Piano o acústica para relajar"],
  },
  {
    id: "t2-cuento",
    stage: "t2",
    question: "¿Qué te gustaría contarle primero cuando empiece a reconocer nuestras voces?",
    options: ["Cómo nos conocimos", "Cuánto lo estamos esperando", "Anécdotas divertidas de la familia"],
  },
  {
    id: "t2-viaje",
    stage: "t2",
    question: "Antes de que llegue el tercer trimestre, ¿qué cita para los dos nos regalamos?",
    options: ["Ir a cenar a nuestro lugar favorito", "Una escapada corta de fin de semana", "Tarde de cine o paseo sin celular"],
  },
  {
    id: "t2-nombre",
    stage: "t2",
    question: "Al pensar en su nombre, ¿qué cualidad pesa más para ti?",
    options: ["Corto y fácil de pronunciar", "Con un significado especial", "Que suene cálido con los apellidos"],
  },
  {
    id: "t2-tradicion",
    stage: "t2",
    question: "¿Qué costumbre de tu infancia sí o sí quieres repetir con nuestro bebé?",
    options: ["Los desayunos largos en domingo", "Leer cuentos antes de dormir", "Las reuniones con toda la familia"],
  },
  {
    id: "t2-movimiento",
    stage: "t2",
    question: "¿En qué momento del día sientes (o imaginas) que el bebé está más despierto?",
    options: ["Justo al acostarnos de noche", "Después de comer algo rico", "Cuando escucha voces o música"],
  },
  {
    id: "t2-espacio",
    stage: "t2",
    question: "Para su rincón en casa, ¿qué detalle te hace más ilusión preparar?",
    options: ["Una luz cálida para las noches", "Su primera ropita doblada", "Un sillón cómodo para arrullarlo"],
  },
  {
    id: "t2-superpoder",
    stage: "t2",
    question: "¿Cuál crees que será tu mejor superpoder cuando el bebé esté en casa?",
    options: ["Dormirlo con paciencia infinita", "Hacerlo reír a carcajadas", "Mantener la calma a las 3 a. m."],
  },
  {
    id: "t2-foto",
    stage: "t2",
    question: "¿Qué recuerdo de esta mitad del embarazo no queremos que se nos olvide guardar?",
    options: ["Una foto de cómo va la barriga", "Una carta corta de los dos", "La historia de su primera ecografía"],
  },

  // --- Tercer trimestre temprano (28–35) ---
  {
    id: "t3-primera-frase",
    stage: "t3",
    question: "¿Qué crees que va a salirte decirle en el primer segundo en que lo veas?",
    options: ["«Por fin estás aquí con nosotros»", "Solo llorar de la emoción", "«Hola, cuánto te esperábamos»"],
  },
  {
    id: "t3-visitas",
    stage: "t3",
    question: "Para los primeros días en casa, ¿qué regalo o ayuda agradeceríamos más?",
    options: ["Comida casera lista para calentar", "Visitas cortitas y mucho descanso", "Ayuda con compras o pendientes"],
  },
  {
    id: "t3-noche",
    stage: "t3",
    question: "En las madrugadas con el recién nacido, ¿cómo hacemos mejor equipo?",
    options: ["Turnarnos para que ambos duerman", "Uno cambia pañal y otro alimenta", "Acompañarnos con luz tenue y calma"],
  },
  {
    id: "t3-llorar",
    stage: "t3",
    question: "Confesión honesta: ¿quién de los dos se va a quebrar de emoción primero al verlo?",
    options: ["Papá sin ninguna duda", "Mamá apenas lo tenga en el pecho", "Los dos al mismo tiempo"],
  },
  {
    id: "t3-maleta",
    stage: "t3",
    question: "Además de lo médico, ¿qué detalle reconfortante no debe faltar en la maleta?",
    options: ["Snacks ricos para recuperar fuerza", "Nuestra lista de música tranquila", "La primera muda elegida por los dos"],
  },
  {
    id: "t3-descanso",
    stage: "t3",
    question: "Para bajar el ritmo hoy mismo, ¿qué nos vendría de maravilla esta noche?",
    options: ["Masaje en espalda o pies", "Cenar ligero y acostarnos pronto", "Diez minutos platicando sin pantallas"],
  },
  {
    id: "t3-agradecer",
    stage: "t3",
    question: "Mirando atrás estos meses, ¿de qué nos sentimos más orgullosos como pareja?",
    options: ["De cómo nos hemos cuidado", "De aprender todo paso a paso", "De la calma que construimos juntos"],
  },

  // --- Recta final (36–42) ---
  {
    id: "rf-primera-hora",
    stage: "recta",
    question: "En esa primera hora después de nacer, ¿qué imagen guardas ya en la cabeza?",
    options: ["El silencio cálido piel con piel", "Mirarnos los dos ya siendo tres", "Escuchar su primer llanto fuerte"],
  },
  {
    id: "rf-ambiente",
    stage: "recta",
    question: "Mientras esperamos la señal del parto, ¿qué plan tranquilo nos sienta mejor hoy?",
    options: ["Siesta larga sin mirar el teléfono", "Salir a dar una vuelta muy corta", "Comer algo rico en casa los dos"],
  },
  {
    id: "rf-regreso",
    stage: "recta",
    question: "¿Qué te hace más ilusión del día en que entremos por la puerta de casa siendo tres?",
    options: ["Acostarnos juntos a mirarlo dormir", "Presentarle su rincón y su casa", "Tomarnos nuestra primera foto en casa"],
  },
  {
    id: "rf-escudo",
    stage: "recta",
    question: "¿Qué necesitamos proteger más en estos últimos días de espera?",
    options: ["Las horas de sueño y descanso", "La calma frente a mensajes externos", "Tener momentos solo de pareja"],
  },
  {
    id: "rf-mensaje",
    stage: "recta",
    question: "Si nuestro bebé pudiera leernos hoy antes de nacer, ¿qué le dirías?",
    options: ["«Tómate tu tiempo, aquí todo está listo»", "«Tenemos tantas ganas de abrazarte»", "«Somos un gran equipo esperándote»"],
  },

  // --- General (semana sin confirmar) ---
  {
    id: "gen-hoy",
    stage: "general",
    question: "¿Qué pequeño momento nos gustaría regalarnos juntos antes de terminar el día?",
    options: ["Cenar sin pantallas y conversar", "Dar una caminata corta tranquilos", "Descansar temprano abrazados"],
  },
  {
    id: "gen-ilusion",
    stage: "general",
    question: "¿Qué es lo que más ilusión te despierta de formar este equipo los dos?",
    options: ["Aprender cada etapa juntos", "Ver cómo crece nuestra familia", "Apoyarnos en los días intensos"],
  },
  {
    id: "gen-cuidado",
    stage: "general",
    question: "¿Qué ayudaría más a que esta semana se sienta ligera en casa?",
    options: ["Repartirnos las cenas y compras", "Dejar anotadas nuestras próximas citas", "Guardar una tarde libre sin planes"],
  },
  {
    id: "gen-recuerdo",
    stage: "general",
    question: "¿Qué cualidad de nosotros como pareja quieres que nuestro bebé vea siempre?",
    options: ["El cariño con que nos hablamos", "Cómo resolvemos todo en equipo", "Nuestro sentido del humor en casa"],
  },
];

const PROMPTS_BY_ID = new Map<string, DailySparkPrompt>(PROMPTS.map((p) => [p.id, p]));

export function stageForSpark(week: number | undefined): SparkStage {
  if (typeof week !== "number" || !Number.isFinite(week) || week < 1) return "general";
  if (week <= 13) return "t1";
  if (week <= 27) return "t2";
  if (week < 36) return "t3";
  return "recta";
}

/** Hash entero simple de "aaaa-mm-dd" para que los dos teléfonos elijan la misma pregunta cada día. */
function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Pregunta activa para un día local ("aaaa-mm-dd") y semana gestacional. */
export function getDailySparkPrompt(dateKey: string, week: number | undefined): DailySparkPrompt {
  const stage = stageForSpark(week);
  const pool = PROMPTS.filter((p) => p.stage === stage);
  const list = pool.length > 0 ? pool : PROMPTS;
  const idx = hashDateKey(`${stage}:${dateKey}`) % list.length;
  return list[idx];
}

export function getSparkPromptById(id: string | undefined): DailySparkPrompt | undefined {
  return id ? PROMPTS_BY_ID.get(id) : undefined;
}

// =====================================================================================
// Gestos de cuidado contextuales del copiloto según el estado de ánimo actual de mamá
// =====================================================================================

export type CareGesture = {
  id: string;
  /** Etiqueta corta en el chip que toca el copiloto (≤40 caracteres). */
  chipLabel: string;
  /** Mensaje completo que aterriza en el teléfono de mamá dentro de HugMoment. */
  message: string;
};

const GESTURES_BY_MOOD: Readonly<Record<string, readonly CareGesture[]>> = {
  // Con sueño
  "😴": [
    { id: "sueno-cena", chipLabel: "Hoy yo resuelvo la cena", message: "Descansa tranquila, hoy yo me encargo de la cena." },
    { id: "sueno-pendientes", chipLabel: "Yo veo los pendientes hoy", message: "Tómate un respiro hoy, yo me encargo de los pendientes de la casa." },
    { id: "sueno-siesta", chipLabel: "Tómate una siesta sin prisa", message: "Acuéstate a descansar un rato, aquí todo está bajo control." },
  ],
  // Con náuseas
  "🤢": [
    { id: "nausea-llevar", chipLabel: "¿Te llevo algo suave o fresco?", message: "¿Qué te caería bien ahora mismo? Paso a llevarte agua fría o algo suave." },
    { id: "nausea-cocina", chipLabel: "Comida sin olores fuertes hoy", message: "Hoy yo resuelvo la comida sin olores fuertes en la cocina." },
    { id: "nausea-calma", chipLabel: "No te preocupes por la casa", message: "Quédate cómoda descansando, hoy yo dejo todo resuelto en casa." },
  ],
  // Sensible
  "😭": [
    { id: "sensible-escucha", chipLabel: "Aquí estoy para abrazarte", message: "Aquí estoy contigo; cuando llegue te doy un abrazo largo sin prisas." },
    { id: "sensible-peso", chipLabel: "¿Qué te quito de encima hoy?", message: "Cuéntame qué pendiente te quito de encima hoy para que estés más tranquila." },
    { id: "sensible-detalle", chipLabel: "Paso por algo que te guste", message: "Voy a pasar por algo rico que te guste de camino a casa." },
  ],
  // Irritable
  "😡": [
    { id: "irrit-espacio", chipLabel: "Yo me encargo de la casa hoy", message: "Desconéctate un rato tranquila, hoy yo me hago cargo de la casa." },
    { id: "irrit-escucha", chipLabel: "Te escucho sin dar consejos", message: "Aquí estoy de tu lado; si quieres desahogarte un rato, te escucho." },
    { id: "irrit-cena", chipLabel: "Hoy no cocines, yo resuelvo", message: "Hoy olvídate de la cocina y los pendientes, yo lo dejo listo." },
  ],
};

/** Con el bebé en casa (los ánimos de AFTER_BIRTH_MOODS, en page.tsx, que no están arriba). */
const GESTURES_AFTER_BIRTH: Readonly<Record<string, readonly CareGesture[]>> = {
  // Con sueño
  "😴": [
    { id: "pp-sueno-turno", chipLabel: "Esta noche yo hago un turno", message: "Esta noche yo hago un turno completo. Duerme de corrido, que yo te aviso si hace falta." },
    { id: "pp-sueno-siesta", chipLabel: "Duerme, yo me quedo con el bebé", message: "Acuéstate ya. Yo me quedo con el bebé hasta que despiertes." },
    { id: "pp-sueno-casa", chipLabel: "Hoy yo resuelvo la casa", message: "Hoy la comida y la casa van por mi cuenta. Tú solo descansa." },
  ],
  // Triste
  "😢": [
    { id: "pp-triste-escucha", chipLabel: "Estoy contigo, te escucho", message: "Estoy contigo. No tienes que estar bien ni explicarme nada: te escucho." },
    { id: "pp-triste-relevo", chipLabel: "Yo me quedo con el bebé", message: "Yo me quedo con el bebé un rato. Báñate, duerme o no hagas nada." },
    { id: "pp-triste-medico", chipLabel: "¿Pido la cita y te acompaño?", message: "¿Quieres que pida la cita con tu médico y te acompañe? No tienes que pasarlo sola." },
  ],
  // Con ansiedad
  "😰": [
    { id: "pp-ansia-cerca", chipLabel: "Voy para allá, respira", message: "Voy para allá. Respira despacio conmigo: lo estás haciendo bien." },
    { id: "pp-ansia-reviso", chipLabel: "Yo lo vigilo, tú suelta", message: "Yo lo estoy viendo y está bien. Suelta un rato, me toca a mí." },
    { id: "pp-ansia-medico", chipLabel: "¿Lo hablamos con tu médico?", message: "¿Lo hablamos con tu médico? Pido la cita y voy contigo." },
  ],
  // Con dolor
  "🤕": [
    { id: "pp-dolor-llevo", chipLabel: "¿Qué te alcanzo?", message: "¿Qué te alcanzo? Agua, comida, la almohada: no te levantes." },
    { id: "pp-dolor-carga", chipLabel: "Hoy no cargues nada", message: "Hoy no cargues nada más que al bebé. Lo demás es mío." },
    { id: "pp-dolor-llamo", chipLabel: "¿Llamo a tu doctora?", message: "Si va a más o tienes fiebre, me dices y llamo a tu doctora ahora mismo." },
  ],
};

const DEFAULT_GESTURES: readonly CareGesture[] = [
  { id: "def-antojo", chipLabel: "¿Se te antoja algo hoy?", message: "Estaba pensando en ustedes dos: ¿se te antoja algo rico hoy?" },
  { id: "def-cena", chipLabel: "Hoy yo me encargo de la cena", message: "Hoy descansa al final de la tarde, yo me encargo de la cena." },
  { id: "def-pausa", chipLabel: "Diez minutos juntos sin pantallas", message: "Guardemos hoy un ratito tranquilos los dos sin pantallas." },
];

/** Devuelve 3 gestos concretos adaptados a cómo se siente mamá hoy (más el abrazo = 4 opciones). */
export function getCareGesturesForMood(momEmoji?: string, afterBirth = false): readonly CareGesture[] {
  if (afterBirth && momEmoji && momEmoji in GESTURES_AFTER_BIRTH) return GESTURES_AFTER_BIRTH[momEmoji];
  if (momEmoji && momEmoji in GESTURES_BY_MOOD) {
    return GESTURES_BY_MOOD[momEmoji];
  }
  return DEFAULT_GESTURES;
}
