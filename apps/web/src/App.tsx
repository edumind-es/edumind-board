import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { newId } from "./lib/ids";
import { BoxSelect, Circle, Cloud, CloudOff, Copy, History, Library, LogIn, LogOut, Magnet, Maximize2, Minus, Redo2, RefreshCw, RotateCcw, Save, Send, ShieldOff, Undo2, User, Users, X, ZoomIn } from "lucide-react";
import {
  boardDocumentSchema,
  enMegas,
  MAX_LOCAL_BYTES,
  type Activity
} from "@edumind-board/shared";
import { AuthBanner } from "./components/AuthBanner";
import { FeedbackHost, confirmDialog, toast } from "./components/ui/feedback";
import { AulaView } from "./components/AulaView";
import { BoardCanvas } from "./components/BoardCanvas";
import { BoardLibrary } from "./components/BoardLibrary";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ListaElementosAccesible } from "./components/ListaElementosAccesible";
import { GlobalInkToolbar } from "./components/GlobalInkToolbar";
import { ProjectorView } from "./components/ProjectorView";
import { ShareView } from "./components/ShareView";
import { Toolbar } from "./components/Toolbar";
import { BarraFavoritos } from "./components/BarraFavoritos";
import { Autoguardado, type CloudSyncState } from "./components/Autoguardado";
import { perezoso } from "./lib/perezoso";
import { IDIOMAS, t, useIdioma, type Idioma } from "./lib/idioma";

// Paneles que no hacen falta para ver el tablero: cada uno en su chunk.
const Inspector = perezoso<object>(() => import("./components/Inspector").then((m) => ({ default: m.Inspector })));
const ResourcePicker = perezoso<ComponentProps<typeof import("./components/ResourcePicker").ResourcePicker>>(() => import("./components/ResourcePicker").then((m) => ({ default: m.ResourcePicker })));
const VersionHistory = perezoso<ComponentProps<typeof import("./components/VersionHistory").VersionHistory>>(() => import("./components/VersionHistory").then((m) => ({ default: m.VersionHistory })));
const SalaPanel = perezoso<ComponentProps<typeof import("./components/SalaPanel").SalaPanel>>(() => import("./components/SalaPanel").then((m) => ({ default: m.SalaPanel })));
const EntrarDialog = perezoso<ComponentProps<typeof import("./components/EntrarDialog").EntrarDialog>>(() => import("./components/EntrarDialog").then((m) => ({ default: m.EntrarDialog })));
const ActivityGuide = perezoso<ComponentProps<typeof import("./components/ActivityGuide").ActivityGuide>>(() => import("./components/ActivityGuide").then((m) => ({ default: m.ActivityGuide })));
import { WidgetMaximizado } from "./components/WidgetMaximizado";
import { createActivity, type ActivityBlueprint } from "./activities/catalog";
import { apiBaseUrl } from "./lib/api";
import { createShare, deleteRemoteBoard, listShares, publishBoard, revokeShare } from "./lib/api";
import { reconcileBoards } from "./lib/sync";
import { ArchivoDemasiadoGrande, guardarArchivoLocal } from "./lib/almacenLocal";
import { trackEvent, pruneOldEvents } from "./lib/analytics";
import { isTrustedOrigin, type PluginMessage } from "./lib/hubApps";
import { checkAuth, getLoginUrl, getLogoutUrl, type AuthState } from "./lib/auth";
import { applyNoche, isNocheEnabled } from "./lib/projection";
import { createEmptyBoard, createFileElement, createIframePreset } from "./lib/boardFactory";
import { BOARD_TEMPLATES, applyTemplate } from "./lib/templates";
import {
  DEFAULT_PROFILE_ID,
  DEFAULT_TEMPLATE_ID,
  getClassroomProfile,
  getClassroomProfileByTemplate,
  type ClassroomProfile
} from "./profiles/profiles";
import {
  deleteBoardLocal,
  listBoardsLocal,
  loadBoardLocal,
  loadLastBoardLocal,
  rememberLastBoard,
  saveBoardLocal,
  type BoardSummary
} from "./lib/localDb";
import { useBoardStore } from "./lib/store";
import type { BoardTemplate } from "./lib/templates";
import { TOKENS } from "./lib/tokens";

function statusText(state: string) {
  if (state === "dirty") return t("estado.pendiente");
  if (state === "publishing") return t("estado.publicando");
  if (state === "published") return t("estado.publicado");
  if (state === "error") return t("estado.error");
  return t("estado.local");
}


function cloudSyncText(state: CloudSyncState) {
  if (state === "syncing") return t("nube.sincronizando");
  if (state === "synced") return t("nube.sincronizado");
  if (state === "offline") return t("nube.local");
  if (state === "conflict") return t("nube.conflicto");
  return "";
}

function EditorApp() {
  // Selectores finos: EditorApp ya no se suscribe al tablero entero. Lo que
  // necesita pintar (título, tema, zoom) va por separado; los manejadores
  // leen el documento con useBoardStore.getState() en el momento de actuar.
  // El guardado, que sí necesita cada cambio, vive en <Autoguardado>.
  const boardId = useBoardStore((state) => state.board?.id ?? null);
  const boardTitle = useBoardStore((state) => state.board?.title ?? "");
  const boardTheme = useBoardStore((state) => state.board?.theme ?? "edumind");
  const zoomPct = useBoardStore((state) => Math.round((state.board?.viewport.zoom ?? 1) * 100));
  const saveState = useBoardStore((state) => state.saveState);
  const shareToken = useBoardStore((state) => state.shareToken);
  const selectedId = useBoardStore((state) => state.selectedId);
  const _historyIndex = useBoardStore((state) => state._historyIndex);
  const historyLength = useBoardStore((state) => state._history.length);
  // Idioma del shell: suscribirse aquí repinta toda la barra al cambiarlo.
  const idioma = useIdioma((s) => s.idioma);
  const setIdioma = useIdioma((s) => s.setIdioma);
  const setBoard = useBoardStore((state) => state.setBoard);
  const setSaveState = useBoardStore((state) => state.setSaveState);
  const setShareToken = useBoardStore((state) => state.setShareToken);
  const updateBoard = useBoardStore((state) => state.updateBoard);
  const setTheme = useBoardStore((state) => state.setTheme);
  const _addElement = useBoardStore((state) => state.addElement);
  const addElementEnVista = useBoardStore((state) => state.addElementEnVista);
  // Wrapper que trackea el widget añadido
  const addElement = useCallback((type: Parameters<typeof _addElement>[0]) => {
    _addElement(type);
    void trackEvent({ type: "widget_added", widgetType: type });
  }, [_addElement]);
  const removeSelected = useBoardStore((state) => state.removeSelected);
  const duplicateSelected = useBoardStore((state) => state.duplicateSelected);
  const copySelected = useBoardStore((state) => state.copySelected);
  const cutSelected = useBoardStore((state) => state.cutSelected);
  const pasteClipboard = useBoardStore((state) => state.pasteClipboard);
  const updateElement = useBoardStore((state) => state.updateElement);
  const undo = useBoardStore((state) => state.undo);
  const redo = useBoardStore((state) => state.redo);
  const snapEnabled = useBoardStore((state) => state.snapEnabled);
  const toggleSnap = useBoardStore((state) => state.toggleSnap);
  const marqueeMode = useBoardStore((state) => state.marqueeMode);
  const toggleMarqueeMode = useBoardStore((state) => state.toggleMarqueeMode);

  const [presentation, setPresentation] = useState(false);
  const [nocheOn, setNocheOn] = useState(isNocheEnabled);
  const [cloudSync, setCloudSync] = useState<CloudSyncState>("idle");
  // Un solo panel flotante abierto a la vez (ver PanelId en lib/store.ts).
  // La biblioteca ya no arranca abierta: lo primero que se ve es el tablero.
  const panelAbierto = useBoardStore((state) => state.panelAbierto);
  const setPanelAbierto = useBoardStore((state) => state.setPanelAbierto);
  const togglePanel = useBoardStore((state) => state.togglePanel);
  const cerrarPanel = useBoardStore((state) => state.cerrarPanel);
  const libraryOpen = panelAbierto === "biblioteca";
  const resourcePickerOpen = panelAbierto === "recursos";
  const versionsOpen = panelAbierto === "versiones";
  const salaOpen = panelAbierto === "sala";
  const [boards, setBoards] = useState<BoardSummary[]>([]);
  const [activeShares, setActiveShares] = useState<Array<{ token: string; active: boolean }>>([]);
  const [authState, setAuthState] = useState<AuthState>({ status: "checking" });
  const [entrarAbierto, setEntrarAbierto] = useState(false);
  const [salaCode, setSalaCode] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordFrames, setRecordFrames] = useState<string[]>([]);
  const [activeProfileId, setActiveProfileId] = useState(DEFAULT_PROFILE_ID);
  const [activeActivity, setActiveActivity] = useState<Activity | null>(null);
  const recordIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const captureFnRef = useRef<(() => string | null) | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const assetInputRef = useRef<HTMLInputElement | null>(null);
  const shareUrl = useMemo(
    () => (shareToken ? `${window.location.origin}/share/${shareToken}` : null),
    [shareToken]
  );
  const defaultTemplate = useMemo(
    () => BOARD_TEMPLATES.find((template) => template.id === DEFAULT_TEMPLATE_ID),
    []
  );
  const activeProfile = useMemo(
    () => getClassroomProfile(activeProfileId) ?? getClassroomProfile(DEFAULT_PROFILE_ID)!,
    [activeProfileId]
  );

  const isAuthenticated = authState.status === "authenticated";
  const authUser = authState.status === "authenticated" ? authState.user : null;

  // Comprobación de auth al montar — falla silenciosamente a modo anónimo
  useEffect(() => {
    let cancelled = false;
    checkAuth().then((nextAuthState) => {
      if (!cancelled) setAuthState(nextAuthState);
    });
    return () => { cancelled = true; };
  }, []);

  const canUndo = _historyIndex > 0;
  const canRedo = _historyIndex < historyLength - 1;

  const refreshBoardList = useCallback(async () => {
    setBoards(await listBoardsLocal());
  }, []);
  // La lista de la biblioteca solo se relee si está a la vista: antes cada
  // guardado (350 ms tras cada cambio) releía y validaba todos los tableros.
  const onGuardado = useCallback(() => {
    if (useBoardStore.getState().panelAbierto === "biblioteca") void refreshBoardList();
  }, [refreshBoardList]);

  const refreshShares = useCallback(async (boardId: string) => {
    if (!isAuthenticated) return;
    try {
      const result = await listShares(boardId);
      setActiveShares(result.shares.filter((share) => share.active));
    } catch {
      setActiveShares([]);
    }
  }, [isAuthenticated]);

  const sessionStartRef = useRef(Date.now());
  const syncClientIdRef = useRef(newId());

  useEffect(() => {
    // Analytics: inicio de sesión + limpieza de eventos viejos
    void trackEvent({ type: "session_start" });
    void pruneOldEvents();

    // Cerrar sesión al abandonar la página
    const handleUnload = () => {
      const duration = Math.round((Date.now() - sessionStartRef.current) / 1000);
      void trackEvent({ type: "session_end", sessionDuration: duration });
    };
    window.addEventListener("beforeunload", handleUnload);

    // BroadcastChannel: sincronizar el mismo board entre pestañas
    const channel = new BroadcastChannel("edumind-board-sync");
    channel.onmessage = (event: MessageEvent<{ type: string; boardId: string; sourceId?: string }>) => {
      if (event.data.sourceId === syncClientIdRef.current) return;
      if (event.data.type === "board-saved" && event.data.boardId === useBoardStore.getState().board?.id) {
        loadBoardLocal(event.data.boardId).then((updated) => {
          if (updated) useBoardStore.getState().setBoard(updated);
        });
      }
    };

    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      channel.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadLastBoardLocal().then((localBoard) => {
      const initial = localBoard ?? (defaultTemplate ? applyTemplate(defaultTemplate) : createEmptyBoard());
      setBoard(initial);
      saveBoardLocal(initial).then(refreshBoardList);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setBoard, defaultTemplate]);

  useEffect(() => {
    if (!boardId || !isAuthenticated) {
      setActiveShares([]);
      return;
    }
    void refreshShares(boardId);
  }, [boardId, isAuthenticated, refreshShares]);

  // Reconciliación local↔nube al iniciar sesión (o al recuperar la sesión).
  // Sube los tableros locales, baja los que solo están en la nube y resuelve
  // coincidencias por updatedAt. El modo local (anónimo) no dispara nada.
  useEffect(() => {
    if (!isAuthenticated) {
      setCloudSync("idle");
      return;
    }
    let cancelled = false;
    setCloudSync("syncing");
    reconcileBoards()
      .then((outcome) => {
        if (cancelled) return;
        setCloudSync(outcome.conflicts > 0 ? "conflict" : "synced");
        void refreshBoardList();
      })
      .catch(() => { if (!cancelled) setCloudSync("offline"); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);


  useEffect(() => {
    const persistCurrentBoard = () => {
      const currentBoard = useBoardStore.getState().board;
      if (currentBoard) void saveBoardLocal(currentBoard);
    };
    const persistWhenHidden = () => {
      if (document.visibilityState === "hidden") persistCurrentBoard();
    };

    document.addEventListener("visibilitychange", persistWhenHidden);
    window.addEventListener("pagehide", persistCurrentBoard);

    return () => {
      document.removeEventListener("visibilitychange", persistWhenHidden);
      window.removeEventListener("pagehide", persistCurrentBoard);
    };
  }, []);

  async function openBoard(id: string) {
    const next = await loadBoardLocal(id);
    if (!next) return;
    setBoard(next);
    setShareToken(null);
    setActiveActivity(null);
    await rememberLastBoard(id);
    if (isAuthenticated) await refreshShares(id);
    void trackEvent({ type: "board_opened" });
  }

  // ── Duplicar board desde la biblioteca ────────────────────────────────────
  async function duplicateBoard(id: string) {
    const source = await loadBoardLocal(id);
    if (!source) return;
    const copy = {
      ...source,
      id: newId(),
      title: `Copia de ${source.title}`,
      updatedAt: new Date().toISOString()
    };
    await saveBoardLocal(copy);
    setBoard(copy);
    setShareToken(null);
    setActiveActivity(null);
    await refreshBoardList();
    setPanelAbierto(null);
  }

  // ── Crear board desde plantilla ────────────────────────────────────────────
  async function createFromTemplate(template: BoardTemplate) {
    const profile = getClassroomProfileByTemplate(template.id);
    const next = { ...applyTemplate(template), theme: profile?.theme ?? "edumind" };
    if (profile) setActiveProfileId(profile.id);
    await saveBoardLocal(next);
    setBoard(next);
    setShareToken(null);
    setActiveActivity(null);
    await refreshBoardList();
    setPanelAbierto(null);
    void trackEvent({ type: "template_used", templateId: template.id });
  }

  function selectClassroomProfile(profile: ClassroomProfile) {
    setActiveProfileId(profile.id);
    setTheme(profile.theme);
  }

  async function createFromProfile(profile: ClassroomProfile) {
    const template = BOARD_TEMPLATES.find((candidate) => candidate.id === profile.templateId);
    setActiveProfileId(profile.id);
    if (!template) {
      toast("No he encontrado la plantilla asociada a este perfil.", "error");
      return;
    }
    await createFromTemplate(template);
  }

  async function createFromActivity(activityBlueprint: ActivityBlueprint) {
    const activity = createActivity(activityBlueprint, { includeBoard: true });
    const next = activity.board ?? createEmptyBoard();
    const profile = getClassroomProfile(activity.profileId);
    next.title = activity.title;
    next.theme = profile?.theme ?? next.theme;
    if (profile) setActiveProfileId(profile.id);
    await saveBoardLocal(next);
    setBoard(next);
    setShareToken(null);
    setActiveActivity(activity);
    await refreshBoardList();
    setPanelAbierto(null);
    void trackEvent({ type: "template_used", templateId: activity.boardTemplateId ?? activity.id });
  }

  // ── Sala de clase ─────────────────────────────────────────────────────────
  async function activarSala() {
    if (salaCode) {
      // Sala ya activa → toggle panel
      togglePanel("sala");
      return;
    }
    try {
      const res = await fetch(`${apiBaseUrl}/api/sala`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" }
      });
      if (!res.ok) throw new Error("No se pudo crear la sala");
      const data = (await res.json()) as { code: string };
      setSalaCode(data.code);
      setPanelAbierto("sala");
    } catch {
      toast("Para abrir una sala necesitas iniciar sesión con tu cuenta EDUmind.", "error");
    }
  }

  async function cerrarSala() {
    if (!salaCode) return;
    await fetch(`${apiBaseUrl}/api/sala/${salaCode}`, {
      method: "DELETE",
      credentials: "include"
    }).catch(() => {});
    setSalaCode(null);
    cerrarPanel("sala");
  }

  // ── Grabación de sesión ───────────────────────────────────────────────────
  const RECORD_INTERVAL_MS = 5000;

  function startRecording() {
    const first = captureFnRef.current?.() ?? null;
    setRecordFrames(first ? [first] : []);
    setRecording(true);
    void trackEvent({ type: "session_start" }); // reutilizamos session_start como evento de grabación
    recordIntervalRef.current = setInterval(() => {
      const frame = captureFnRef.current?.() ?? null;
      if (frame) setRecordFrames((prev) => [...prev, frame]);
    }, RECORD_INTERVAL_MS);
  }

  function stopAndDownloadRecording() {
    if (recordIntervalRef.current) {
      clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = null;
    }
    setRecording(false);
    setRecordFrames((frames) => {
      if (frames.length > 0) downloadSlideshow(frames, useBoardStore.getState().board?.title ?? "Board");
      return [];
    });
  }

  function downloadSlideshow(frames: string[], title: string) {
    const framesJson = JSON.stringify(frames);
    const date = new Date().toLocaleDateString("es");
    const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width">
<title>Grabación: ${title.replace(/</g, "&lt;")} · ${date}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#22302f;display:flex;flex-direction:column;height:100vh;font-family:system-ui,sans-serif;color:#fffaf0}
  .viewer{flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:12px}
  img{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px;box-shadow:0 8px 32px rgba(0,0,0,0.4)}
  .bar{height:72px;display:flex;align-items:center;justify-content:center;gap:12px;background:#1a2625;padding:0 20px;flex-shrink:0}
  button{background:#2a7a6d;border:none;color:#fff;padding:8px 18px;border-radius:6px;cursor:pointer;font-size:14px}
  button:hover{background:#3a9a8d}
  .info{font-size:13px;opacity:.7;text-align:center}
</style>
</head>
<body>
<div class="viewer"><img id="f" alt="Frame" /></div>
<div class="bar">
  <button onclick="go(-1)">◀ Anterior</button>
  <div class="info"><span id="n">1</span> / <span id="t">0</span><br><small>${title.replace(/</g, "&lt;")} · ${date}</small></div>
  <button onclick="go(1)">Siguiente</button>
  <button onclick="tp()" id="pb">Reproducir</button>
</div>
<script>
var ff=${framesJson},i=0,tm=null;
document.getElementById('t').textContent=ff.length;
function show(){document.getElementById('f').src=ff[i];document.getElementById('n').textContent=i+1;}
function go(d){i=(i+d+ff.length)%ff.length;show();}
function tp(){if(tm){clearInterval(tm);tm=null;document.getElementById('pb').textContent='Reproducir';}else{tm=setInterval(function(){go(1);},3000);document.getElementById('pb').textContent='Parar';}}
show();
</script>
</body>
</html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `grabacion-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── Board Plugin Protocol (PostMessage) ───────────────────────────────────
  // Apps EDUmind embebidas en Hub pueden controlar elementos del board

  useEffect(() => {
    function handlePluginMessage(event: MessageEvent) {
      if (!isTrustedOrigin(event.origin)) return;
      const msg = event.data as PluginMessage;
      if (!msg?.type?.startsWith("board:")) return;

      const { board: currentBoard, updateElementData: upData, updateElement: upEl, addElement: addEl } =
        useBoardStore.getState();
      if (!currentBoard) return;

      switch (msg.type) {
        case "board:semaphore": {
          currentBoard.elements
            .filter((e) => e.type === "semaphore")
            .forEach((e) => upData(e.id, { state: msg.state }));
          break;
        }
        case "board:timer:start":
        case "board:timer:stop": {
          const running = msg.type === "board:timer:start";
          currentBoard.elements
            .filter((e) => e.type === "timer")
            .forEach((e) => upData(e.id, { running }));
          break;
        }
        case "board:timer:reset": {
          currentBoard.elements
            .filter((e): e is Extract<typeof e, { type: "timer" }> => e.type === "timer")
            .forEach((e) => upData(e.id, { seconds: e.data.initialSeconds, running: false }));
          break;
        }
        case "board:note:add": {
          addEl("note");
          // El texto se actualiza en el siguiente tick cuando el elemento existe
          setTimeout(() => {
            const newEl = useBoardStore.getState().board?.elements.at(-1);
            if (newEl?.type === "note") {
              upData(newEl.id, { text: msg.text, color: msg.color ?? "#fff9c4" });
            }
          }, 50);
          break;
        }
        case "board:auth:login": {
          const sourceWindow = event.source;
          const loginUrl = getLoginUrl();
          sourceWindow?.postMessage(
            { type: "board:auth", authenticated: isAuthenticated, loginUrl, user: authUser },
            { targetOrigin: event.origin }
          );
          break;
        }
        case "board:ready": {
          const sourceWindow = event.source;
          if (!sourceWindow) break;
          const iframe = Array.from(document.querySelectorAll<HTMLIFrameElement>(".iframe-overlays iframe"))
            .find((frame) => frame.contentWindow === sourceWindow);
          if (!iframe) break;
          iframe.dataset.ready = "true";
          iframe.dataset.readyAt = new Date().toISOString();
          sourceWindow.postMessage(
            { type: "board:auth", authenticated: isAuthenticated, loginUrl: isAuthenticated ? null : getLoginUrl(), user: authUser },
            { targetOrigin: event.origin }
          );
          break;
        }
        case "board:state:request": {
          // Responder al iframe con el estado actual del board
          (event.source as WindowProxy)?.postMessage(
            { type: "board:state", board: currentBoard },
            { targetOrigin: event.origin }
          );
          break;
        }
        case "board:embed:metrics": {
          const sourceWindow = event.source;
          if (!sourceWindow) break;
          const iframe = Array.from(document.querySelectorAll<HTMLIFrameElement>(".iframe-overlays iframe"))
            .find((frame) => frame.contentWindow === sourceWindow);
          const elementId = iframe?.dataset.boardElementId;
          if (!elementId) break;
          const target = currentBoard.elements.find((element) => element.id === elementId && element.type === "hub");
          if (!target) break;

          const nextHeight = typeof msg.height === "number"
            ? Math.max(560, Math.min(1400, Math.round(msg.height)))
            : target.height;
          const nextWidth = typeof msg.width === "number"
            ? Math.max(920, Math.min(1800, Math.round(msg.width)))
            : target.width;

          if (Math.abs(nextHeight - target.height) > 24 || Math.abs(nextWidth - target.width) > 24) {
            upEl(target.id, { height: nextHeight, width: nextWidth });
          }
          break;
        }
      }
    }

    window.addEventListener("message", handlePluginMessage);
    return () => window.removeEventListener("message", handlePluginMessage);
  }, [authUser, isAuthenticated]);

  // ── Atajos de teclado ─────────────────────────────────────────────────────
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // No actuar cuando el foco está en un campo editable
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;

    const ctrl = e.ctrlKey || e.metaKey;

    if (ctrl && e.key === "z") { e.preventDefault(); undo(); return; }
    if (ctrl && (e.key === "y" || (e.shiftKey && e.key === "Z"))) { e.preventDefault(); redo(); return; }
    if (ctrl && e.key === "d") { e.preventDefault(); duplicateSelected(); return; }
    if (ctrl && e.key === "c") {
      const copied = copySelected();
      if (copied > 0) { e.preventDefault(); toast(copied === 1 ? "Elemento copiado" : `${copied} elementos copiados`, "success"); }
      return;
    }
    if (ctrl && e.key === "x") {
      const cutCount = cutSelected();
      if (cutCount > 0) { e.preventDefault(); toast(cutCount === 1 ? "Elemento cortado" : `${cutCount} elementos cortados`, "success"); }
      return;
    }
    if (ctrl && e.key === "v") {
      const pasted = pasteClipboard();
      if (pasted > 0) e.preventDefault();
      return;
    }

    if (e.key === "Delete" || e.key === "Backspace") { removeSelected(); return; }
    if (e.key === "Escape") {
      setPresentation(false);
      useBoardStore.getState().setSelectedId(null);
      useBoardStore.getState().setMaximizado(null);
      useBoardStore.getState().setEditandoTexto(null);
      setPanelAbierto(null);
      return;
    }
    if (e.key === "f" || e.key === "F") { setPresentation(true); return; }

    // Añadir widgets con tecla (solo si no hay elemento seleccionado)
    if (!selectedId) {
      if (e.key === "n") { addElement("note"); return; }
      if (e.key === "t") { addElement("text"); return; }
    }

    // Bloquear/desbloquear elemento seleccionado
    if ((e.key === "l" || e.key === "L") && selectedId) {
      const el = useBoardStore.getState().board?.elements.find((el) => el.id === selectedId);
      if (el) updateElement(el.id, { locked: !el.locked });
    }
  }, [selectedId, undo, redo, duplicateSelected, copySelected, cutSelected, pasteClipboard, removeSelected, addElement, updateElement]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  async function createBoard() {
    const next = createEmptyBoard();
    next.title = `Board ${new Date().toLocaleDateString("es")}`;
    await saveBoardLocal(next);
    setBoard(next);
    setShareToken(null);
    setActiveActivity(null);
    await refreshBoardList();
    setPanelAbierto(null);
  }

  async function deleteBoard(id: string) {
    const accepted = await confirmDialog({
      title: "Eliminar board",
      message: "¿Eliminar este board local? Esta acción no revoca enlaces ya publicados.",
      confirmLabel: "Eliminar",
      danger: true
    });
    if (!accepted) return;
    await deleteBoardLocal(id);
    // Con sesión, borra también la copia en la nube (si no, la próxima
    // reconciliación la volvería a bajar). Sin red, se reintenta al reconciliar.
    if (isAuthenticated) {
      void deleteRemoteBoard(id).catch(() => { /* offline: se resolverá luego */ });
    }
    if (boardId === id) {
      const fallback = await loadLastBoardLocal();
      const next = fallback ?? createEmptyBoard();
      await saveBoardLocal(next);
      setBoard(next);
      setShareToken(null);
      setActiveActivity(null);
    }
    await refreshBoardList();
  }

  function exportBoard() {
    const board = useBoardStore.getState().board;
    if (!board) return;
    const blob = new Blob([JSON.stringify(board, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${board.title.toLowerCase().replace(/[^a-z0-9]+/gi, "-") || "edumind-board"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importBoard(file: File) {
    try {
      const raw = await file.text();
      const parsed = boardDocumentSchema.parse(JSON.parse(raw));
      const imported = { ...parsed, updatedAt: new Date().toISOString() };
      await saveBoardLocal(imported);
      setBoard(imported);
      setShareToken(null);
      setActiveActivity(null);
      await refreshBoardList();
    } catch (error) {
      console.error(error);
      toast("No se pudo importar el board. Revisa que sea un JSON válido de EDUmind Board.", "error");
    }
  }

  async function importAsset(file: File) {
    const allowed = ["application/pdf", "image/jpeg", "image/png"];
    if (!allowed.includes(file.type)) {
      toast("Formato no soportado. Usa PDF, JPEG o PNG.", "error");
      return;
    }

    // ⛔ Un solo camino: el archivo se queda en ESTE navegador (IndexedDB) y el
    // tablero guarda `local:<id>`. EDUmind Board no guarda documentos de nadie
    // — ni subidos al servidor ni empotrados en base64 dentro del tablero, que
    // acabarían igualmente en nuestra base al publicarlo.
    if (file.size > MAX_LOCAL_BYTES) {
      toast(
        `«${file.name}» ocupa ${enMegas(file.size)} y el máximo que admite el navegador es ${enMegas(MAX_LOCAL_BYTES)}.`,
        "error"
      );
      return;
    }

    try {
      const url = await guardarArchivoLocal(newId(), file);
      useBoardStore.getState().addElementEnVista(
        createFileElement({
          url,
          name: file.name,
          mimeType: file.type as "application/pdf" | "image/jpeg" | "image/png"
        })
      );
    } catch (error) {
      console.error(error);
      toast(
        error instanceof ArchivoDemasiadoGrande
          ? `El navegador no admite archivos de más de ${enMegas(MAX_LOCAL_BYTES)}.`
          : "No se pudo guardar el archivo en este navegador. Puede que no quede espacio libre.",
        "error"
      );
    }
  }

  async function onPublish() {
    const board = useBoardStore.getState().board;
    if (!board) return;
    if (!isAuthenticated) {
      setEntrarAbierto(true);
      return;
    }
    try {
      setSaveState("publishing");
      await saveBoardLocal(board);
      await publishBoard(board);
      await refreshShares(board.id);
      setSaveState("published");
    } catch (error) {
      console.error(error);
      setSaveState("error");
    }
  }

  async function onShare() {
    const board = useBoardStore.getState().board;
    if (!board) return;
    if (!isAuthenticated) {
      setEntrarAbierto(true);
      return;
    }
    try {
      setSaveState("publishing");
      await publishBoard(board);
      const share = await createShare(board.id);
      setShareToken(share.token);
      await refreshShares(board.id);
      setSaveState("published");
    } catch (error) {
      console.error(error);
      setSaveState("error");
    }
  }

  async function onRevokeShare(token: string) {
    const accepted = await confirmDialog({
      title: "Revocar enlace",
      message: "¿Revocar este enlace compartido? Quien lo tenga dejará de ver el board.",
      confirmLabel: "Revocar",
      danger: true
    });
    if (!accepted) return;
    try {
      await revokeShare(token);
      if (shareToken === token) setShareToken(null);
      if (boardId) await refreshShares(boardId);
    } catch (error) {
      console.error(error);
      setSaveState("error");
    }
  }

  function setZoom(nextZoom: number) {
    const board = useBoardStore.getState().board;
    if (!board) return;
    updateBoard({
      viewport: { ...board.viewport, zoom: Math.min(4, Math.max(0.15, nextZoom)) }
    });
  }

  function resetView() {
    updateBoard({ viewport: { x: 0, y: 0, zoom: 1 } });
  }

  if (!boardId) {
    return (
      <main className="empty-state lm-page">
        <div className="lm-plate-top lm-plate-top--compact" aria-hidden="true">
          <i /><i /><i /><i /><i />
        </div>
        <div className="lm-wrap" style={{ paddingTop: "3rem" }}>
          <div className="lm-plate-meta">
            <span className="lm-fig">EDUmind · Board</span>
            <span>{t("cargando.meta")}</span>
          </div>
          <p className="lm-kicker" style={{ marginTop: "2rem" }}>{t("cargando.kicker")}</p>
          <h1 className="lm-display">EDUmind<br />Board</h1>
          <p className="lm-tagline">{t("cargando.tagline")}</p>
        </div>
      </main>
    );
  }

  // ⚠️ El lienzo de «Presentar» tiene que ser EL MISMO componente que el del
  // editor, no otro igual: por eso las dos ramas comparten envoltorio y el
  // <main> lleva la misma `key`. Antes cada rama montaba su BoardCanvas, y
  // entrar o salir de presentar lo destruía todo: la música (SoundCloud o la
  // de la pizarra) se cortaba y había que volver a darle a reproducir, y el
  // medidor de ruido se apagaba. Hay una prueba que vigila esto.
  if (presentation) {
    return (
      <div className={`app-shell theme-${boardTheme}`}>
        <main key="lienzo" aria-label={t("lienzo.main")}>
          <ErrorBoundary fallback={<div className="widget-error">Error en el canvas. Recarga la página.</div>}>
            <BoardCanvas readonly presentation liveControls captureRef={captureFnRef} />
          </ErrorBoundary>
        </main>
        <button className="exit-presentation" type="button" onClick={() => setPresentation(false)}>
          <X size={20} />
          {t("salir")}
        </button>
      </div>
    );
  }

  return (
    <div className={`app-shell theme-${boardTheme}`}>
      <Autoguardado isAuthenticated={isAuthenticated} clientId={syncClientIdRef.current} onGuardado={onGuardado} onCloudSync={setCloudSync} />
      {/* Identidad Sistema Lámina (nivel 1): barra de mundos EDUmind */}
      <div className="lm-plate-top lm-plate-top--compact lm-plate-fixed" aria-hidden="true">
        <i /><i /><i /><i /><i />
      </div>
      {/* «topbar-sesion»: con sesión la barra lleva tres piezas más (nube,
          usuario y versiones) y pasa a iconos antes; ver styles.css. */}
      <header className={`topbar${isAuthenticated ? " topbar-sesion" : ""}`}>
        <div className="brand">
          <h1>EDUmind Board</h1>
          <span>{statusText(saveState)}</span>
        </div>
        <button type="button" className="icon-only" title={t("biblioteca")} aria-label={t("biblioteca.abrir")}
          aria-expanded={libraryOpen} onClick={() => { togglePanel("biblioteca"); void refreshBoardList(); }}>
          <Library size={18} />
        </button>
        <input
          className="title-input"
          value={boardTitle}
          onChange={(event) => updateBoard({ title: event.target.value })}
          aria-label={t("titulo.board")}
        />
        {/* Un solo conmutador de aspecto. Antes había dos en la misma barra:
            el tema del tablero (guardado en el documento) y el modo noche de
            la pantalla (guardado en el dispositivo). Aquí «Noche» es una
            opción más; elegir cualquier otra apaga el modo noche. */}
        <select
          value={nocheOn ? "noche" : boardTheme}
          aria-label={t("aspecto")}
          title={t("aspecto.ayuda")}
          onChange={(event) => {
            const valor = event.target.value;
            if (valor === "noche") { applyNoche(true); setNocheOn(true); return; }
            if (nocheOn) { applyNoche(false); setNocheOn(false); }
            setTheme(valor as typeof boardTheme);
          }}
        >
          <option value="edumind">{t("aspecto.lamina")}</option>
          <option value="eink">{t("aspecto.eink")}</option>
          <option value="ocean">{t("aspecto.oceano")}</option>
          <option value="forest">{t("aspecto.bosque")}</option>
          <option value="noche">{t("aspecto.noche")}</option>
        </select>
        {/* Idioma del shell (se guarda en el dispositivo, no en el tablero) */}
        <select value={idioma} aria-label={t("idioma")} title={t("idioma")}
          onChange={(event) => setIdioma(event.target.value as Idioma)}>
          {IDIOMAS.map((opcion) => <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>)}
        </select>
        <div className="zoom-controls" aria-label={t("zoom")}>
          <button type="button" title={t("deshacer.titulo")} aria-label={t("deshacer")} disabled={!canUndo}
            onClick={undo} className={canUndo ? "" : "disabled"}>
            <Undo2 size={16} />
          </button>
          <button type="button" title={t("rehacer.titulo")} aria-label={t("rehacer")} disabled={!canRedo}
            onClick={redo} className={canRedo ? "" : "disabled"}>
            <Redo2 size={16} />
          </button>
          <button type="button" title={t("alejar")} aria-label={t("alejar.aria")} onClick={() => setZoom(zoomPct / 100 - 0.1)}>
            <Minus size={16} />
          </button>
          <span>{zoomPct}%</span>
          <button type="button" title={t("acercar")} aria-label={t("acercar.aria")} onClick={() => setZoom(zoomPct / 100 + 0.1)}>
            <ZoomIn size={16} />
          </button>
          <button type="button" title={t("recentrar")} aria-label={t("recentrar")} onClick={resetView}>
            <RotateCcw size={16} />
          </button>
          <button type="button" className={snapEnabled ? "snap-active" : ""}
            title={snapEnabled ? t("imantado.on") : t("imantado.off")}
            aria-label={t("imantado.aria")} aria-pressed={snapEnabled}
            onClick={toggleSnap}>
            <Magnet size={16} />
          </button>
          <button type="button" className={marqueeMode ? "snap-active" : ""}
            title={marqueeMode ? t("seleccion.on") : t("seleccion.off")}
            aria-label={t("seleccion.aria")} aria-pressed={marqueeMode}
            onClick={toggleMarqueeMode}>
            <BoxSelect size={16} />
          </button>
        </div>

        {/* Estado de sincronización con la nube (solo con sesión) */}
        {isAuthenticated && cloudSync !== "idle" && (
          <span
            className={`cloud-sync cloud-sync-${cloudSync}`}
            title={t("nube.titulo")}
            aria-live="polite"
          >
            {cloudSync === "syncing" && <RefreshCw size={13} className="cloud-sync-spin" />}
            {cloudSync === "synced" && <Cloud size={13} />}
            {cloudSync === "offline" && <CloudOff size={13} />}
            {cloudSync === "conflict" && <CloudOff size={13} />}
            <span className="cloud-sync-label">{cloudSyncText(cloudSync)}</span>
          </span>
        )}

        {/* Botón de auth: usuario logueado o enlace de login */}
        {authState.status !== "checking" && (
          isAuthenticated ? (
            <div className="auth-pill" title={authUser?.email}>
              <User size={14} />
              <span>{authUser?.username ?? authUser?.email}</span>
              <a className="auth-pill-logout" href={getLogoutUrl()} title={t("sesion.cerrar")}>
                <LogOut size={14} />
              </a>
            </div>
          ) : (
            <button type="button" className="auth-pill auth-pill-anon" onClick={() => setEntrarAbierto(true)}
              title={t("sesion.entrar.titulo")} aria-label={t("sesion.entrar")}>
              <LogIn size={14} />
              <span>{t("sesion.entrar")}</span>
            </button>
          )
        )}

        <button
          type="button"
          onClick={onPublish}
          title={isAuthenticated ? t("publicar.titulo") : t("publicar.sin")}
          aria-label={t("publicar")}
        >
          <Save size={18} />
          {/* Los rótulos van en un span para poder dejar solo el icono cuando
              la barra no cabe; el nombre accesible lo da aria-label. */}
          <span className="topbar-rotulo">{t("publicar")}</span>
        </button>
        {isAuthenticated && (
          <button
            type="button"
            className="icon-only"
            title={t("versiones")}
            aria-label={t("versiones")}
            aria-expanded={versionsOpen}
            onClick={() => togglePanel("versiones")}
          >
            <History size={17} />
          </button>
        )}
        {/* Botón de grabación de sesión */}
        <button
          type="button"
          className={`rec-btn-topbar ${recording ? "rec-btn-active" : ""}`}
          onClick={recording ? stopAndDownloadRecording : startRecording}
          title={recording ? t("grabar.detener", { n: recordFrames.length }) : t("grabar.titulo")}
          aria-label={recording ? t("grabar.detener", { n: recordFrames.length }) : t("grabar")}
        >
          <Circle size={16} fill={recording ? TOKENS.acentoProfundo : "transparent"} />
          {/* El contador de la grabación es información, no rótulo: no se oculta. */}
          {recording ? `${recordFrames.length}` : <span className="topbar-rotulo">{t("grabar")}</span>}
        </button>
        <button
          type="button"
          className={`sala-btn-topbar ${salaCode ? "sala-btn-active" : ""}`}
          onClick={activarSala}
          title={salaCode ? t("sala.activa", { n: salaCode }) : t("sala.abrir")}
          aria-label={salaCode ? t("sala.activa", { n: salaCode }) : t("sala")}
        >
          <Users size={18} />
          {/* El código de la sala tampoco se oculta: hay que poder leerlo. */}
          {salaCode ? salaCode : <span className="topbar-rotulo">{t("sala")}</span>}
        </button>
        <button type="button" title={t("pdi.titulo")} aria-label={t("pdi.aria")} onClick={() => setPresentation(true)}>
          <Maximize2 size={18} />
          <span className="topbar-rotulo">{t("pdi")}</span>
        </button>
        <button
          type="button"
          className="primary"
          onClick={onShare}
          title={isAuthenticated ? t("compartir.titulo") : t("compartir.sin")}
          aria-label={t("compartir")}
        >
          <Send size={18} />
          <span className="topbar-rotulo">{t("compartir")}</span>
        </button>
      </header>

      {/* Panel de sala activa */}
      {salaCode && salaOpen && (
        <SalaPanel
          code={salaCode}
          projectorToken={activeShares[0]?.token ?? shareToken}
          onClose={() => {
            void confirmDialog({
              title: "Cerrar sala",
              message: "¿Cerrar la sala? Los alumnos perderán la conexión.",
              confirmLabel: "Cerrar sala",
              danger: true
            }).then((accepted) => {
              if (accepted) cerrarSala();
              else cerrarPanel("sala");
            });
          }}
        />
      )}

      {libraryOpen && (
        <BoardLibrary
          boards={boards}
          activeBoardId={boardId}
          onOpen={(id) => { openBoard(id); setPanelAbierto(null); }}
          onCreate={createBoard}
          onDuplicate={duplicateBoard}
          onDelete={deleteBoard}
          onExport={exportBoard}
          onImport={() => fileInputRef.current?.click()}
          onTemplate={createFromTemplate}
          onActivity={createFromActivity}
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) importBoard(file);
          event.currentTarget.value = "";
        }}
      />
      <input
        ref={assetInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) importAsset(file);
          event.currentTarget.value = "";
        }}
      />

      <Toolbar
        activeProfile={activeProfile}
        onSelectProfile={selectClassroomProfile}
        onCreateFromProfile={createFromProfile}
        onCreateActivity={createFromActivity}
        onImportAsset={() => assetInputRef.current?.click()}
        onOpenResources={() => togglePanel("recursos")}
      />

      {resourcePickerOpen && (
        <ResourcePicker
          onClose={() => cerrarPanel("recursos")}
          onAdd={(resource) => {
            const element = createIframePreset(resource.url, resource.title);
            addElementEnVista({
              ...element,
              width: resource.kind === "pdf" ? 720 : 860,
              height: resource.kind === "pdf" ? 640 : 560
            });
            cerrarPanel("recursos");
            void trackEvent({ type: "widget_added", widgetType: "iframe" });
          }}
        />
      )}

      {versionsOpen && (
        <VersionHistory
          boardId={boardId}
          onClose={() => cerrarPanel("versiones")}
          onRestore={(restored) => {
            setBoard(restored);
            void saveBoardLocal(restored).then(refreshBoardList);
          }}
        />
      )}

      {activeActivity && (
        <ActivityGuide
          activity={activeActivity}
          onClose={() => setActiveActivity(null)}
        />
      )}

      <main key="lienzo" aria-label={t("lienzo.main")}>
        <ErrorBoundary fallback={<div className="widget-error">Error en el canvas. Recarga la página.</div>}>
          <BoardCanvas captureRef={captureFnRef} />
        </ErrorBoundary>
        <ListaElementosAccesible />
      </main>

      {/* Solo con selección: sin ella era una columna de 300 px vacía que
          le quitaba el 16 % de la pantalla al tablero. */}
      {selectedId && <Inspector />}
      <GlobalInkToolbar />
      <BarraFavoritos profile={activeProfile} />
      <WidgetMaximizado />

      {/* Banner de modo anónimo — solo cuando no está logueado */}
      {authState.status === "anonymous" && <AuthBanner onEntrar={() => setEntrarAbierto(true)} />}
      {entrarAbierto && (
        <EntrarDialog
          onClose={() => setEntrarAbierto(false)}
          onEntrado={() => {
            setEntrarAbierto(false);
            void checkAuth().then(setAuthState);
          }}
        />
      )}

      {shareUrl && (
        <div className="share-toast">
          <span>{shareUrl}</span>
          <button type="button" onClick={() => navigator.clipboard.writeText(shareUrl)}>
            <Copy size={18} />
            Copiar
          </button>
        </div>
      )}

      {activeShares.length > 0 && (
        <div className="share-list">
          {activeShares.slice(0, 3).map((share) => (
            <div key={share.token}>
              <span>{`${window.location.origin}/share/${share.token}`}</span>
              <button type="button" title="Revocar enlace" onClick={() => onRevokeShare(share.token)}>
                <ShieldOff size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function App() {
  const path = window.location.pathname;

  const view = (() => {
    const proyectorMatch = path.match(/^\/proyector\/([^/]+)$/);
    if (proyectorMatch) return <ProjectorView token={proyectorMatch[1]} />;

    const aulaMatch = path.match(/^\/aula\/([^/]+)$/);
    if (aulaMatch) return <AulaView code={aulaMatch[1]} />;

    const shareMatch = path.match(/^\/share\/([^/]+)$/);
    if (shareMatch) return <ShareView token={shareMatch[1]} />;

    return <EditorApp />;
  })();

  return (
    <>
      {view}
      <FeedbackHost />
    </>
  );
}
