// Ruleta de nombres con rueda de verdad: gajos de colores, aguja arriba y un
// giro con frenada. Antes «giraba» alternando texto dieciocho veces.
// Los nombres se editan desde la barra de acciones del widget o se toman de
// la lista de clase; «retirar al elegido» saca de la rueda a quien ya salió.
import { useEffect, useRef, useState } from "react";
import { Group, Rect, RegularPolygon, Text, Wedge } from "react-konva";
import type Konva from "konva";
import type { BoardElement } from "@edumind-board/shared";
import { useBoardStore } from "../../lib/store";
import { COLORES_GAJOS, enJuego, gajoBajoAguja } from "../../lib/aula";
import { TOKENS } from "../../lib/tokens";

const DURACION_MS = 3200;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export function SpinnerWidget({
  element, liveControls
}: { element: Extract<BoardElement, { type: "spinner" }>; liveControls: boolean }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const { width, height } = element;
  const { items, result, retirar, retirados } = element.data;
  const enRueda = enJuego(items, retirados ?? []);
  // Con «retirar al elegido», guardar el resultado quita su gajo en ese mismo
  // instante: la rueda se redibujaba con uno menos y la aguja pasaba a señalar
  // a otro alumno delante de toda la clase. La rueda se queda como estaba al
  // parar hasta el siguiente giro. La foto se invalida sola si cambia algo
  // (otro resultado, reiniciar, editar los nombres).
  const [foto, setFoto] = useState<{ lista: string[]; resultado: string; nRetirados: number; nItems: number } | null>(null);
  const fotoVale = foto !== null && foto.resultado === result
    && foto.nRetirados === (retirados ?? []).length && foto.nItems === items.length;
  const vivos = fotoVale ? foto.lista : enRueda;
  const n = vivos.length;

  // La rotación se aplica directamente al nodo de Konva: pasar por el estado
  // de React repintaba todos los gajos y nombres 60 veces por segundo, y en
  // una pizarra lenta la rueda iba a tirones.
  const ruedaRef = useRef<Konva.Group>(null);
  const [rot, setRot] = useState(0);
  const rotRef = useRef(0);
  const animRef = useRef<number | null>(null);
  useEffect(() => () => { if (animRef.current) cancelAnimationFrame(animRef.current); }, []);

  // Geometría: banda de resultado abajo, rueda centrada en el resto.
  const bandaH = Math.max(34, Math.min(64, height * 0.16));
  const agujaH = Math.max(12, Math.min(22, width * 0.05));
  const areaH = height - bandaH - agujaH - 8;
  const r = Math.max(20, Math.min(width - 24, areaH) / 2);
  const cx = width / 2;
  const cy = agujaH + 4 + areaH / 2;
  const paso = n > 0 ? 360 / n : 360;
  const etiquetaFz = Math.max(9, Math.min(18, r * 0.11 - n * 0.12));
  const conEtiquetas = n <= 24;
  const resultadoFz = Math.max(13, Math.min(30, bandaH * 0.5));

  function girar() {
    if (!liveControls || animRef.current) return;
    // Al empezar un giro la rueda se pone al día: quien salió en el anterior
    // desaparece ahora, no cuando la aguja todavía le estaba señalando.
    const lista = enRueda;
    if (fotoVale) setFoto(null);
    const total_ = lista.length;
    if (total_ < 1) return;
    if (total_ === 1) { elegir(0, lista); return; }
    const inicio = rotRef.current;
    // Entre cuatro y seis vueltas más un punto al azar.
    const total = 360 * (4 + Math.random() * 2) + Math.random() * 360;
    const t0 = performance.now();
    const paso_ = (ahora: number) => {
      const t = Math.min(1, (ahora - t0) / DURACION_MS);
      const actual = inicio + total * easeOutCubic(t);
      rotRef.current = actual;
      ruedaRef.current?.rotation(actual);
      ruedaRef.current?.getLayer()?.batchDraw();
      if (t < 1) {
        animRef.current = requestAnimationFrame(paso_);
      } else {
        animRef.current = null;
        setRot(actual);
        elegir(gajoBajoAguja(actual % 360, total_), lista);
      }
    };
    animRef.current = requestAnimationFrame(paso_);
  }

  function elegir(idx: number, lista: string[]) {
    const elegido = lista[idx];
    if (elegido === undefined) return;
    if (retirar) {
      setFoto({ lista, resultado: elegido, nRetirados: (retirados ?? []).length + 1, nItems: items.length });
    }
    updateElementData(element.id, {
      result: elegido,
      retirados: retirar ? [...(retirados ?? []), elegido] : (retirados ?? [])
    });
  }

  return (
    <>
      <Rect width={width} height={height} fill={TOKENS.papelWidget} stroke={TOKENS.acento2} strokeWidth={2} cornerRadius={14} />

      {n === 0 ? (
        <Text
          text={items.length === 0
            ? "Selecciona la ruleta y pulsa «Nombres»\no «Lista de clase»."
            : "Ya han salido todos.\nPulsa «Reiniciar» para volver a empezar."}
          x={12} y={cy - 24} width={width - 24} align="center" fill="#7a766e"
          fontSize={Math.max(12, Math.min(17, width * 0.045))} lineHeight={1.4} listening={false} />
      ) : (
        <Group ref={ruedaRef} x={cx} y={cy} rotation={rot} listening={false}>
          {vivos.map((nombre, i) => {
            const color = COLORES_GAJOS[i % COLORES_GAJOS.length];
            const bisectriz = -90 + i * paso + paso / 2;
            return (
              <Group key={`${nombre}-${i}`}>
                <Wedge radius={r} angle={paso} rotation={-90 + i * paso} fill={color} stroke={TOKENS.papelWidget} strokeWidth={n > 1 ? 1.5 : 0} />
                {conEtiquetas && (
                  <Text text={nombre} rotation={bisectriz} x={0} y={0}
                    offsetX={-r * 0.22} offsetY={etiquetaFz / 2}
                    width={r * 0.72} fill={TOKENS.blanco} fontSize={etiquetaFz} fontStyle="bold"
                    ellipsis wrap="none" align="left" />
                )}
              </Group>
            );
          })}
          {/* Eje */}
          <Wedge radius={Math.max(6, r * 0.08)} angle={360} fill={TOKENS.papelWidget} stroke={TOKENS.acento2} strokeWidth={2} />
        </Group>
      )}

      {/* Aguja fija arriba, apuntando hacia abajo */}
      {n > 0 && (
        <RegularPolygon x={cx} y={cy - r + agujaH * 0.4} sides={3} radius={agujaH} rotation={180}
          fill={TOKENS.tinta} stroke={TOKENS.papelWidget} strokeWidth={2} listening={false} />
      )}

      {/* Banda de resultado */}
      <Rect x={0} y={height - bandaH} width={width} height={bandaH} fill={result ? "#d4edda" : "#f1eee8"}
        cornerRadius={[0, 0, 14, 14]} listening={false} />
      <Text
        text={result ?? (n >= 1 ? "Toca la rueda para girar" : "")}
        x={10} y={height - bandaH + (bandaH - resultadoFz) / 2} width={width - 20} align="center"
        fill={result ? "#1f5e3a" : "#7a766e"} fontSize={result ? resultadoFz : Math.max(11, resultadoFz * 0.6)}
        fontStyle={result ? "bold" : "normal"} ellipsis wrap="none" listening={false} />
      {retirar && items.length > 0 && (
        <Text text={`${(retirados ?? []).length}/${items.length} ya han salido`} x={0} y={6} width={width - 10}
          align="right" fill="#7a766e" fontSize={11} listening={false} />
      )}

      {/* Zona táctil: toda la rueda */}
      <Rect x={0} y={0} width={width} height={height - bandaH} fill="transparent"
        onClick={(e) => { e.cancelBubble = true; girar(); }}
        onTap={(e) => { e.cancelBubble = true; girar(); }} />
    </>
  );
}
