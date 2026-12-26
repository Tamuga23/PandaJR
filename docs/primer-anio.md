# El primer año (0 a 12 meses)

La etapa que empieza cuando el bebé nace. Esta hoja dice qué se decidió, de dónde sale cada dato, qué falta confirmar y cómo seguir hasta los 6 años.

Empezada el 25 de diciembre de 2026, en la rama `feat/primer-anio`.

## Decisiones

- **Misma app, mismos dos teléfonos.** «¿Ya nació?» (Guía desde la semana 36, Juntos y Ajustes) pide solo la fecha. La Guía pasa a ser «Hoy» con el bebé, y lo del embarazo queda guardado en Juntos, plegado. Se puede deshacer.
- **Antes de nacer también sirve.** En Juntos, «Para cuando nazca» deja leer el año, preparar los insumos y practicar primeros auxilios.
- **Nicaragua primero.** Vacunas y controles son los del MINSA. Con otro país en Ajustes, la app no dice qué vacuna toca: se anotan las que le pongan.
- **Prematuros.** Con menos de 37 semanas al nacer, la edad corregida guía desarrollo, crecimiento, sueño y comida. La edad real guía vacunas, fiebre y urgencias.
- **La app solo sabe lo anotado, y así lo dice.** Los avisos por tomas o pañales piden una base mínima de anotaciones antes de hablar.

## Dos candados

1. **La app no da dosis.** Guarda la que escribió el pediatra y avisa si todavía no toca. PandaIA tiene la misma regla en sus instrucciones, y `stripDoses` (`src/lib/baby/prompt.ts`) quita en el servidor cualquier frase con dosis, obedezca o no el modelo. La única cantidad que aparece es la de vitamina D del MINSA (400 UI al día), sin decir cuántas gotas son.
2. **Las señales de alarma mandan a urgencias sin IA y sin red.** Síntomas (`symptoms.ts`), temperatura y respiraciones son listas y umbrales fijos. El chat pasa por un detector local (`babyUrgency.ts`) en el teléfono y otra vez en el servidor.

Ningún profesional de la salud revisó esta etapa. La interfaz lo dice al final de cada lista de fuentes y nunca debe insinuar lo contrario.

## Privacidad

- El repositorio es público: en el código, las pruebas y los ejemplos no va ningún dato de una familia real.
- Al modelo se le manda edad, sexo, alimentación, peso, alergias y lo anotado. No se le manda la fecha de nacimiento, y el nombre se cambia por «mi bebé» (`maskName`).
- Los datos viven en `pregnancies/{pid}/shared_data/baby…`, que ya cubren las reglas publicadas (solo miembros). No hace falta tocar `firestore.rules`.

## Datos compartidos

| Documento | Qué guarda |
|---|---|
| `baby` | La ficha |
| `baby_vaccines`, `baby_checkups`, `baby_growth`, `baby_milestones` | Vacunas, controles, medidas e indicadores |
| `baby_tasks`, `baby_supplies`, `baby_meds`, `baby_play` | Tareas, insumos, medicinas y juegos |
| `baby_log_AAAA-MM-DD` | El registro de cada día |

Cada anotación se escribe por separado, así que los dos pueden anotar a la vez. Sin señal, queda en una bandeja de salida del teléfono y se manda sola al volver la conexión, aunque se haya cerrado la app (`src/lib/baby/store.ts`). Los ids de tareas, juegos, insumos, vacunas e indicadores quedan guardados en los datos: no se cambian.

## Fuentes abiertas y contrastadas el 25 de diciembre de 2026

Los enlaces están en `src/lib/baby/sources.ts` y la app los muestra en «De dónde sale esto».

| Fuente | Qué sale de ahí |
|---|---|
| MINSA, esquema de vacunación 2022 | Vacunas de 0 a 18 meses e influenza de 6 a 23 meses solo con enfermedad crónica. Es la edición más reciente que se encontró en su sitio |
| MINSA, Normativa 144 (2023) | Controles a los 3 a 7 días y a los 2, 4, 6, 8, 10 y 12 meses; vitamina A y hierro desde los 6 meses; número de comidas |
| MINSA, Normativa 146 (AIEPI) | Signos de peligro, respiración rápida (60 o más antes de los 2 meses, 50 o más después), temperatura en menores de 2 meses, vitamina D, cuidado del ombligo |
| OMS, patrones de crecimiento | Curvas de peso, longitud, cabeza y peso para la longitud de 0 a 24 meses (`growthData.ts`) |
| OMS y OPS, actividad y sueño | Horas de sueño, 30 minutos boca abajo, sin pantallas, no más de 1 hora amarrado |
| CDC, indicadores del desarrollo | Las listas de 2, 4, 6, 9 y 12 meses |
| CDC, leche materna, sueño seguro, dengue y repelentes | Tiempos de guardado, cuna segura, repelente desde los 2 meses |
| CDC, Hear Her | Señales de alarma de la mamá hasta un año después del parto |
| Academia Americana de Pediatría | Sueño seguro, umbrales de fiebre, tiempos del biberón |
| Asociación Americana del Corazón, guías 2025 | Atragantamiento y RCP en menores de 1 año |
| UNICEF | Alimentación de 6 a 12 meses |
| Código de la Familia (Ley 870) | Permiso de paternidad e inscripción del nacimiento |

## Por confirmar

Son guías generales conocidas, sin abrir la página en esta revisión (`general: true`). La app lo dice. Conviene contrastarlas una por una o preguntarlas al pediatra:

- Cantidades de fórmula por edad y por kilo.
- Pérdida de peso de los primeros días (hasta 7 % habitual, más de 10 % consulta) y su recuperación a las 2 semanas.
- Número de pañales por día de vida y colores del popó.
- Frecuencia del baño, flúor y primera visita al dentista.
- Silla del carro, sol, andaderas, collares de ámbar, alérgenos y leche de vaca desde los 12 meses.
- Primeros auxilios de quemaduras, venenos, golpes, convulsión y casi ahogamiento.
- Hepatitis B al nacer y las vacunas que no están en el esquema público.
- Fechas de los controles de la mamá después del parto.
- Siestas y ratos despierto: ninguna guía oficial los fija, y la pantalla lo dice.
- Teléfono de un centro de toxicología en Nicaragua: no se encontró uno verificable, así que no aparece.

## Cuando las fuentes no coinciden

- **Fiebre:** antes de los 2 meses vale el umbral más prudente (más de 37.5 °C en la axila, AIEPI, o 38 °C, Academia Americana de Pediatría). De 2 a 3 meses, 38 °C es urgencia.
- **Ombligo:** se muestran las dos recomendaciones y se pide seguir la del hospital.
- **Vacunas:** la tarjeta del centro de salud manda sobre la app.

## Hacia los 6 años

El modelo de datos ya sirve: la ficha, el registro, las vacunas, las curvas y la agenda no dependen de la edad. Para cada etapa nueva hay que agregar contenido, no pantallas:

| Qué | Dónde | Qué falta |
|---|---|---|
| Etapas | `STAGES` en `age.ts` y `STAGE_GUIDE` en `stages.ts` | Subir `LAST_GUIDE_MONTH` y escribir cada etapa |
| Vacunas | `NI_VACCINES` en `health.ts` | Las de 18 meses ya están; `vaccineGroups(12)` limita lo que se muestra |
| Controles | `CHECKUPS` en `health.ts` | Los del MINSA después del año |
| Desarrollo | `MILESTONES` en `milestones.ts` | Listas de los CDC de 15, 18 y 30 meses, y 2, 3, 4 y 5 años |
| Curvas | `growthData.ts` | OMS hasta los 5 años; después, la referencia de 5 a 19 |
| Juegos, sueño, comida, síntomas | `activities.ts`, `guide.ts`, `symptoms.ts` | Rangos de edad nuevos: hoy terminan en 12 o 13 meses |

Orden sugerido: 12 a 24 meses (lenguaje, berrinches, dejar el biberón), 2 a 3 años (pañal, límites) y 3 a 6 años (juego, primeras letras y números, entrada a preescolar).

## Cómo se prueba

`npm test` corre la lógica sin red ni Firebase:

- Curvas de la OMS contra sus tablas, edad corregida y lectura de cada medida.
- Vacunas, controles, citas ya agendadas y tareas por edad.
- Síntomas, temperatura, respiraciones y el detector de texto, con frases reales y sus negaciones.
- El candado de dosis y el nombre del bebé fuera del modelo.
- El registro compartido contra un servidor de mentira: sin señal, al cerrar la app, con los dos anotando a la vez, con un rechazo y al vincularse.

Al cambiar un umbral o una señal, primero se cambia la prueba y se anota aquí la fuente.

**Sin probar todavía:** dos teléfonos reales con Firestore y las respuestas de Gemini en esta etapa.
