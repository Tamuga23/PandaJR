import type { AgeParts, BabyAge, BabyProfile } from "@/lib/baby/age";
import type { BabyPreset, Booking } from "@/lib/baby/due";
import type { BabyToolId } from "@/lib/baby/tasks";
import type { ShowToast } from "./ui";

export type { BabyToolId };

/** Lo que recibe cada herramienta del bebé. Antes de nacer, `baby` y `age` son null y se muestra lo que se puede leer. */
export type BabyToolProps = {
  baby: BabyProfile | null;
  /** Edad cronológica (con la corregida dentro si fue prematuro). */
  age: BabyAge | null;
  /** Edad que guía sueño, comida, juegos y desarrollo (corregida si nació antes de la semana 37). */
  care: AgeParts;
  /** Mes de la edad de cuidado; 0 antes de nacer. */
  month: number;
  isMom: boolean;
  showToast: ShowToast;
  /** Abre otra herramienta del bebé. */
  open: (tool: BabyToolId) => void;
  /** Agenda una cita con el título y el tipo puestos. */
  onBook: (preset: BabyPreset) => void;
  /** Citas de la agenda. */
  bookings?: readonly Booking[];
  /** Lleva la pregunta a PandaIA. */
  onAsk: (question: string) => void;
  /** Abre «Ya nació» o la ficha del bebé. */
  onEditBaby: () => void;
  /** La pantalla está a la vista (solo entonces se escuchan los datos). */
  active: boolean;
};
