import { useEffect } from "react";
import type { RefObject } from "react";

// How many px of the panel must be visible before we consider it "in view".
const VISIBLE = 200;

export function usePanelScroll(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    // Panel top is high enough that VISIBLE px of it already fit in the viewport.
    if (r.top <= vh - VISIBLE) return;
    // Scroll just enough so that VISIBLE px of the panel are visible from the bottom.
    window.scrollBy({ top: r.top - (vh - VISIBLE), behavior: "smooth" });
  }, []);
}
