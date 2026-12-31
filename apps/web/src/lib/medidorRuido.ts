// Motor del medidor de ruido: del micrófono a un nivel de voz.
//
// Está aparte del widget por dos razones:
//  · la parte que decide (decibelios → volumen → nivel → aviso) es pura y se
//    puede probar sin micrófono;
//  · el mismo medidor se pinta a veces dos veces (en el tablero y en
//    «Grande»). Si cada copia abriese su micrófono y contase sus avisos, la
//    clase recibiría dos avisos por cada vez que se pasa. Aquí hay UN motor
//    por medidor y las copias sólo lo escuchan.
import { nivelDesdeVolumen } from "./nivelesVoz";

// ── Parte pura ─────────────────────────────────────────────────────────────

export const SENSIBILIDAD_MIN = 1;
export const SENSIBILIDAD_MAX = 5;
export const SENSIBILIDAD_POR_DEFECTO = 3;

/**
 * Lo que se le pide al micrófono. Por defecto el navegador lo trata como una
 * videollamada: sube solo la ganancia hasta «oír algo» y filtra lo que no
 * parece voz. Para hablar por Meet es estupendo; para MEDIR es lo contrario
 * de lo que hace falta: un aula en silencio se amplificaba hasta marcar voz
 * normal, y el medidor no bajaba nunca.
 */
export const RESTRICCIONES_MICRO: MediaTrackConstraints = {
  autoGainControl: false,
  noiseSuppression: false,
  echoCancellation: false
};

// Con la sensibilidad media, −55 dB es silencio y −10 dB es el tope. Cada paso
// de sensibilidad desplaza la escala 6 dB (el doble o la mitad de presión
// sonora): más sensible = hace falta menos ruido para subir de escalón.
const DB_SILENCIO = -55;
const DB_RANGO = 45;
const DB_POR_PASO = 6;

/** Volumen eficaz (RMS) de un trozo de señal, en decibelios (0 = tope). */
export function dbDesdeMuestras(muestras: ArrayLike<number>): number {
  let suma = 0;
  for (let i = 0; i < muestras.length; i++) suma += muestras[i]! * muestras[i]!;
  const rms = muestras.length ? Math.sqrt(suma / muestras.length) : 0;
  return 20 * Math.log10(rms + 1e-7);
}

/** De decibelios a porcentaje 0..100, según la sensibilidad elegida (1..5). */
export function volumenDesdeDb(db: number, sensibilidad = SENSIBILIDAD_POR_DEFECTO): number {
  const s = Math.max(SENSIBILIDAD_MIN, Math.min(SENSIBILIDAD_MAX, Math.round(sensibilidad)));
  const silencio = DB_SILENCIO - (s - SENSIBILIDAD_POR_DEFECTO) * DB_POR_PASO;
  return Math.max(0, Math.min(100, ((db - silencio) / DB_RANGO) * 100));
}

// Sube rápido (reacciona al jaleo) y baja despacio (no parpadea). Va por
// TIEMPO, no por fotograma: antes una pizarra a 120 Hz reaccionaba el doble de
// deprisa que una a 60, y una lenta a 20 fps, tres veces más despacio.
const MS_SUBIDA = 150;
const MS_BAJADA = 700;

export function suavizar(previo: number, crudo: number, dtMs: number): number {
  const tau = crudo > previo ? MS_SUBIDA : MS_BAJADA;
  return previo + (crudo - previo) * (1 - Math.exp(-Math.max(0, dtMs) / tau));
}

// Cuánto hay que pasarse del límite para que cuente como aviso, y cuánto hay
// que volver a bajar para que el aviso se dé por cerrado. Sin esto, un portazo
// dispararía diez avisos seguidos.
export const MS_PARA_AVISAR = 1200;
export const MS_PARA_CALMARSE = 2000;

/** Devuelve una función que, tic a tic, dice si acaba de saltar un aviso. */
export function crearContadorAvisos() {
  let excedeDesde = 0;
  let calmadoDesde = 0;
  let enAviso = false;
  return (pasado: boolean, ahora: number): boolean => {
    if (pasado) {
      calmadoDesde = 0;
      if (!excedeDesde) excedeDesde = ahora;
      if (!enAviso && ahora - excedeDesde >= MS_PARA_AVISAR) {
        enAviso = true;
        return true;
      }
      return false;
    }
    excedeDesde = 0;
    if (enAviso) {
      if (!calmadoDesde) calmadoDesde = ahora;
      else if (ahora - calmadoDesde >= MS_PARA_CALMARSE) { enAviso = false; calmadoDesde = 0; }
    }
    return false;
  };
}

// ── Motor (micrófono) ──────────────────────────────────────────────────────

export type LecturaRuido = { volumen: number; nivel: number; pasado: boolean };
export type AjustesRuido = { limite: number; sensibilidad: number; alAvisar: () => void };

type Motor = {
  ajustes: AjustesRuido;
  oyentes: Set<(lectura: LecturaRuido) => void>;
  alFallar: Set<() => void>;
  parar: () => void;
};

const motores = new Map<string, Motor>();

/**
 * Cambia el límite o la sensibilidad de un medidor que ya está escuchando.
 * No reinicia el micrófono: antes, mover el límite lo apagaba y lo volvía a
 * encender, y el medidor se quedaba un momento a cero.
 */
export function ajustarRuido(id: string, ajustes: AjustesRuido) {
  const motor = motores.get(id);
  if (motor) motor.ajustes = ajustes;
}

/**
 * Empieza a escuchar el medidor `id`. La primera copia que escucha enciende
 * el micrófono; la última que se va lo apaga. Devuelve cómo dejar de escuchar.
 */
export function escucharRuido(
  id: string,
  ajustes: AjustesRuido,
  alLeer: (lectura: LecturaRuido) => void,
  alFallar: () => void
): () => void {
  let motor = motores.get(id);
  if (!motor) {
    motor = { ajustes, oyentes: new Set(), alFallar: new Set(), parar: () => {} };
    motores.set(id, motor);
    arrancar(id, motor);
  } else {
    motor.ajustes = ajustes;
  }
  const propio = motor;
  propio.oyentes.add(alLeer);
  propio.alFallar.add(alFallar);

  return () => {
    propio.oyentes.delete(alLeer);
    propio.alFallar.delete(alFallar);
    if (propio.oyentes.size === 0 && motores.get(id) === propio) {
      motores.delete(id);
      propio.parar();
    }
  };
}

function arrancar(id: string, motor: Motor) {
  let vivo = true;
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let rafId = 0;

  motor.parar = () => {
    vivo = false;
    cancelAnimationFrame(rafId);
    stream?.getTracks().forEach((t) => t.stop());
    audioCtx?.close().catch(() => {});
  };

  const fallar = () => {
    if (!vivo) return;
    const avisar = [...motor.alFallar];
    if (motores.get(id) === motor) motores.delete(id);
    motor.parar();
    for (const f of avisar) f();
  };

  if (!navigator.mediaDevices?.getUserMedia) { queueMicrotask(fallar); return; }

  navigator.mediaDevices
    .getUserMedia({ audio: RESTRICCIONES_MICRO, video: false })
    .then((s) => {
      if (!vivo) { s.getTracks().forEach((t) => t.stop()); return; }
      stream = s;
      audioCtx = new AudioContext();
      // Si el medidor se reenciende solo (al volver de «Presentar») no hay un
      // toque reciente y el navegador puede dejar el audio suspendido.
      if (audioCtx.state === "suspended") void audioCtx.resume().catch(() => {});
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      audioCtx.createMediaStreamSource(s).connect(analyser);
      // En coma flotante, no en bytes: con 8 bits el paso más pequeño ya son
      // −42 dB, así que todo lo que hay entre el silencio y la voz baja —justo
      // lo que interesa en un aula— se quedaba sin resolución.
      const muestras = new Float32Array(analyser.fftSize);

      let suave = 0;
      let nivel = 0;
      let antes = performance.now();
      const avisa = crearContadorAvisos();

      const tic = () => {
        if (!vivo) return;
        const ahora = performance.now();
        analyser.getFloatTimeDomainData(muestras);
        const crudo = volumenDesdeDb(dbDesdeMuestras(muestras), motor.ajustes.sensibilidad);
        suave = suavizar(suave, crudo, ahora - antes);
        antes = ahora;
        nivel = nivelDesdeVolumen(suave, nivel);
        const pasado = nivel > motor.ajustes.limite;
        if (avisa(pasado, ahora)) motor.ajustes.alAvisar();
        for (const oyente of [...motor.oyentes]) oyente({ volumen: suave, nivel, pasado });
        rafId = requestAnimationFrame(tic);
      };
      tic();
    })
    .catch(fallar);
}
