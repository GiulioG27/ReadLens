import { useCallback, useMemo, useRef, useState, useEffect } from "react";
import type { ReactNode, RefObject } from "react";
import { Settings } from "lucide-react";
import { Joyride } from "react-joyride";
import { useTextSelection } from "../hooks/useTextSelection";
import { useAnnotations } from "../hooks/useAnnotations";
import { useReaderState, type ActiveAnnotation } from "../hooks/useReaderState";
import { useKeepNoteVisible } from "../hooks/useKeepNoteVisible";
import { useGuidedTour } from "../hooks/useGuidedTour";
import SelectionPopover from "./SelectionPopover";
import InlinePanel from "./LevelTwoPanel/InlinePanel";
import AnnotationNote, { MIN_NOTE_HEIGHT } from "./AnnotationNote";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AnnotationData, TextDocument } from "../types";
import type { LogEvent } from "../hooks/useAnalytics";
export type { TextDocument };

// A note-opening click is deferred by this long so a double-click selecting a word
// inside the highlight (whose first click is otherwise indistinguishable from a plain
// click) has time to cancel it — see the annotation span's onClick below.
const ANNOTATION_NOTE_OPEN_DELAY_MS = 150;
// Shared across renderAnnotatedText's ~9 call sites, which are all plain render helper
// functions (not components) invoked from the single Reader instance this app ever
// mounts — module-level is simpler than threading a ref through every helper signature.
let pendingAnnotationOpenTimer: ReturnType<typeof setTimeout> | null = null;

// `text` is a darkened shade of the same hue, picked to clear WCAG AA
// (>=4.5:1 contrast on white) for use as a font color — the pastel `bg`/
// `active` shades are only legible as backgrounds, not as text.
const ANNOTATION_COLORS = [
  {
    label: "Giallo",
    bg: "#fef9c3",
    active: "#fef08a",
    multiBg: "#fde047",
    multiActive: "#facc15",
    text: "#a16207",
  },
  {
    label: "Verde",
    bg: "#dcfce7",
    active: "#bbf7d0",
    multiBg: "#86efac",
    multiActive: "#4ade80",
    text: "#15803d",
  },
  {
    label: "Azzurro",
    bg: "#e0f2fe",
    active: "#bae6fd",
    multiBg: "#7dd3fc",
    multiActive: "#38bdf8",
    text: "#0369a1",
  },
  {
    label: "Rosa",
    bg: "#fce7f3",
    active: "#fbcfe8",
    multiBg: "#f9a8d4",
    multiActive: "#f472b6",
    text: "#be185d",
  },
  {
    label: "Viola",
    bg: "#f3e8ff",
    active: "#e9d5ff",
    multiBg: "#d8b4fe",
    multiActive: "#c084fc",
    text: "#7e22ce",
  },
];

const PARA_CLASS =
  "font-serif text-[1.125rem] leading-[1.65] text-gray-800 text-justify";

const PARA_SEPARATOR = "\n\n";

function buildParaData(content: string): { content: string; start: number }[] {
  const rawParagraphs = content.split(PARA_SEPARATOR);
  const data: { content: string; start: number }[] = [];
  let cursor = 0;
  for (const para of rawParagraphs) {
    if (para) data.push({ content: para, start: cursor });
    cursor += para.length + PARA_SEPARATOR.length;
  }
  return data;
}

function renderAnnotatedText(
  content: string,
  contentAbsoluteStart: number,
  annotations: AnnotationData[],
  onClick: (anns: AnnotationData[], rect: DOMRect) => void,
  hoveredAnnotationId: string | null,
  onHoverChange: (id: string | null) => void,
  excludeIds?: string[],
): ReactNode {
  const contentEnd = contentAbsoluteStart + content.length;
  const excludeSet = excludeIds ? new Set(excludeIds) : null;
  const relevant = annotations.filter(
    (a) =>
      !excludeSet?.has(a.id) &&
      a.startOffset < contentEnd &&
      a.endOffset > contentAbsoluteStart,
  );
  if (relevant.length === 0) return content;

  // Sweep over the union of all annotation boundaries so overlapping ranges render as
  // non-overlapping segments, each tagged with every annotation that covers it.
  const boundaries = [
    ...new Set([
      0,
      content.length,
      ...relevant.flatMap((a) => [
        Math.max(0, a.startOffset - contentAbsoluteStart),
        Math.min(content.length, a.endOffset - contentAbsoluteStart),
      ]),
    ]),
  ].sort((x, y) => x - y);

  const nodes: ReactNode[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const segStart = boundaries[i];
    const segEnd = boundaries[i + 1];
    if (segStart >= segEnd) continue;
    const covering = relevant
      .filter((a) => {
        const localStart = Math.max(0, a.startOffset - contentAbsoluteStart);
        const localEnd = Math.min(
          content.length,
          a.endOffset - contentAbsoluteStart,
        );
        return localStart <= segStart && localEnd >= segEnd;
      })
      .sort((a, b) => a.startOffset - b.startOffset);
    const text = content.slice(segStart, segEnd);
    if (covering.length === 0) {
      nodes.push(text);
      continue;
    }
    const isMulti = covering.length > 1;
    const isHovered = covering.some((a) => a.id === hoveredAnnotationId);
    nodes.push(
      <span
        key={`${covering.map((a) => a.id).join("-")}-${segStart}`}
        data-annotation-id={covering.map((a) => a.id).join(" ")}
        role="button"
        tabIndex={0}
        aria-label={
          isMulti
            ? `Annotazioni salvate (${covering.length}). Premi Invio per aprire.`
            : "Annotazione salvata. Premi Invio per aprire."
        }
        // Underline is the affordance that survives color: it's the cue that a
        // highlighted span is interactive even for users who can't distinguish the
        // background tint (low contrast, color-blindness) from the page background.
        // It bolds in lockstep with the background on hover so both cues escalate together.
        className={`cursor-pointer underline decoration-dotted underline-offset-[3px] rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-1 [-webkit-box-decoration-break:clone] [box-decoration-break:clone] ${isHovered ? "decoration-[3px] decoration-gray-700/80" : "decoration-2 decoration-gray-500/60"}`}
        style={{
          backgroundColor: isHovered
            ? isMulti
              ? "var(--ann-multi-active)"
              : "var(--ann-active)"
            : isMulti
              ? "var(--ann-bg-multi)"
              : "var(--ann-bg)",
        }}
        onMouseEnter={() => onHoverChange(covering[0].id)}
        onMouseLeave={() => onHoverChange(null)}
        onFocus={() => onHoverChange(covering[0].id)}
        onBlur={() => onHoverChange(null)}
        onClick={(e) => {
          if (e.detail > 1) {
            // Second+ click of a double/triple-click selecting a word here — cancel
            // any pending single-click note-open queued by the first click below.
            // Its resulting selection is already handled by useTextSelection's
            // mouseup listener, which always runs before this click.
            if (pendingAnnotationOpenTimer) {
              clearTimeout(pendingAnnotationOpenTimer);
              pendingAnnotationOpenTimer = null;
            }
            return;
          }
          // mouseup (which sets a fresh text selection) always fires before this click.
          // If the click is landing here because the user just dragged a word inside
          // the highlight, the selection is still non-collapsed at this point — let
          // that selection stand instead of clobbering it by opening the note.
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed) return;
          // The clicked span is about to be replaced by the "active" highlight markup,
          // which has no onMouseLeave handler, so the hover state would otherwise be
          // stuck on until a later, unrelated hover+leave cycle clears it.
          onHoverChange(null);
          const rect = e.currentTarget.getBoundingClientRect();
          // Defer opening the note: this click might be the first half of a
          // double-click selecting a word in this span. The branch above cancels
          // this timer if a second click follows before it fires.
          pendingAnnotationOpenTimer = setTimeout(() => {
            pendingAnnotationOpenTimer = null;
            const liveSel = window.getSelection();
            if (liveSel && !liveSel.isCollapsed) return;
            onClick(covering, rect);
          }, ANNOTATION_NOTE_OPEN_DELAY_MS);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          onHoverChange(null);
          onClick(covering, e.currentTarget.getBoundingClientRect());
        }}
      >
        {text}
      </span>,
    );
  }
  return nodes;
}

// Renders a single paragraph that is (at least partially) covered by a highlighted range
// (an open annotation note, or a multi-paragraph selection being expanded), clamping the
// highlight to this paragraph's own bounds. This lets the "focused" style be applied
// independently to every paragraph a multi-paragraph range spans, instead of only the one
// paragraph the user happened to click from / the one the inline panel is inserted into.
function renderHighlightedParagraph(
  para: { content: string; start: number },
  rangeStart: number,
  rangeEnd: number,
  colorVar: string,
  extraSpanClassName: string,
  annotations: AnnotationData[],
  onAnnotationClick: (anns: AnnotationData[], rect: DOMRect) => void,
  hoveredAnnotationId: string | null,
  onHoverChange: (id: string | null) => void,
  excludeAnnotationIds?: string[],
  spanAnnotationIds?: string[],
): ReactNode {
  const localStart = Math.max(0, rangeStart - para.start);
  const localEnd = Math.min(para.content.length, rangeEnd - para.start);
  return (
    <>
      {renderAnnotatedText(
        para.content.slice(0, localStart),
        para.start,
        annotations,
        onAnnotationClick,
        hoveredAnnotationId,
        onHoverChange,
        excludeAnnotationIds,
      )}
      {localEnd > localStart && (
        <span
          data-annotation-id={spanAnnotationIds?.join(" ")}
          className={`[-webkit-box-decoration-break:clone] [box-decoration-break:clone]${extraSpanClassName ? ` ${extraSpanClassName}` : ""}`}
          style={{ backgroundColor: colorVar }}
        >
          {para.content.slice(localStart, localEnd)}
        </span>
      )}
      {renderAnnotatedText(
        para.content.slice(localEnd),
        para.start + localEnd,
        annotations,
        onAnnotationClick,
        hoveredAnnotationId,
        onHoverChange,
        excludeAnnotationIds,
      )}
    </>
  );
}

// Renders a paragraph that contains the currently-open note's annotation(s), using the same
// boundary sweep as renderAnnotatedText so that when the open note is made of several
// overlapping annotations (e.g. a small annotation nested inside a bigger one), each
// sub-range keeps its own single/multi active styling instead of collapsing into one flat
// block spanning the union of all their start/end offsets.
function renderActiveAnnotationParagraph(
  para: { content: string; start: number },
  activeAnnotations: AnnotationData[],
  allAnnotations: AnnotationData[],
  onAnnotationClick: (anns: AnnotationData[], rect: DOMRect) => void,
  hoveredAnnotationId: string | null,
  onHoverChange: (id: string | null) => void,
): ReactNode {
  const activeIds = activeAnnotations.map((a) => a.id);
  const contentEnd = para.start + para.content.length;
  const relevant = activeAnnotations.filter(
    (a) => a.startOffset < contentEnd && a.endOffset > para.start,
  );
  if (relevant.length === 0) {
    return renderAnnotatedText(
      para.content,
      para.start,
      allAnnotations,
      onAnnotationClick,
      hoveredAnnotationId,
      onHoverChange,
    );
  }

  const boundaries = [
    ...new Set([
      0,
      para.content.length,
      ...relevant.flatMap((a) => [
        Math.max(0, a.startOffset - para.start),
        Math.min(para.content.length, a.endOffset - para.start),
      ]),
    ]),
  ].sort((x, y) => x - y);

  const nodes: ReactNode[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const segStart = boundaries[i];
    const segEnd = boundaries[i + 1];
    if (segStart >= segEnd) continue;
    const covering = relevant.filter((a) => {
      const localStart = Math.max(0, a.startOffset - para.start);
      const localEnd = Math.min(para.content.length, a.endOffset - para.start);
      return localStart <= segStart && localEnd >= segEnd;
    });
    if (covering.length === 0) {
      nodes.push(
        <span key={`active-gap-${segStart}`}>
          {renderAnnotatedText(
            para.content.slice(segStart, segEnd),
            para.start + segStart,
            allAnnotations,
            onAnnotationClick,
            hoveredAnnotationId,
            onHoverChange,
            activeIds,
          )}
        </span>,
      );
      continue;
    }
    const isMulti = covering.length > 1;
    nodes.push(
      <span
        key={`active-${covering.map((a) => a.id).join("-")}-${segStart}`}
        data-annotation-id={covering.map((a) => a.id).join(" ")}
        className="underline decoration-dotted decoration-[3px] underline-offset-[3px] decoration-gray-700/80 [-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
        style={{
          backgroundColor: "var(--ann-open-single)",
        }}
      >
        {para.content.slice(segStart, segEnd)}
      </span>,
    );
  }
  return nodes;
}

function SplitParagraph({
  para,
  paraIndex,
  splitOffset,
  highlight,
  annotations,
  onAnnotationClick,
  hoveredAnnotationId,
  onAnnotationHover,
  panel,
}: {
  para: { content: string; start: number };
  paraIndex: number;
  splitOffset: number;
  highlight?: {
    absoluteStart: number;
    absoluteEnd: number;
    style: "selection" | "annotation";
  };
  annotations: AnnotationData[];
  onAnnotationClick: (anns: AnnotationData[], rect: DOMRect) => void;
  hoveredAnnotationId: string | null;
  onAnnotationHover: (id: string | null) => void;
  panel: ReactNode;
}) {
  const localSplit = splitOffset - para.start;
  const before = para.content.slice(0, localSplit);
  const after = para.content.slice(localSplit);

  const localHighlightStart = highlight
    ? Math.max(0, highlight.absoluteStart - para.start)
    : null;
  const localHighlightEnd = highlight
    ? Math.min(before.length, highlight.absoluteEnd - para.start)
    : null;

  return (
    <div>
      {/* text-align-last:justify here is deliberate: computeSplitOffset always snaps the
          split point to the natural end of its line, so this "before" fragment's last
          line is the exact same set of words that line had as a justified middle-line of
          the original, unified paragraph. Justifying it here reproduces that identical
          spacing — leaving it ragged instead would visibly shift those words the instant
          the panel opens. */}
      <p
        data-para-index={paraIndex}
        className={`${PARA_CLASS}${after ? " [text-align-last:justify]" : ""}`}
      >
        {localHighlightStart !== null && localHighlightEnd !== null ? (
          <>
            {renderAnnotatedText(
              before.slice(0, localHighlightStart),
              para.start,
              annotations,
              onAnnotationClick,
              hoveredAnnotationId,
              onAnnotationHover,
            )}
            {localHighlightEnd > localHighlightStart &&
              (highlight!.style === "selection" ? (
                <span
                  className="py-[0.4em] [-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
                  style={{ backgroundColor: "var(--selection-bg)" }}
                >
                  {before.slice(localHighlightStart, localHighlightEnd)}
                </span>
              ) : (
                <span
                  className="[-webkit-box-decoration-break:clone] [box-decoration-break:clone]"
                  style={{ backgroundColor: "var(--ann-active)" }}
                >
                  {before.slice(localHighlightStart, localHighlightEnd)}
                </span>
              ))}
            {renderAnnotatedText(
              before.slice(localHighlightEnd),
              para.start + localHighlightEnd,
              annotations,
              onAnnotationClick,
              hoveredAnnotationId,
              onAnnotationHover,
            )}
          </>
        ) : (
          renderAnnotatedText(
            before,
            para.start,
            annotations,
            onAnnotationClick,
            hoveredAnnotationId,
            onAnnotationHover,
          )
        )}
      </p>
      <div className="mt-2">{panel}</div>
      {after && (
        <p className={`mt-5 ${PARA_CLASS}`}>
          {renderAnnotatedText(
            after,
            splitOffset,
            annotations,
            onAnnotationClick,
            hoveredAnnotationId,
            onAnnotationHover,
          )}
        </p>
      )}
    </div>
  );
}

const GROUP_GAP = 12; // matches gap-3

function GroupNoteContainer({
  activeAnnotation,
  annotations,
  headerRef,
  setActiveAnnotation,
  removeAnnotation,
  updateInteractionSaved,
  handleExploreMore,
  logEvent,
  documentId,
}: {
  activeAnnotation: ActiveAnnotation;
  annotations: AnnotationData[];
  headerRef: RefObject<HTMLElement | null>;
  setActiveAnnotation: (
    update: (prev: ActiveAnnotation | null) => ActiveAnnotation | null,
  ) => void;
  removeAnnotation: (id: string) => Promise<void>;
  updateInteractionSaved: (
    annotationId: string,
    interactionId: string,
    savedToNote: boolean,
  ) => Promise<void>;
  handleExploreMore: (ann: AnnotationData) => void;
  logEvent: LogEvent;
  documentId?: string;
}) {
  const groupRef = useRef<HTMLDivElement>(null);
  const n = activeAnnotation.annotations.length;
  const minGroupHeight = n * MIN_NOTE_HEIGHT + (n - 1) * GROUP_GAP;
  // Bumped whenever any child note's interactions expand/collapse, so the
  // group recomputes even once clamped — see useKeepNoteVisible's
  // recomputeSignal for why ResizeObserver alone can miss that.
  const [contentTick, setContentTick] = useState(0);

  const { shiftY, maxHeight } = useKeepNoteVisible(
    groupRef,
    groupRef,
    null,
    minGroupHeight,
    headerRef,
    activeAnnotation.selectionLineHeight,
    false,
    contentTick,
  );

  // Distribute available height equally among notes when the group is
  // height-constrained (i.e. too tall for the viewport even when shifted up).
  const noteMaxHeight =
    maxHeight !== undefined
      ? Math.max(
          Math.floor((maxHeight - (n - 1) * GROUP_GAP) / n),
          MIN_NOTE_HEIGHT,
        )
      : undefined;

  return (
    <div
      ref={groupRef}
      className="absolute z-10 w-full max-w-[65ch] flex flex-col gap-3"
      style={{
        top: activeAnnotation.cardTop,
        transform: shiftY ? `translateY(${-shiftY}px)` : undefined,
      }}
    >
      {activeAnnotation.annotations.map((ann) => (
        <AnnotationNote
          key={ann.id}
          annotation={annotations.find((a) => a.id === ann.id) ?? ann}
          onClose={() =>
            setActiveAnnotation((prev) => {
              if (!prev) return null;
              const remaining = prev.annotations.filter((a) => a.id !== ann.id);
              return remaining.length > 0
                ? { ...prev, annotations: remaining }
                : null;
            })
          }
          onDeleteAnnotation={() => {
            removeAnnotation(ann.id).catch(console.error);
            setActiveAnnotation((prev) => {
              if (!prev) return null;
              const remaining = prev.annotations.filter((a) => a.id !== ann.id);
              return remaining.length > 0
                ? { ...prev, annotations: remaining }
                : null;
            });
          }}
          onDeleteInteraction={(interactionId) =>
            updateInteractionSaved(ann.id, interactionId, false).catch(
              console.error,
            )
          }
          onExploreMore={() => handleExploreMore(ann)}
          logEvent={logEvent}
          documentId={documentId}
          disablePositioning
          externalMaxHeight={noteMaxHeight}
          onContentChange={() => setContentTick((t) => t + 1)}
        />
      ))}
    </div>
  );
}

export default function Reader({
  doc,
  documentId,
  logEvent,
  onBack,
}: {
  doc: TextDocument;
  documentId?: string;
  logEvent: LogEvent;
  onBack?: () => void;
}) {
  const articleRef = useRef<HTMLElement>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hoveredAnnotationId, setHoveredAnnotationId] = useState<string | null>(
    null,
  );
  const [annColor, setAnnColor] = useState<(typeof ANNOTATION_COLORS)[number]>(
    () =>
      ANNOTATION_COLORS.find(
        (c) => c.bg === localStorage.getItem("annotationColor"),
      ) ?? ANNOTATION_COLORS[0],
  );
  useEffect(() => {
    if (!settingsOpen) return;
    function onOutsideClick(e: MouseEvent) {
      if (!settingsRef.current?.contains(e.target as Node))
        setSettingsOpen(false);
    }
    document.addEventListener("mousedown", onOutsideClick);
    return () => document.removeEventListener("mousedown", onOutsideClick);
  }, [settingsOpen]);

  // Cancel any note-open still pending from a single click when navigating away
  // mid-delay, so it can't fire onClick(...) against an unmounted document later.
  useEffect(() => {
    return () => {
      if (pendingAnnotationOpenTimer) {
        clearTimeout(pendingAnnotationOpenTimer);
        pendingAnnotationOpenTimer = null;
      }
    };
  }, []);

  const paraData = useMemo(() => buildParaData(doc.content), [doc.content]);
  const { selection, clearSelection } = useTextSelection(
    articleRef,
    paraData,
    doc.content,
  );
  const {
    annotations,
    addAnnotation,
    refetch,
    removeAnnotation,
    removeInteraction,
    updateInteractionSaved,
  } = useAnnotations(documentId, logEvent);

  const {
    run: tourRun,
    stepIndex: tourStepIndex,
    steps: tourSteps,
    joyrideProps: tourJoyrideProps,
    reportSignal: reportTourSignal,
  } = useGuidedTour({ logEvent });

  const tourAwareLogEvent: LogEvent = useCallback(
    (eventType, payload, eventDocumentId) => {
      logEvent(eventType, payload, eventDocumentId);
      if (eventType === "prompt_clicked") reportTourSignal("prompt_clicked");
      else if (eventType === "explore_more_clicked")
        reportTourSignal("explore_more_clicked");
      else if (eventType === "note_opened") reportTourSignal("note_opened");
      else if (eventType === "note_interaction_viewed")
        reportTourSignal("note_interaction_viewed");
    },
    [logEvent, reportTourSignal],
  );

  const {
    effectiveSelection,
    minimalLoading,
    minimalResponses,
    minimalError,
    minimalErrorMessage,
    expandedState,
    activeAnnotation,
    expandedParaIndex,
    handleExpand,
    handlePopoverClose,
    handlePanelClose,
    handleExploreMore,
    handleAnnotationClick,
    setActiveAnnotation,
  } = useReaderState({
    selection,
    clearSelection,
    annotations,
    addAnnotation,
    refetch,
    articleRef,
    paraData,
    docContent: doc.content,
    documentId,
    logEvent: tourAwareLogEvent,
  });

  const lastTourAnnotationIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (effectiveSelection && !minimalLoading && minimalResponses) {
      reportTourSignal("translation_shown");
    }
  }, [effectiveSelection, minimalLoading, minimalResponses, reportTourSignal]);

  useEffect(() => {
    if (expandedState) {
      lastTourAnnotationIdRef.current =
        expandedState.annotationId ?? lastTourAnnotationIdRef.current;
      reportTourSignal("panel_opened", {
        annotationId: expandedState.annotationId,
      });
    } else {
      reportTourSignal("panel_closed", {
        annotationId: lastTourAnnotationIdRef.current ?? undefined,
      });
    }
  }, [expandedState, reportTourSignal]);

  useEffect(() => {
    if (!activeAnnotation) return;
    function onMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      if (settingsRef.current?.contains(target)) return;
      if (target.closest("[data-annotation-note]")) return;
      // The tour's Back/Next buttons render into react-joyride's own portal,
      // appended directly to <body> — outside the note's DOM entirely. Without
      // this check, clicking them registers as an "outside click" and closes
      // the note out from under the tour.
      if (target.closest("#react-joyride-portal")) return;
      // Clicking another annotated word is handled by that span's own click
      // handler, which replaces activeAnnotation with the new word's note.
      // Closing here first would re-render the paragraph (e.g. dropping the
      // "active" highlight styling) before the click event fires, which can
      // detach the original target from the DOM and swallow the click —
      // leaving the note closed instead of substituted.
      if (target.closest("[data-annotation-id]")) return;
      setActiveAnnotation(null);
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [activeAnnotation, setActiveAnnotation]);

  return (
    <div
      className="min-h-screen bg-[#faf9f6]"
      style={
        {
          "--ann-bg": annColor.bg,
          "--ann-active": annColor.active,
          "--ann-bg-multi": annColor.multiBg,
          "--ann-multi-active": annColor.multiActive,
          "--ann-open-single": annColor.multiActive,
          "--ann-open-multi": annColor.active,
          "--ann-text": annColor.text,
        } as React.CSSProperties
      }
    >
      <Joyride
        run={tourRun}
        stepIndex={tourStepIndex}
        steps={tourSteps}
        {...tourJoyrideProps}
      />
      <SelectionPopover
        selection={effectiveSelection}
        onClose={handlePopoverClose}
        onExpand={handleExpand}
        loading={minimalLoading}
        responses={minimalResponses}
        error={minimalError}
        errorMessage={minimalErrorMessage}
        containerRef={articleRef}
        logEvent={tourAwareLogEvent}
        documentId={documentId}
      />
      <header
        ref={headerRef}
        className="fixed top-0 left-0 right-0 z-30 bg-[#faf9f6] border-b border-gray-200 px-6 py-3 flex items-center justify-between gap-4"
      >
        {onBack ? (
          <button
            onClick={onBack}
            className="text-sm text-gray-400 font-sans hover:text-gray-700 transition-colors shrink-0"
          >
            ← Libreria
          </button>
        ) : (
          <span className="text-sm text-gray-500 font-sans tracking-wide truncate">
            {doc.title}
          </span>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative shrink-0" ref={settingsRef}>
            <button
              onClick={() => setSettingsOpen((v) => !v)}
              className="p-1.5 text-gray-400 hover:text-gray-700 transition-colors rounded"
              aria-label="Colore annotazioni"
            >
              <Settings size={15} />
            </button>
            {settingsOpen && (
              <div className="absolute right-0 top-full mt-2 bg-white border border-gray-200 rounded-xl shadow-lg p-3 flex flex-col gap-2 z-20">
                <span className="text-[0.7rem] text-gray-400 font-sans uppercase tracking-wide">
                  Colore annotazioni
                </span>
                <div className="flex gap-2">
                  {ANNOTATION_COLORS.map((color) => (
                    <Tooltip key={color.bg}>
                      <TooltipTrigger
                        render={
                          <button
                            onClick={() => {
                              setAnnColor(color);
                              localStorage.setItem("annotationColor", color.bg);
                              setSettingsOpen(false);
                            }}
                            className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
                            style={{
                              backgroundColor: color.active,
                              borderColor:
                                annColor.bg === color.bg
                                  ? "#6b7280"
                                  : "transparent",
                            }}
                          />
                        }
                      />
                      <TooltipContent>{color.label}</TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="pt-16 pb-20 px-6 grid gap-x-6 [grid-template-columns:minmax(0,1fr)_min(65ch,100%)_minmax(0,1fr)]">
        <article
          ref={articleRef}
          className="relative w-full [grid-column:2] [grid-row:1] [overflow-anchor:none]"
        >
          <div className="mt-10 mb-8">
            <h1 className="font-serif text-2xl font-bold text-gray-900 mb-1">
              {doc.title}
            </h1>
          </div>

          <div className="space-y-5">
            {paraData.map((para, i) => {
              if (i === expandedParaIndex && expandedState) {
                return (
                  <SplitParagraph
                    key={i}
                    para={para}
                    paraIndex={i}
                    splitOffset={expandedState.splitOffset}
                    highlight={{
                      absoluteStart: expandedState.selection.absoluteStart,
                      absoluteEnd: expandedState.selection.absoluteEnd,
                      style: "selection",
                    }}
                    annotations={annotations}
                    onAnnotationClick={handleAnnotationClick}
                    hoveredAnnotationId={hoveredAnnotationId}
                    onAnnotationHover={setHoveredAnnotationId}
                    panel={
                      <InlinePanel
                        selection={expandedState.selection}
                        annotationId={expandedState.annotationId}
                        onClose={handlePanelClose}
                        initialPastInteractions={
                          expandedState.initialPastInteractions
                        }
                        initialClassification={
                          expandedState.initialClassification
                        }
                        logEvent={tourAwareLogEvent}
                        documentId={documentId}
                        onToggleSave={(interactionId, savedToNote) =>
                          updateInteractionSaved(
                            expandedState.annotationId ?? "",
                            interactionId,
                            savedToNote,
                          )
                        }
                      />
                    }
                  />
                );
              }
              const overlapsExpandedSelection =
                expandedState &&
                expandedState.selection.absoluteStart <
                  para.start + para.content.length &&
                expandedState.selection.absoluteEnd > para.start;
              if (overlapsExpandedSelection && expandedState) {
                return (
                  <p key={i} data-para-index={i} className={PARA_CLASS}>
                    {renderHighlightedParagraph(
                      para,
                      expandedState.selection.absoluteStart,
                      expandedState.selection.absoluteEnd,
                      "var(--selection-bg)",
                      "py-[0.4em]",
                      annotations,
                      handleAnnotationClick,
                      hoveredAnnotationId,
                      setHoveredAnnotationId,
                      expandedState.annotationId
                        ? [expandedState.annotationId]
                        : undefined,
                    )}
                  </p>
                );
              }
              const overlapsActiveAnnotation =
                activeAnnotation &&
                activeAnnotation.annotations.some(
                  (a) =>
                    a.startOffset < para.start + para.content.length &&
                    a.endOffset > para.start,
                );
              if (overlapsActiveAnnotation && activeAnnotation) {
                return (
                  <p key={i} data-para-index={i} className={PARA_CLASS}>
                    {renderActiveAnnotationParagraph(
                      para,
                      activeAnnotation.annotations,
                      annotations,
                      handleAnnotationClick,
                      hoveredAnnotationId,
                      setHoveredAnnotationId,
                    )}
                  </p>
                );
              }
              return (
                <p
                  key={i}
                  data-para-index={i}
                  data-tour={i === 0 ? "first-paragraph" : undefined}
                  className={PARA_CLASS}
                >
                  {renderAnnotatedText(
                    para.content,
                    para.start,
                    annotations,
                    handleAnnotationClick,
                    hoveredAnnotationId,
                    setHoveredAnnotationId,
                  )}
                </p>
              );
            })}
          </div>
        </article>

        {activeAnnotation && (
          <div className="relative [grid-column:3] [grid-row:1]">
            {activeAnnotation.annotations.length > 1 ? (
              <GroupNoteContainer
                activeAnnotation={activeAnnotation}
                annotations={annotations}
                headerRef={headerRef}
                setActiveAnnotation={setActiveAnnotation}
                removeAnnotation={removeAnnotation}
                updateInteractionSaved={updateInteractionSaved}
                handleExploreMore={handleExploreMore}
                logEvent={tourAwareLogEvent}
                documentId={documentId}
              />
            ) : (
              <div
                className="absolute z-10 w-full max-w-[65ch]"
                style={{ top: activeAnnotation.cardTop }}
              >
                {activeAnnotation.annotations.map((ann) => (
                  <AnnotationNote
                    key={ann.id}
                    annotation={annotations.find((a) => a.id === ann.id) ?? ann}
                    onClose={() =>
                      setActiveAnnotation((prev) => {
                        if (!prev) return null;
                        const remaining = prev.annotations.filter(
                          (a) => a.id !== ann.id,
                        );
                        return remaining.length > 0
                          ? { ...prev, annotations: remaining }
                          : null;
                      })
                    }
                    onDeleteAnnotation={() => {
                      removeAnnotation(ann.id).catch(console.error);
                      setActiveAnnotation((prev) => {
                        if (!prev) return null;
                        const remaining = prev.annotations.filter(
                          (a) => a.id !== ann.id,
                        );
                        return remaining.length > 0
                          ? { ...prev, annotations: remaining }
                          : null;
                      });
                    }}
                    onDeleteInteraction={(interactionId) =>
                      updateInteractionSaved(
                        ann.id,
                        interactionId,
                        false,
                      ).catch(console.error)
                    }
                    onExploreMore={() => handleExploreMore(ann)}
                    logEvent={tourAwareLogEvent}
                    documentId={documentId}
                    topBoundaryRef={headerRef}
                    selectionLineHeight={activeAnnotation.selectionLineHeight}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
