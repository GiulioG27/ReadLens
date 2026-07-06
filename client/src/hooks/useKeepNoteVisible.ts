import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

const BOTTOM_MARGIN = 16;
const TOP_MARGIN = 16;
const TOP_BOUNDARY_GAP = 8;

// True natural content height of a flex container whose own box may
// currently be clamped smaller than its content wants — see the comment on
// `scrollableRef` below for why this can't just be `el.scrollHeight`.
function measureIntrinsicHeight(el: HTMLElement): number {
  const children = el.children;
  if (children.length === 0) return el.scrollHeight;
  const gap = parseFloat(getComputedStyle(el).rowGap) || 0;
  let total = gap * (children.length - 1);
  for (const child of children) {
    total += child.getBoundingClientRect().height;
  }
  return total;
}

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
// this feedback loop: its own intrinsic content size is always the true
// natural size regardless of whether it's currently clamped, so swapping its
// current (possibly clamped) contribution for that true size gives a stable
// total. That intrinsic size can't be read via scrollHeight, though —
// scrollHeight is defined to never report less than clientHeight, so once
// the container's current (possibly still-clamped-from-before) allocated
// space is larger than what its content now actually needs (e.g. an
// expanded interaction gets collapsed again), scrollHeight silently snaps up
// to match clientHeight instead of reporting the smaller true size. Summing
// the container's own children instead sidesteps this: they're flex items
// with flex-shrink disabled, so each one's own rendered size always reflects
// its true natural height regardless of the container's current allocation.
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
  // Forces a recompute when changed, independent of ResizeObserver: once
  // clamped, contentRef/scrollableRef's own border boxes are pinned by the
  // clamp itself and stop resizing when content *shrinks* inside them (e.g.
  // collapsing an expanded interaction), so nothing would otherwise tell
  // ResizeObserver to fire.
  recomputeSignal?: unknown,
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
        ? content.offsetHeight - scrollable.clientHeight + measureIntrinsicHeight(scrollable)
        : content.scrollHeight;
      const availableBelow = window.innerHeight - BOTTOM_MARGIN;
      const topBoundaryEdge = topBoundaryRef?.current?.getBoundingClientRect().bottom;
      const topLimit =
        topBoundaryEdge !== undefined ? topBoundaryEdge + TOP_BOUNDARY_GAP : TOP_MARGIN;

      let nextShift = 0;
      let nextMaxHeight: number | undefined;

      if (clampedRef.current) {
        const stickyHeight = Math.max(availableBelow - topLimit, minHeight);
        const maxShift = Math.max(naturalTop - topLimit, 0);

        if (naturalHeight > stickyHeight) {
          // Genuinely too tall for the viewport on its own: pinned directly
          // under the top boundary with a fixed height, same as before —
          // but the shift that pins it there is capped at stickyHeight minus
          // anchorHeight, instead of growing without bound as naturalTop
          // keeps increasing (scrolling further down the page). Once capped,
          // renderedTop = naturalTop - (stickyHeight - anchorHeight), so
          // renderedBottom (= renderedTop + stickyHeight) reduces to exactly
          // naturalTop + anchorHeight — the note's bottom edge becomes
          // "locked" to the bottom of the selection's own first line (same
          // anchor-tracking target the short-note case below uses) and rides
          // down past the viewport with it, continuously, instead of jumping
          // the instant a hard cutoff is crossed. At the cap boundary itself
          // the two formulas agree exactly (naturalTop - topLimit ==
          // stickyHeight - anchorHeight), so there's no discontinuity there —
          // and the same is true at the floor end (shift hits 0 exactly when
          // naturalTop reaches topLimit), so the note fades out the same way
          // scrolling past the top as it does scrolling past the bottom.
          const anchorTrackingCap = Math.max(stickyHeight - anchorHeight, 0);
          nextShift = Math.min(maxShift, anchorTrackingCap);
          // Once naturalTop drops below topLimit, nextShift is floored at 0
          // above and stops following it — renderedTop (naturalTop -
          // nextShift) keeps decreasing on its own from there, but nothing
          // previously made the *height* shrink to match, so a full-height
          // box kept trailing along above the viewport, its lower chunk
          // still poking into view at the top long after the anchor itself
          // had scrolled out of sight. Subtracting how far past topLimit the
          // anchor now is makes the rendered bottom keep sliding away with
          // it instead of freezing.
          const overTop = Math.max(topLimit - naturalTop, 0);
          nextMaxHeight = Math.max(stickyHeight - overTop, 0);
        } else {
          // Comfortably fits on its own — e.g. an expanded interaction was
          // collapsed back down, or this note only ever needed clamping
          // because of a transient position/size combination. Shift only as
          // much as its own (possibly much smaller) bottom edge actually
          // needs to come back on-screen, using the same anchor-tracking
          // cap as a never-clamped short note (below), instead of
          // unconditionally nudging up by a full viewport's worth of space
          // (stickyHeight) — which would strand a short note far above a
          // selection that's actually sitting comfortably lower on the page.
          const neededShift = Math.max(naturalTop + naturalHeight - availableBelow, 0);
          const anchorTrackingCap = Math.max(naturalHeight - anchorHeight, 0);
          const achievableShift = Math.min(anchorTrackingCap, maxShift);

          if (achievableShift >= neededShift) {
            nextShift = neededShift;
            nextMaxHeight = naturalHeight;
          } else if (maxShift < anchorTrackingCap) {
            // Top-boundary-bound: can't shift further without crossing the
            // header. Pin there and clamp height (+ internal-scroll floor)
            // for readability, same as the too-tall case.
            nextShift = maxShift;
            const shiftedTop = naturalTop - nextShift;
            nextMaxHeight = Math.min(naturalHeight, Math.max(availableBelow - shiftedTop, minHeight));
          } else {
            // Anchor-tracking-bound: the selection itself is sliding toward
            // or off the bottom edge. Freeze the shift at anchorTrackingCap
            // instead of letting availableBelow - shiftedTop drag the height
            // down to the minHeight floor — that floor is for staying
            // readable while pinned, not for this "disappearing along with
            // the selection" case. Rendering at the full naturalHeight keeps
            // renderedBottom locked to naturalTop + anchorHeight (the
            // selection's own first-line bottom) as naturalTop keeps
            // growing, and lets the box get clipped by the viewport edge
            // naturally as it slides off, in sync with the selection —
            // instead of freezing fully visible at a fixed minimum size.
            nextShift = achievableShift;
            nextMaxHeight = naturalHeight;
          }
        }
      } else if (naturalTop + naturalHeight > availableBelow) {
        const maxShift = Math.max(naturalTop - topLimit, 0);
        const neededShift = naturalTop + naturalHeight - availableBelow;

        if (naturalHeight > availableBelow - topLimit) {
          // Note is taller than the viewport — apply max upward shift and clamp
          // its rendered height so it doesn't overflow off the top either.
          nextShift = maxShift;
          const shiftedTop = naturalTop - nextShift;
          nextMaxHeight = Math.min(naturalHeight, Math.max(availableBelow - shiftedTop, minHeight));
          clampedRef.current = true;
        } else {
          // Note's natural height alone would fit in the viewport — nudge it
          // up, but cap the shift so that rendered-bottom = naturalTop +
          // anchorHeight once that position crosses the fold. anchorHeight is
          // the first-line height of the selection, so the note's bottom
          // tracks the selection's first line bottom and slides off-screen
          // with it.
          const anchorTrackingCap = naturalHeight - anchorHeight;
          const achievableShift = Math.min(anchorTrackingCap, maxShift);

          if (achievableShift >= neededShift) {
            nextShift = neededShift;
          } else if (maxShift < anchorTrackingCap) {
            // Top-boundary-bound: the shift we're allowed falls short of
            // what's needed because the top boundary itself is the limit —
            // content grew (e.g. expanding a saved interaction) while the
            // note was already near the header. Fall back to the same
            // treatment as the too-tall case above — nudge as far as
            // allowed, then clamp the rendered height so the remainder
            // scrolls internally instead of silently overflowing past the
            // viewport bottom.
            nextShift = achievableShift;
            const shiftedTop = naturalTop - nextShift;
            nextMaxHeight = Math.min(naturalHeight, Math.max(availableBelow - shiftedTop, minHeight));
            clampedRef.current = true;
          } else {
            // Anchor-tracking-bound: the selection itself is sliding toward
            // or off the bottom edge, not the note being too tall. Freeze
            // the shift at anchorTrackingCap and leave the height at its
            // full natural size (no minHeight floor) so renderedBottom stays
            // locked to naturalTop + anchorHeight and the box gets clipped
            // by the viewport naturally as it slides off, in sync with the
            // selection, instead of freezing fully visible. Deliberately
            // does not set clampedRef — there's no internal-scroll state to
            // protect here, since the box isn't actually being clamped for
            // readability.
            nextShift = achievableShift;
          }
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
  }, [
    wrapperRef,
    contentRef,
    scrollableRef,
    minHeight,
    topBoundaryRef,
    anchorHeight,
    disabled,
    recomputeSignal,
  ]);

  return { shiftY, maxHeight };
}
