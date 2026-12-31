// Sistema propio de avisos: toasts no bloqueantes, diálogo de confirmación y
// diálogo de texto. Sustituye a alert()/confirm()/prompt() nativos. Uso:
//   toast("Guardado", "success")
//   if (await confirmDialog({ message: "¿Borrar?" })) { ... }
//   const url = await promptDialog({ message: "Pega la URL" }); // null si cancela
// El prompt() nativo en una PDI táctil era una caja minúscula del navegador,
// sin el teclado en pantalla bien colocado y fuera del estilo de la app.
// <FeedbackHost/> debe montarse una vez en la raíz de cada vista.
import { useEffect, useState } from "react";
import { create } from "zustand";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

type ToastKind = "info" | "success" | "error";

type ToastAction = {
  label: string;
  onClick: () => void;
};

type ToastOptions = {
  /** null = no se autodescarta (para avisos que requieren acción del usuario). */
  duration?: number | null;
  action?: ToastAction;
};

type Toast = {
  id: number;
  kind: ToastKind;
  message: string;
  duration: number | null;
  action?: ToastAction;
};

type ConfirmRequest = {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  resolve: (accepted: boolean) => void;
};

type PromptRequest = {
  title?: string;
  message: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  resolve: (value: string | null) => void;
};

type FeedbackState = {
  toasts: Toast[];
  confirmRequest: ConfirmRequest | null;
  promptRequest: PromptRequest | null;
  openPrompt: (request: PromptRequest) => void;
  settlePrompt: (value: string | null) => void;
  pushToast: (message: string, kind: ToastKind, options?: ToastOptions) => void;
  dismissToast: (id: number) => void;
  openConfirm: (request: ConfirmRequest) => void;
  settleConfirm: (accepted: boolean) => void;
};

let toastSeq = 0;

const useFeedbackStore = create<FeedbackState>((set, get) => ({
  toasts: [],
  confirmRequest: null,
  pushToast: (message, kind, options) => {
    const id = ++toastSeq;
    const duration = options?.duration === undefined
      ? (kind === "error" ? 7000 : 4200)
      : options.duration;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, kind, message, duration, action: options?.action }]
    }));
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  openConfirm: (request) => {
    // Si ya hay un diálogo abierto, el anterior se resuelve como cancelado
    get().confirmRequest?.resolve(false);
    set({ confirmRequest: request });
  },
  settleConfirm: (accepted) => {
    get().confirmRequest?.resolve(accepted);
    set({ confirmRequest: null });
  },
  promptRequest: null,
  openPrompt: (request) => {
    get().promptRequest?.resolve(null);
    set({ promptRequest: request });
  },
  settlePrompt: (value) => {
    get().promptRequest?.resolve(value);
    set({ promptRequest: null });
  }
}));

export function toast(message: string, kind: ToastKind = "info", options?: ToastOptions) {
  useFeedbackStore.getState().pushToast(message, kind, options);
}

export function confirmDialog(options: {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    useFeedbackStore.getState().openConfirm({ ...options, resolve });
  });
}

export function promptDialog(options: {
  title?: string;
  message: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
}): Promise<string | null> {
  return new Promise((resolve) => {
    useFeedbackStore.getState().openPrompt({ ...options, resolve });
  });
}

function PromptDialog({ request, onSettle }: { request: PromptRequest; onSettle: (value: string | null) => void }) {
  const [value, setValue] = useState(request.defaultValue ?? "");
  const enviar = () => onSettle(value.trim() === "" ? null : value.trim());
  return (
    <div className="confirm-backdrop" role="presentation" onClick={() => onSettle(null)}>
      <form className="confirm-dialog" role="dialog" aria-modal="true"
        aria-label={request.title ?? request.message}
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => { event.preventDefault(); enviar(); }}>
        <h2>{request.title ?? "Escribe"}</h2>
        <p>{request.message}</p>
        <input className="prompt-input" type="text" value={value} autoFocus
          placeholder={request.placeholder} inputMode="url" autoComplete="off"
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onSettle(null); } }} />
        <div className="confirm-actions">
          <button type="button" onClick={() => onSettle(null)}>{request.cancelLabel ?? "Cancelar"}</button>
          <button type="submit" className="primary">{request.confirmLabel ?? "Aceptar"}</button>
        </div>
      </form>
    </div>
  );
}

const TOAST_ICONS: Record<ToastKind, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  error: AlertTriangle
};

function ToastItem({ item }: { item: Toast }) {
  const dismissToast = useFeedbackStore((s) => s.dismissToast);
  useEffect(() => {
    if (item.duration === null) return; // persistente: solo se cierra por acción o botón
    const timeout = window.setTimeout(() => dismissToast(item.id), item.duration);
    return () => window.clearTimeout(timeout);
  }, [item.id, item.duration, dismissToast]);

  const Icon = TOAST_ICONS[item.kind];
  return (
    <div className={`toast toast-${item.kind}`} role={item.kind === "error" ? "alert" : "status"}>
      <Icon size={17} aria-hidden="true" />
      <span>{item.message}</span>
      {item.action && (
        <button type="button" className="toast-action"
          onClick={() => { item.action?.onClick(); dismissToast(item.id); }}>
          {item.action.label}
        </button>
      )}
      <button type="button" className="toast-close" aria-label="Cerrar aviso" onClick={() => dismissToast(item.id)}>
        <X size={14} />
      </button>
    </div>
  );
}

export function FeedbackHost() {
  const toasts = useFeedbackStore((s) => s.toasts);
  const confirmRequest = useFeedbackStore((s) => s.confirmRequest);
  const settleConfirm = useFeedbackStore((s) => s.settleConfirm);
  const promptRequest = useFeedbackStore((s) => s.promptRequest);
  const settlePrompt = useFeedbackStore((s) => s.settlePrompt);

  // Escape cancela el diálogo de confirmación
  useEffect(() => {
    if (!confirmRequest) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.stopPropagation(); settleConfirm(false); }
      if (event.key === "Enter") { event.stopPropagation(); settleConfirm(true); }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [confirmRequest, settleConfirm]);

  return (
    <>
      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((item) => <ToastItem key={item.id} item={item} />)}
        </div>
      )}
      {promptRequest && <PromptDialog key={promptRequest.message} request={promptRequest} onSettle={settlePrompt} />}
      {confirmRequest && (
        <div className="confirm-backdrop" role="presentation" onClick={() => settleConfirm(false)}>
          <div className="confirm-dialog" role="alertdialog" aria-modal="true"
            aria-label={confirmRequest.title ?? "Confirmación"}
            onClick={(event) => event.stopPropagation()}>
            <h2>{confirmRequest.title ?? "¿Confirmar?"}</h2>
            <p>{confirmRequest.message}</p>
            <div className="confirm-actions">
              <button type="button" onClick={() => settleConfirm(false)} autoFocus={!confirmRequest.danger}>
                {confirmRequest.cancelLabel ?? "Cancelar"}
              </button>
              <button type="button"
                className={confirmRequest.danger ? "confirm-danger" : "primary"}
                autoFocus={confirmRequest.danger}
                onClick={() => settleConfirm(true)}>
                {confirmRequest.confirmLabel ?? "Aceptar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
