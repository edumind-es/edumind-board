// Motor del metrónomo: UN reloj y UN AudioContext por metrónomo.
//
// Antes el sonido vivía dentro del widget, y eso tenía dos fallos de aula:
//  · al pulsar «Grande» se pinta una segunda copia del widget; la de debajo
//    seguía sonando, la grande decía «Iniciar», y al pulsarlo sonaban dos
//    metrónomos desfasados sin forma de parar el primero;
//  · cada toque en −5, +5 o «Compás» cerraba el audio y lo volvía a abrir
//    desde el primer pulso: un hipo por toque mientras la clase salta.
// Aquí las copias sólo escuchan, y el tempo se cambia sobre la marcha.
import { msPorPulso } from "./aula";

export type AjustesMetronomo = { bpm: number; compas: number };

type Motor = {
  ajustes: AjustesMetronomo;
  oyentes: Set<(pulso: number) => void>;
  parar: () => void;
};

const motores = new Map<string, Motor>();

// Un clic corto con un oscilador (nada que descargar). El primer pulso del
// compás suena más agudo.
function clic(ctx: AudioContext, en: number, acento: boolean) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = acento ? 1200 : 800;
  gain.gain.setValueAtTime(0.0001, en);
  gain.gain.exponentialRampToValueAtTime(acento ? 0.4 : 0.25, en + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, en + 0.05);
  osc.connect(gain).connect(ctx.destination);
  osc.start(en);
  osc.stop(en + 0.06);
}

/** Cambia tempo o compás sin cortar el ritmo: vale desde el siguiente pulso. */
export function ajustarMetronomo(id: string, ajustes: AjustesMetronomo) {
  const motor = motores.get(id);
  if (motor) motor.ajustes = ajustes;
}

/** ¿Cuántos metrónomos están sonando? (para pruebas) */
export function metronomosSonando() {
  return motores.size;
}

/**
 * Escucha el metrónomo `id`. La primera copia lo arranca; la última que se va
 * lo para. `alPulso` recibe el índice del pulso dentro del compás (−1 = parado).
 */
export function escucharMetronomo(id: string, ajustes: AjustesMetronomo, alPulso: (pulso: number) => void): () => void {
  let motor = motores.get(id);
  if (!motor) {
    motor = { ajustes, oyentes: new Set(), parar: () => {} };
    motores.set(id, motor);
    arrancar(motor);
  } else {
    motor.ajustes = ajustes;
  }
  const propio = motor;
  propio.oyentes.add(alPulso);
  return () => {
    propio.oyentes.delete(alPulso);
    alPulso(-1);
    if (propio.oyentes.size === 0 && motores.get(id) === propio) {
      motores.delete(id);
      propio.parar();
    }
  };
}

function arrancar(motor: Motor) {
  const Ctx = typeof window !== "undefined" ? window.AudioContext : undefined;
  let ctx: AudioContext | null = null;
  try { ctx = Ctx ? new Ctx() : null; } catch { ctx = null; }
  if (ctx?.state === "suspended") void ctx.resume().catch(() => {});
  // Reloj de audio si lo hay (no se desvía); si no, el del navegador.
  const reloj = () => (ctx ? ctx.currentTime : performance.now() / 1000);
  let siguiente = reloj() + 0.1;
  let indice = 0;
  const pendientes = new Set<number>();
  // Planifica con 150 ms de antelación: el intervalo de JS puede llegar
  // tarde, el oscilador no.
  const planificar = () => {
    const ahora = reloj();
    while (siguiente < ahora + 0.15) {
      const compas = Math.max(1, motor.ajustes.compas);
      // Si el compás se acorta a mitad, el pulso vuelve a caber en él.
      indice %= compas;
      const i = indice;
      if (ctx) clic(ctx, siguiente, i === 0);
      const id = window.setTimeout(() => {
        pendientes.delete(id);
        for (const oyente of [...motor.oyentes]) oyente(i);
      }, Math.max(0, (siguiente - ahora) * 1000));
      pendientes.add(id);
      // El tempo se lee en cada pulso: cambiarlo no reinicia nada.
      siguiente += msPorPulso(motor.ajustes.bpm) / 1000;
      indice += 1;
    }
  };
  planificar();
  const intervalo = window.setInterval(planificar, 50);
  motor.parar = () => {
    window.clearInterval(intervalo);
    pendientes.forEach((id) => window.clearTimeout(id));
    void ctx?.close().catch(() => {});
  };
}
