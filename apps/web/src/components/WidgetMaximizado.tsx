// Un widget a toda la pantalla.
//
// Es lo que en el escritorio de jjdeharo hace el botón «maximizar» de cada
// ventana: el temporizador o el semáforo ocupan la PDI entera sin tener que
// presentar el tablero completo. Se pide pantalla completa al navegador y, al
// salir (Escape o el botón), se vuelve al tablero tal cual estaba.
// Widgets con contenido en un overlay HTML (iframes, 3D, mapa) no pasan por
// aquí: la barra de acciones no ofrece «Grande» para ellos.
import { useEffect, useRef, useState } from "react";
import { Group, Layer, Stage } from "react-konva";
import { Minimize2 } from "lucide-react";
import { useBoardStore } from "../lib/store";
import { renderWidget } from "../widgets/renderers";

function tamanoVentana() {
  return { width: window.innerWidth, height: window.innerHeight };
}

export function WidgetMaximizado() {
  const maximizadoId = useBoardStore((s) => s.maximizadoId);
  const setMaximizado = useBoardStore((s) => s.setMaximizado);
  const element = useBoardStore((s) => s.board?.elements.find((e) => e.id === s.maximizadoId) ?? null);
  const hostRef = useRef<HTMLDivElement>(null);
  const [ventana, setVentana] = useState(tamanoVentana);

  useEffect(() => {
    const medir = () => setVentana(tamanoVentana());
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);

  // Pantalla completa del navegador mientras dure; si el docente sale con
  // Escape (lo gestiona el navegador), cerramos también el maximizado.
  useEffect(() => {
    if (!maximizadoId) return;
    const host = hostRef.current;
    const soportado = typeof host?.requestFullscreen === "function";
    if (soportado) host!.requestFullscreen().catch(() => { /* sin pantalla completa sigue valiendo */ });
    const alCambiar = () => { if (!document.fullscreenElement) setMaximizado(null); };
    if (soportado) document.addEventListener("fullscreenchange", alCambiar);
    return () => {
      if (soportado) document.removeEventListener("fullscreenchange", alCambiar);
      if (document.fullscreenElement === host) document.exitFullscreen().catch(() => { /* ya estaba fuera */ });
    };
  }, [maximizadoId, setMaximizado]);

  if (!maximizadoId || !element) return null;

  // Ajuste con margen: el widget conserva su proporción y se centra.
  const margen = 0.9;
  const escala = Math.min((ventana.width * margen) / element.width, (ventana.height * margen) / element.height);
  const x = (ventana.width - element.width * escala) / 2;
  const y = (ventana.height - element.height * escala) / 2;

  return (
    <div ref={hostRef} className="widget-maximizado" role="dialog" aria-label="Widget a toda la pantalla">
      <Stage width={ventana.width} height={ventana.height}>
        <Layer>
          <Group x={x} y={y} scaleX={escala} scaleY={escala}>
            {renderWidget(element, { liveControls: true, guestMode: false })}
          </Group>
        </Layer>
      </Stage>
      <button type="button" className="widget-maximizado-salir" onClick={() => setMaximizado(null)}>
        <Minimize2 size={22} aria-hidden="true" />
        Volver al tablero
      </button>
    </div>
  );
}
