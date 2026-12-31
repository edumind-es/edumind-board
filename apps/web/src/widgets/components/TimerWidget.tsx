// Temporizador de aula con countdown en estado local.
import { useEffect, useState } from "react";
import { Group, Rect, Text } from "react-konva";
import type { BoardElement } from "@edumind-board/shared";
import { useEstadoSesion } from "../../lib/estadoSesion";
import { useBoardStore } from "../../lib/store";
import { formatSeconds } from "./shared";
import { segundosRestantes } from "../../lib/aula";
import { TOKENS } from "../../lib/tokens";

// Tres pitidos cortos al terminar. Sin esto el temporizador llegaba a 0:00 en
// silencio y, con la clase mirando a otro lado, nadie se enteraba. Se genera
// con un oscilador (nada que descargar) y se guarda si el navegador no tiene
// AudioContext (las pruebas renderizan sobre un canvas de node).
function tresPitidos(ctx: AudioContext, t0: number) {
    [0, 0.35, 0.7].forEach((retardo) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t0 + retardo);
      gain.gain.exponentialRampToValueAtTime(0.35, t0 + retardo + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + retardo + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + retardo);
      osc.stop(t0 + retardo + 0.3);
    });
}

function pitarFin() {
  try {
    const Ctx = typeof window !== "undefined" ? window.AudioContext : undefined;
    if (!Ctx) return;
    const ctx = new Ctx();
    tresPitidos(ctx, ctx.currentTime);
    window.setTimeout(() => void ctx.close(), 1500);
  } catch {
    // Sin audio no pasa nada: el aviso visual sigue.
  }
}

// El pitido se deja PROGRAMADO en el reloj de audio al iniciar la cuenta.
// Antes lo lanzaba el intervalo de JS al ver el cero, y el navegador frena los
// intervalos de una pestaña que no se ve (hasta uno por minuto pasados cinco
// minutos): si el docente cambiaba de pestaña, el aviso llegaba tarde. El
// reloj de audio no se frena. Uno por temporizador, aunque esté pintado dos
// veces (tablero y «Grande»).
const programados = new Map<string, { finAt: number; ctx: AudioContext; usos: number }>();

function programarPitido(id: string, finAt: number): () => void {
  let entrada = programados.get(id);
  if (entrada && entrada.finAt !== finAt) {
    void entrada.ctx.close().catch(() => {});
    programados.delete(id);
    entrada = undefined;
  }
  if (!entrada) {
    try {
      const Ctx = typeof window !== "undefined" ? window.AudioContext : undefined;
      if (!Ctx) return () => {};
      const ctx = new Ctx();
      tresPitidos(ctx, ctx.currentTime + Math.max(0, (finAt - Date.now()) / 1000));
      entrada = { finAt, ctx, usos: 0 };
      programados.set(id, entrada);
    } catch {
      return () => {};
    }
  }
  const propia = entrada;
  propia.usos += 1;
  return () => {
    propia.usos -= 1;
    if (propia.usos > 0 || programados.get(id) !== propia) return;
    programados.delete(id);
    // Si ya ha llegado la hora, los pitidos están sonando: se les deja acabar.
    // Si no (pausa, reset, se quita el widget), se cancelan.
    const espera = Date.now() >= finAt ? 1500 : 0;
    window.setTimeout(() => void propia.ctx.close().catch(() => {}), espera);
  };
}

// Cuánto parpadea «¡Tiempo!» tras llegar a cero
const PARPADEO_MS = 8000;

// El mismo temporizador puede estar pintado dos veces (lienzo y maximizado,
// o editor y proyector en la misma pestaña): que suene una sola vez.
const ultimoPitido = new Map<string, number>();
function pitarUnaVez(id: string) {
  const ahora = Date.now();
  if ((ultimoPitido.get(id) ?? 0) > ahora - 2000) return;
  ultimoPitido.set(id, ahora);
  // Si el pitido ya estaba programado y el audio corre, ya está sonando.
  if (programados.get(id)?.ctx.state === "running") return;
  pitarFin();
}

export function TimerWidget({
  element, liveControls
}: { element: Extract<BoardElement, { type: "timer" }>; liveControls: boolean }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const { width, height } = element;
  const style = element.data.style ?? "classic";
  const accent = element.data.accentColor ?? TOKENS.acento;
  const initialSeconds = element.data.initialSeconds ?? element.data.seconds;

  // ── Estado local del countdown ────────────────────────────────────────────
  // Lo que se pinta cada segundo vive en estado local (NO en el store) para
  // que el tablero no se re-renderice entero con cada tic. La verdad está en
  // `finAt`: el instante en que termina. Así la cuenta sobrevive a recargar,
  // a maximizar el widget (otra instancia) y al proyector (otra pestaña).
  const { running, finAt, seconds } = element.data;
  const [localSeconds, setLocalSeconds] = useState(() => (running && finAt ? segundosRestantes(finAt) : seconds));
  // Fin alcanzado en esta sesión (no al cargar un tablero que ya estaba a 0)
  // De la sesión, no de esta copia: en «Grande» hay dos temporizadores
  // pintados y sólo uno de los dos ve llegar el cero. Si lo veía el de debajo,
  // el grande se quedaba en 0:00 sin «¡Tiempo!».
  const [terminado, setTerminado] = useEstadoSesion(`timer-fin:${element.id}`, false);
  const [visible, setVisible] = useState(true);
  const localRunning = running && finAt !== null;

  // Sincronizar con el store: presets, Inspector, otro tablero, pausa…
  useEffect(() => {
    setLocalSeconds(running && finAt ? segundosRestantes(finAt) : seconds);
  }, [running, finAt, seconds]);

  // Tic local: lee el reloj, no resta uno (un tic perdido no atrasa la cuenta)
  useEffect(() => {
    if (!localRunning || !liveControls || finAt === null) return;
    if (segundosRestantes(finAt) === 0) {
      // Terminó mientras no estábamos mirando (pestaña cerrada): sin pitido.
      updateElementData(element.id, { seconds: 0, running: false, finAt: null });
      return;
    }
    const cancelarPitido = programarPitido(element.id, finAt);
    const id = setInterval(() => {
      const restan = segundosRestantes(finAt);
      setLocalSeconds(restan);
      if (restan === 0) {
        // Terminado: guardar en store UNA SOLA VEZ y avisar
        updateElementData(element.id, { seconds: 0, running: false, finAt: null });
        setTerminado(true);
        pitarUnaVez(element.id);
      }
    }, 250);
    return () => { clearInterval(id); cancelarPitido(); };
  }, [localRunning, liveControls, finAt, element.id, updateElementData]);

  // Aviso visual: «¡Tiempo!» parpadeando unos segundos
  useEffect(() => {
    if (!terminado) return;
    const parpadeo = setInterval(() => setVisible((v) => !v), 500);
    const fin = setTimeout(() => { clearInterval(parpadeo); setVisible(true); setTerminado(false); }, PARPADEO_MS);
    return () => { clearInterval(parpadeo); clearTimeout(fin); };
  }, [terminado, setTerminado]);

  const progress = initialSeconds > 0 ? localSeconds / initialSeconds : 0;
  const fill = style === "focus" ? TOKENS.tinta : style === "minimal" ? TOKENS.blanco : TOKENS.papelWidget;
  const textColor = style === "focus" ? TOKENS.papelWidget : TOKENS.tinta;

  const cornerR = Math.min(18, height * 0.1);
  const labelFz = Math.max(11, Math.min(22, height * 0.12));
  const timeFz = Math.max(20, Math.min(80, height * 0.32));
  const barH = Math.max(5, height * 0.05);
  const barPad = Math.max(10, width * 0.05);
  const btnH = Math.max(26, height * 0.2);
  const btnW1 = Math.max(70, width * 0.42);
  const btnW2 = Math.max(55, width * 0.32);
  const btnY = height - btnH - Math.max(6, height * 0.04);
  const btnFz = Math.max(11, Math.min(16, btnH * 0.45));

  function toggleRunning() {
    if (localRunning) {
      // Pausa: congela lo que queda
      updateElementData(element.id, { running: false, finAt: null, seconds: localSeconds });
    } else {
      const desde = localSeconds > 0 ? localSeconds : initialSeconds;
      setTerminado(false);
      setVisible(true);
      updateElementData(element.id, { running: true, finAt: Date.now() + desde * 1000, seconds: desde });
    }
  }

  function reset() {
    setLocalSeconds(initialSeconds);
    setTerminado(false);
    setVisible(true);
    updateElementData(element.id, { seconds: initialSeconds, running: false, finAt: null });
  }

  return (
    <>
      <Rect width={width} height={height} fill={fill} stroke={accent} cornerRadius={cornerR} />
      {style !== "minimal" && (
        <Rect x={barPad} y={height - barH - 6}
          width={(width - barPad * 2) * Math.max(0, Math.min(1, progress))}
          height={barH} fill={accent} cornerRadius={barH / 2} opacity={0.85} />
      )}
      <Text text={terminado ? "¡Tiempo!" : element.data.label} y={Math.max(8, height * 0.08)} width={width}
        align="center" fill={terminado ? accent : textColor} fontSize={labelFz} fontStyle={terminado ? "bold" : "normal"} />
      <Text text={formatSeconds(localSeconds)}
        y={height / 2 - timeFz * 0.65}
        width={width} align="center"
        fill={style === "focus" ? TOKENS.blanco : accent}
        fontSize={timeFz} fontStyle="bold"
        visible={visible} />
      {liveControls && (
        <>
          <Group x={barPad} y={btnY}
            onClick={(e) => { e.cancelBubble = true; toggleRunning(); }}
            onTap={(e) => { e.cancelBubble = true; toggleRunning(); }}>
            <Rect width={btnW1} height={btnH} fill={accent} cornerRadius={6} opacity={0.94} />
            <Text text={localRunning ? "Pausa" : "Iniciar"}
              y={(btnH - btnFz) / 2} width={btnW1} align="center" fill={TOKENS.blanco} fontSize={btnFz} />
          </Group>
          <Group x={width - barPad - btnW2} y={btnY}
            onClick={(e) => { e.cancelBubble = true; reset(); }}
            onTap={(e) => { e.cancelBubble = true; reset(); }}>
            <Rect width={btnW2} height={btnH} fill={TOKENS.blanco} stroke={accent} cornerRadius={6} opacity={0.94} />
            <Text text="Reset" y={(btnH - btnFz) / 2} width={btnW2} align="center" fill={accent} fontSize={btnFz} />
          </Group>
        </>
      )}
    </>
  );
}
