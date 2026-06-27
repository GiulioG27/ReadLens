import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

const BOTTOM_MARGIN = 16;
const TOP_MARGIN = 16;
const TOP_BOUNDARY_GAP = 8;

// Keeps a panel anchored next to a highlighted word (its natural position)
// fully visible without ever scrolling the page. If the panel's natural
// height would push it past the bottom of the viewport, it's nudged upward
// with a transform — that's outside layout, so it can't trigger a scroll —
// just enough to bring it fully on-screen. Only when the panel is taller
// than the viewport itself does nudging stop being enough; in that case it
// falls back to an internal-scroll height cap instead.
//
// `contentRef` must point at the element whose natural (unclamped) height
// should be measured — typically the same element `maxHeight` gets applied
// to — since its `scrollHeight` keeps reporting the true content height
// even while clipped by an earlier `maxHeight`/`overflow-hidden`... with one
// exception: if a DESCENDANT of contentRef is itself a scroll container
// (e.g. an internally-scrolling interactions list that only becomes height-
// bound once contentRef's own clamp kicks in), that descendant's overflow
// stops counting toward contentRef.scrollHeight the moment it's clamped.
// That makes contentRef.scrollHeight shrink as a *side effect* of applying
// our own clamp, which then looks like "oh, it fits now" on the very next
// recompute, removing the clamp — which makes scrollHeight grow back,
// reapplying it, forever. Passing that descendant as `scrollableRef` avoids
// this feedback loop: its own scrollHeight is always the true natural size
// regardless of whether it's currently clamped, so swapping its current
// (possibly clamped) contribution for that true size gives a stable total.
//
// `topBoundaryRef`, if given, points at a fixed/sticky page element (e.g. a
// top header bar) that can visually sit above the note despite both being
// nudged toward the top of the viewport — TOP_MARGIN alone only keeps the
// note within the viewport, not below page chrome layered on top of it. Its
// rendered bottom edge (read via getBoundingClientRect, which reflects fixed
// elements' true viewport position regardless of scroll) becomes the upper
// bound the note can be shifted toward, instead of the viewport's top edge.
export function useKeepNoteVisible(
  wrapperRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  scrollableRef: RefObject<HTMLElement | null> | null,
  minHeight = 0,
  topBoundaryRef?: RefObject<HTMLElement | null> | null,
  anchorHeight = 0,
  disabled = false,
) {
  const [shiftY, setShiftY] = useState(0);
  const [maxHeight, setMaxHeight] = useState<number>();

  // Sticky for the note's lifetime: once the note has needed an internal-
  // scroll clamp, it keeps needing one even if the page is scrolled such
  // that naturalTop — the note's unshifted distance from the viewport top —
  // shrinks back down to where, taken in isolation, it would look like it
  // fits again. Without this, scrolling would un-clamp and re-clamp the note
  // every time that boundary is crossed, growing it to full height and
  // collapsing the interactions list's internal scroll right in the middle
  // of reading it.
  const clampedRef = useRef(false);

  useLayoutEffect(() => {
    let frame: number | null = null;

    function recompute() {
      if (disabled) {
        setShiftY(0);
        setMaxHeight(undefined);
        return;
      }
      const wrapper = wrapperRef.current;
      const content = contentRef.current;
      const offsetParent = wrapper?.offsetParent as HTMLElement | null;
      if (!wrapper || !content || !offsetParent) return;

      // offsetTop/getBoundingClientRect on offsetParent are both unaffected by
      // the translateY transform applied below, so this always recovers the
      // true natural (unshifted) position — unlike reading the transformed
      // wrapper's own rect, which would require tracking the previously
      // applied shift and re-adding it, and could drift out of sync with
      // what's actually been painted if a recompute fires before React
      // commits the prior shift (more likely the more interactions there
      // are, since each one's layout changes can retrigger this).
      const naturalTop = offsetParent.getBoundingClientRect().top + wrapper.offsetTop;
      const scrollable = scrollableRef?.current;
      const naturalHeight = scrollable
        ? content.offsetHeight - scrollable.clientHeight + scrollable.scrollHeight
        : content.scrollHeight;
      const availableBelow = window.innerHeight - BOTTOM_MARGIN;
      const topBoundaryEdge = topBoundaryRef?.current?.getBoundingClientRect().bottom;
      const topLimit =
        topBoundaryEdge !== undefined ? topBoundaryEdge + TOP_BOUNDARY_GAP : TOP_MARGIN;

      let nextShift = 0;
      let nextMaxHeight: number | undefined;

      if (clampedRef.current) {
        // Pinned directly under the top boundary with a fixed height, same
        // as before — but the shift that pins it there is capped at that
        // same height (stickyHeight), instead of growing without bound as
        // naturalTop keeps increasing (scrolling further up). Once capped,
        // renderedTop = naturalTop - stickyHeight, so renderedBottom
        // (= renderedTop + stickyHeight) reduces to exactly naturalTop —
        // the note's bottom edge becomes "locked" to the anchor's own
        // position and rides down past the viewport with it, continuously,
        // instead of jumping the instant a hard cutoff is crossed. At the
        // cap boundary itself the two formulas agree exactly (naturalTop -
        // topLimit == stickyHeight), so there's no discontinuity there —
        // and the same is true at the floor end (shift hits 0 exactly when
        // naturalTop reaches topLimit), so the note fades out the same way
        // scrolling past the top as it does scrolling past the bottom.
        const stickyHeight = Math.max(availableBelow - topLimit, minHeight);
        nextShift = Math.min(Math.max(naturalTop - topLimit, 0), stickyHeight);
        nextMaxHeight = stickyHeight;
      } else if (naturalTop + naturalHeight > availableBelow) {
        const maxShift = Math.max(naturalTop - topLimit, 0);
        const neededShift = naturalTop + naturalHeight - availableBelow;

        if (naturalHeight > availableBelow - topLimit) {
          // Note is taller than the viewport — apply max upward shift and clamp
          // its rendered height so it doesn't overflow off the top either.
          nextShift = maxShift;
          const shiftedTop = naturalTop - nextShift;
          nextMaxHeight = Math.max(availableBelow - shiftedTop, minHeight);
          clampedRef.current = true;
        } else {
          // Note fits in the viewport — nudge it up, but cap the shift so
          // that rendered-bottom = naturalTop + anchorHeight once that
          // position crosses the fold. anchorHeight is the first-line height
          // of the selection, so the note's bottom tracks the selection's
          // first line bottom and slides off-screen with it.
          const anchorTrackingCap = naturalHeight - anchorHeight;
          nextShift = Math.min(neededShift, Math.min(anchorTrackingCap, maxShift));
        }
      }

      setShiftY(nextShift);
      setMaxHeight(nextMaxHeight);
    }

    function onChange() {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        recompute();
      });
    }

    recompute();

    if (disabled) {
      return () => {
        if (frame !== null) cancelAnimationFrame(frame);
      };
    }

    const content = contentRef.current;
    const scrollable = scrollableRef?.current;
    const resizeObserver = content || scrollable ? new ResizeObserver(onChange) : null;
    if (content) resizeObserver?.observe(content);
    // Watched separately: once clamped, contentRef's own border-box size stays
    // pinned at the clamp value, so it stops resizing on its own — but the
    // scrollable section's size can still change underneath it (an item added
    // or removed from the list), which should still trigger a recompute.
    if (scrollable) resizeObserver?.observe(scrollable);

    window.addEventListener("scroll", onChange, { passive: true });
    window.addEventListener("resize", onChange);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("scroll", onChange);
      window.removeEventListener("resize", onChange);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [wrapperRef, contentRef, scrollableRef, minHeight, topBoundaryRef, anchorHeight, disabled]);

  return { shiftY, maxHeight };
}
