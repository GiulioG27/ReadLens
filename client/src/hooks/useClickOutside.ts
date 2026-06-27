import { useEffect } from "react";

export function useClickOutside(
  ref: React.RefObject<HTMLElement | null>,
  handler: () => void,
  options?: { enabled?: boolean },
) {
  const { enabled = true } = options ?? {};
  useEffect(() => {
    if (!enabled) return;
    const onMouseDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("[data-language-switch]")) return;
      if ((e.target as HTMLElement).closest("[data-selection-toast]")) return;
      // Dev-only panel-mode toggle in the header is outside the panel ref by
      // design — switching modes must not also close the panel being compared.
      if ((e.target as HTMLElement).closest("[data-panel-mode-toggle]")) return;
      // react-joyride renders its tooltip/buttons in a portal attached to document.body,
      // outside any ref this hook could match — without this, clicking "Avanti"/"Indietro"
      // registers as an outside click and closes whatever panel the tour is pointing at.
      if ((e.target as HTMLElement).closest("#react-joyride-portal")) return;
      if (!ref.current?.contains(e.target as Node)) handler();
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [ref, handler, enabled]);
}
