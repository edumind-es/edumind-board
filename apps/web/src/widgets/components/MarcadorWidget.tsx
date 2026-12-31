// Marcador de puntos por equipos, con más y menos dentro del propio widget.
import { Group, Rect, Text } from "react-konva";
import type { BoardElement } from "@edumind-board/shared";
import { useBoardStore } from "../../lib/store";
import { TOKENS } from "../../lib/tokens";

export function MarcadorWidget({
  element, liveControls
}: { element: Extract<BoardElement, { type: "marcador" }>; liveControls: boolean }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const { width, height } = element;
  const equipos = element.data.equipos;
  const n = Math.max(1, equipos.length);
  const colW = width / n;
  const cabH = Math.max(28, Math.min(56, height * 0.2));
  // Con muchos equipos las columnas son estrechas y dos botones en fila no
  // caben: el «+» de un equipo pisaba el «−» del vecino, y tocar medio botón
  // le restaba un punto al de al lado. En ese caso se apilan (+ arriba).
  const apilado = colW < 84;
  const margenInf = Math.max(6, height * 0.04);
  const btn = apilado
    ? Math.max(24, Math.min(48, Math.min(colW - 12, height * 0.17)))
    : Math.max(30, Math.min(60, Math.min(colW * 0.36, height * 0.22)));
  const yMenos = height - btn - margenInf;
  const yMas = apilado ? yMenos - btn - 6 : yMenos;
  const xMenos = apilado ? (colW - btn) / 2 : colW / 2 - btn - 6;
  const xMas = apilado ? (colW - btn) / 2 : colW / 2 + 6;
  // Donde empiezan los botones: los puntos se centran por encima.
  const btnY = yMas;
  const puntosFz = Math.max(24, Math.min(110, Math.min(colW * 0.5, (btnY - cabH) * 0.7)));
  const nombreFz = Math.max(11, Math.min(22, Math.min(cabH * 0.5, colW * 0.12)));
  const btnFz = Math.max(16, btn * 0.6);

  function sumar(i: number, delta: number) {
    if (!liveControls) return;
    const nuevos = equipos.map((eq, j) => (j === i ? { ...eq, puntos: Math.max(-999, Math.min(9999, eq.puntos + delta)) } : eq));
    updateElementData(element.id, { equipos: nuevos });
  }

  return (
    <>
      <Rect width={width} height={height} fill={TOKENS.papelWidget} stroke={TOKENS.acento2} strokeWidth={2} cornerRadius={14} />
      {equipos.map((eq, i) => {
        const x = i * colW;
        const primero = i === 0;
        const ultimo = i === n - 1;
        return (
          <Group key={`${eq.nombre}-${i}`} x={x}>
            <Rect width={colW} height={cabH} fill={eq.color}
              cornerRadius={[primero ? 14 : 0, ultimo ? 14 : 0, 0, 0]} listening={false} />
            <Text text={eq.nombre} width={colW - 12} x={6} y={(cabH - nombreFz) / 2} align="center"
              fill={TOKENS.blanco} fontSize={nombreFz} fontStyle="bold" ellipsis wrap="none" listening={false} />
            <Text text={String(eq.puntos)} width={colW} y={cabH + (btnY - cabH - puntosFz) / 2}
              align="center" fill={eq.color} fontSize={puntosFz} fontStyle="bold" listening={false} />
            {liveControls && (
              <>
                <Group x={xMenos} y={yMenos}
                  onClick={(e) => { e.cancelBubble = true; sumar(i, -1); }}
                  onTap={(e) => { e.cancelBubble = true; sumar(i, -1); }}>
                  <Rect width={btn} height={btn} fill={TOKENS.blanco} stroke={eq.color} strokeWidth={2} cornerRadius={10} />
                  <Text text="−" width={btn} y={(btn - btnFz) / 2 - 2} align="center" fill={eq.color} fontSize={btnFz} fontStyle="bold" listening={false} />
                </Group>
                <Group x={xMas} y={yMas}
                  onClick={(e) => { e.cancelBubble = true; sumar(i, 1); }}
                  onTap={(e) => { e.cancelBubble = true; sumar(i, 1); }}>
                  <Rect width={btn} height={btn} fill={eq.color} cornerRadius={10} />
                  <Text text="+" width={btn} y={(btn - btnFz) / 2 - 2} align="center" fill={TOKENS.blanco} fontSize={btnFz} fontStyle="bold" listening={false} />
                </Group>
              </>
            )}
            {i > 0 && <Rect x={0} y={cabH} width={1} height={height - cabH} fill="#e3ddd2" listening={false} />}
          </Group>
        );
      })}
    </>
  );
}
