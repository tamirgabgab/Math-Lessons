import { useEffect, useState } from "react";
import { Modal } from "./Modal";

/** Replacements for window.confirm / prompt / alert, in the app's own style and theme. */

interface ConfirmOptions {
  title: string;
  message?: string;
  /** Verb on the button, e.g. "מחק את השיעור". */
  action: string;
  danger?: boolean;
}
interface PromptOptions {
  title: string;
  label: string;
  initial?: string;
  action: string;
}
type Request =
  | { kind: "confirm"; options: ConfirmOptions; resolve: (v: boolean) => void }
  | { kind: "prompt"; options: PromptOptions; resolve: (v: string | null) => void };

let show: ((r: Request) => void) | null = null;
interface ToastAction {
  label: string;
  run: () => void;
}
let pushToast: ((text: string, kind: "info" | "error", actions: ToastAction[]) => void) | null = null;

export const askConfirm = (options: ConfirmOptions) =>
  new Promise<boolean>((resolve) => (show ? show({ kind: "confirm", options, resolve }) : resolve(false)));

export const askText = (options: PromptOptions) =>
  new Promise<string | null>((resolve) => (show ? show({ kind: "prompt", options, resolve }) : resolve(null)));

export const toast = (text: string, kind: "info" | "error" = "info", ...actions: ToastAction[]) => pushToast?.(text, kind, actions);

export function DialogHost() {
  const [request, setRequest] = useState<Request | null>(null);
  const [value, setValue] = useState("");
  const [toasts, setToasts] = useState<{ id: number; text: string; kind: "info" | "error"; actions: ToastAction[] }[]>([]);

  useEffect(() => {
    show = (r) => {
      if (r.kind === "prompt") setValue(r.options.initial ?? "");
      setRequest(r);
    };
    pushToast = (text, kind, actions) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, text, kind, actions }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" || actions.length ? 8000 : 4500);
    };
    return () => {
      show = null;
      pushToast = null;
    };
  }, []);

  const finish = (result: boolean) => {
    if (!request) return;
    if (request.kind === "confirm") request.resolve(result);
    else request.resolve(result ? value : null);
    setRequest(null);
  };

  return (
    <>
      {request && (
        <Modal title={request.options.title} onClose={() => finish(false)} className="small-dialog">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              finish(true);
            }}
          >
            {request.kind === "confirm" && request.options.message && <p>{request.options.message}</p>}
            {request.kind === "prompt" && (
              <label className="field">
                {request.options.label}
                <input data-autofocus value={value} onChange={(e) => setValue(e.target.value)} onFocus={(e) => e.target.select()} />
              </label>
            )}
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => finish(false)}>ביטול</button>
              <button type="submit" className={`btn ${request.kind === "confirm" && request.options.danger ? "danger" : "primary"}`} data-autofocus={request.kind === "confirm" || undefined}>
                {request.options.action}
              </button>
            </div>
          </form>
        </Modal>
      )}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            {t.text}
            {t.actions.map((action) => (
              <button
                key={action.label}
                onClick={() => {
                  action.run();
                  setToasts((list) => list.filter((x) => x.id !== t.id));
                }}
              >
                {action.label}
              </button>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
