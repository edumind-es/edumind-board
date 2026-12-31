// @vitest-environment jsdom
/**
 * El mando propio de la música y lo que lo rodea.
 *
 * Lo que se protege: que la música responda al primer toque y tenga volumen
 * (el reproductor de SoundCloud no trae), que el mando sólo obedezca a
 * SoundCloud y a SU marco, y que «Presentar» no vuelva a destruir el lienzo
 * —que es lo que cortaba la música y apagaba el medidor de ruido—.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { borrarEstadoSesion } from "../lib/estadoSesion";
import { createIframePreset } from "../lib/boardFactory";
import { toMusicEmbedUrl } from "../lib/music";
import { acotarVolumen, leerVolumenMusica, VOLUMEN_POR_DEFECTO } from "../lib/volumenMusica";
import { MandoSoundcloud, ORIGEN_SOUNDCLOUD, esReproductorSoundcloud } from "./MandoSoundcloud";

function montar() {
    const vista = render(
        <div>
            <iframe title="sc" />
            <MandoSoundcloud />
        </div>
    );
    const marco = vista.container.querySelector("iframe")!;
    const ordenes: { method: string; value?: unknown }[] = [];
    vi.spyOn(marco.contentWindow!, "postMessage").mockImplementation(((dato: string) => {
        ordenes.push(JSON.parse(dato));
    }) as never);
    const llega = (method: string, origin = ORIGEN_SOUNDCLOUD, source: unknown = marco.contentWindow) =>
        act(() => {
            window.dispatchEvent(new MessageEvent("message", { data: JSON.stringify({ method }), origin, source: source as Window }));
        });
    return { ordenes, llega };
}

beforeEach(() => {
    localStorage.clear();
    borrarEstadoSesion();
});

describe("mando de SoundCloud", () => {
    it("espera a que el reproductor esté listo y entonces le pone el volumen guardado", () => {
        localStorage.setItem("edumind-board.music-volumen", "35");
        const { ordenes, llega } = montar();
        expect((screen.getByLabelText("Reproducir música") as HTMLButtonElement).disabled).toBe(true);
        llega("ready");
        expect((screen.getByLabelText("Reproducir música") as HTMLButtonElement).disabled).toBe(false);
        expect(ordenes).toContainEqual({ method: "setVolume", value: 35 });
    });

    it("un toque reproduce; cuando suena, el mismo botón pausa", () => {
        const { ordenes, llega } = montar();
        llega("ready");
        fireEvent.click(screen.getByLabelText("Reproducir música"));
        expect(ordenes.at(-1)).toEqual({ method: "play" });
        llega("play");
        fireEvent.click(screen.getByLabelText("Pausar música"));
        expect(ordenes.at(-1)).toEqual({ method: "pause" });
    });

    it("mover el volumen llega al reproductor y se queda guardado en la pizarra", () => {
        const { ordenes, llega } = montar();
        llega("ready");
        fireEvent.change(screen.getByLabelText("Volumen de la música"), { target: { value: "20" } });
        expect(ordenes.at(-1)).toEqual({ method: "setVolume", value: 20 });
        expect(leerVolumenMusica()).toBe(20);
    });

    it("no hace caso a mensajes de otro origen ni de otro marco", () => {
        const { llega } = montar();
        llega("ready", "https://malo.example");
        llega("ready", ORIGEN_SOUNDCLOUD, window);
        expect((screen.getByLabelText("Reproducir música") as HTMLButtonElement).disabled).toBe(true);
    });
});

describe("música: detalles que ya fallaron una vez", () => {
    it("reconoce el reproductor de SoundCloud y no otras webs", () => {
        expect(esReproductorSoundcloud(toMusicEmbedUrl("https://soundcloud.com/lofi_girl/sets/x"))).toBe(true);
        expect(esReproductorSoundcloud("https://www.youtube-nocookie.com/embed/abc")).toBe(false);
        expect(esReproductorSoundcloud("no es una url")).toBe(false);
    });

    it("la música incrustada sale con tamaño de reproductor, no de web", () => {
        // El título real es «Música · Individual»; antes se comparaba con «Música».
        const musica = createIframePreset("https://w.soundcloud.com/player/?url=abc", "Música · Individual");
        const web = createIframePreset("https://phet.colorado.edu/", "PhET");
        expect(musica.width).toBeGreaterThan(web.width);
        expect(musica.height).toBeLessThan(web.height);
    });

    it("un volumen guardado roto no deja la música muda ni a tope", () => {
        expect(acotarVolumen("patata")).toBe(VOLUMEN_POR_DEFECTO);
        expect(acotarVolumen(250)).toBe(100);
        expect(acotarVolumen(-3)).toBe(0);
    });

    it("«Presentar» reutiliza el lienzo del editor en vez de montar otro", () => {
        const app = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
        // Las dos ramas llevan el <main> con la misma key: es lo que hace que
        // React conserve el BoardCanvas (y con él la música y el micrófono).
        expect(app.match(/<main key="lienzo"/g)?.length).toBe(2);
        expect(app).not.toMatch(/<>\s*<BoardCanvas readonly presentation/);
    });
});
