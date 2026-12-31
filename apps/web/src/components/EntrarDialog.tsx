// Ventana de acceso: entrar en este dispositivo (login de siempre) o con el
// móvil (QR que el docente aprueba desde su teléfono, sin teclear en el aula).
import { useEffect, useRef, useState } from "react";
import { Monitor, Smartphone, X } from "lucide-react";
import {
  consultarEntradaMovil,
  getLoginUrl,
  iniciarEntradaMovil,
  LimiteQrError,
  paginaEntradaMovil,
  type EntradaMovil
} from "../lib/auth";
import { TOKENS } from "../lib/tokens";

/** Cada cuánto se pregunta al backend si el móvil ya aprobó (lo que marca Authentik). */
const INTERVALO_MS = 5000;

type Fase =
  | { tipo: "elegir" }
  | { tipo: "cargando" }
  | { tipo: "qr"; entrada: EntradaMovil; qr: string; caducaEn: number }
  | { tipo: "fin"; mensaje: string };

export function EntrarDialog({ onClose, onEntrado }: { onClose: () => void; onEntrado: () => void }) {
  const [fase, setFase] = useState<Fase>({ tipo: "elegir" });
  const [ahora, setAhora] = useState(() => Date.now());
  const cerrarRef = useRef<HTMLButtonElement>(null);
  // En una ref para que un redibujado del padre no reinicie el sondeo.
  const onEntradoRef = useRef(onEntrado);
  onEntradoRef.current = onEntrado;

  useEffect(() => {
    cerrarRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function generarQr() {
    setFase({ tipo: "cargando" });
    try {
      const entrada = await iniciarEntradaMovil();
      const { default: QRCode } = await import("qrcode");
      const qr = await QRCode.toDataURL(entrada.enlace, { width: 360, margin: 2, color: { dark: "#1d1b18", light: TOKENS.blanco } });
      const t = Date.now();
      setAhora(t);
      setFase({ tipo: "qr", entrada, qr, caducaEn: t + entrada.caduca_en * 1000 });
    } catch (error) {
      setFase({
        tipo: "fin",
        mensaje: error instanceof LimiteQrError
          ? "Se han pedido demasiados QR en la última hora. Espera un poco o entra en este dispositivo."
          : "No se pudo generar el QR. Comprueba la conexión e inténtalo otra vez."
      });
    }
  }

  // Mientras se ve el QR: preguntar por la aprobación y llevar la cuenta atrás.
  useEffect(() => {
    if (fase.tipo !== "qr") return;
    let activo = true;
    const reloj = window.setInterval(() => setAhora(Date.now()), 1000);
    const sondeo = window.setInterval(async () => {
      try {
        const estado = await consultarEntradaMovil();
        if (!activo || estado === "pendiente") return;
        if (estado === "aprobada") onEntradoRef.current();
        else setFase({
          tipo: "fin",
          mensaje: estado === "rechazada" ? "Se rechazó la entrada desde el móvil." : "El QR ha caducado."
        });
      } catch {
        // Un fallo de red suelto no corta la espera: se reintenta en el siguiente turno.
      }
    }, INTERVALO_MS);
    return () => { activo = false; window.clearInterval(reloj); window.clearInterval(sondeo); };
  }, [fase]);

  const restante = fase.tipo === "qr" ? Math.max(0, Math.ceil((fase.caducaEn - ahora) / 1000)) : 0;

  return (
    <div className="confirm-backdrop" role="presentation" onClick={onClose}>
      <div className="confirm-dialog entrar-dialogo" role="dialog" aria-modal="true" aria-labelledby="entrar-titulo" onClick={(e) => e.stopPropagation()}>
        <button ref={cerrarRef} type="button" className="entrar-cerrar icon-only" onClick={onClose} aria-label="Cerrar">
          <X size={18} />
        </button>
        <h2 id="entrar-titulo">Entrar en EDUmind Board</h2>

        {fase.tipo === "elegir" && (
          <div className="entrar-opciones">
            <button type="button" className="entrar-opcion entrar-opcion-principal" onClick={generarQr}>
              <Smartphone size={22} />
              <span><strong>Con el móvil</strong>Para pizarras y ordenadores compartidos: no escribes nada aquí.</span>
            </button>
            <a className="entrar-opcion" href={getLoginUrl()}>
              <Monitor size={22} />
              <span><strong>En este dispositivo</strong>Con tu cuenta EDUmind, en tu propio ordenador.</span>
            </a>
          </div>
        )}

        {fase.tipo === "cargando" && <p className="entrar-nota" role="status">Generando el QR…</p>}

        {fase.tipo === "qr" && (
          <div className="entrar-qr">
            <img src={fase.qr} alt="Código QR para entrar desde el móvil" width={360} height={360} />
            <p className="entrar-paso">Escanéalo con la cámara del móvil y pulsa <strong>Autorizar</strong>.</p>
            <p className="entrar-nota" role="status" aria-live="polite">
              Esperando la aprobación · caduca en {Math.floor(restante / 60)}:{String(restante % 60).padStart(2, "0")}
            </p>
            {paginaEntradaMovil(fase.entrada.enlace) && (
              <p className="entrar-nota">Sin cámara: abre <strong>{paginaEntradaMovil(fase.entrada.enlace)}</strong> y escribe {fase.entrada.codigo}</p>
            )}
          </div>
        )}

        {fase.tipo === "fin" && (
          <div className="entrar-opciones">
            <p className="entrar-nota" role="alert">{fase.mensaje}</p>
            <button type="button" className="entrar-opcion entrar-opcion-principal" onClick={generarQr}>
              <Smartphone size={22} />
              <span><strong>Generar otro QR</strong></span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
