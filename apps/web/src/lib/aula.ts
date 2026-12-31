// Lógica pura de las herramientas de aula (sin React ni Konva): se prueba
// aparte y la comparten los widgets y la barra de acciones.

/** Baraja sin tocar el original (Fisher-Yates). */
export function barajar<T>(lista: T[], aleatorio: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * Reparte la lista de clase en grupos de `tamano` (2 = parejas). Los que
 * sobran se reparten uno a uno entre los primeros grupos, nunca forman un
 * grupo de uno: con 11 y parejas salen cuatro parejas y un trío, no cinco
 * parejas y alguien solo.
 */
export function repartirGrupos(nombres: string[], tamano: number, aleatorio: () => number = Math.random): string[][] {
  const limpios = nombres.map((n) => n.trim()).filter(Boolean);
  const t = Math.max(2, Math.floor(tamano));
  if (limpios.length === 0) return [];
  if (limpios.length <= t) return [barajar(limpios, aleatorio)];
  const mezclados = barajar(limpios, aleatorio);
  const numGrupos = Math.floor(mezclados.length / t);
  const grupos: string[][] = Array.from({ length: numGrupos }, (_, i) => mezclados.slice(i * t, i * t + t));
  mezclados.slice(numGrupos * t).forEach((sobra, i) => grupos[i % numGrupos].push(sobra));
  return grupos;
}

/** Segundos que le quedan a un temporizador que corre hasta `finAt`. */
export function segundosRestantes(finAt: number | null, ahora: number = Date.now()): number {
  if (finAt === null) return 0;
  return Math.max(0, Math.ceil((finAt - ahora) / 1000));
}

/** Tira `count` dados de `sides` caras. */
export function tirarDados(count: number, sides: number, aleatorio: () => number = Math.random): number[] {
  return Array.from({ length: Math.max(1, count) }, () => Math.floor(aleatorio() * Math.max(2, sides)) + 1);
}

/** Opciones que siguen en juego en la ruleta (quita a los retirados). */
export function enJuego(items: string[], retirados: string[]): string[] {
  // Cada retirado quita UNA aparición: con dos «Lucía» en clase, que salga
  // una no puede dejar fuera a la otra.
  const fuera = new Map<string, number>();
  for (const nombre of retirados) fuera.set(nombre, (fuera.get(nombre) ?? 0) + 1);
  return items.filter((item) => {
    const quedan = fuera.get(item) ?? 0;
    if (quedan === 0) return true;
    fuera.set(item, quedan - 1);
    return false;
  });
}

/**
 * Qué gajo queda bajo la aguja (arriba, a -90°) con la rueda girada
 * `rotacion` grados en sentido horario. El gajo i ocupa [i·paso, (i+1)·paso)
 * empezando en -90°.
 */
export function gajoBajoAguja(rotacion: number, numGajos: number): number {
  if (numGajos <= 0) return -1;
  const paso = 360 / numGajos;
  // La rueda gira en sentido horario, así que bajo la aguja queda lo que
  // estaba a -rotacion.
  const angulo = (((-rotacion) % 360) + 360) % 360;
  return Math.floor(angulo / paso) % numGajos;
}

/** Paleta de gajos: Los Cinco Mundos, repetidos. */
export const COLORES_GAJOS = ["#e8613f", "#e8a92e", "#6ea94a", "#3f7d99", "#2c5c66", "#8b5cf6"];

export const GESTOS = {
  silencio: { etiqueta: "Silencio", descripcion: "Trabajo individual, sin hablar", color: "#2c5c66", personas: 1 },
  parejas: { etiqueta: "Parejas", descripcion: "Hablamos en voz baja con la pareja", color: "#6ea94a", personas: 2 },
  equipos: { etiqueta: "Equipos", descripcion: "Trabajamos en equipo, voz de equipo", color: "#e8a92e", personas: 4 },
  plenaria: { etiqueta: "Plenaria", descripcion: "Toda la clase: escuchamos y participamos", color: "#3f7d99", personas: 8 }
} as const;

// ── Cronómetro con vueltas ──────────────────────────────────────────────────

export type EstadoCrono = { running: boolean; inicioAt: number | null; acumuladoMs: number };

/** Milisegundos transcurridos: lo acumulado más la racha en curso, si corre. */
export function msTranscurridos(crono: EstadoCrono, ahora: number = Date.now()): number {
  const racha = crono.running && crono.inicioAt !== null ? Math.max(0, ahora - crono.inicioAt) : 0;
  return crono.acumuladoMs + racha;
}

export const MAX_VUELTAS = 50;

/** Añade una vuelta (tiempo total en ese instante). Llenas las 50, no se anotan más. */
export function anotarVuelta(vueltas: number[], ms: number): number[] {
  if (vueltas.length >= MAX_VUELTAS) return vueltas;
  return [...vueltas, Math.max(0, Math.round(ms))];
}

/** Lo que duró cada vuelta: diferencia con la anterior (la primera, desde cero). */
export function duracionesVueltas(vueltas: number[]): number[] {
  return vueltas.map((v, i) => v - (i > 0 ? vueltas[i - 1]! : 0));
}

/** «m:ss.d»: las décimas son lo que se lee en una carrera de patio. */
export function formatarCrono(ms: number, conDecimas = true): string {
  const decimas = Math.max(0, Math.floor(ms / 100));
  const d = decimas % 10;
  const s = Math.floor(decimas / 10) % 60;
  const m = Math.floor(decimas / 600);
  return `${m}:${String(s).padStart(2, "0")}${conDecimas ? `.${d}` : ""}`;
}

// ── Metrónomo ───────────────────────────────────────────────────────────────

export const BPM_MIN = 30;
export const BPM_MAX = 240;

export function acotarBpm(bpm: number): number {
  return Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(bpm)));
}

/** Milisegundos entre pulso y pulso. */
export function msPorPulso(bpm: number): number {
  return 60_000 / acotarBpm(bpm);
}
