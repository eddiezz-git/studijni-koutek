import { useRegisterSW } from "virtual:pwa-register/react";
import { useLocation } from "react-router-dom";

/**
 * A new version is never activated in the middle of a quiz: the prompt only
 * shows outside quiz screens and waits for a tap.
 */
export function UpdatePrompt() {
  const location = useLocation();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });
  if (!needRefresh || location.pathname.includes("/kviz/")) return null;
  return (
    <div className="update-bar" role="status">
      <span>Je k dispozici nová verze.</span>
      <button className="btn small" onClick={() => updateServiceWorker(true)}>
        Obnovit
      </button>
    </div>
  );
}
