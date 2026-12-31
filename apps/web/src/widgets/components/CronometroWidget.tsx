// Cronómetro con vueltas (Fase 1.4): carreras, relevos, circuitos. Mismo
// esqueleto que el temporizador: lo que se pinta cada décima vive en estado
// local, pero la verdad (instante de arranque, acumulado y vueltas) está en
// el tablero, así que la cuenta sobrevive a recargar, a «Grande» y al
// proyector.
import { useEffect, useState } from "react";
import { Group, Rect, Text } from "react-konva";
import type { BoardElement } from "@edumind-board/shared";
import { useBoardStore } from "../../lib/store";
import { anotarVuelta, duracionesVueltas, formatarCrono, msTranscurridos, MAX_VUELTAS } from "../../lib/aula";
import { TOKENS } from "../../lib/tokens";

// Lee el reloj diez veces por segundo: suficiente para décimas y barato para
// la capa viva.
const TIC_MS = 100;

export function CronometroWidget({
  element, liveControls
}: { element: Extract<BoardElement, { type: "cronometro" }>; liveControls: boolean }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const { width, height } = element;
  const { label, running, inicioAt, acumuladoMs, vueltas } = element.data;
  const corriendo = running && inicioAt !== null;

  const [ms, setMs] = useState(() => msTranscurridos(element.data));
  // Sincronizar con el store: pausa desde otra instancia, reset, otro tablero…
  useEffect(() => { setMs(msTranscurridos({ running, inicioAt, acumuladoMs })); }, [running, inicioAt, acumuladoMs]);
  // Tic local: lee el reloj, no suma (un tic perdido no atrasa la cuenta).
  useEffect(() => {
    if (!corriendo) return;
    const id = setInterval(() => setMs(msTranscurridos({ running, inicioAt, acumuladoMs })), TIC_MS);
    return () => clearInterval(id);
  }, [corriendo, running, inicioAt, acumuladoMs]);

  function alternar() {
    if (corriendo) {
      updateElementData(element.id, { running: false, inicioAt: null, acumuladoMs: msTranscurridos(element.data) });
    } else {
      updateElementData(element.id, { running: true, inicioAt: Date.now() });
    }
  }
  function vuelta() {
    updateElementData(element.id, { vueltas: anotarVuelta(vueltas, msTranscurridos(element.data)) });
  }
  function reiniciar() {
    setMs(0);
    updateElementData(element.id, { running: false, inicioAt: null, acumuladoMs: 0, vueltas: [] });
  }

  // ── Geometría (proporcional: el widget se redimensiona) ──────────────────
  const P = Math.max(10, width * 0.05);
  const cornerR = Math.min(18, height * 0.1);
  const labelFz = Math.max(11, Math.min(20, height * 0.09));
  const tiempoFz = Math.max(22, Math.min(72, Math.min(height * 0.28, width * 0.2)));
  const btnH = Math.max(26, Math.min(44, height * 0.17));
  const btnFz = Math.max(11, Math.min(16, btnH * 0.45));
  const btnY = height - btnH - Math.max(6, height * 0.04);
  const hueco = 6;
  const btnW = (width - P * 2 - hueco * 2) / 3;
  const tiempoY = labelFz + Math.max(10, height * 0.06);
  // Vueltas: las que quepan entre el tiempo y los botones, la última arriba.
  const vueltasY = tiempoY + tiempoFz * 1.15;
  const lineaH = Math.max(14, Math.min(22, height * 0.085));
  const lineaFz = Math.max(10, lineaH * 0.68);
  const caben = Math.max(0, Math.floor((btnY - 8 - vueltasY) / lineaH));
  const duraciones = duracionesVueltas(vueltas);
  const visibles = vueltas.map((total, i) => ({ n: i + 1, total, dura: duraciones[i]! })).slice(-caben).reverse();
  const llenas = vueltas.length >= MAX_VUELTAS;

  const boton = (x: number, texto: string, accion: () => void, primario: boolean, apagado = false) => (
    <Group x={x} y={btnY} opacity={apagado ? 0.45 : 1}
      onClick={(e) => { e.cancelBubble = true; if (!apagado) accion(); }}
      onTap={(e) => { e.cancelBubble = true; if (!apagado) accion(); }}>
      <Rect width={btnW} height={btnH} fill={primario ? TOKENS.acento : TOKENS.blanco}
        stroke={TOKENS.acento} cornerRadius={6} opacity={0.94} />
      <Text text={texto} y={(btnH - btnFz) / 2} width={btnW} align="center"
        fill={primario ? TOKENS.blanco : TOKENS.acento} fontSize={btnFz} />
    </Group>
  );

  return (
    <>
      <Rect width={width} height={height} fill={TOKENS.papelWidget} stroke={TOKENS.acento} cornerRadius={cornerR} />
      <Text text={label} y={Math.max(8, height * 0.05)} width={width} align="center"
        fill={TOKENS.tinta} fontSize={labelFz} />
      <Text text={formatarCrono(ms)} y={tiempoY} width={width} align="center"
        fill={corriendo ? TOKENS.acento : TOKENS.tinta} fontSize={tiempoFz} fontStyle="bold" />
      {visibles.map((v, i) => (
        <Group key={v.n} x={P} y={vueltasY + i * lineaH} listening={false}>
          <Text text={`V${v.n}`} width={lineaH * 2.2} fill={TOKENS.tintaSuave} fontSize={lineaFz} fontStyle="bold" />
          <Text text={formatarCrono(v.dura)} x={lineaH * 2.2} width={width - P * 2 - lineaH * 2.2}
            fill={TOKENS.tinta} fontSize={lineaFz} />
          <Text text={formatarCrono(v.total)} width={width - P * 2} align="right"
            fill={TOKENS.tintaSuave} fontSize={lineaFz} />
        </Group>
      ))}
      {liveControls && (
        <>
          {boton(P, corriendo ? "Pausa" : "Iniciar", alternar, true)}
          {boton(P + btnW + hueco, "Vuelta", vuelta, false, !corriendo || llenas)}
          {boton(P + (btnW + hueco) * 2, "Reset", reiniciar, false)}
        </>
      )}
    </>
  );
}
