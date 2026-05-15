import { useLayoutEffect, useRef, useState } from "react";

export function useTabScroller(itemCount: number) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = () => {
    const el = containerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollLeft = container.scrollWidth;
    updateScrollState();
  // itemCount is the only trigger; updateScrollState reads from the ref directly
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemCount]);

  const scrollTabs = (direction: "left" | "right") => {
    const container = containerRef.current;
    if (!container) return;
    const tab = container.querySelector("button");
    if (!tab) return;
    const step = tab.getBoundingClientRect().width + 4;
    container.scrollBy({ left: direction === "left" ? -step : step, behavior: "smooth" });
  };

  return { containerRef, canScrollLeft, canScrollRight, updateScrollState, scrollTabs };
}
