// Barra de acciones anclada al widget seleccionado.
//
// Es la pieza que trae «los controles dentro de la herramienta»: los presets
// del temporizador, los nombres de la ruleta, los dados, los equipos del
// marcador o la lista de clase se tocan aquí, encima del propio widget, y no
// en la columna del Inspector. Es HTML (no Konva) para poder tener botones de
// 44 px y cajas de texto con el teclado en pantalla; se pinta fuera del
// contenedor de overlays para que ningún iframe la tape.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Maximize2, Pencil, RotateCcw, Users, UserX } from "lucide-react";
import type { BoardDocument, BoardElement } from "@edumind-board/shared";
import { useBoardStore } from "../lib/store";
import { MARGEN_BARRA, encajarBarra, limiteDerechoBarra } from "../lib/encajeBarra";

// Lo que vive en un overlay HTML no se puede llevar a toda la pantalla con un
// Stage: sus contenidos no son Konva. Las flechas, tampoco tiene sentido.
const SIN_MAXIMIZAR = new Set<BoardElement["type"]>(["iframe", "musica", "file", "hub", "mates3d", "mindmap", "connector"]);

const PRESETS_MIN = [1, 5, 10, 15];
const CARAS = [4, 6, 8, 10, 12, 20, 100];

type Popover = "nombres" | "clase" | "equipos" | null;

const ALTO_BARRA = 52;

export function AccionesWidget({ board, element }: { board: BoardDocument; element: BoardElement }) {
  const updateElementData = useBoardStore((s) => s.updateElementData);
  const setMaximizado = useBoardStore((s) => s.setMaximizado);
  const setEditandoTexto = useBoardStore((s) => s.setEditandoTexto);
  const setListaClase = useBoardStore((s) => s.setListaClase);
  const [popover, setPopover] = useState<Popover>(null);
  const [texto, setTexto] = useState("");

  // Al cambiar de widget se cierra lo que hubiera abierto
  useEffect(() => { setPopover(null); }, [element.id]);

  const z = board.viewport.zoom;
  const left = Math.max(MARGEN_BARRA, board.viewport.x + element.x * z);
  const arriba = board.viewport.y + element.y * z - ALTO_BARRA - 8;
  // Si no cabe por encima, va por debajo del widget
  const top = arriba < 4 ? board.viewport.y + (element.y + element.height) * z + 10 : arriba;

  // Con la caja de nombres abierta la barra crece unos 350 px hacia abajo. Si
  // el widget está en la parte baja del lienzo, «Guardar» acababa debajo de la
  // barra de favoritos (que es `fixed` y queda por encima) o fuera de la
  // ventana, y no se podía pulsar. Se mide lo que sobra y se sube la barra lo
  // justo: el límite es el borde del lienzo o, si está en pantalla, el borde
  // superior de la barra de favoritos.
  const barraRef = useRef<HTMLDivElement>(null);
  const [subir, setSubir] = useState(0);
  // Por la derecha pasaba lo mismo: con la ruleta pegada al borde, la caja de
  // nombres no cabía entre el widget y el final del lienzo, y «Guardar» salía
  // cortado (a 1280×800, justo al lado del inspector). La barra se corre a la
  // izquierda lo justo; `encaje` es null mientras no se ha medido.
  const [encaje, setEncaje] = useState<{ left: number; anchoMaximo: number } | null>(null);
  // Sin lista de dependencias a propósito: el ancho mínimo de la barra cambia
  // con su contenido (otro widget, otro idioma, la caja abierta o cerrada) y
  // solo se sabe midiéndolo. No hay bucle: el encaje horizontal no depende de
  // dónde esté la barra ahora, la altura solo depende de ese encaje, y el
  // estado no se toca si el resultado es el mismo.
  useLayoutEffect(() => {
    const barra = barraRef.current;
    const lienzo = barra?.offsetParent;
    if (!barra || !lienzo) return;
    const cajaLienzo = lienzo.getBoundingClientRect();

    // 1) Horizontal. El ancho mínimo se mide forzándolo un instante: es antes
    // de pintar, así que no se ve.
    const { width, maxWidth } = barra.style;
    barra.style.width = "min-content";
    barra.style.maxWidth = "none";
    const anchoMinimo = Math.ceil(barra.getBoundingClientRect().width);
    barra.style.width = width;
    barra.style.maxWidth = maxWidth;
    const cajaInspector = document.querySelector(".inspector")?.getBoundingClientRect();
    const limiteDerecho = limiteDerechoBarra({
      lienzo: cajaLienzo,
      inspector: cajaInspector?.width ? cajaInspector : null,
      anchoMinimo
    });
    const nuevo = encajarBarra({ left, anchoMinimo, limiteDerecho });
    if (nuevo.left !== encaje?.left || nuevo.anchoMaximo !== encaje?.anchoMaximo) {
      // La altura se mide en la pasada siguiente, ya con el ancho definitivo.
      setEncaje(nuevo);
      return;
    }

    // 2) Vertical, solo con la caja abierta.
    let nuevoSubir = 0;
    if (popover) {
      const favoritos = document.querySelector(".barra-favoritos")?.getBoundingClientRect();
      const limite = Math.min(cajaLienzo.bottom, favoritos?.height ? favoritos.top : Infinity) - 8;
      const sobra = cajaLienzo.top + top + barra.offsetHeight - limite;
      // Nunca por encima del borde superior del lienzo.
      nuevoSubir = Math.max(0, Math.min(sobra, top - 4));
    }
    if (nuevoSubir !== subir) setSubir(nuevoSubir);
  });

  function abrir(cual: Exclude<Popover, null>, inicial: string[]) {
    setTexto(inicial.join("\n"));
    setPopover(cual);
  }

  function guardarPopover() {
    const lineas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
    if (popover === "clase") {
      setListaClase(lineas);
    } else if (popover === "nombres" && element.type === "spinner") {
      updateElementData(element.id, { items: lineas.slice(0, 60), result: null, retirados: [] });
    } else if (popover === "equipos" && element.type === "marcador") {
      const anteriores = element.data.equipos;
      const colores = ["#e8613f", "#3f7d99", "#6ea94a", "#e8a92e", "#8b5cf6", "#2c5c66", "#a63a1f", "#1c1a16"];
      const equipos = lineas.slice(0, 8).map((nombre, i) => ({
        nombre: nombre.slice(0, 40),
        puntos: anteriores[i]?.puntos ?? 0,
        color: anteriores[i]?.color ?? colores[i % colores.length]
      }));
      if (equipos.length > 0) updateElementData(element.id, { equipos });
    }
    setPopover(null);
  }

  const listaClase = board.listaClase ?? [];
  const parar = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div ref={barraRef} className="acciones-widget" style={{ left: `${encaje?.left ?? left}px`, top: `${top - subir}px`, maxWidth: encaje ? `${encaje.anchoMaximo}px` : undefined }} role="toolbar"
      aria-label="Acciones del elemento" onPointerDown={parar} onClick={parar}>

      {element.type === "timer" && (
        <>
          {PRESETS_MIN.map((min) => (
            <button key={min} type="button" className={`acciones-preset ${element.data.initialSeconds === min * 60 ? "is-active" : ""}`}
              title={`${min} minuto${min > 1 ? "s" : ""}`}
              onClick={() => updateElementData(element.id, { initialSeconds: min * 60, seconds: min * 60, running: false, finAt: null })}>
              {min}′
            </button>
          ))}
          <button type="button" className="acciones-preset" title="Añadir un minuto"
            onClick={() => {
              const { running, finAt, seconds, initialSeconds } = element.data;
              if (running && finAt) updateElementData(element.id, { finAt: finAt + 60_000, initialSeconds: initialSeconds + 60 });
              else updateElementData(element.id, { seconds: seconds + 60, initialSeconds: initialSeconds + 60 });
            }}>
            +1′
          </button>
          <span className="acciones-sep" />
        </>
      )}

      {element.type === "spinner" && (
        <>
          <button type="button" onClick={() => abrir("nombres", element.data.items)}>
            <Pencil size={18} aria-hidden="true" /> Nombres
          </button>
          <button type="button" title="Usar la lista de clase del tablero" disabled={listaClase.length === 0}
            onClick={() => updateElementData(element.id, { items: listaClase, result: null, retirados: [] })}>
            <Users size={18} aria-hidden="true" /> Lista de clase
          </button>
          <button type="button" className={element.data.retirar ? "is-active" : ""} aria-pressed={element.data.retirar}
            title="Quien sale no vuelve a salir hasta reiniciar"
            onClick={() => updateElementData(element.id, { retirar: !element.data.retirar })}>
            <UserX size={18} aria-hidden="true" /> Retirar al elegido
          </button>
          <button type="button" title="Vuelven todos a la rueda"
            onClick={() => updateElementData(element.id, { result: null, retirados: [] })}>
            <RotateCcw size={18} aria-hidden="true" /> Reiniciar
          </button>
          <span className="acciones-sep" />
        </>
      )}

      {element.type === "dice" && (
        <>
          <span className="acciones-etiqueta">Dados</span>
          <button type="button" className="acciones-preset" aria-label="Un dado menos" disabled={(element.data.count ?? 1) <= 1}
            onClick={() => { const count = Math.max(1, (element.data.count ?? 1) - 1); updateElementData(element.id, { count, values: [], value: 1 }); }}>−</button>
          <strong className="acciones-valor">{element.data.count ?? 1}</strong>
          <button type="button" className="acciones-preset" aria-label="Un dado más" disabled={(element.data.count ?? 1) >= 6}
            onClick={() => { const count = Math.min(6, (element.data.count ?? 1) + 1); updateElementData(element.id, { count, values: [], value: 1 }); }}>+</button>
          <span className="acciones-etiqueta">Caras</span>
          <select aria-label="Caras del dado" value={element.data.sides}
            onChange={(e) => updateElementData(element.id, { sides: Number(e.target.value), values: [], value: 1 })}>
            {CARAS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <span className="acciones-sep" />
        </>
      )}

      {element.type === "grupos" && (
        <>
          <button type="button" onClick={() => abrir("clase", listaClase)}>
            <Users size={18} aria-hidden="true" /> Lista de clase{listaClase.length > 0 ? ` (${listaClase.length})` : ""}
          </button>
          <span className="acciones-etiqueta">Tamaño</span>
          <button type="button" className="acciones-preset" aria-label="Grupos más pequeños" disabled={element.data.tamano <= 2}
            onClick={() => updateElementData(element.id, { tamano: element.data.tamano - 1, grupos: [] })}>−</button>
          <strong className="acciones-valor">{element.data.tamano === 2 ? "parejas" : element.data.tamano}</strong>
          <button type="button" className="acciones-preset" aria-label="Grupos más grandes" disabled={element.data.tamano >= 10}
            onClick={() => updateElementData(element.id, { tamano: element.data.tamano + 1, grupos: [] })}>+</button>
          <span className="acciones-sep" />
        </>
      )}

      {element.type === "marcador" && (
        <>
          <button type="button" onClick={() => abrir("equipos", element.data.equipos.map((e) => e.nombre))}>
            <Pencil size={18} aria-hidden="true" /> Equipos
          </button>
          <button type="button" title="Todos los marcadores a cero"
            onClick={() => updateElementData(element.id, { equipos: element.data.equipos.map((e) => ({ ...e, puntos: 0 })) })}>
            <RotateCcw size={18} aria-hidden="true" /> A cero
          </button>
          <span className="acciones-sep" />
        </>
      )}

      {(element.type === "note" || element.type === "text") && (
        <>
          <button type="button" onClick={() => setEditandoTexto(element.id)}>
            <Pencil size={18} aria-hidden="true" /> Editar texto
          </button>
          <span className="acciones-sep" />
        </>
      )}

      {!SIN_MAXIMIZAR.has(element.type) && (
        <button type="button" title="Ver a toda la pantalla" onClick={() => setMaximizado(element.id)}>
          <Maximize2 size={18} aria-hidden="true" /> Grande
        </button>
      )}

      {popover && (
        <div className="acciones-popover" role="dialog"
          aria-label={popover === "clase" ? "Lista de clase" : popover === "nombres" ? "Nombres de la ruleta" : "Equipos"}>
          <label>
            {popover === "clase" ? "Lista de clase (un nombre por línea; la usan la ruleta y los grupos)"
              : popover === "nombres" ? "Nombres u opciones (uno por línea)"
                : "Equipos (uno por línea, hasta 8)"}
            <textarea value={texto} rows={8} autoFocus onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setPopover(null); } }} />
          </label>
          {popover === "nombres" && listaClase.length > 0 && (
            <button type="button" className="acciones-enlace" onClick={() => setTexto(listaClase.join("\n"))}>
              Copiar la lista de clase ({listaClase.length})
            </button>
          )}
          <div className="acciones-popover-botones">
            <button type="button" onClick={() => setPopover(null)}>Cancelar</button>
            <button type="button" className="primary" onClick={guardarPopover}>Guardar</button>
          </div>
        </div>
      )}
    </div>
  );
}
