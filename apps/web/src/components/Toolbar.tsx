// Menú principal del editor: ocho entradas, todas de 56 px, y el resto dentro
// de paletas. Antes eran dieciocho botones con rótulos de 10 px que no cabían
// en una pantalla de 1080 px y hacían scroll en la PDI.
//
//   Docente · Aula · Contenido · Manipulativos · Archivo · Web · Apps · Lienzo
//
// «Selector», «Soltar» y «Limpiar» desaparecen: soltar es tocar el lienzo o
// Escape, limpiar la tinta vive en la barra de tinta, y salir del lienzo es
// volver a tocar «Lienzo». «PDI» pasa a la barra superior, junto a Compartir.
import {
  BookOpen,
  ClipboardList,
  CloudUpload,
  FilePlus2,
  Grid2x2,
  LayoutDashboard,
  Link2,
  Music,
  PenLine,
  SquarePlay,
  Wind
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { isAllowedEmbedUrl, shouldLaunchInNewTab } from "@edumind-board/shared";
import { toYouTubeEmbedUrl } from "../lib/music";
import { MusicPanel } from "./MusicPanel";
import { AppsPanel } from "./AppsPanel";
import { BreathPanel } from "./BreathPanel";
import { NubePanel } from "./NubePanel";
import { ACTIVITY_BLUEPRINTS, type ActivityBlueprint } from "../activities/catalog";
import { useBoardStore, type PanelId } from "../lib/store";
import { etiqueta, t, useIdioma } from "../lib/idioma";
import { createHubApp, createMusicaPreset, createIframePreset } from "../lib/boardFactory";
import { CLASSROOM_PROFILES, type ClassroomProfile } from "../profiles/profiles";
import { WIDGET_GROUPS, getWidgetDefinitions } from "../widgets/registry";
import { promptDialog, toast } from "./ui/feedback";
import { Panel } from "./ui/Panel";

export function Toolbar({
  activeProfile,
  onSelectProfile,
  onCreateFromProfile,
  onCreateActivity,
  onImportAsset,
  onOpenResources
}: {
  activeProfile: ClassroomProfile;
  onSelectProfile: (profile: ClassroomProfile) => void;
  onCreateFromProfile: (profile: ClassroomProfile) => void;
  onCreateActivity: (activity: ActivityBlueprint) => void;
  onImportAsset: () => void;
  onOpenResources: () => void;
}) {
  const addElement = useBoardStore((s) => s.addElement);
  const addElementEnVista = useBoardStore((s) => s.addElementEnVista);
  const upsertMusica = useBoardStore((s) => s.upsertMusica);
  const globalInkMode = useBoardStore((s) => s.globalInkMode);
  const toggleGlobalInkMode = useBoardStore((s) => s.toggleGlobalInkMode);
  // El panel abierto vive en el store: así la biblioteca (que abre App) y
  // estas paletas se cierran entre sí en vez de apilarse.
  const panelAbierto = useBoardStore((s) => s.panelAbierto);
  const setPanelAbierto = useBoardStore((s) => s.setPanelAbierto);
  const togglePanel = useBoardStore((s) => s.togglePanel);
  useIdioma((s) => s.idioma); // repintar al cambiar de idioma
  const nombreCorto = etiqueta("perfil", activeProfile.id, activeProfile.shortName);
  const favoriteWidgets = getWidgetDefinitions(activeProfile.favoriteWidgetTypes);
  const activeGroup = WIDGET_GROUPS.find((group) => panelAbierto === `grupo:${group.id}`) ?? null;
  const cerrar = () => setPanelAbierto(null);

  async function addWebEmbed() {
    const url = await promptDialog({
      title: t("web.anadir.titulo"),
      message: t("web.anadir.msg"),
      defaultValue: "https://phet.colorado.edu/",
      confirmLabel: t("anadir.btn")
    });
    if (!url) return;
    const normalizedUrl = url.includes("youtube") || url.includes("youtu.be") ? toYouTubeEmbedUrl(url) : url.trim();
    if (!isAllowedEmbedUrl(normalizedUrl)) {
      toast(t("web.dominio"), "error");
      return;
    }
    // Los LMS/portales institucionales (EVA, EducaMadrid…) prohíben el framing:
    // se añaden como tarjeta-lanzador en vez de un iframe que saldría en blanco.
    const launch = shouldLaunchInNewTab(normalizedUrl);
    addElementEnVista(createIframePreset(normalizedUrl, t("web.recurso"), launch ? "launcher" : "embed"));
    if (launch) {
      toast(t("web.lanzador"), "info");
    }
  }

  async function addYouTube() {
    const url = await promptDialog({
      title: "YouTube",
      message: t("youtube.msg"),
      defaultValue: "https://www.youtube.com/watch?v=",
      confirmLabel: t("anadir.btn")
    });
    if (!url) return;
    const embedUrl = toYouTubeEmbedUrl(url);
    if (!isAllowedEmbedUrl(embedUrl) || !embedUrl.includes("/embed/")) {
      toast(t("youtube.error"), "error");
      return;
    }
    addElementEnVista(createIframePreset(embedUrl, "YouTube"));
  }

  const entrada = (id: PanelId, label: string, Icon: LucideIcon, title = label) => (
    <button type="button" title={title} className={panelAbierto === id ? "toolbar-ink-active" : ""}
      aria-expanded={panelAbierto === id} onClick={() => togglePanel(id)}>
      <Icon size={24} />
      <span>{label}</span>
    </button>
  );

  return (
    <>
    <aside className="toolbar" aria-label={t("herramientas")}>
      {entrada("perfil", nombreCorto, LayoutDashboard, t("perfil.titulo", { n: etiqueta("perfil", `${activeProfile.id}.nombre`, activeProfile.name) }))}
      {WIDGET_GROUPS.filter((group) => group.id !== "apps").map((group) => (
        <button key={group.id} type="button" title={etiqueta("grupo", group.id, group.label)}
          className={activeGroup?.id === group.id ? "toolbar-ink-active" : ""}
          aria-expanded={activeGroup?.id === group.id}
          onClick={() => togglePanel(`grupo:${group.id}`)}>
          <group.icon size={24} />
          <span>{etiqueta("grupo", group.id, group.label)}</span>
        </button>
      ))}
      {entrada("archivo", t("archivo"), FilePlus2, t("archivo.titulo"))}
      {entrada("web", t("web"), Link2, t("web.titulo"))}
      {entrada("apps", t("apps"), Grid2x2, t("apps.titulo"))}
      <button type="button" title={globalInkMode ? t("lienzo.salir") : t("lienzo.titulo")}
        className={globalInkMode ? "toolbar-ink-active" : ""} aria-pressed={globalInkMode} onClick={toggleGlobalInkMode}>
        <PenLine size={24} />
        <span>{t("lienzo")}</span>
      </button>
    </aside>

    {panelAbierto === "perfil" && (
      <Panel className="tool-palette" titulo={t("perfil.panel")} icono={LayoutDashboard} onClose={cerrar}>
        <section>
          <div className="profile-menu-grid">
            {CLASSROOM_PROFILES.map((profile) => (
              <button
                key={profile.id}
                type="button"
                className={profile.id === activeProfile.id ? "profile-menu-active" : ""}
                title={profile.description}
                onClick={() => onSelectProfile(profile)}
              >
                <span><profile.icono size={22} aria-hidden="true" /></span>
                <strong>{etiqueta("perfil", profile.id, profile.shortName)}</strong>
              </button>
            ))}
          </div>
        </section>

        <section>
          <div className="tool-palette-title">{t("favoritos.de", { n: nombreCorto })}</div>
          <div className="tool-palette-grid">
            {favoriteWidgets.map((tool) => (
              <button key={`${activeProfile.id}-${tool.type}`} type="button" title={etiqueta("widget", tool.type, tool.label)}
                onClick={() => { addElement(tool.type); cerrar(); }}>
                <tool.icon size={18} />
                <span>{etiqueta("widget", tool.type, tool.label)}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="tool-palette-actions">
          <button type="button" className="primary" onClick={() => { onCreateFromProfile(activeProfile); cerrar(); }}>
            {t("crear.board", { n: nombreCorto })}
          </button>
        </section>

        <section>
          <div className="tool-palette-title"><ClipboardList size={16} aria-hidden="true" /> {t("actividades")}</div>
          <div className="activity-tool-list">
            {ACTIVITY_BLUEPRINTS.map((activity) => (
              <button key={activity.id} type="button" title={activity.objective}
                onClick={() => { onCreateActivity(activity); cerrar(); }}>
                <strong>{activity.title}</strong>
                <small>{t("actividad.resumen", { m: activity.estimatedTimeMinutes, p: activity.steps.length })}</small>
              </button>
            ))}
          </div>
        </section>
      </Panel>
    )}

    {activeGroup && (
      <Panel className="tool-palette" titulo={etiqueta("grupo", activeGroup.id, activeGroup.label)} icono={activeGroup.icon} onClose={cerrar}
        ariaLabel={t("herramientas.de", { n: etiqueta("grupo", activeGroup.id, activeGroup.label) })}>
        <section>
          <div className="tool-palette-grid">
            {activeGroup.widgets.map((tool) => (
              <button key={`${tool.type}-${tool.label}`} type="button" title={etiqueta("widget", tool.type, tool.label)}
                onClick={() => { addElement(tool.type); cerrar(); }}>
                <tool.icon size={18} />
                <span>{etiqueta("widget", tool.type, tool.label)}</span>
              </button>
            ))}
          </div>
        </section>
      </Panel>
    )}

    {panelAbierto === "archivo" && (
      <Panel className="tool-palette" titulo={t("archivo")} icono={FilePlus2} onClose={cerrar}>
        <section>
          <div className="tool-palette-grid tool-palette-grid-ancha">
            <button type="button" onClick={() => { cerrar(); onImportAsset(); }}>
              <FilePlus2 size={20} />
              <span>{t("archivo.equipo")}</span>
            </button>
            <button type="button" onClick={() => setPanelAbierto("nube")}>
              <CloudUpload size={20} />
              <span>{t("archivo.nube")}</span>
            </button>
            <button type="button" onClick={() => { cerrar(); onOpenResources(); }}>
              <BookOpen size={20} />
              <span>{t("archivo.recursos")}</span>
            </button>
          </div>
          <p className="tool-palette-nota">
            {t("archivo.nota")}
          </p>
        </section>
      </Panel>
    )}

    {panelAbierto === "web" && (
      <Panel className="tool-palette" titulo={t("web")} icono={Link2} onClose={cerrar}>
        <section>
          <div className="tool-palette-grid tool-palette-grid-ancha">
            <button type="button" onClick={() => { cerrar(); void addWebEmbed(); }}>
              <Link2 size={20} />
              <span>{t("web.pagina")}</span>
            </button>
            <button type="button" onClick={() => { cerrar(); void addYouTube(); }}>
              {/* lucide-react 1.x retiró los iconos de marca (Youtube entre
                  ellos): se usa un icono genérico de reproducción. */}
              <SquarePlay size={20} />
              <span>{t("web.video")}</span>
            </button>
          </div>
        </section>
      </Panel>
    )}

    {panelAbierto === "apps" && (
      <AppsPanel
        onInsert={(appId, modo) => addElementEnVista(createHubApp(appId, modo))}
        onClose={cerrar}
        extras={[
          { id: "respirar", label: t("respirar"), icon: Wind, onClick: () => setPanelAbierto("respirar") },
          { id: "musica", label: t("musica"), icon: Music, onClick: () => setPanelAbierto("musica") }
        ]}
      />
    )}
    {panelAbierto === "respirar" && (
      <BreathPanel
        onInsert={(url, titulo) => addElementEnVista(createIframePreset(url, titulo))}
        onClose={cerrar}
      />
    )}
    {panelAbierto === "nube" && (
      <NubePanel
        onInsert={(url, titulo, modo) => addElementEnVista(createIframePreset(url, titulo, modo))}
        onClose={cerrar}
      />
    )}
    {panelAbierto === "musica" && (
      <MusicPanel
        onInsert={(url, title, mode) => upsertMusica(createIframePreset(url, title, mode))}
        onInsertNativo={(modeId, title) => upsertMusica(createMusicaPreset(modeId, title))}
        onClose={cerrar}
      />
    )}
    </>
  );
}
