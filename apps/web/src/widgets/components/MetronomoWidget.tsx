// Metrónomo (Fase 1.4): ritmo para comba, calentamiento, coreografías o
// lectura. Los pulsos por minuto y el compás viven en el tablero; que suene
// o no es de la sesión, como el micrófono del medidor: el navegador no deja
// sonar nada sin un toque previo, así que no tendría sentido guardarlo.
import { useEffect, useRef, useState } from "react";
import { Circle, Group, Rect, Text } from "react-konva";
import type { BoardElement } from "@edumind-board/shared";
import { useBoardStore } from "../../lib/store";
import { acotarBpm, BPM_MAX, BPM_MIN } from "../../lib/aula";
import { useEstadoSesion } from "../../lib/estadoSesion";
import { ajustarMetronomo, escucharMetronomo } from "../../lib/metronomoMotor";
import { TOKENS } from "../../lib/tokens";

// Compases que se ofrecen con un toque, en el orden en que se van pidiendo.
const COMPASES = [4, 3, 2, 6];

export function MetronomoWidget({
  element, liveControls
}: { element: Extract<BoardElement, { type: "metronomo" }>; liveControls: boolean }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const { width, height } = element;
  const { bpm, compas } = element.data;
  // Encendido es de la sesión y lo comparten todas las copias del widget
  // (tablero y «Grande»): el sonido lo lleva un único motor.
  const [activo, setActivo] = useEstadoSesion(`metronomo:${element.id}`, false);
  // Pulso que suena ahora dentro del compás (−1 = parado).
  const [pulso, setPulso] = useState(-1);
  const ajustesRef = useRef({ bpm, compas });
  ajustesRef.current = { bpm, compas };

  useEffect(() => {
    if (!activo || !liveControls) return;
    return escucharMetronomo(element.id, ajustesRef.current, setPulso);
  }, [activo, liveControls, element.id]);

  // −5, +5 y «Compás» se aplican sobre la marcha, sin cortar el ritmo.
  useEffect(() => {
    if (activo && liveControls) ajustarMetronomo(element.id, { bpm, compas });
  }, [activo, liveControls, element.id, bpm, compas]);

  const ponerBpm = (n: number) => updateElementData(element.id, { bpm: acotarBpm(n) });
  const siguienteCompas = () => {
    const i = COMPASES.indexOf(compas);
    updateElementData(element.id, { compas: COMPASES[(i + 1) % COMPASES.length]! });
  };

  // ── Geometría ────────────────────────────────────────────────────────────
  const P = Math.max(10, width * 0.05);
  const cornerR = Math.min(18, height * 0.1);
  const bpmFz = Math.max(24, Math.min(80, Math.min(height * 0.32, width * 0.22)));
  const etiquetaFz = Math.max(10, Math.min(16, height * 0.07));
  const btnH = Math.max(26, Math.min(44, height * 0.17));
  const btnFz = Math.max(11, Math.min(16, btnH * 0.45));
  const btnY = height - btnH - Math.max(6, height * 0.04);
  const hueco = 6;
  const menosMasW = Math.max(36, Math.min(56, width * 0.14));
  const bpmY = Math.max(8, height * 0.08);
  // Pulsos del compás: una fila de círculos, el primero mayor.
  const radio = Math.max(5, Math.min(14, (width - P * 2) / (compas * 3.2)));
  const filaY = bpmY + bpmFz * 1.2 + etiquetaFz + radio + 6;
  const pasoX = (width - P * 2) / compas;
  const centroW = width - P * 2 - menosMasW * 2 - hueco * 2;

  const boton = (x: number, w: number, texto: string, accion: () => void, primario: boolean) => (
    <Group x={x} y={btnY}
      onClick={(e) => { e.cancelBubble = true; accion(); }}
      onTap={(e) => { e.cancelBubble = true; accion(); }}>
      <Rect width={w} height={btnH} fill={primario ? TOKENS.acento : TOKENS.blanco}
        stroke={TOKENS.acento} cornerRadius={6} opacity={0.94} />
      <Text text={texto} y={(btnH - btnFz) / 2} width={w} align="center"
        fill={primario ? TOKENS.blanco : TOKENS.acento} fontSize={btnFz} />
    </Group>
  );

  return (
    <>
      <Rect width={width} height={height} fill={TOKENS.papelWidget} stroke={TOKENS.acento2} cornerRadius={cornerR} />
      <Text text={`${bpm}`} y={bpmY} width={width} align="center"
        fill={activo ? TOKENS.acento : TOKENS.tinta} fontSize={bpmFz} fontStyle="bold" />
      <Text text={`ppm · compás de ${compas}`} y={bpmY + bpmFz * 1.15} width={width} align="center"
        fill={TOKENS.tintaSuave} fontSize={etiquetaFz} />
      {Array.from({ length: compas }, (_, i) => (
        <Circle key={i} x={P + pasoX * (i + 0.5)} y={filaY}
          radius={i === 0 ? radio * 1.3 : radio}
          fill={pulso === i ? TOKENS.acento : TOKENS.linea}
          stroke={i === 0 ? TOKENS.acento2 : TOKENS.linea} strokeWidth={1.5} listening={false} />
      ))}
      {liveControls && (
        <>
          {/* −5 y +5: a un toque desde el fondo del aula; para afinar está el Inspector. */}
          {boton(P, menosMasW, "−5", () => ponerBpm(bpm - 5), false)}
          {boton(P + menosMasW + hueco, (centroW - hueco) / 2, activo ? "Parar" : "Iniciar", () => setActivo((a) => !a), true)}
          {boton(P + menosMasW + hueco + (centroW + hueco) / 2, (centroW - hueco) / 2, `Compás ${compas}`, siguienteCompas, false)}
          {boton(width - P - menosMasW, menosMasW, "+5", () => ponerBpm(bpm + 5), false)}
        </>
      )}
      {(bpm <= BPM_MIN || bpm >= BPM_MAX) && (
        <Text text={bpm <= BPM_MIN ? "mínimo" : "máximo"} x={P} y={btnY - etiquetaFz - 4} width={width - P * 2}
          align={bpm <= BPM_MIN ? "left" : "right"} fill={TOKENS.tintaSuave} fontSize={etiquetaFz - 2} listening={false} />
      )}
    </>
  );
}
