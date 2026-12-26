// Estimulación temprana: un juego corto al día, con lo que hay en casa. Cada uno dice para qué sirve y cómo se
// hace en 2 a 4 pasos. Son actividades comunes de crianza alineadas con lo que los CDC sugieren para cada edad;
// ninguna «acelera» el desarrollo y la app no lo promete. Los ids se guardan con lo que jugaron: no los cambies.
import { inMonths } from "./age";
import type { MilestoneArea } from "./milestones";

export type Activity = {
  id: string;
  title: string;
  minutes: number;
  /** Meses (edad de cuidado): desde incluido, hasta sin incluir. */
  from: number;
  to: number;
  area: MilestoneArea;
  need: string;
  steps: readonly string[];
  why: string;
};

type Row = readonly [id: string, title: string, minutes: number, from: number, to: number, area: MilestoneArea, need: string, steps: readonly string[], why: string];

const ROWS: readonly Row[] = [
  // 0 a 2 meses
  ["piel", "Piel con piel", 10, 0, 4, "social", "Tu pecho y una manta", ["Quítate la camisa y déjalo en pañal, boca abajo sobre tu pecho, con la cabeza de lado y la nariz libre.", "Tápale la espalda con la manta.", "Háblale bajito. Si te da sueño, pásalo a la cuna."], "Le regula la temperatura y el corazón, y aprende tu olor y tu voz."],
  ["cara", "Mira esta cara", 5, 0, 3, "social", "Nada", ["Acércate a 20 o 30 cm: es lo que ve mejor.", "Saca la lengua o abre la boca despacio y espera.", "Dale 10 segundos: a veces te copia."], "Las caras son lo que más le interesa. Aquí empieza a conversar."],
  ["boca-abajo", "Boca abajo en tu pecho", 3, 0, 3, "mover", "Nada", ["Recuéstate y ponlo boca abajo sobre ti, despierto.", "Llámalo para que levante la cabeza.", "Para cuando se canse. Varias veces al día."], "Fortalece cuello y espalda, y evita que se le aplane la cabeza."],
  ["blanco-negro", "Blanco y negro", 5, 0, 3, "pensar", "Un papel con franjas o cuadros gruesos", ["Dibuja franjas gruesas con marcador negro.", "Ponlo a un lado, a 25 cm, y espera a que lo vea.", "Muévelo despacio de lado a lado."], "Ve mejor los contrastes que los colores suaves, y practica seguir con los ojos."],
  ["cuento-dia", "Cuéntale lo que haces", 5, 0, 7, "lenguaje", "Nada", ["Mientras lo cambias, dile qué haces: «ahora el brazo izquierdo».", "Haz pausas, como si fuera a contestar.", "Si hace un sonido, repítelo."], "Oír muchas palabras dirigidas a él es la base del lenguaje."],
  ["bicicleta", "Bicicleta", 3, 0, 5, "mover", "Nada", ["Boca arriba, toma sus piernas con suavidad.", "Muévelas como si pedaleara, 10 veces.", "Llévale las rodillas a la barriga y suelta."], "Mueve las caderas y le ayuda a sacar gases."],
  ["masaje", "Masaje corto", 7, 1, 7, "social", "Un poco de aceite vegetal suave", ["Que no acabe de comer. Calienta el aceite en tus manos.", "Piernas y brazos, de arriba hacia abajo. Barriga, en círculos suaves, como las agujas del reloj.", "Si voltea la cara o se tensa, para."], "Lo calma, y aprende dónde empieza y termina su cuerpo."],
  // 2 a 4 meses
  ["conversacion", "Conversación por turnos", 5, 2, 7, "lenguaje", "Nada", ["Cuando haga un sonido, imítalo.", "Cállate y espera 5 segundos mirándolo.", "Sigan así: tú, él, tú."], "Aprende que sus sonidos provocan respuestas."],
  ["seguir", "Sigue el juguete", 4, 2, 5, "pensar", "Un juguete de color vivo", ["Boca arriba, muéstraselo a 30 cm.", "Llévalo despacio de un lado al otro, y luego de arriba abajo.", "Ve más lento si lo pierde."], "Coordina los ojos con la cabeza."],
  ["sonajero", "¿De dónde suena?", 4, 2, 6, "lenguaje", "Un sonajero, o arroz en un frasco bien cerrado", ["Suénalo suave a un lado, donde no lo vea.", "Espera a que voltee y celébralo.", "Cambia de lado."], "Aprende a buscar los sonidos. También te dice que oye bien."],
  ["toalla", "Boca abajo con toalla", 5, 2, 5, "mover", "Una toalla enrollada", ["Ponle la toalla bajo el pecho, con los brazos por delante.", "Acuéstate frente a él, a su altura.", "Pon un juguete a su alcance."], "Llega a los antebrazos: es el camino para gatear."],
  ["baile", "Bailar en brazos", 5, 1, 10, "social", "Música", ["Cárgalo sosteniéndole la cabeza si todavía hace falta.", "Muévete despacio al ritmo, y para cuando pare la música.", "Repite la misma canción varios días."], "El ritmo y el movimiento juntos lo calman y le enseñan a anticipar."],
  ["manos", "Manos que se encuentran", 3, 2, 5, "mover", "Un trapito suave", ["Júntale las manos frente a su cara.", "Ponle el trapito y deja que lo agarre con las dos.", "Déjalo que se lo lleve a la boca."], "Descubre que tiene dos manos y que trabajan juntas."],
  ["espejo", "Quién es ese", 4, 3, 10, "social", "Un espejo que no se quiebre", ["Siéntate con él frente al espejo.", "Señala y nombra: «tu nariz, mi nariz».", "Haz gestos y espera los suyos."], "Le encantan las caras, y empieza a reconocerse."],
  // 4 a 6 meses
  ["alcanzar", "Alcánzalo", 5, 4, 7, "mover", "Un juguete liviano", ["Sentado en tus piernas, ponle el juguete cerca, sin dárselo.", "Espera a que estire la mano.", "Alterna izquierda, derecha y centro."], "Calcula la distancia y mejora el agarre."],
  ["rodar", "Rodar con ayuda", 5, 4, 7, "mover", "Una manta en el piso", ["Boca arriba, llama su atención con un juguete hacia un lado.", "Cruza con suavidad su pierna hacia ese lado y deja que termine solo.", "Hazlo hacia los dos lados."], "Fortalece el tronco. En el piso, nunca en la cama."],
  ["trompetilla", "Trompetillas y sonidos", 3, 4, 8, "lenguaje", "Nada", ["Sopla con los labios sobre su barriga o frente a él.", "Espera a que lo intente.", "Prueba con «ma», «ba», «pa»."], "Practica los labios y la lengua que usará para hablar."],
  ["texturas", "Caja de texturas", 7, 4, 9, "pensar", "Tela suave, cepillo, cuchara, esponja seca", ["Dale una cosa a la vez.", "Dile cómo es: suave, frío, áspero.", "Todo más grande que su puño, y sin soltarlo de vista."], "Conoce el mundo con las manos y la boca."],
  ["libro-tela", "Primer libro", 5, 3, 13, "lenguaje", "Un libro de tela o de cartón grueso", ["Siéntalo contra ti.", "Una página, una palabra: «perro». Haz el sonido.", "Déjalo morderlo y pasar páginas."], "Leer todos los días, aunque sea 5 minutos, suma vocabulario."],
  ["cancion-manos", "Canción con manos", 4, 4, 13, "lenguaje", "Una canción corta", ["Canta siempre la misma con los mismos gestos.", "Para antes del final y espera.", "Cuando se mueva o suene, termina la canción."], "Repetir le enseña a anticipar y a tomar su turno."],
  ["sentado", "Sentado entre tus piernas", 5, 5, 8, "mover", "Cojines alrededor", ["Siéntalo en el piso entre tus piernas.", "Pon un juguete delante para que apoye las manos.", "Suéltalo unos segundos y sostenlo antes de que caiga."], "Practica el equilibrio que necesita para comer y jugar."],
  // 6 a 9 meses
  ["escondidas", "¿Dónde está papá?", 5, 5, 13, "social", "Un trapo", ["Tápate la cara y pregunta: «¿dónde está papá?».", "Aparece con una sonrisa.", "Después pon el trapo sobre su cabeza y deja que lo quite."], "Aprende que sigues ahí aunque no te vea: ayuda cuando te vas."],
  ["esconder", "El juguete escondido", 5, 7, 13, "pensar", "Un juguete y un trapo", ["Esconde el juguete a medias bajo el trapo.", "Cuando lo encuentre fácil, tápalo todo.", "Después usa dos trapos."], "Memoria y resolver problemas."],
  ["golpear", "Batería de cocina", 7, 6, 12, "pensar", "Olla, taza plástica y cuchara de madera", ["Siéntalo con las cosas alrededor.", "Golpea una vez y espera.", "Copia su ritmo."], "Causa y efecto: «yo hago que suene»."],
  ["pasar", "De una mano a la otra", 4, 6, 10, "mover", "Dos cubos o vasitos", ["Dale uno en una mano.", "Ofrécele otro en la misma mano.", "Mira cómo resuelve: pasa, suelta o golpea."], "Usa las dos manos y decide."],
  ["gateo", "Carrera de cojines", 7, 7, 12, "mover", "Cojines y un juguete", ["Pon un cojín bajo en el piso y el juguete al otro lado.", "Anímalo desde el frente.", "No lo cargues hasta el juguete: deja que busque cómo."], "Fuerza, equilibrio y paciencia."],
  ["nombre", "Llámalo por su nombre", 3, 6, 11, "lenguaje", "Nada", ["Ponte a un lado y di su nombre una vez, con voz normal.", "Espera. Si voltea, sonríe y háblale.", "Prueba desde más lejos otro día."], "Reconocer su nombre es un paso clave. Si a los 9 meses no voltea, coméntalo en el control."],
  ["dedos", "Comer con los dedos", 10, 8, 13, "mover", "Trocitos muy blandos", ["Sentado y con correa, pon 3 o 4 trocitos en la bandeja.", "Come tú uno para que te vea.", "Quédate enfrente todo el rato."], "Del puño a la pinza: el mismo agarre que usará para escribir."],
  ["agua", "Jugar con agua", 10, 6, 13, "pensar", "La tina del baño, un vaso y un colador", ["En el baño, llena y vacía el vaso frente a él.", "Dale el colador.", "Una mano sobre él, siempre, y vacía la tina al terminar."], "Lleno, vacío, rápido, lento: ciencia pura."],
  ["paseo", "Paseo para nombrar", 15, 3, 13, "lenguaje", "Sombra y calle tranquila", ["Sal temprano o al final de la tarde.", "Nombra lo que mira él, no lo que miras tú.", "Imita sonidos: moto, perro, pájaro."], "Aprende más cuando hablas de lo que ya le interesa."],
  // 9 a 12 meses
  ["adios", "Adiós y palmitas", 4, 8, 13, "lenguaje", "Nada", ["Cada vez que alguien se vaya, di adiós con la mano.", "Mueve la suya con suavidad una vez.", "Canta palmitas y espera a que te siga."], "Los gestos llegan antes que las palabras y las anuncian."],
  ["llenar", "Meter y sacar", 7, 8, 13, "pensar", "Un recipiente y cosas más grandes que su puño", ["Mete una, suena; saca, suena.", "Dale el recipiente.", "Di «dentro» y «fuera»."], "Entiende el espacio, y le gusta repetirlo veinte veces."],
  ["torre", "Torre que se cae", 6, 9, 13, "pensar", "Vasos plásticos o cajas pequeñas", ["Arma una torre de 3.", "Déjalo botarla y celebra.", "Dale uno y espera a ver si lo pone encima."], "Puntería, causa y efecto, y mucha risa."],
  ["muebles", "Ruta de los muebles", 7, 9, 13, "mover", "Sofá y sillas firmes, sin esquinas filosas", ["Ponlo de pie agarrado al sofá.", "Coloca un juguete un poco más allá.", "Descalzo, y tú detrás."], "Los pasos de lado preparan los de frente."],
  ["dame", "Dame y toma", 5, 9, 13, "social", "Un juguete", ["Extiende la mano y di «¿me lo das?».", "Agradécele y devuélveselo enseguida.", "Repite hasta que él empiece el juego."], "Turnos, confianza y sus primeras instrucciones."],
  ["senalar", "¿Dónde está la luz?", 4, 9, 13, "lenguaje", "Nada", ["Pregunta por algo que conoce: luz, perro, mamá.", "Espera a que mire o señale.", "Señala tú y nómbralo."], "Entiende mucho antes de hablar."],
  ["pelota", "Pelota al piso", 7, 9, 13, "mover", "Una pelota mediana", ["Siéntate frente a él con las piernas abiertas.", "Ruédala despacio.", "Ayúdalo a devolvértela."], "Coordinación y espera de turno."],
  ["ayudante", "Tu ayudante", 8, 10, 13, "social", "Ropa limpia o trastes plásticos", ["Dale una prenda y pídele que la ponga en la canasta.", "Hazlo tú primero.", "Dale las gracias por su nombre."], "Imitarte es su juego favorito, y se siente parte de la casa."],
  ["bailar-pie", "Baile de pie", 5, 10, 13, "mover", "Música", ["Sostenlo de las dos manos, a la altura de sus hombros.", "Doblen las rodillas al ritmo.", "Para la música y quédense quietos."], "Equilibrio y control del cuerpo."],
  ["garabato", "Primer garabato", 6, 11, 13, "mover", "Papel grande y un crayón grueso no tóxico", ["Pega el papel en el piso o la mesa.", "Haz una raya y dale el crayón.", "Quédate con él: se lo va a llevar a la boca."], "Descubre que su mano deja huella."],
  ["animales", "Cómo hace el perro", 4, 9, 13, "lenguaje", "Un libro o fotos", ["Muestra el animal y haz el sonido.", "Pregunta y espera.", "Celebra cualquier intento."], "Los sonidos fáciles son sus primeras palabras."],
];

export const ACTIVITIES: readonly Activity[] = ROWS.map(([id, title, minutes, from, to, area, need, steps, why]) => ({ id, title, minutes, from, to, area, need, steps, why }));

export function activitiesFor(month: number): Activity[] {
  return ACTIVITIES.filter((a) => inMonths(Math.min(month, 12), a.from, a.to));
}

/**
 * El juego de hoy: el mismo en los dos teléfonos (depende solo de la fecha y de lo anotado). Rota las áreas y deja
 * para el final lo que ya jugaron hace poco. `playedAt`: último día ("aaaa-mm-dd") en que jugaron cada uno.
 */
/** «¿Dónde está papá?» lo juega quien lee: con mamá, «¿Dónde está mamá?». */
export function forReader(a: Activity, isMom: boolean): Activity {
  if (!isMom || a.id !== "escondidas") return a;
  const swap = (s: string) => s.replace("está papá", "está mamá");
  return { ...a, title: swap(a.title), steps: a.steps.map(swap) };
}

export function activityOfDay(month: number, today: string, playedAt: Readonly<Record<string, string>> = {}, skip = 0): Activity | null {
  const list = activitiesFor(month);
  if (list.length === 0) return null;
  const [y, m, d] = today.split("-").map(Number);
  const n = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const areas: MilestoneArea[] = ["mover", "lenguaje", "pensar", "social"];
  const area = areas[(n + skip) % areas.length];
  const rank = (a: Activity) => {
    // Lo jugado hoy no cambia el juego de hoy: se compara con lo jugado ANTES.
    const last = playedAt[a.id];
    return last && last < today ? last : "";
  };
  const sameArea = list.filter((a) => a.area === area);
  const pool = (sameArea.length ? sameArea : list).slice().sort((a, b) => rank(a).localeCompare(rank(b)));
  const oldest = rank(pool[0]);
  const fresh = pool.filter((a) => rank(a) === oldest);
  return fresh[Math.floor((n + skip) / areas.length) % fresh.length];
}
