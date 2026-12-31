// Guardado local, aviso a otras pestañas y subida a la nube.
//
// Es el único sitio de la interfaz que se suscribe al tablero ENTERO. Antes
// vivía dentro de EditorApp, así que cada cambio del documento (soltar un
// elemento, una tecla en el Inspector, una muesca de zoom, un movimiento del
// borrador) volvía a renderizar las 1 100 líneas del editor con la barra
// superior, el menú y todos los paneles. Aquí no se pinta nada: devuelve null.
import { useEffect } from "react";
import { useBoardStore } from "../lib/store";
import { saveBoardLocal } from "../lib/localDb";
import { pushBoard } from "../lib/sync";

export type CloudSyncState = "idle" | "syncing" | "synced" | "offline" | "conflict";

export function Autoguardado({
  isAuthenticated,
  clientId,
  onGuardado,
  onCloudSync
}: {
  isAuthenticated: boolean;
  /** Identifica esta pestaña en el BroadcastChannel, para ignorar sus propios avisos. */
  clientId: string;
  /** Tras cada guardado local (la biblioteca refresca su lista si está abierta). */
  onGuardado: () => void;
  onCloudSync: (estado: CloudSyncState) => void;
}) {
  const board = useBoardStore((s) => s.board);
  const saveState = useBoardStore((s) => s.saveState);
  const setSaveState = useBoardStore((s) => s.setSaveState);

  // Avisar a las demás pestañas cuando el tablero queda guardado
  useEffect(() => {
    if (board && saveState === "local") {
      try {
        const ch = new BroadcastChannel("edumind-board-sync");
        ch.postMessage({ type: "board-saved", boardId: board.id, sourceId: clientId });
        ch.close();
      } catch { /* sin BroadcastChannel no pasa nada */ }
    }
  }, [board, saveState, clientId]);

  // Guardado local con debounce
  useEffect(() => {
    if (!board) return;
    const timeout = window.setTimeout(async () => {
      await saveBoardLocal(board);
      onGuardado();
      if (saveState === "dirty") setSaveState("local");
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [board, saveState, setSaveState, onGuardado]);

  // Sube el tablero activo a la nube tras dejar de editar (debounce 2,5 s),
  // solo con sesión. Si no hay red, queda en «solo local» sin interrumpir.
  useEffect(() => {
    if (!board || !isAuthenticated) return;
    const snapshot = board;
    const timeout = window.setTimeout(async () => {
      onCloudSync("syncing");
      const result = await pushBoard(snapshot);
      onCloudSync(result === "saved" ? "synced" : result === "conflict" ? "conflict" : "offline");
    }, 2500);
    return () => window.clearTimeout(timeout);
  }, [board, isAuthenticated, onCloudSync]);

  return null;
}
