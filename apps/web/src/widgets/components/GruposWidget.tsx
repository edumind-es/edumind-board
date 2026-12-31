// Grupos y parejas al azar con la lista de clase del tablero.
// La lista se edita desde la barra de acciones del widget («Lista de clase»);
// aquí solo se reparte y se muestra, con un botón para volver a mezclar.
import { Group, Rect, Text } from "react-konva";
import type { BoardElement } from "@edumind-board/shared";
import { useBoardStore } from "../../lib/store";
import { COLORES_GAJOS, repartirGrupos } from "../../lib/aula";
import { withAlpha } from "./shared";
import { TOKENS } from "../../lib/tokens";

// Referencia estable: un selector que devuelve `[]` nuevo cada vez haría
// re-renderizar sin fin (zustand compara por identidad).
const SIN_LISTA: string[] = [];

export function GruposWidget({
  element, liveControls
}: { element: Extract<BoardElement, { type: "grupos" }>; liveControls: boolean }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const listaClase = useBoardStore((s) => s.board?.listaClase ?? SIN_LISTA);
  const { width, height } = element;
  const { tamano, grupos } = element.data;

  const cabH = Math.max(40, Math.min(64, height * 0.18));
  const tituloFz = Math.max(14, Math.min(24, cabH * 0.42));
  const titulo = tamano === 2 ? "Parejas" : `Grupos de ${tamano}`;
  const subtitulo = listaClase.length > 0 ? `${listaClase.length} en la lista` : "sin lista de clase";

  function hacerGrupos() {
    if (!liveControls || listaClase.length === 0) return;
    updateElementData(element.id, { grupos: repartirGrupos(listaClase, tamano) });
  }

  // Tarjetas en rejilla: tantas columnas como quepan sin bajar de 120 px.
  const n = grupos.length;
  const pad = 10;
  const cols = n === 0 ? 1 : Math.max(1, Math.min(n, Math.floor((width - pad) / 130)));
  const rows = n === 0 ? 1 : Math.ceil(n / cols);
  const cardW = (width - pad * (cols + 1)) / cols;
  const cardH = (height - cabH - pad * (rows + 1)) / rows;
  const maxNombres = Math.max(...grupos.map((g) => g.length), 1);
  const nombreFz = Math.max(10, Math.min(20, (cardH - 26) / (maxNombres * 1.3)));

  const btnW = Math.max(110, Math.min(170, width * 0.32));
  const btnH = cabH - 12;
  const btnFz = Math.max(11, Math.min(16, btnH * 0.42));

  return (
    <>
      <Rect width={width} height={height} fill={TOKENS.papelWidget} stroke={TOKENS.acento2} strokeWidth={2} cornerRadius={14} />
      <Rect width={width} height={cabH} fill={TOKENS.acento2} cornerRadius={[14, 14, 0, 0]} listening={false} />
      <Text text={titulo} x={14} y={(cabH - tituloFz) / 2 - 6} fill={TOKENS.blanco} fontSize={tituloFz} fontStyle="bold" listening={false} />
      <Text text={subtitulo} x={14} y={(cabH - tituloFz) / 2 + tituloFz - 4} fill="#d9eeea" fontSize={Math.max(10, tituloFz * 0.55)} listening={false} />
      {liveControls && (
        <Group x={width - btnW - 10} y={6}
          onClick={(e) => { e.cancelBubble = true; hacerGrupos(); }}
          onTap={(e) => { e.cancelBubble = true; hacerGrupos(); }}>
          <Rect width={btnW} height={btnH} fill={listaClase.length > 0 ? TOKENS.blanco : "#d9eeea"} cornerRadius={8} />
          <Text text={n > 0 ? "Mezclar otra vez" : "Hacer grupos"} width={btnW} y={(btnH - btnFz) / 2} align="center"
            fill={TOKENS.acento2} fontSize={btnFz} fontStyle="bold" listening={false} />
        </Group>
      )}

      {n === 0 && (
        <Text
          text={listaClase.length === 0
            ? "Selecciona el widget y pulsa «Lista de clase»\npara escribir los nombres."
            : "Pulsa «Hacer grupos»."}
          x={16} y={cabH + (height - cabH) / 2 - 20} width={width - 32} align="center"
          fill="#7a766e" fontSize={Math.max(12, Math.min(18, width * 0.04))} lineHeight={1.4} listening={false} />
      )}

      {grupos.map((grupo, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = pad + col * (cardW + pad);
        const y = cabH + pad + row * (cardH + pad);
        const color = COLORES_GAJOS[i % COLORES_GAJOS.length];
        return (
          <Group key={i} x={x} y={y} listening={false}>
            <Rect width={cardW} height={cardH} fill={withAlpha(color, 0.12)} stroke={color} strokeWidth={1.5} cornerRadius={10} />
            <Rect width={cardW} height={22} fill={color} cornerRadius={[10, 10, 0, 0]} />
            <Text text={tamano === 2 ? `Pareja ${i + 1}` : `Grupo ${i + 1}`} width={cardW} y={5} align="center"
              fill={TOKENS.blanco} fontSize={12} fontStyle="bold" />
            <Text text={grupo.join("\n")} x={8} y={28} width={cardW - 16} height={cardH - 32}
              fill={TOKENS.tinta} fontSize={nombreFz} lineHeight={1.3} wrap="none" ellipsis />
          </Group>
        );
      })}
    </>
  );
}
