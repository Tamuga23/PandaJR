// De dónde sale el contenido del primer año. Cada bloque cita ids de aquí y la pantalla los muestra al final.
//
// - Con `url`: se abrió la página o el documento y se contrastó lo que la app dice (fecha en SOURCES_CHECKED).
// - Sin `url` (`general: true`): guía pública conocida de esa organización, sin abrir la página en esta revisión.
//   La pantalla lo dice. docs/primer-anio.md lista qué afirmaciones dependen de estas para confirmarlas.
//
// Ningún profesional de la salud revisó la app: nunca lo presentes como validado ni recomendado por médicos.

export const SOURCES_CHECKED = "25 de diciembre de 2026";

export type Source = { org: string; title: string; url?: string; general?: true };

export const SOURCES = {
  "minsa-vacunas": {
    org: "MINSA Nicaragua",
    title: "Esquema de vacunación 2022 (Programa Ampliado de Inmunizaciones)",
    url: "https://www.minsa.gob.ni/sites/default/files/2022-10/Esquema%20de%20vacunacion.pdf",
  },
  "minsa-144": {
    org: "MINSA Nicaragua",
    title: "Normativa 144: vigilancia y promoción del crecimiento y desarrollo, edición de septiembre de 2023",
    url: "https://www.medisapience.com/wp-content/uploads/2025/12/6-N-144-VPCD.-MINSA-%E2%80%93-septiembre-2023.pdf",
  },
  "minsa-146": {
    org: "MINSA Nicaragua",
    title: "Normativa 146: atención integrada a las enfermedades de la infancia (AIEPI)",
    url: "https://www.minsa.gob.ni/sites/default/files/publicaciones/NORMATIVA%20146%20-%20Atencion%20a%20Enfermedades%20Prevalentes%20de%20la%20Infancia%20(AIEPI).pdf",
  },
  "ley-870": {
    org: "Nicaragua",
    title: "Código de la Familia (Ley 870)",
    url: "https://www.unicef.org/nicaragua/media/566/file/C%C3%B3digo%20de%20la%20Familia.pdf",
  },
  "oms-curvas": {
    org: "OMS",
    title: "Patrones de crecimiento infantil",
    url: "https://www.who.int/tools/child-growth-standards",
  },
  "oms-24h": {
    org: "OMS y OPS",
    title: "Actividad física, sedentarismo y sueño en menores de 5 años",
    url: "https://www.paho.org/es/documentos/directrices-oms-sobre-actividad-fisica-comportamiento-sedentario-sueno-para-menores-5",
  },
  "unicef-comer": {
    org: "UNICEF",
    title: "Alimentación del bebé de los 6 a los 12 meses",
    url: "https://www.unicef.org/parenting/es/alimentacion-nutricion/alimentacion-6-12-meses",
  },
  "cdc-hitos": {
    org: "CDC",
    title: "Aprenda los signos. Reaccione pronto: indicadores del desarrollo",
    url: "https://www.cdc.gov/ncbddd/actearly/pdf/FULL-LIST-CDC_LTSAE-Checklists2021_Span_FNL2-508.pdf",
  },
  "cdc-leche": {
    org: "CDC",
    title: "Almacenamiento y preparación de la leche materna",
    url: "https://stacks.cdc.gov/view/cdc/85020/cdc_85020_DS1.pdf",
  },
  "cdc-sueno": {
    org: "CDC",
    title: "Cómo cuidar a los bebés para que duerman de forma segura",
    url: "https://www.cdc.gov/sudden-infant-death/es/sleep-safely/index.html",
  },
  "cdc-mama": {
    org: "CDC",
    title: "Signos de advertencia de urgencia materna, hasta un año después del parto",
    url: "https://www.cdc.gov/hearher/es/maternal-warning-signs/index.html",
  },
  "cdc-dengue": {
    org: "CDC",
    title: "Prevenir el dengue en el recién nacido",
    url: "https://stacks.cdc.gov/view/cdc/24031/cdc_24031_DS1.pdf",
  },
  "cdc-repelente": {
    org: "CDC",
    title: "Prevención de picaduras de mosquito",
    url: "https://stacks.cdc.gov/view/cdc/46298/cdc_46298_DS1.pdf",
  },
  "aap-sueno": {
    org: "Academia Americana de Pediatría",
    title: "Cómo mantener seguro a su bebé cuando duerme",
    url: "https://www.healthychildren.org/Spanish/ages-stages/baby/sleep/Paginas/A-Parents-Guide-to-Safe-Sleep.aspx",
  },
  "aap-fiebre": {
    org: "Academia Americana de Pediatría",
    title: "Su bebé tiene fiebre: cuándo preocuparse",
    url: "https://www.healthychildren.org/Spanish/health-issues/conditions/fever/Paginas/fever-and-your-baby.aspx",
  },
  "aap-fiebre-guia": {
    org: "Academia Americana de Pediatría",
    title: "Verificador de síntomas: fiebre",
    url: "https://www.healthychildren.org/Spanish/tips-tools/Symptom-Checker/Paginas/symptomviewer.aspx?symptom=Fiebre",
  },
  "aap-biberon": {
    org: "Academia Americana de Pediatría",
    title: "Cuánto puede estar un biberón fuera del refrigerador",
    url: "https://www.healthychildren.org/Spanish/tips-tools/ask-the-pediatrician/Paginas/how-long-can-baby-bottles-sit-at-room-temperature.aspx",
  },
  "aha-2025": {
    org: "Asociación Americana del Corazón",
    title: "Guías 2025 de RCP y atragantamiento en bebés",
    url: "https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/pediatric-basic-life-support-",
  },
  aap: { org: "Academia Americana de Pediatría", title: "Guías generales para familias (HealthyChildren.org)", general: true },
  cdc: { org: "CDC", title: "Guías generales de nutrición, vacunas y seguridad infantil", general: true },
  oms: { org: "OMS", title: "Recomendaciones generales sobre el recién nacido y su alimentación", general: true },
  acog: { org: "ACOG", title: "Recomendaciones generales de atención después del parto", general: true },
} as const satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;

export function sourcesOf(ids: Iterable<SourceId>): { id: SourceId; source: Source }[] {
  return [...new Set(ids)].map((id) => ({ id, source: SOURCES[id] as Source }));
}
