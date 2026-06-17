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
      if (!ref.current?.contains(e.target as Node)) handler();
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [ref, handler, enabled]);
}
