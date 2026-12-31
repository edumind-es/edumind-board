// Edición de notas y textos sobre el propio lienzo.
//
// Hasta ahora el texto solo se cambiaba en el <textarea> del Inspector:
// seleccionar, ir a la columna derecha, teclear, mirar el tablero. Aquí la
// caja se coloca encima del nodo, con su mismo tamaño de letra y su mismo
// color de fondo, al doble toque o desde «Editar texto». Se guarda al salir
// (toque fuera, Escape o Ctrl+Enter).
import { useEffect, useRef, useState } from "react";
import type { BoardDocument, BoardElement } from "@edumind-board/shared";
import { useBoardStore } from "../lib/store";
import { TOKENS } from "../lib/tokens";

type Editable = Extract<BoardElement, { type: "note" | "text" }>;

export function EditorTexto({ board, element }: { board: BoardDocument; element: Editable }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const setEditandoTexto = useBoardStore((s) => s.setEditandoTexto);
  const [texto, setTexto] = useState(element.data.text);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
  }, []);

  function guardar() {
    if (texto !== element.data.text) updateElementData(element.id, { text: texto });
    setEditandoTexto(null);
  }

  const z = board.viewport.zoom;
  // Mismas métricas que pinta renderers.tsx para nota y texto
  const esNota = element.type === "note";
  const fontSize = esNota
    ? Math.max(10, Math.min(60, Math.round(element.height / 8)))
    : element.data.fontSize;
  const relleno = esNota ? 18 : 0;

  return (
    <textarea
      ref={areaRef}
      className={`editor-texto ${esNota ? "editor-texto-nota" : ""}`}
      aria-label={esNota ? "Texto de la nota" : "Texto"}
      value={texto}
      style={{
        left: `${board.viewport.x + element.x * z}px`,
        top: `${board.viewport.y + element.y * z}px`,
        width: `${element.width * z}px`,
        height: `${element.height * z}px`,
        padding: `${relleno * z}px`,
        fontSize: `${fontSize * z}px`,
        lineHeight: esNota ? 1.25 : 1.15,
        background: esNota ? element.data.color : "transparent",
        color: esNota ? TOKENS.tinta : element.data.color,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined
      }}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={guardar}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); guardar(); }
      }}
    />
  );
}
