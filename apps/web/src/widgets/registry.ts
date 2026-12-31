import {
  AlignLeft,
  ArrowRight,
  Calculator,
  Clock,
  Cuboid,
  Dices,
  Divide,
  Drum,
  FileText,
  Grid2x2,
  Image,
  Images,
  LayoutGrid,
  Hash,
  MessageSquareText,
  Mic,
  Network,
  Puzzle,
  QrCode,
  RefreshCw,
  Sigma,
  Smartphone,
  StickyNote,
  TrafficCone,
  Trophy,
  Users,
  Hand,
  Watch,
  Workflow
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { BoardElementType } from "@edumind-board/shared";

export type WidgetCategoryId = "aula" | "contenido" | "manipulativos" | "apps";

export type WidgetDefinition = {
  type: BoardElementType;
  label: string;
  icon: LucideIcon;
  category: WidgetCategoryId;
  featured?: boolean;
};

export type WidgetGroup = {
  id: WidgetCategoryId;
  label: string;
  icon: LucideIcon;
  widgets: WidgetDefinition[];
};

export const WIDGETS: WidgetDefinition[] = [
  { type: "semaphore", label: "Semáforo", icon: TrafficCone, category: "aula", featured: true },
  { type: "timer", label: "Timer", icon: Clock, category: "aula", featured: true },
  { type: "clock", label: "Reloj", icon: Clock, category: "aula" },
  { type: "dice", label: "Dado", icon: Dices, category: "aula" },
  { type: "spinner", label: "Ruleta", icon: RefreshCw, category: "aula" },
  { type: "dictadoNum", label: "Dictado numérico", icon: Hash, category: "aula", featured: true },
  // El medidor de ruido vivía en «Manipulativos», donde ningún docente lo
  // encontraba: es una herramienta de clima de aula.
  { type: "noise", label: "Ruido", icon: Mic, category: "aula", featured: true },
  // Herramientas de aula (Fase 1): lo que más se usa en cooperativo y no había.
  { type: "grupos", label: "Grupos", icon: Users, category: "aula", featured: true },
  { type: "marcador", label: "Marcador", icon: Trophy, category: "aula" },
  { type: "gestos", label: "Gestos", icon: Hand, category: "aula", featured: true },
  // Lo que faltaba de la Fase 1.4: cronómetro con vueltas (carreras, relevos,
  // circuitos) y metrónomo (ritmo, comba, calentamiento).
  { type: "cronometro", label: "Cronómetro", icon: Watch, category: "aula" },
  { type: "metronomo", label: "Metrónomo", icon: Drum, category: "aula" },

  { type: "note", label: "Nota", icon: StickyNote, category: "contenido", featured: true },
  { type: "text", label: "Texto", icon: FileText, category: "contenido" },
  { type: "image", label: "Imagen", icon: Image, category: "contenido" },
  { type: "comment", label: "Comentario", icon: MessageSquareText, category: "contenido" },
  { type: "connector", label: "Flecha", icon: ArrowRight, category: "contenido" },
  { type: "flow", label: "Diagrama", icon: Workflow, category: "contenido" },
  { type: "mindmap", label: "Mapa mental", icon: Network, category: "contenido", featured: true },

  { type: "guidelines", label: "Pauta", icon: AlignLeft, category: "manipulativos" },
  { type: "math", label: "Mate", icon: Calculator, category: "manipulativos" },
  { type: "mates3d", label: "Mates 3D", icon: Cuboid, category: "manipulativos", featured: true },
  { type: "base10", label: "Base 10", icon: Cuboid, category: "manipulativos", featured: true },
  { type: "fraction", label: "Fracción", icon: Divide, category: "manipulativos", featured: true },
  { type: "algorithm", label: "Algoritmo", icon: Calculator, category: "manipulativos" },
  // Estrategias de cálculo paso a paso: descomponer, modelo de área, atajos,
  // potencias y raíces. Es «multiplicar más allá de la tabla» hecho visible.
  { type: "calculo", label: "Cálculo", icon: Sigma, category: "manipulativos", featured: true },
  { type: "logic", label: "Lógica", icon: Puzzle, category: "manipulativos" },
  { type: "grid", label: "Cuadrícula", icon: Grid2x2, category: "manipulativos" },
  { type: "table", label: "Tabla", icon: LayoutGrid, category: "manipulativos" },
  { type: "pictos", label: "Pictos", icon: Images, category: "manipulativos" },
  { type: "qr", label: "QR", icon: QrCode, category: "manipulativos" },

  // Las apps del ecosistema no son un manipulativo matemático: tienen sitio
  // propio en el menú principal.
  { type: "hub", label: "App Hub", icon: Smartphone, category: "apps", featured: true }
];

const GROUP_META: Array<Omit<WidgetGroup, "widgets">> = [
  { id: "aula", label: "Aula", icon: TrafficCone },
  { id: "contenido", label: "Contenido", icon: StickyNote },
  { id: "manipulativos", label: "Manipulativos", icon: Cuboid },
  { id: "apps", label: "Apps", icon: Smartphone }
];

export const WIDGET_GROUPS: WidgetGroup[] = GROUP_META.map((group) => ({
  ...group,
  widgets: WIDGETS.filter((widget) => widget.category === group.id)
}));

export function getWidgetDefinition(type: BoardElementType) {
  return WIDGETS.find((widget) => widget.type === type);
}

export function getWidgetDefinitions(types: BoardElementType[]) {
  return types
    .map((type) => getWidgetDefinition(type))
    .filter((widget): widget is WidgetDefinition => Boolean(widget));
}
