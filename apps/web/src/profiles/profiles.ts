import type { BoardElementType, ThemeName } from "@edumind-board/shared";
import type { LucideIcon } from "lucide-react";
import { Calculator, Handshake, Leaf, Monitor, PersonStanding } from "lucide-react";

export type ClassroomProfile = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  icono: LucideIcon;
  templateId: string;
  theme: ThemeName;
  favoriteWidgetTypes: BoardElementType[];
};

export const CLASSROOM_PROFILES: ClassroomProfile[] = [
  {
    id: "desktop",
    name: "Escritorio docente",
    shortName: "Docente",
    description: "Escritorio de herramientas de aula; las apps EDUmind, como tarjetas.",
    icono: Monitor,
    templateId: "escritorio-docente",
    theme: "edumind",
    // Es la barra de abajo del escritorio: lo que se pone en el tablero a
    // diario, en el orden en que se suele pedir.
    favoriteWidgetTypes: ["timer", "semaphore", "spinner", "grupos", "gestos", "noise", "note"]
  },
  {
    id: "math",
    name: "Matemáticas manipulativas",
    shortName: "Mate",
    description: "Base 10, cuadrícula y pauta para construir y explicar.",
    icono: Calculator,
    templateId: "mates-base10",
    theme: "edumind",
    favoriteWidgetTypes: ["mates3d", "base10", "calculo", "algorithm"]
  },
  {
    id: "cooperative",
    name: "Trabajo cooperativo",
    shortName: "Equipo",
    description: "Plan de equipo, roles y seguimiento visual de acuerdos.",
    icono: Handshake,
    templateId: "aula-plan-cooperativo",
    theme: "edumind",
    favoriteWidgetTypes: ["note", "comment", "flow", "timer"]
  },
  {
    id: "calm",
    name: "Calma y autorregulación",
    shortName: "Calma",
    description: "Rutinas breves con respiración, timer y guía visual.",
    icono: Leaf,
    templateId: "calma-respiracion",
    theme: "eink",
    favoriteWidgetTypes: ["timer", "noise", "note", "guidelines"]
  },
  {
    id: "session",
    name: "Sesión activa",
    shortName: "Sesión",
    description: "Semáforo, timer y consigna para dirigir la clase.",
    icono: PersonStanding,
    templateId: "ef-semaforo",
    theme: "edumind",
    favoriteWidgetTypes: ["semaphore", "timer", "cronometro", "dice", "spinner"]
  }
];

export const DEFAULT_PROFILE_ID = "desktop";

export const DEFAULT_TEMPLATE_ID =
  CLASSROOM_PROFILES.find((profile) => profile.id === DEFAULT_PROFILE_ID)?.templateId ?? "blank";

export function getClassroomProfile(id: string) {
  return CLASSROOM_PROFILES.find((profile) => profile.id === id);
}

export function getClassroomProfileByTemplate(templateId: string) {
  return CLASSROOM_PROFILES.find((profile) => profile.templateId === templateId);
}
