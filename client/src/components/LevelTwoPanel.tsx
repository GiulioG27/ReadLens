import { useEffect, useRef, useState } from "react";
import type { TextSelection } from "../hooks/useTextSelection";
import type { Language } from "./Reader";
import { useClassification } from "../hooks/useClassification";
import type { ClassifyApiResponse } from "../hooks/useClassification";
import { useRespond } from "../hooks/useRespond";
import type { UseRespondReturn, PastInteraction } from "../hooks/useRespond";
import { useCustomQuestion } from "../hooks/useCustomQuestion";
import type { UseCustomQuestionReturn } from "../hooks/useCustomQuestion";
import { usePracticePrompts } from "../hooks/usePracticePrompts";
import type { UsePracticePromptsReturn } from "../hooks/usePracticePrompts";
import { usePracticeSession } from "../hooks/usePracticeSession";
import type { UsePracticeSessionReturn } from "../hooks/usePracticeSession";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SendHorizontal, X, ChevronLeft, ChevronRight } from "lucide-react";
import Skeleton from "react-loading-skeleton";

type Mode = "comprehension" | "practice";

const MIN_ANSWER_LENGTH = 3;

const SWITCH_LABEL: Record<Mode, Record<Language, string>> = {
  comprehension: { it: "Esercitati", en: "Practice" },
  practice: { it: "Comprensione", en: "Comprehension" },
};

const ERROR_MSG: Record<Language, string> = {
  it: "Qualcosa è andato storto.",
  en: "Something went wrong.",
};

const CATEGORY_LABELS: Record<string, { it: string; en: string }> = {
  vocabulary: { it: "Vocabolario", en: "Vocabulary" },
  idiomatic_expression: { it: "Espressione idiomatica", en: "Idiomatic expression" },
  verbal_phrasal_form: { it: "Forma verbale/frasale", en: "Verbal/phrasal form" },
  cultural_reference: { it: "Riferimento culturale", en: "Cultural reference" },
  confusing_passage: { it: "Passaggio difficile", en: "Confusing passage" },
};

function categoryLabel(cat: string, language: Language) {
  return CATEGORY_LABELS[cat]?.[language] ?? cat;
}

function onActivationKey(fn: () => void) {
  return (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") fn();
  };
}

// --- Sub-components ---

interface PromptBadgeListProps {
  prompts: { id?: string; label: string }[];
  onSelect: (label: string) => void;
}

function PromptBadgeList({ prompts, onSelect }: PromptBadgeListProps) {
  return (
    <div className="flex flex-row flex-wrap gap-1.5">
      {prompts.map((p, i) => (
        <Badge
          key={p.id ?? `${i}-${p.label}`}
          variant="outline"
          role="button"
          tabIndex={0}
          onClick={() => onSelect(p.label)}
          onKeyDown={onActivationKey(() => onSelect(p.label))}
          className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
        >
          {p.label}
        </Badge>
      ))}
    </div>
  );
}

interface CustomQuestionInputProps {
  language: Language;
  value: string;
  canSubmit: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement>;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  placeholder?: string;
}

function CustomQuestionInput({
  language,
  value,
  canSubmit,
  inputRef,
  onChange,
  onSubmit,
  onClose,
  placeholder,
}: CustomQuestionInputProps) {
  return (
    <div className="flex items-end gap-1.5 mt-0.5">
      <textarea
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (canSubmit) onSubmit();
          }
          if (e.key === "Escape") onClose();
        }}
        placeholder={
          placeholder ?? (language === "it" ? "Scrivi la tua domanda…" : "Type your question…")
        }
        rows={2}
        className="w-full resize-none rounded-md border border-gray-200 bg-white px-3 py-2 font-sans text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-300"
      />
      <div className="flex flex-col gap-1 mb-2">
        <button
          onClick={onClose}
          className="shrink-0 text-gray-300 hover:text-gray-600 transition-colors"
        >
          <X size={14} />
        </button>
        <button
          disabled={!canSubmit}
          onClick={() => {
            if (canSubmit) onSubmit();
          }}
          className="shrink-0 text-gray-400 hover:text-gray-600 disabled:opacity-30 transition-colors"
        >
          <SendHorizontal size={14} />
        </button>
      </div>
    </div>
  );
}

interface CategoryDropdownProps {
  activeCategory: string;
  rankedCategories: ClassifyApiResponse["rankedCategories"];
  language: Language;
  onChange: (cat: string) => void;
}

function CategoryDropdown({ activeCategory, rankedCategories, language, onChange }: CategoryDropdownProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [open]);

  return (
    <div ref={menuRef} className="relative">
      <Badge
        variant="secondary"
        role="button"
        tabIndex={0}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onActivationKey(() => setOpen((o) => !o))}
        className="cursor-pointer select-none text-xs uppercase tracking-wide hover:bg-muted transition-colors w-[14rem]"
      >
        {categoryLabel(activeCategory, language)} ▾
      </Badge>
      {open && (
        <div className="absolute left-0 top-full mt-1 z-20 w-fit rounded-md border border-gray-200 bg-white shadow-md py-1">
          {rankedCategories.map(({ category }) => (
            <button
              key={category}
              onClick={() => {
                onChange(category);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-1.5 text-xs font-sans hover:bg-muted transition-colors ${
                category === activeCategory ? "font-semibold text-gray-900" : "text-gray-600"
              }`}
            >
              {categoryLabel(category, language)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface PanelHeaderProps {
  mode: Mode;
  language: Language;
  activeCategory: string;
  rankedCategories: ClassifyApiResponse["rankedCategories"];
  onCategoryChange: (cat: string) => void;
  onModeSwitch: () => void;
  onCloseOrBack: () => void;
}

function PanelHeader({
  mode,
  language,
  activeCategory,
  rankedCategories,
  onCategoryChange,
  onModeSwitch,
  onCloseOrBack,
}: PanelHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        {mode === "practice" ? (
          <span className="font-sans text-xs text-gray-400">
            {language === "it" ? "Scegli un'attività per esercitarti:" : "Choose an activity to practice:"}
          </span>
        ) : (
          <>
            <span className="font-sans text-xs text-gray-400">
              {language === "it" ? "Esplora come:" : "Explore as:"}
            </span>
            <CategoryDropdown
              activeCategory={activeCategory}
              rankedCategories={rankedCategories}
              language={language}
              onChange={onCategoryChange}
            />
          </>
        )}
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs font-medium text-gray-500 hover:text-gray-800 hover:bg-muted"
          onClick={onModeSwitch}
        >
          {SWITCH_LABEL[mode][language]}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0 text-gray-400"
          onClick={onCloseOrBack}
        >
          <X size={14} />
        </Button>
      </div>
    </div>
  );
}

interface ComprehensionPanelProps {
  language: Language;
  respond: UseRespondReturn;
  customQ: UseCustomQuestionReturn;
  suggestedPrompts: { id?: string; label: string }[];
  showSuggestedPrompts: boolean;
  hasAnswerForCurrentCategory: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement>;
  onPromptSubmit: (text: string) => void;
  pastInteractions: PastInteraction[];
}

function truncatePrompt(text: string, max = 22) {
  return text.length > max ? text.slice(0, max) + "…" : text;
}

function ComprehensionPanel({
  language,
  respond,
  customQ,
  suggestedPrompts,
  showSuggestedPrompts,
  hasAnswerForCurrentCategory,
  inputRef,
  onPromptSubmit,
  pastInteractions,
}: ComprehensionPanelProps) {
  const [selectedPastIndex, setSelectedPastIndex] = useState<number | null>(null);
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = () => {
    const el = tabsContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };

  useEffect(() => {
    setSelectedPastIndex(null);
    const container = tabsContainerRef.current;
    if (container) {
      setTimeout(() => {
        container.scrollLeft = container.scrollWidth;
        updateScrollState();
      }, 0);
    }
  }, [pastInteractions.length]);

  const scrollTabs = (direction: 'left' | 'right') => {
    const container = tabsContainerRef.current;
    if (!container) return;
    const tab = container.querySelector('button');
    if (!tab) return;
    const step = tab.getBoundingClientRect().width + 4;
    container.scrollBy({ left: direction === 'left' ? -step : step, behavior: 'smooth' });
  };

  useEffect(() => {
    if (customQ.isOpen) inputRef.current?.focus();
  }, [customQ.isOpen, inputRef]);

  return (
    <>
      {pastInteractions.length > 0 && (
        <div className="flex items-center gap-1 pb-0.5">
          <button
            onClick={() => scrollTabs('left')}
            disabled={!canScrollLeft}
            className="shrink-0 p-0.5 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-default"
          >
            <ChevronLeft className="h-3 w-3" />
          </button>
          <div
            ref={tabsContainerRef}
            onScroll={updateScrollState}
            className="flex gap-1 overflow-x-scroll flex-1 [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: 'none' }}
          >
            {pastInteractions.map((item, i) => (
              <button
                key={i}
                onClick={() => setSelectedPastIndex(i)}
                title={item.prompt}
                className={`shrink-0 px-2.5 py-1 text-xs rounded-t-md border border-b-0 max-w-[120px] truncate transition-colors ${
                  selectedPastIndex === i
                    ? "bg-background text-foreground border-border"
                    : "bg-muted text-muted-foreground border-transparent hover:border-border hover:bg-muted/80"
                }`}
              >
                {truncatePrompt(item.prompt)}
              </button>
            ))}
            <button
              onClick={() => setSelectedPastIndex(null)}
              title={respond.submittedPrompt ?? ""}
              className={`shrink-0 px-2.5 py-1 text-xs rounded-t-md border border-b-0 max-w-[120px] truncate transition-colors ${
                selectedPastIndex === null
                  ? "bg-background text-foreground border-border"
                  : "bg-muted text-muted-foreground border-transparent hover:border-border hover:bg-muted/80"
              }`}
            >
              {respond.submittedPrompt ? truncatePrompt(respond.submittedPrompt) : "…"}
            </button>
          </div>
          <button
            onClick={() => scrollTabs('right')}
            disabled={!canScrollRight}
            className="shrink-0 p-0.5 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-30 disabled:cursor-default"
          >
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      )}

      {selectedPastIndex !== null ? (
        <>
          <div>
            <Badge variant="default" className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default">
              {pastInteractions[selectedPastIndex].prompt}
            </Badge>
          </div>
          <div className="font-sans text-sm text-gray-800 leading-relaxed">
            {pastInteractions[selectedPastIndex].error
              ? <p className="text-red-500">{ERROR_MSG[language]}</p>
              : <p>{pastInteractions[selectedPastIndex].result?.text}</p>
            }
          </div>
        </>
      ) : (
        <>
          {respond.submittedPrompt && (respond.loading || respond.result) && (
            <div>
              <Badge variant="default" className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default">
                {respond.submittedPrompt}
              </Badge>
            </div>
          )}

          {respond.loading && <Skeleton count={3} />}

          {respond.error && !respond.loading && (
            <p className="font-sans text-sm text-red-500">{ERROR_MSG[language]}</p>
          )}

          {respond.result && !respond.loading && (
            <p className="font-sans text-sm text-gray-800 leading-relaxed">
              {respond.result.text}
            </p>
          )}
        </>
      )}

      {showSuggestedPrompts && !respond.loading && (
        <PromptBadgeList prompts={suggestedPrompts} onSelect={onPromptSubmit} />
      )}

      {respond.result && !respond.loading && hasAnswerForCurrentCategory && (
        <PromptBadgeList
          prompts={respond.result.followUpPrompts[language].map((label) => ({ label }))}
          onSelect={onPromptSubmit}
        />
      )}

      {!respond.loading && (
        !customQ.isOpen ? (
          <Badge
            variant="outline"
            role="button"
            tabIndex={0}
            onClick={customQ.open}
            onKeyDown={onActivationKey(customQ.open)}
            className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
          >
            {language === "it" ? "Ho un'altra domanda…" : "I have a different question…"}
          </Badge>
        ) : (
          <CustomQuestionInput
            language={language}
            value={customQ.value}
            canSubmit={customQ.canSubmit}
            inputRef={inputRef}
            onChange={customQ.onChange}
            onSubmit={() => onPromptSubmit(customQ.value.trim())}
            onClose={customQ.close}
          />
        )
      )}
    </>
  );
}

interface PracticePanelProps {
  language: Language;
  practice: UsePracticeSessionReturn;
  practicePromptsData: UsePracticePromptsReturn;
  altPromptsData: UsePracticePromptsReturn;
  practiceInputRef: React.RefObject<HTMLTextAreaElement>;
  onPromptSelect: (text: string) => void;
  onNewActivity: () => void;
}

function PracticePanel({
  language,
  practice,
  practicePromptsData,
  altPromptsData,
  practiceInputRef,
  onPromptSelect,
  onNewActivity,
}: PracticePanelProps) {
  const [answer, setAnswer] = useState("");
  const [followUpInputOpen, setFollowUpInputOpen] = useState(false);
  const [showAlternativePrompts, setShowAlternativePrompts] = useState(false);

  useEffect(() => {
    if (practice.phase === "idle") {
      setAnswer("");
      setFollowUpInputOpen(false);
      setShowAlternativePrompts(false);
    }
    if (practice.phase === "loading-incipit") setShowAlternativePrompts(false);
  }, [practice.phase]);

  // Auto-close follow-up input when feedback arrives so badges reappear
  useEffect(() => {
    const lastMsg = practice.messages[practice.messages.length - 1];
    if (lastMsg?.role === "feedback") setFollowUpInputOpen(false);
  }, [practice.messages]);

  useEffect(() => {
    if (practice.phase === "awaiting-answer" && practice.messages.length === 0) {
      practiceInputRef.current?.focus();
    }
  }, [practice.phase, practiceInputRef]);

  useEffect(() => {
    if (followUpInputOpen) practiceInputRef.current?.focus();
  }, [followUpInputOpen, practiceInputRef]);

  return (
    <>
      {practice.phase === "idle" && (
        practicePromptsData.loading ? (
          <div className="flex flex-wrap gap-1.5">
            <Skeleton width={180} height={26} borderRadius={9999} inline />
            <Skeleton width={150} height={26} borderRadius={9999} inline />
            <Skeleton width={200} height={26} borderRadius={9999} inline />
          </div>
        ) : practicePromptsData.error ? (
          <p className="font-sans text-sm text-red-500">{ERROR_MSG[language]}</p>
        ) : (
          <PromptBadgeList
            prompts={practicePromptsData.result?.prompts[language] ?? []}
            onSelect={onPromptSelect}
          />
        )
      )}

      {practice.phase !== "idle" && practice.submittedPrompt && (
        <>
          <div>
            <Badge variant="default" className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default">
              {practice.submittedPrompt}
            </Badge>
          </div>

          {practice.phase === "loading-incipit" && <Skeleton count={2} />}

          {practice.incipit && (
            <p className="font-sans text-sm text-gray-800 leading-relaxed">
              {practice.incipit}
            </p>
          )}

          {practice.messages.length > 0 && (
            <div className="flex flex-col gap-2">
              {practice.messages.map((msg) =>
                msg.role === "user" ? (
                  <div key={msg.key} className="flex justify-end">
                    <p className="font-sans text-xs text-gray-800 bg-gray-100 rounded-lg px-3 py-1.5 max-w-[85%]">
                      {msg.text}
                    </p>
                  </div>
                ) : (
                  <div key={msg.key} className="flex justify-start">
                    <p className="font-sans text-sm text-gray-800 leading-relaxed">
                      {msg.text}
                    </p>
                  </div>
                )
              )}
            </div>
          )}

          {practice.phase === "loading-feedback" && <Skeleton count={2} />}

          {practice.error && practice.phase !== "loading-feedback" && (
            <p className="font-sans text-sm text-red-500">{ERROR_MSG[language]}</p>
          )}

          {practice.phase === "awaiting-answer" && practice.messages.length === 0 && (
            <CustomQuestionInput
              language={language}
              value={answer}
              canSubmit={answer.trim().length >= MIN_ANSWER_LENGTH}
              inputRef={practiceInputRef}
              placeholder={language === "it" ? "Scrivi qui…" : "Write here…"}
              onChange={setAnswer}
              onSubmit={() => {
                const trimmed = answer.trim();
                if (trimmed.length >= MIN_ANSWER_LENGTH) {
                  setAnswer("");
                  practice.submitAnswer(trimmed);
                }
              }}
              onClose={practice.reset}
            />
          )}

          {practice.phase === "awaiting-answer" && practice.messages.length > 0 && (
            followUpInputOpen ? (
              <CustomQuestionInput
                language={language}
                value={answer}
                canSubmit={answer.trim().length >= MIN_ANSWER_LENGTH}
                inputRef={practiceInputRef}
                placeholder={language === "it" ? "Scrivi qui…" : "Write here…"}
                onChange={setAnswer}
                onSubmit={() => {
                  const trimmed = answer.trim();
                  if (trimmed.length >= MIN_ANSWER_LENGTH) {
                    setAnswer("");
                    practice.submitAnswer(trimmed);
                  }
                }}
                onClose={() => setFollowUpInputOpen(false)}
              />
            ) : (
              <>
                <div className="flex flex-row flex-wrap gap-1.5">
                  <Badge
                    variant="outline"
                    role="button"
                    tabIndex={0}
                    onClick={() => setFollowUpInputOpen(true)}
                    onKeyDown={onActivationKey(() => setFollowUpInputOpen(true))}
                    className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
                  >
                    {language === "it" ? "Ci riprovo / Non ho capito qualcosa" : "Let me try again / Something is not clear"}
                  </Badge>
                  {!showAlternativePrompts && (
                    <Badge
                      variant="outline"
                      role="button"
                      tabIndex={0}
                      onClick={() => { setShowAlternativePrompts(true); onNewActivity(); }}
                      onKeyDown={onActivationKey(() => { setShowAlternativePrompts(true); onNewActivity(); })}
                      className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
                    >
                      {language === "it" ? "Nuova attività" : "New activity"}
                    </Badge>
                  )}
                </div>

                {showAlternativePrompts && (
                  altPromptsData.loading ? (
                    <div className="flex flex-wrap gap-1.5">
                      <Skeleton width={180} height={26} borderRadius={9999} inline />
                      <Skeleton width={150} height={26} borderRadius={9999} inline />
                      <Skeleton width={200} height={26} borderRadius={9999} inline />
                    </div>
                  ) : altPromptsData.error ? (
                    <p className="font-sans text-sm text-red-500">{ERROR_MSG[language]}</p>
                  ) : (
                    <PromptBadgeList
                      prompts={(altPromptsData.result?.prompts[language] ?? []).filter(
                        (p) => p.label !== practice.submittedPrompt,
                      )}
                      onSelect={onPromptSelect}
                    />
                  )
                )}
              </>
            )
          )}
        </>
      )}
    </>
  );
}

// --- Main component ---

export default function LevelTwoPanel({
  selection,
  language,
  onClose,
}: {
  selection: TextSelection;
  language: Language;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const practiceInputRef = useRef<HTMLTextAreaElement>(null);

  const { result, loading, error: classifyError } = useClassification(selection, language);
  const respond = useRespond(selection, language);
  const customQ = useCustomQuestion();
  const practice = usePracticeSession(selection, language);

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("comprehension");
  const [practiceEnabled, setPracticeEnabled] = useState(false);
  const [altPracticeEnabled, setAltPracticeEnabled] = useState(false);

  const activeCategory = selectedCategory ?? result?.category;

  const practicePromptsData = usePracticePrompts(
    selection,
    activeCategory ?? null,
    practiceEnabled,
  );

  const altPromptsData = usePracticePrompts(
    selection,
    activeCategory ?? null,
    altPracticeEnabled,
    practice.submittedPrompt ? [practice.submittedPrompt] : undefined,
  );

  // One-shot init: adopt the classified category only if user hasn't manually chosen one
  useEffect(() => {
    if (result && selectedCategory === null) setSelectedCategory(result.category);
  }, [result, selectedCategory]);

  useEffect(() => {
    if (practice.phase === "idle") setAltPracticeEnabled(false);
  }, [practice.phase]);

  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("[data-language-switch]")) return;
      if (!panelRef.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [onClose]);

  const hasAnswerForCurrentCategory =
    respond.result !== null && activeCategory === respond.respondCategory;

  const showSuggestedPrompts = !respond.submittedPrompt || !hasAnswerForCurrentCategory;

  const handlePromptSubmit = (promptText: string) => {
    if (!activeCategory) return;
    customQ.close();
    respond.submit(promptText, activeCategory);
  };

  const handleModeSwitch = () => {
    const next = mode === "comprehension" ? "practice" : "comprehension";
    setMode(next);
    if (next === "practice") setPracticeEnabled(true);
  };

  const handleCloseOrBack = () => {
    if (mode === "practice" && practice.submittedPrompt !== null) practice.reset();
    else onClose();
  };

  return (
    <div
      ref={panelRef}
      className="w-full"
      onMouseDown={(e) => {
        // Prevent mousedown from collapsing the text selection; textarea is exempt so it can receive focus
        if (!(e.target instanceof HTMLTextAreaElement)) e.preventDefault();
      }}
      onMouseUp={(e) => e.stopPropagation()}
    >
      <Card className="shadow-md p-0 overflow-visible">
        <CardContent className="p-4 flex flex-col gap-3">
          {loading && (
            <div className="flex flex-col gap-2">
              <Skeleton width={160} height={22} borderRadius={9999} />
              <div className="flex flex-wrap gap-1.5">
                <Skeleton width={130} height={26} borderRadius={9999} inline />
                <Skeleton width={110} height={26} borderRadius={9999} inline />
                <Skeleton width={150} height={26} borderRadius={9999} inline />
              </div>
            </div>
          )}

          {classifyError && (
            <p className="font-sans text-sm text-red-500">{ERROR_MSG[language]}</p>
          )}

          {result && activeCategory && (
            <>
              <PanelHeader
                mode={mode}
                language={language}
                activeCategory={activeCategory}
                rankedCategories={result.rankedCategories}
                onCategoryChange={setSelectedCategory}
                onModeSwitch={handleModeSwitch}
                onCloseOrBack={handleCloseOrBack}
              />

              {mode === "comprehension" && (
                <ComprehensionPanel
                  language={language}
                  respond={respond}
                  customQ={customQ}
                  suggestedPrompts={result.prompts[language]?.[activeCategory] ?? []}
                  showSuggestedPrompts={showSuggestedPrompts}
                  hasAnswerForCurrentCategory={hasAnswerForCurrentCategory}
                  inputRef={inputRef}
                  onPromptSubmit={handlePromptSubmit}
                  pastInteractions={respond.pastInteractions}
                />
              )}

              {mode === "practice" && (
                <PracticePanel
                  language={language}
                  practice={practice}
                  practicePromptsData={practicePromptsData}
                  altPromptsData={altPromptsData}
                  practiceInputRef={practiceInputRef}
                  onPromptSelect={(text) => {
                    if (activeCategory) practice.startExercise(text, activeCategory);
                  }}
                  onNewActivity={() => setAltPracticeEnabled(true)}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
