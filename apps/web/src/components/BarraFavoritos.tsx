// Favoritos del perfil siempre a la vista, abajo y en el centro: un toque
// pone la herramienta en el tablero, sin pasar por grupo → paleta. Es la
// barra de tareas del escritorio de jjdeharo, con las herramientas que el
// perfil de aula considera de uso diario. Se esconde cuando está la barra de
// tinta, que ocupa el mismo sitio.
import { memo } from "react";
import { useBoardStore } from "../lib/store";
import { getWidgetDefinitions } from "../widgets/registry";
import { etiqueta, t, useIdioma } from "../lib/idioma";
import type { ClassroomProfile } from "../profiles/profiles";

export const BarraFavoritos = memo(function BarraFavoritos({ profile }: { profile: ClassroomProfile }) {
  const addElement = useBoardStore((s) => s.addElement);
  const globalInkMode = useBoardStore((s) => s.globalInkMode);
  useIdioma((s) => s.idioma); // repintar al cambiar de idioma
  const favoritos = getWidgetDefinitions(profile.favoriteWidgetTypes);
  if (globalInkMode || favoritos.length === 0) return null;

  return (
    <nav className="barra-favoritos" aria-label={t("favoritos.de", { n: etiqueta("perfil", profile.id, profile.shortName) })}>
      {favoritos.map((tool) => {
        const Icon = tool.icon;
        const nombre = etiqueta("widget", tool.type, tool.label);
        return (
          <button key={tool.type} type="button" title={t("anadir", { n: nombre })} onClick={() => addElement(tool.type)}>
            <Icon size={22} aria-hidden="true" />
            <span>{nombre}</span>
          </button>
        );
      })}
    </nav>
  );
});
