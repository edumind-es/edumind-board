// Medidor de ruido de aula: escalera vertical de niveles de voz.
//
// El alumnado no lee porcentajes: lee en qué escalón está su voz. Por eso el
// medidor es una escalera de 6 peldaños (0 silencio de biblioteca … 5 voz de
// patio) que se ilumina de abajo arriba. El docente fija el límite y el widget
// cuenta cuántas veces se ha pasado la clase de ahí.
import { useEffect, useRef } from "react";
import { Group, Line, Rect, RegularPolygon, Text } from "react-konva";
import type Konva from "konva";
import type { BoardElement } from "@edumind-board/shared";

import { useEstadoSesion } from "../../lib/estadoSesion";
import { SENSIBILIDAD_POR_DEFECTO, ajustarRuido, escucharRuido, type LecturaRuido } from "../../lib/medidorRuido";
import { NIVELES_VOZ } from "../../lib/nivelesVoz";
import { useBoardStore } from "../../lib/store";
import { TOKENS } from "../../lib/tokens";

export function NoiseWidget({
  element,
  liveControls
}: {
  element: Extract<BoardElement, { type: "noise" }>;
  liveControls: boolean;
}) {
  const barraRef = useRef<Konva.Rect>(null);
  const escalonesRef = useRef<(Konva.Rect | null)[]>([]);
  const estadoTextRef = useRef<Konva.Text>(null);
  // Encendido y «sin micrófono» son de la sesión, no de esta copia: el mismo
  // medidor se pinta también en «Grande», y las dos copias tienen que estar de
  // acuerdo en si el micrófono está abierto.
  const [active, setActive] = useEstadoSesion(`ruido:${element.id}`, false);
  const [permDenied, setPermDenied] = useEstadoSesion(`ruido-sin-micro:${element.id}`, false);
  const updateElementData = useBoardStore((s) => s.updateElementData);

  const limite = element.data.limite;
  // El contador vive en el tablero (sobrevive a recargar y a maximizar). El
  // bucle del micrófono no se vuelve a crear por cada aviso, así que lee el
  // valor actual por una ref.
  const avisos = element.data.avisos ?? 0;
  const avisosRef = useRef(avisos);
  avisosRef.current = avisos;
  const ponerAvisos = (n: number) => updateElementData(element.id, { avisos: Math.max(0, Math.min(999, n)) });

  // ── Geometría (todo proporcional: el widget se puede redimensionar) ──────
  const P = 12;
  const tituloH = 26;
  const pieH = 30;
  const areaY = tituloH + 20;
  const areaH = Math.max(60, element.height - areaY - pieH - P);
  const hueco = 4;
  const pasoH = (areaH - hueco * 5) / 6;
  const barW = 12;
  const escX = P + barW + 8;
  const escW = Math.max(40, element.width - escX - P);
  const fuente = Math.max(9, Math.min(15, Math.floor(pasoH * 0.5)));
  // El escalón 0 va abajo del todo; el 5, arriba.
  const yDeNivel = (n: number) => areaY + (5 - n) * (pasoH + hueco);
  const yLimite = yDeNivel(limite) - hueco / 2;

  const sensibilidad = element.data.sensibilidad ?? SENSIBILIDAD_POR_DEFECTO;
  const ajustes = { limite, sensibilidad, alAvisar: () => ponerAvisos(avisosRef.current + 1) };
  const ajustesRef = useRef(ajustes);
  ajustesRef.current = ajustes;
  // La geometría también por ref: redimensionar el widget no debe apagar y
  // volver a encender el micrófono.
  const geoRef = useRef({ areaY, areaH });
  geoRef.current = { areaY, areaH };

  // Límite y sensibilidad se cambian sobre la marcha, sin reiniciar el micro.
  useEffect(() => {
    if (active && liveControls) ajustarRuido(element.id, ajustesRef.current);
  }, [active, liveControls, element.id, limite, sensibilidad]);

  useEffect(() => {
    if (!active || !liveControls) return;

    const pintar = ({ volumen, nivel, pasado }: LecturaRuido) => {
      const geo = geoRef.current;
      // Barra continua
      if (barraRef.current) {
        const alto = Math.round((geo.areaH * volumen) / 100);
        barraRef.current.y(geo.areaY + geo.areaH - alto);
        barraRef.current.height(alto);
        barraRef.current.fill(NIVELES_VOZ[nivel]!.color);
      }
      // Escalones: sólo se encienden los alcanzados
      for (let n = 0; n <= 5; n++) {
        const rect = escalonesRef.current[n];
        if (!rect) continue;
        const encendido = n <= nivel;
        rect.fill(encendido ? NIVELES_VOZ[n]!.color : "#33403f");
        rect.opacity(encendido ? 1 : 0.55);
        rect.stroke(n === nivel ? TOKENS.papelWidget : "transparent");
      }
      if (estadoTextRef.current) {
        estadoTextRef.current.text(pasado ? "¡Baja la voz!" : NIVELES_VOZ[nivel]!.nombre);
        estadoTextRef.current.fill(pasado ? "#ffd2cc" : TOKENS.papelWidget);
      }
      barraRef.current?.getLayer()?.batchDraw();
    };

    return escucharRuido(
      element.id,
      // El motor llama siempre a la versión más reciente del aviso.
      { ...ajustesRef.current, alAvisar: () => ajustesRef.current.alAvisar() },
      pintar,
      () => { setPermDenied(true); setActive(false); }
    );
  }, [active, liveControls, element.id, setActive, setPermDenied]);

  const alternar = () => { setPermDenied(false); setActive((a) => !a); };

  return (
    <>
      <Rect width={element.width} height={element.height} fill={TOKENS.tinta} cornerRadius={14} />
      <Text text={element.data.label} y={10} width={element.width}
        align="center" fill={TOKENS.papelWidget} fontSize={15} fontStyle="bold" />
      <Text ref={estadoTextRef}
        text={active ? NIVELES_VOZ[0]!.nombre : (permDenied ? "Sin micrófono: revisa el permiso" : "Toca para activar")}
        y={tituloH + 2} width={element.width} align="center"
        fill={active ? TOKENS.papelWidget : "#a8a49c"} fontSize={13} />

      {/* Barra continua: el detalle fino entre escalón y escalón */}
      <Rect x={P} y={areaY} width={barW} height={areaH} fill="#33403f" cornerRadius={6} />
      <Rect ref={barraRef} x={P} y={areaY + areaH} width={barW} height={0}
        fill={NIVELES_VOZ[0]!.color} cornerRadius={6} />

      {/* La escalera de niveles de voz */}
      {NIVELES_VOZ.map((n) => (
        <Group key={n.nivel} x={escX} y={yDeNivel(n.nivel)}>
          <Rect ref={(r) => { escalonesRef.current[n.nivel] = r; }}
            width={escW} height={pasoH} cornerRadius={6}
            fill="#33403f" opacity={0.55} strokeWidth={2} stroke="transparent" />
          <Text text={`${n.nivel}`} x={8} height={pasoH} verticalAlign="middle"
            fill={TOKENS.papelWidget} fontSize={fuente} fontStyle="bold" />
          <Text text={n.nombre} x={26} height={pasoH} verticalAlign="middle"
            fill={TOKENS.papelWidget} fontSize={fuente} />
          {escW > 150 && (
            <Text text={n.ejemplo} width={escW - 10} height={pasoH} align="right"
              verticalAlign="middle" fill={TOKENS.papelWidget} opacity={0.7} fontSize={fuente - 2} />
          )}
        </Group>
      ))}

      {/* Límite fijado por el docente */}
      <Line points={[P, yLimite, element.width - P, yLimite]}
        stroke={TOKENS.papelWidget} strokeWidth={2} dash={[5, 3]} />
      <Text text="límite" x={escX} y={yLimite - fuente - 2} width={escW} align="right"
        fill={TOKENS.papelWidget} opacity={0.8} fontSize={Math.max(8, fuente - 3)} />

      {/* Pie: avisos y botón */}
      <Text text={`Avisos: ${avisos}`} x={P} y={element.height - 24}
        fill={TOKENS.papelWidget} opacity={0.85} fontSize={13} />
      {liveControls && (
        <Group x={element.width - 96} y={element.height - 30}
          onClick={(e) => { e.cancelBubble = true; ponerAvisos(0); }}
          onTap={(e) => { e.cancelBubble = true; ponerAvisos(0); }}>
          <Rect width={40} height={22} fill="#3a4a49" cornerRadius={6} />
          <Text text="0" y={4} width={40} align="center" fill={TOKENS.papelWidget} fontSize={12} />
        </Group>
      )}
      {/* El botón sigue ahí aunque el micrófono haya fallado: el docente puede
          haber dado el permiso después, y antes sólo quedaba recargar. */}
      {liveControls && (
        <Group x={element.width - 52} y={element.height - 30}
          onClick={(e) => { e.cancelBubble = true; alternar(); }}
          onTap={(e) => { e.cancelBubble = true; alternar(); }}>
          <Rect width={40} height={22} fill={active ? TOKENS.acentoProfundo : TOKENS.acento2} cornerRadius={6} />
          {active
            ? <Rect x={15} y={6} width={10} height={10} fill={TOKENS.blanco} cornerRadius={2} />
            : <RegularPolygon x={21} y={11} sides={3} radius={6.5} rotation={90} fill={TOKENS.blanco} />}
        </Group>
      )}
    </>
  );
}
