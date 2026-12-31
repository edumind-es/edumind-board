// Dados: de uno a seis a la vez, con puntos de verdad en el de seis caras y
// la suma debajo. Las caras y el número de dados se cambian desde la barra de
// acciones del widget.
import { useEffect, useRef, useState } from "react";
import { Circle, Group, Rect, Text } from "react-konva";
import type { BoardElement } from "@edumind-board/shared";
import { useBoardStore } from "../../lib/store";
import { tirarDados } from "../../lib/aula";
import { TOKENS } from "../../lib/tokens";

// Posiciones de los puntos del d6 en una rejilla 3×3 (fila, columna)
const PIPS: Record<number, Array<[number, number]>> = {
  1: [[1, 1]],
  2: [[0, 2], [2, 0]],
  3: [[0, 2], [1, 1], [2, 0]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [1, 0], [2, 0], [0, 2], [1, 2], [2, 2]]
};

function valoresDe(data: { count: number; values: number[]; value: number }) {
  const count = Math.max(1, data.count ?? 1);
  if (data.values && data.values.length === count) return data.values;
  return Array.from({ length: count }, (_, i) => (i === 0 ? data.value ?? 1 : 1));
}

export function DiceWidget({
  element, liveControls
}: { element: Extract<BoardElement, { type: "dice" }>; liveControls: boolean }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const { width, height } = element;
  const sides = element.data.sides ?? 6;
  const count = Math.max(1, element.data.count ?? 1);
  const [display, setDisplay] = useState<number[]>(() => valoresDe(element.data));
  const rollingRef = useRef(false);

  useEffect(() => { setDisplay(valoresDe(element.data)); }, [element.data]);

  // Si el widget se quita a mitad de tirada, el intervalo no se queda suelto.
  const tiradaRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => { if (tiradaRef.current) clearInterval(tiradaRef.current); }, []);

  function roll() {
    if (!liveControls || rollingRef.current) return;
    rollingRef.current = true;
    let paso = 0;
    const total = 14;
    const id = setInterval(() => {
      setDisplay(tirarDados(count, sides));
      paso += 1;
      if (paso >= total) {
        clearInterval(id);
        tiradaRef.current = null;
        const values = tirarDados(count, sides);
        setDisplay(values);
        updateElementData(element.id, { values, value: values.reduce((a, b) => a + b, 0) });
        rollingRef.current = false;
      }
    }, 70);
    tiradaRef.current = id;
  }

  const accent = element.data.color ?? TOKENS.acento;
  const bandaH = count > 1 ? Math.max(26, Math.min(48, height * 0.18)) : 0;
  const pistaH = count > 1 ? 18 : 22;
  const cols = count <= 3 ? count : Math.ceil(count / 2);
  const rows = Math.ceil(count / cols);
  const gap = 10;
  const areaH = height - bandaH - pistaH - gap;
  const lado = Math.max(24, Math.min((width - gap * (cols + 1)) / cols, (areaH - gap * (rows - 1)) / rows));
  const x0 = (width - (cols * lado + (cols - 1) * gap)) / 2;
  const y0 = gap + (areaH - (rows * lado + (rows - 1) * gap)) / 2;
  const suma = display.reduce((a, b) => a + b, 0);

  return (
    <>
      <Rect width={width} height={height} fill={TOKENS.papelWidget} stroke={accent} strokeWidth={3} cornerRadius={16} />
      {display.map((valor, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = x0 + col * (lado + gap);
        const y = y0 + row * (lado + gap);
        const conPuntos = sides === 6 && valor >= 1 && valor <= 6;
        const pipR = lado * 0.085;
        return (
          <Group key={i} x={x} y={y} listening={false}>
            <Rect width={lado} height={lado} fill={TOKENS.blanco} stroke={accent} strokeWidth={2} cornerRadius={lado * 0.18} />
            {conPuntos
              ? PIPS[valor].map(([fila, columna], k) => (
                <Circle key={k} x={lado * (0.25 + columna * 0.25)} y={lado * (0.25 + fila * 0.25)} radius={pipR} fill={accent} />
              ))
              : (
                <Text text={String(valor)} width={lado} y={lado / 2 - lado * 0.26}
                  align="center" fill={accent} fontSize={lado * 0.46} fontStyle="bold" />
              )}
          </Group>
        );
      })}
      {count > 1 && (
        <Text text={`Total ${suma}`} y={height - bandaH - pistaH + 2} width={width} align="center"
          fill={accent} fontSize={Math.max(14, bandaH * 0.6)} fontStyle="bold" listening={false} />
      )}
      {liveControls && (
        <Text text="toca para tirar" y={height - pistaH - 2} width={width}
          align="center" fill="#a8a49c" fontSize={12} listening={false} />
      )}
      <Rect width={width} height={height} fill="transparent" cornerRadius={16}
        onClick={(e) => { e.cancelBubble = true; roll(); }}
        onTap={(e) => { e.cancelBubble = true; roll(); }} />
    </>
  );
}
