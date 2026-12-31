import { useEffect, useState } from "react";
import type { BoardDocument } from "@edumind-board/shared";
import { apiBaseUrl } from "../lib/api";
import { conDatosDeElemento, ponerEscrituraInvitada } from "../lib/store";
import { BoardCanvas } from "./BoardCanvas";

// Vista proyector — full-screen readonly, sin ninguna UI.
// Usa el mismo SSE que ShareView para recibir actualizaciones del docente.
// Acceso: /proyector/:token

export function ProjectorView({ token }: { token: string }) {
  const [board, setBoard] = useState<BoardDocument | null>(null);
  const [status, setStatus] = useState<"connecting" | "live" | "error">("connecting");

  useEffect(() => {
    const es = new EventSource(`${apiBaseUrl}/api/share/${token}/stream`);

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data as string) as { type: string; board?: BoardDocument };
        if ((data.type === "connected" || data.type === "update") && data.board) {
          setBoard(data.board);
          setStatus("live");
        }
        if (data.type === "revoked") {
          setStatus("error");
          es.close();
        }
      } catch { /* ignorar eventos malformados */ }
    };

    es.onerror = () => { setStatus("error"); };

    return () => es.close();
  }, [token]);

  // Los botones de los widgets (iniciar el temporizador, sumar un punto…)
  // funcionan sobre esta copia local. No vuelve al docente ni se guarda, y la
  // siguiente publicación del docente la sustituye.
  useEffect(() => {
    ponerEscrituraInvitada((id, data) => setBoard((b) => (b ? conDatosDeElemento(b, id, data) : b)));
    return () => ponerEscrituraInvitada(null);
  }, []);

  if (status === "error") {
    return (
      <div className="proyector-msg">
        <p>Este enlace no está disponible o ha sido revocado.</p>
      </div>
    );
  }

  if (!board) {
    return (
      <div className="proyector-msg">
        <p>Conectando con el docente…</p>
      </div>
    );
  }

  return <BoardCanvas board={board} readonly presentation liveControls />;
}
