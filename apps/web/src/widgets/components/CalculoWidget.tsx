// Estrategias de cálculo paso a paso: descomponer (propiedad distributiva y
// valor posicional), modelo de área, atajos derivados de la tabla del 10,
// potencias como producto repetido y raíces por tanteo. La pizarra revela
// los pasos de uno en uno; el plan lo calcula lib/calculo.ts y aquí solo se
// pinta. La verdad (operación, números y hasta qué paso se ha llegado) vive
// en el tablero, así que sobrevive a recargar, a «Grande» y al proyector.
import { useMemo } from "react";
import { Group, Line, Rect, Text } from "react-konva";
import type { BoardElement } from "@edumind-board/shared";
import { useBoardStore } from "../../lib/store";
import { pasosVisibles, planificarCalculo, type PlanCalculo, type VisualCalculo } from "../../lib/calculo";
import { TOKENS } from "../../lib/tokens";
import { withAlpha } from "./shared";

type ElementoCalculo = Extract<BoardElement, { type: "calculo" }>;

const LUGARES = ["U", "D", "C", "UM", "DM", "CM", "UMM", "DMM"];

export function CalculoWidget({ element, liveControls }: { element: ElementoCalculo; liveControls: boolean }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const { width, height } = element;
  const { operacion, a, b, estrategia, paso, mostrarVisual } = element.data;

  const plan = useMemo(() => planificarCalculo({ operacion, a, b, estrategia }), [operacion, a, b, estrategia]);
  const visibles = pasosVisibles(plan, paso);
  const completo = visibles === plan.pasos.length;

  function irA(n: number) {
    updateElementData(element.id, { paso: pasosVisibles(plan, n) });
  }

  // ── Geometría (proporcional: el widget se redimensiona) ──────────────────
  const escala = Math.max(0.6, Math.min(1.8, Math.min(width / 560, height / 380)));
  const P = Math.max(12, width * 0.035);
  const tituloFz = Math.max(11, Math.min(20, 15 * escala));
  const exprFz = Math.max(22, Math.min(52, Math.min(height * 0.14, width * 0.085)));
  const exprY = P + tituloFz + 6 * escala;
  const avisoFz = Math.max(10, Math.min(16, 12 * escala));
  const avisoY = exprY + exprFz * 1.25;
  const contenidoY = plan.aviso ? avisoY + avisoFz * 1.6 : exprY + exprFz * 1.35;

  const btnH = liveControls ? Math.max(26, Math.min(40, height * 0.1)) : 0;
  const btnFz = Math.max(11, Math.min(16, btnH * 0.42));
  const btnY = height - btnH - Math.max(8, height * 0.03);
  const contenidoFin = liveControls ? btnY - 10 : height - P;
  const contenidoH = Math.max(40, contenidoFin - contenidoY);

  // El apoyo visual va a la derecha si hay sitio; si no, solo los pasos.
  const visual = mostrarVisual && width >= 440 ? plan.visual : undefined;
  const visualW = visual ? Math.max(170, Math.min(width * 0.44, contenidoH * 1.25)) : 0;
  const pasosW = width - P * 2 - (visual ? visualW + P : 0);

  // Pasos: la letra más grande con la que caben todos, dejando que las
  // líneas largas (la que enumera los productos parciales) salten de línea en
  // vez de encoger a las demás.
  const { pasoFz, alturas } = useMemo(
    () => medirPasos(plan.pasos, pasosW, contenidoH, escala),
    [plan.pasos, pasosW, contenidoH, escala]
  );
  const ys = alturas.reduce<number[]>((acc, h, i) => [...acc, (acc[i] ?? 0) + h], [0]);

  const boton = (x: number, w: number, texto: string, accion: () => void, primario: boolean, apagado = false) => (
    <Group x={x} y={btnY} opacity={apagado ? 0.45 : 1}
      onClick={(e) => { e.cancelBubble = true; if (!apagado) accion(); }}
      onTap={(e) => { e.cancelBubble = true; if (!apagado) accion(); }}>
      <Rect width={w} height={btnH} fill={primario ? TOKENS.acento : TOKENS.blanco}
        stroke={TOKENS.acento} cornerRadius={6} opacity={0.94} />
      <Text text={texto} y={(btnH - btnFz) / 2} width={w} align="center"
        fill={primario ? TOKENS.blanco : TOKENS.acento} fontSize={btnFz} />
    </Group>
  );
  const btnW = (width - P * 2 - 12) / 3;

  return (
    <>
      <Rect width={width} height={height} fill={TOKENS.blanco} stroke={TOKENS.linea} strokeWidth={1.4} cornerRadius={8} />
      <Rect width={width} height={5} fill={TOKENS.acento2} cornerRadius={8} />
      <Text text={plan.titulo} x={P} y={P} width={width - P * 2} fill={TOKENS.tintaSuave} fontSize={tituloFz} fontStyle="bold" />
      <Text text={completo ? `${plan.expresion} = ${plan.resultado}` : plan.expresion} x={P} y={exprY} width={width - P * 2}
        fill={completo ? TOKENS.acento2 : TOKENS.tinta} fontSize={exprFz} fontStyle="bold" />
      {plan.aviso && (
        <Text text={plan.aviso} x={P} y={avisoY} width={width - P * 2} fill={TOKENS.acentoProfundo} fontSize={avisoFz} fontStyle="italic" />
      )}

      {/* Pasos revelados */}
      <Group x={P} y={contenidoY} listening={false}>
        {visibles === 0 && (
          <Text text={liveControls ? "Pulsa «Paso» para empezar" : "Sin pasos a la vista"} width={pasosW}
            fill={TOKENS.tintaSuave} fontSize={pasoFz} fontStyle="italic" />
        )}
        {plan.pasos.slice(0, visibles).map((texto, i) => {
          const ultimo = i === visibles - 1;
          return (
            <Group key={i} y={ys[i]}>
              <Text text={`${i + 1}.`} width={pasoFz * 1.8} fill={TOKENS.tintaSuave} fontSize={pasoFz} />
              <Text text={texto} x={pasoFz * 1.8} width={pasosW - pasoFz * 1.8} fill={ultimo ? TOKENS.acento : TOKENS.tinta}
                fontSize={pasoFz} fontStyle={ultimo ? "bold" : "normal"} lineHeight={1.2} wrap="word" />
            </Group>
          );
        })}
      </Group>

      {visual && (
        <Group x={width - P - visualW} y={contenidoY} listening={false}>
          <Visual visual={visual} plan={plan} visibles={visibles} w={visualW} h={contenidoH} escala={escala} />
        </Group>
      )}

      {liveControls && (
        <>
          {boton(P, btnW, "◀ Atrás", () => irA(visibles - 1), false, visibles === 0)}
          {boton(P + btnW + 6, btnW, "Paso ▶", () => irA(visibles + 1), true, completo)}
          {boton(P + (btnW + 6) * 2, btnW, completo ? "Reiniciar" : "Todo", () => irA(completo ? 0 : plan.pasos.length), false)}
        </>
      )}
    </>
  );
}

/** Ancho medio de un carácter respecto a la letra (Arial/Helvetica, con números). */
const ANCHO_CARACTER = 0.54;
/** Separación entre pasos, en veces la letra. */
const INTERLINEADO = 1.2;
const HUECO_ENTRE_PASOS = 0.5;

/**
 * La letra más grande (de 32 a 10 px) con la que todos los pasos caben en
 * alto, contando que una línea larga se parte en varias. Devuelve también
 * cuánto ocupa cada paso con esa letra.
 */
export function medirPasos(pasos: string[], ancho: number, alto: number, escala: number) {
  // Tope generoso: en un widget pequeño manda el alto disponible, no la escala.
  const mayor = Math.round(Math.max(14, Math.min(32, 20 * escala + 8)));
  const medir = (fz: number) => {
    const porLinea = Math.max(8, Math.floor((ancho - fz * 1.8) / (fz * ANCHO_CARACTER)));
    return pasos.map((p) => Math.max(1, Math.ceil(p.length / porLinea)) * fz * INTERLINEADO + fz * HUECO_ENTRE_PASOS);
  };
  for (let fz = mayor; fz > 10; fz -= 1) {
    const alturas = medir(fz);
    if (alturas.reduce((s, h) => s + h, 0) <= alto) return { pasoFz: fz, alturas };
  }
  return { pasoFz: 10, alturas: medir(10) };
}

// ── Apoyos visuales ─────────────────────────────────────────────────────────

function Visual({ visual, plan, visibles, w, h, escala }: {
  visual: VisualCalculo; plan: PlanCalculo; visibles: number; w: number; h: number; escala: number;
}) {
  if (visual.tipo === "area") return <ModeloArea visual={visual} visibles={visibles} w={w} h={h} escala={escala} completo={visibles === plan.pasos.length} />;
  if (visual.tipo === "posicional") return <TablaPosicional visual={visual} visibles={visibles} w={w} h={h} escala={escala} />;
  return <Cuadrado visual={visual} w={w} h={h} escala={escala} completo={visibles === plan.pasos.length} raiz={plan.expresion.startsWith("√")} />;
}

/**
 * Modelo de área: 23 × 14 es un rectángulo partido en cuatro trozos. Cada
 * trozo es un producto parcial del algoritmo, y se destapa con su paso.
 * Los lados son proporcionales (con raíz cuadrada, para que 3 no desaparezca
 * al lado de 20).
 */
function ModeloArea({ visual, visibles, w, h, escala, completo }: {
  visual: Extract<VisualCalculo, { tipo: "area" }>; visibles: number; w: number; h: number; escala: number; completo: boolean;
}) {
  const { columnas, filas, primerProducto } = visual;
  const etiquetaH = Math.max(16, Math.min(26, 20 * escala));
  const etiquetaW = Math.max(28, Math.min(48, 36 * escala));
  const gx = etiquetaW;
  const gy = etiquetaH;
  const gw = Math.max(40, w - etiquetaW);
  const gh = Math.max(40, h - etiquetaH);
  const pesosC = columnas.map((c) => Math.sqrt(c));
  const pesosF = filas.map((f) => Math.sqrt(f));
  const sumaC = pesosC.reduce((s, p) => s + p, 0);
  const sumaF = pesosF.reduce((s, p) => s + p, 0);
  const anchos = pesosC.map((p) => (p / sumaC) * gw);
  const altos = pesosF.map((p) => (p / sumaF) * gh);
  const xs = anchos.reduce<number[]>((acc, ancho, i) => [...acc, (acc[i] ?? 0) + ancho], [0]);
  const ys = altos.reduce<number[]>((acc, alto, i) => [...acc, (acc[i] ?? 0) + alto], [0]);
  const etiquetaFz = Math.max(10, Math.min(18, 13 * escala));

  return (
    <>
      {columnas.map((c, i) => (
        <Text key={`c${i}`} text={String(c)} x={gx + xs[i]!} y={2} width={anchos[i]} align="center"
          fill={TOKENS.acento2} fontSize={etiquetaFz} fontStyle="bold" />
      ))}
      {filas.map((f, j) => (
        <Text key={`f${j}`} text={String(f)} x={0} y={gy + ys[j]! + altos[j]! / 2 - etiquetaFz / 2} width={etiquetaW - 6} align="right"
          fill={TOKENS.acento} fontSize={etiquetaFz} fontStyle="bold" />
      ))}
      {columnas.map((c, i) => filas.map((f, j) => {
        const k = i * filas.length + j;
        const revelado = visibles > primerProducto + k;
        const ancho = anchos[i]!;
        const alto = altos[j]!;
        const fz = Math.max(9, Math.min(24, alto * 0.42, ancho / (String(c * f).length * 0.7)));
        return (
          <Group key={`p${k}`} x={gx + xs[i]!} y={gy + ys[j]!}>
            <Rect width={ancho} height={alto} fill={revelado ? withAlpha(TOKENS.acento2, 0.14) : TOKENS.blanco}
              stroke={TOKENS.tinta} strokeWidth={1.2} />
            <Text text={revelado ? String(c * f) : ""} width={ancho} y={alto / 2 - fz / 2} align="center"
              fill={TOKENS.tinta} fontSize={fz} fontStyle="bold" />
          </Group>
        );
      }))}
      {completo && <Rect x={gx} y={gy} width={gw} height={gh} stroke={TOKENS.acento2} strokeWidth={3} />}
    </>
  );
}

/** Tabla posicional: al multiplicar por 10 cada cifra sube un lugar. */
function TablaPosicional({ visual, visibles, w, h, escala }: {
  visual: Extract<VisualCalculo, { tipo: "posicional" }>; visibles: number; w: number; h: number; escala: number;
}) {
  const despues = String(visual.despues);
  const columnas = despues.length;
  const celda = Math.max(18, Math.min(60, w / columnas, h / 3.6));
  const tablaW = celda * columnas;
  const x0 = w - tablaW;
  const cabeceraH = celda * 0.55;
  const fz = Math.max(10, Math.min(30, celda * 0.5));
  const cabeceraFz = Math.max(8, Math.min(14, 11 * escala));
  const antes = String(visual.antes).padStart(columnas, " ");
  const verDespues = visibles >= 2;
  const fila = (cifras: string, y: number, color: string) => Array.from({ length: columnas }, (_, i) => (
    <Group key={`${y}-${i}`} x={x0 + i * celda} y={y}>
      <Rect width={celda} height={celda} stroke={TOKENS.linea} strokeWidth={1} fill={TOKENS.blanco} />
      <Text text={cifras[i] === " " ? "" : cifras[i]!} width={celda} y={celda / 2 - fz / 2} align="center"
        fill={color} fontSize={fz} fontStyle="bold" />
    </Group>
  ));
  return (
    <>
      {Array.from({ length: columnas }, (_, i) => (
        <Group key={`h${i}`} x={x0 + i * celda}>
          <Rect width={celda} height={cabeceraH} fill={withAlpha(TOKENS.acento2, 0.14)} stroke={TOKENS.linea} strokeWidth={1} />
          <Text text={LUGARES[columnas - 1 - i] ?? ""} width={celda} y={cabeceraH / 2 - cabeceraFz / 2} align="center"
            fill={TOKENS.acento2} fontSize={cabeceraFz} fontStyle="bold" />
        </Group>
      ))}
      {fila(antes, cabeceraH, TOKENS.tinta)}
      <Text text={verDespues ? `↖ suben ${visual.lugares === 1 ? "un lugar" : `${visual.lugares} lugares`}` : ""}
        x={0} y={cabeceraH + celda + 4} width={w} align="right" fill={TOKENS.acento} fontSize={cabeceraFz} fontStyle="italic" />
      {verDespues && fila(despues, cabeceraH + celda + cabeceraFz + 10, TOKENS.acento2)}
    </>
  );
}

/**
 * Un cuadrado de lado n: el cuadrado de un número es literalmente un
 * cuadrado, y la raíz cuadrada es preguntarse qué lado tiene un cuadrado de
 * esa área. En la raíz el lado se tapa hasta el final.
 */
function Cuadrado({ visual, w, h, escala, completo, raiz }: {
  visual: Extract<VisualCalculo, { tipo: "cuadrado" }>; w: number; h: number; escala: number; completo: boolean; raiz: boolean;
}) {
  const etiquetaFz = Math.max(10, Math.min(18, 13 * escala));
  const margen = etiquetaFz * 1.6;
  const lado = Math.max(30, Math.min(w - margen, h - margen * 2));
  const x0 = w - lado;
  const y0 = margen;
  const n = visual.lado;
  const conRejilla = n >= 2 && n <= 20;
  const celda = conRejilla ? lado / n : lado;
  const ladoTexto = raiz && !completo ? "?" : String(n);
  const areaFz = Math.max(12, Math.min(34, lado * 0.18));
  return (
    <>
      <Rect x={x0} y={y0} width={lado} height={lado} fill={withAlpha(TOKENS.acento2, 0.12)} stroke={TOKENS.tinta} strokeWidth={1.4} />
      {conRejilla && Array.from({ length: n - 1 }, (_, i) => (
        <Group key={i}>
          <Line points={[x0 + celda * (i + 1), y0, x0 + celda * (i + 1), y0 + lado]} stroke={withAlpha(TOKENS.tinta, 0.25)} strokeWidth={1} />
          <Line points={[x0, y0 + celda * (i + 1), x0 + lado, y0 + celda * (i + 1)]} stroke={withAlpha(TOKENS.tinta, 0.25)} strokeWidth={1} />
        </Group>
      ))}
      <Text text={`lado ${ladoTexto}`} x={x0} y={y0 - etiquetaFz - 4} width={lado} align="center"
        fill={TOKENS.acento} fontSize={etiquetaFz} fontStyle="bold" />
      <Text text={ladoTexto} x={x0 - margen} y={y0 + lado / 2 - etiquetaFz / 2} width={margen - 6} align="right"
        fill={TOKENS.acento} fontSize={etiquetaFz} fontStyle="bold" />
      {(raiz || completo) && (
        <Text text={`área ${visual.area}`} x={x0} y={y0 + lado / 2 - areaFz / 2} width={lado} align="center"
          fill={TOKENS.acento2} fontSize={areaFz} fontStyle="bold" />
      )}
      {visual.sobra > 0 && completo && (
        <Text text={`sobran ${visual.sobra}`} x={x0} y={y0 + lado + 4} width={lado} align="center"
          fill={TOKENS.tintaSuave} fontSize={etiquetaFz} fontStyle="italic" />
      )}
    </>
  );
}
