// Menú de apps EDUmind: cada app del ecosistema, accesible de una en una.
//
// Antes solo existía el widget «App Hub», enterrado en Manipulativos y con
// Motion siempre por defecto: llegar a Quiz o a Robótica costaba tres pasos.
import { Grid2x2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { HUB_APPS, type HubAppId } from "../lib/hubApps";
import { Panel } from "./ui/Panel";

type Extra = { id: string; label: string; icon: LucideIcon; onClick: () => void };

export function AppsPanel({
  onInsert,
  onClose,
  extras = []
}: {
  /** modo "express" = tarjeta de lanzamiento; "embed" = la app dentro. */
  onInsert: (appId: HubAppId, modo: "express" | "embed") => void;
  onClose: () => void;
  /** Accesos que viven en este mismo menú (Respirar, Música…), antes botones sueltos de la barra. */
  extras?: Extra[];
}) {
  return (
    <Panel className="tool-palette apps-panel" titulo="Apps EDUmind" icono={Grid2x2} onClose={onClose}>
      <p className="apps-sub">
        Ponla como tarjeta (se abre al pulsar) o empotrada, con la app funcionando dentro del tablero.
      </p>

      {extras.length > 0 && (
        <div className="tool-palette-grid apps-extras">
          {extras.map((extra) => (
            <button key={extra.id} type="button" onClick={extra.onClick}>
              <extra.icon size={18} aria-hidden="true" />
              <span>{extra.label}</span>
            </button>
          ))}
        </div>
      )}
      <div className="apps-lista">
        {HUB_APPS.map((app) => (
          <div key={app.id} className="apps-item" style={{ borderColor: app.color }}>
            <span className="apps-emoji" style={{ background: app.bgColor, color: app.color }}><app.icono size={22} aria-hidden="true" /></span>
            <div className="apps-texto">
              <strong>{app.name}</strong>
              <small>{app.description}</small>
            </div>
            <div className="apps-botones">
              <button type="button" onClick={() => { onInsert(app.id, "express"); onClose(); }}>Tarjeta</button>
              <button type="button" className="primary" onClick={() => { onInsert(app.id, "embed"); onClose(); }}>Dentro</button>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
