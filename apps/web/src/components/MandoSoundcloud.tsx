// Mando propio para el reproductor incrustado de SoundCloud.
//
// El reproductor de SoundCloud no trae control de volumen, y dentro del editor
// un marco incrustado sólo recibe toques cuando está seleccionado (el primer
// toque selecciona, el segundo llega). Para parar la música YA delante de la
// clase eso son dos toques de más. Este mando son botones nuestros, fuera del
// marco, que responden al primero.
//
// Le habla al reproductor por `postMessage`, que es lo mismo que hace por
// dentro la librería oficial (w.soundcloud.com/player/api.js). No cargamos
// esa librería: nuestro CSP sólo admite scripts propios, y para cuatro órdenes
// no hace falta. Comprobado contra el reproductor real: obedece a `play`,
// `pause` y `setVolume`, y avisa con `ready`, `play`, `pause` y `finish`.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Pause, Play, Volume2 } from "lucide-react";

import { useVolumenMusica } from "../lib/volumenMusica";

export const ORIGEN_SOUNDCLOUD = "https://w.soundcloud.com";
/** Alto del mando en píxeles de pantalla: no encoge con el zoom, es para un dedo. */
export const ALTO_MANDO_MUSICA = 48;

export function esReproductorSoundcloud(url: string): boolean {
  try {
    return new URL(url).origin === ORIGEN_SOUNDCLOUD;
  } catch {
    return false;
  }
}

export function MandoSoundcloud({ style }: { style?: CSSProperties }) {
  const raizRef = useRef<HTMLDivElement>(null);
  const [listo, setListo] = useState(false);
  const [sonando, setSonando] = useState(false);
  const [volumen, setVolumen] = useVolumenMusica();
  const volumenRef = useRef(volumen);
  volumenRef.current = volumen;

  // El marco es el hermano de este mando dentro del mismo elemento.
  const marco = () => raizRef.current?.parentElement?.querySelector("iframe") ?? null;
  const ordenar = (method: string, value?: unknown) => {
    marco()?.contentWindow?.postMessage(JSON.stringify({ method, value }), ORIGEN_SOUNDCLOUD);
  };

  useEffect(() => {
    const alRecibir = (e: MessageEvent) => {
      // Sólo nos fiamos de SoundCloud, y sólo de NUESTRO marco: en el tablero
      // puede haber otros.
      if (e.origin !== ORIGEN_SOUNDCLOUD || e.source !== marco()?.contentWindow) return;
      let metodo = "";
      try {
        metodo = String((JSON.parse(String(e.data)) as { method?: unknown }).method ?? "");
      } catch {
        return;
      }
      if (metodo === "ready") {
        // «ready» llega cada vez que el marco carga (también al cambiar de set).
        setListo(true);
        setSonando(false);
        for (const evento of ["play", "pause", "finish"]) ordenar("addEventListener", evento);
        ordenar("setVolume", volumenRef.current);
      } else if (metodo === "play") {
        setSonando(true);
      } else if (metodo === "pause" || metodo === "finish") {
        setSonando(false);
      }
    };
    window.addEventListener("message", alRecibir);
    return () => window.removeEventListener("message", alRecibir);
  }, []);

  useEffect(() => {
    if (listo) ordenar("setVolume", volumen);
  }, [listo, volumen]);

  return (
    <div ref={raizRef} className="mando-musica" style={style}>
      <button type="button" disabled={!listo} onClick={() => ordenar(sonando ? "pause" : "play")}
        aria-label={sonando ? "Pausar música" : "Reproducir música"}>
        {sonando ? <Pause size={20} /> : <Play size={20} />}
      </button>
      <ControlVolumen volumen={volumen} onChange={setVolumen} />
    </div>
  );
}

/** Deslizador de volumen, el mismo en los dos reproductores. */
export function ControlVolumen({ volumen, onChange }: { volumen: number; onChange: (v: number) => void }) {
  return (
    <label className="musica-volumen">
      <Volume2 size={18} aria-hidden="true" />
      <input type="range" min={0} max={100} step={5} value={volumen}
        aria-label="Volumen de la música"
        onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
