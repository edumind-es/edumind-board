// Gestos de trabajo: tarjeta grande con el modo del momento (silencio,
// parejas, equipos, plenaria) y cuatro pestañas para cambiarlo con un toque.
// Antes se fingía con el semáforo y una etiqueta.
import { Circle, Group, Rect, Text } from "react-konva";
import type { BoardElement, GestoTrabajo } from "@edumind-board/shared";
import { useBoardStore } from "../../lib/store";
import { GESTOS } from "../../lib/aula";
import { withAlpha } from "./shared";
import { TOKENS } from "../../lib/tokens";

const MODOS = Object.keys(GESTOS) as GestoTrabajo[];

// Una persona: cabeza y hombros. Suficiente para leerse desde el fondo.
function Persona({ x, y, tam, color }: { x: number; y: number; tam: number; color: string }) {
  return (
    <Group x={x} y={y} listening={false}>
      <Circle x={tam / 2} y={tam * 0.28} radius={tam * 0.22} fill={color} />
      <Rect x={tam * 0.1} y={tam * 0.56} width={tam * 0.8} height={tam * 0.44} fill={color} cornerRadius={[tam * 0.4, tam * 0.4, tam * 0.08, tam * 0.08]} />
    </Group>
  );
}

export function GestosWidget({
  element, liveControls
}: { element: Extract<BoardElement, { type: "gestos" }>; liveControls: boolean }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const { width, height } = element;
  const modo = element.data.modo;
  const gesto = GESTOS[modo];

  const tabH = Math.max(34, Math.min(64, height * 0.17));
  const tabW = width / MODOS.length;
  const tabFz = Math.max(10, Math.min(17, tabW * 0.14));
  const cuerpoH = height - tabH;
  const tituloFz = Math.max(18, Math.min(54, cuerpoH * 0.2));
  const descFz = Math.max(10, Math.min(18, cuerpoH * 0.075));

  // Figuras: de una a ocho personas en fila, centradas.
  const n = gesto.personas;
  const tam = Math.max(18, Math.min(cuerpoH * 0.26, (width * 0.8) / n - 6));
  const anchoFila = n * tam + (n - 1) * 6;
  const x0 = (width - anchoFila) / 2;
  const yFig = cuerpoH * 0.12;

  return (
    <>
      <Rect width={width} height={height} fill={withAlpha(gesto.color, 0.14)} stroke={gesto.color} strokeWidth={2} cornerRadius={14} />
      {Array.from({ length: n }, (_, i) => (
        <Persona key={i} x={x0 + i * (tam + 6)} y={yFig} tam={tam} color={gesto.color} />
      ))}
      <Text text={gesto.etiqueta} y={yFig + tam + cuerpoH * 0.06} width={width} align="center"
        fill={gesto.color} fontSize={tituloFz} fontStyle="bold" listening={false} />
      <Text text={gesto.descripcion} y={yFig + tam + cuerpoH * 0.06 + tituloFz * 1.15} width={width - 24} x={12}
        align="center" fill={TOKENS.tinta} fontSize={descFz} listening={false} />

      {/* Pestañas: siempre visibles, para cambiar de gesto con un toque */}
      {MODOS.map((id, i) => {
        const activo = id === modo;
        const color = GESTOS[id].color;
        return (
          <Group key={id} x={i * tabW} y={height - tabH}
            onClick={(e) => { e.cancelBubble = true; if (liveControls) updateElementData(element.id, { modo: id }); }}
            onTap={(e) => { e.cancelBubble = true; if (liveControls) updateElementData(element.id, { modo: id }); }}>
            <Rect width={tabW} height={tabH} fill={activo ? color : TOKENS.papelWidget} stroke={gesto.color} strokeWidth={1}
              cornerRadius={i === 0 ? [0, 0, 0, 14] : i === MODOS.length - 1 ? [0, 0, 14, 0] : 0} />
            <Text text={GESTOS[id].etiqueta} width={tabW} y={(tabH - tabFz) / 2} align="center"
              fill={activo ? TOKENS.blanco : TOKENS.tinta} fontSize={tabFz} fontStyle={activo ? "bold" : "normal"} listening={false} />
          </Group>
        );
      })}
    </>
  );
}
