// Panel flotante del editor: una sola cabecera (icono, título, subtítulo y
// botón de cerrar), un solo tamaño de botón y Escape para cerrar.
//
// Antes cada panel (Apps, Respirar, Nube, Música, Recursos, Sala, Versiones,
// Guía de actividad) tenía su cabecera «título + X» escrita a mano y su CSS
// propio: ocho clases *-header para el mismo patrón, con alturas y tamaños de
// letra distintos. El cuerpo sigue siendo de cada panel; la caja y la posición
// las sigue dando su clase (.tool-palette, .resource-picker…).
import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { t, useIdioma } from "../../lib/idioma";

export function Panel({
  className,
  titulo,
  icono: Icono,
  subtitulo,
  extraCabecera,
  onClose,
  cerrarLabel,
  ariaLabel,
  as: Tag = "div",
  children
}: {
  className: string;
  titulo: ReactNode;
  icono?: LucideIcon;
  subtitulo?: ReactNode;
  /** Algo más en la cabecera, antes del botón de cerrar (un contador, por ejemplo). */
  extraCabecera?: ReactNode;
  onClose: () => void;
  cerrarLabel?: string;
  ariaLabel?: string;
  as?: "div" | "aside";
  children: ReactNode;
}) {
  useIdioma((s) => s.idioma); // repintar al cambiar de idioma
  const etiquetaCerrar = cerrarLabel ?? t("cerrar");
  // Escape cierra el panel. Fase de captura para que no lo coma un input.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <Tag className={`panel ${className}`} role="dialog" aria-label={ariaLabel ?? (typeof titulo === "string" ? titulo : undefined)}>
      <header className="panel-cabecera">
        <div className="panel-titulo">
          {Icono && <Icono size={18} aria-hidden="true" />}
          <strong>{titulo}</strong>
          {subtitulo && <small>{subtitulo}</small>}
        </div>
        {extraCabecera}
        <button type="button" className="icon-only panel-cerrar" aria-label={etiquetaCerrar} title={etiquetaCerrar} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      {children}
    </Tag>
  );
}
