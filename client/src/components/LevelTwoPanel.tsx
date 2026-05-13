import { useEffect, useRef, useState } from "react";
import type { TextSelection } from "../hooks/useTextSelection";
import type { Language } from "./Reader";
import { useClassification } from "../hooks/useClassification";
import { useRespond } from "../hooks/useRespond";
import { useCustomQuestion } from "../hooks/useCustomQuestion";
import { usePracticePrompts } from "../hooks/usePracticePrompts";
import { usePracticeSession } from "../hooks/usePracticeSession";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SendHorizontal, X } from "lucide-react";
import Skeleton from "react-loading-skeleton";

type Mode = "comprehension" | "practice";

const SWITCH_LABEL: Record<Mode, Record<Language, string>> = {
  comprehension: { it: "Esercitati", en: "Practice" },
  practice: { it: "Comprensione", en: "Comprehension" },
};

const ERROR_MSG: Record<Language, string> = {
  it: "Qualcosa è andato storto.",
  en: "Something went wrong.",
};

function onActivationKey(fn: () => void) {
  return (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") fn(); };
}

const CATEGORY_LABELS: Record<string, { it: string; en: string }> = {
  vocabulary: { it: "Vocabolario", en: "Vocabulary" },
  idiomatic_expression: {
    it: "Espressione idiomatica",
    en: "Idiomatic expression",
  },
  verbal_phrasal_form: {
    it: "Forma verbale/frasale",
    en: "Verbal/phrasal form",
  },
  cultural_reference: { it: "Riferimento culturale", en: "Cultural reference" },
  confusing_passage: { it: "Passaggio difficile", en: "Confusing passage" },
};

function categoryLabel(cat: string, language: Language) {
  return CATEGORY_LABELS[cat]?.[language] ?? cat;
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
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const practiceInputRef = useRef<HTMLTextAreaElement>(null);

  const {
    result,
    loading,
    error: classifyError,
  } = useClassification(selection, language);
  const respond = useRespond(selection, language);
  const customQ = useCustomQuestion();
  const practice = usePracticeSession(selection, language);

  const [practiceAnswer, setPracticeAnswer] = useState("");

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("comprehension");
  const [practiceEnabled, setPracticeEnabled] = useState(false);

  const activeCategory = selectedCategory ?? result?.category;

  const practicePromptsData = usePracticePrompts(
    selection,
    activeCategory ?? null,
    practiceEnabled,
  );

  // Initialise selectedCategory once classification arrives
  useEffect(() => {
    if (result) setSelectedCategory(result.category);
  }, [result]);

  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, []);

  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("[data-language-switch]")) return;
      if (!panelRef.current?.contains(e.target as Node)) onClose();
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [onClose]);

  useEffect(() => {
    if (customQ.isOpen) inputRef.current?.focus();
  }, [customQ.isOpen]);

  useEffect(() => {
    if (practice.phase === "awaiting-answer") practiceInputRef.current?.focus();
  }, [practice.phase]);

  const exploreLabel = language === "it" ? "Esplora come:" : "Explore as:";

  const onAnsweredCategory =
    respond.result !== null && activeCategory === respond.respondCategory;
  const showInitialPrompts =
    !respond.submittedPrompt ||
    (respond.result !== null && !onAnsweredCategory);

  const handlePromptSubmit = (promptText: string) => {
    if (!activeCategory) return;
    customQ.close();
    respond.submit(promptText, activeCategory);
  };

  const handlePracticePromptSelect = (promptText: string) => {
    if (!activeCategory) return;
    practice.startExercise(promptText, activeCategory);
  };

  return (
    <div
      ref={panelRef}
      className="w-full"
      onMouseDown={(e) => {
        // Prevent mousedown from collapsing the text selection; CustomQuestionInput textarea is exempt so it can receive focus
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
              {/* Category selector */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {mode === "practice" ? (
                    <span className="font-sans text-xs text-gray-400">
                      {language === "it"
                        ? "Scegli un'attività per esercitarti:"
                        : "Choose an activity to practice:"}
                    </span>
                  ) : (
                    <>
                      <span className="font-sans text-xs text-gray-400">
                        {exploreLabel}
                      </span>
                      <div ref={menuRef} className="relative">
                        <Badge
                          variant="secondary"
                          role="button"
                          tabIndex={0}
                          onClick={() => setMenuOpen((o) => !o)}
                          onKeyDown={onActivationKey(() => setMenuOpen((o) => !o))}
                          className="cursor-pointer select-none text-xs uppercase tracking-wide hover:bg-muted transition-colors w-[14rem]"
                        >
                          {categoryLabel(activeCategory, language)} ▾
                        </Badge>
                        {menuOpen && (
                          <div className="absolute left-0 top-full mt-1 z-20 w-fit rounded-md border border-gray-200 bg-white shadow-md py-1">
                            {result.rankedCategories.map(({ category }) => (
                              <button
                                key={category}
                                onClick={() => {
                                  setSelectedCategory(category);
                                  setMenuOpen(false);
                                }}
                                className={`w-full text-left px-3 py-1.5 text-xs font-sans hover:bg-muted transition-colors ${
                                  category === activeCategory
                                    ? "font-semibold text-gray-900"
                                    : "text-gray-600"
                                }`}
                              >
                                {categoryLabel(category, language)}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs font-medium text-gray-500 hover:text-gray-800 hover:bg-muted"
                    onClick={() => {
                      const next =
                        mode === "comprehension" ? "practice" : "comprehension";
                      setMode(next);
                      if (next === "practice") setPracticeEnabled(true);
                      if (next === "comprehension") practice.reset();
                    }}
                  >
                    {SWITCH_LABEL[mode][language]}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0 text-gray-400"
                    onClick={() => {
                      if (mode === "practice" && practice.submittedPrompt !== null) practice.reset();
                      else onClose();
                    }}
                  >
                    <X size={14} />
                  </Button>
                </div>
              </div>

              {/* Submitted prompt badge + answer (comprehension only) */}
              {mode === "comprehension" && (
                <>
                  {respond.submittedPrompt &&
                    (respond.loading || respond.result) && (
                      <div>
                        <Badge
                          variant="default"
                          className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default"
                        >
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

              {/* Initial prompts (comprehension): before first answer, or when browsing a different category */}
              {showInitialPrompts && !respond.loading && mode === "comprehension" && (
                <PromptBadgeList
                  prompts={result.prompts[language]?.[activeCategory] ?? []}
                  onSelect={handlePromptSubmit}
                />
              )}

              {/* Practice mode content */}
              {mode === "practice" && (
                <>
                  {/* Phase: idle — show prompt badges */}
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
                        onSelect={handlePracticePromptSelect}
                      />
                    )
                  )}

                  {/* Phase: loading-incipit — skeleton */}
                  {practice.phase === "loading-incipit" && <Skeleton count={2} />}

                  {/* Phase: exercise started */}
                  {practice.phase !== "idle" && practice.submittedPrompt && (
                    <>
                      {/* Selected prompt badge */}
                      <div>
                        <Badge
                          variant="default"
                          className="h-auto py-1 px-2.5 text-xs whitespace-normal cursor-default"
                        >
                          {practice.submittedPrompt}
                        </Badge>
                      </div>

                      {/* Exercise incipit */}
                      {practice.incipit && (
                        <p className="font-sans text-sm text-gray-800 leading-relaxed">
                          {practice.incipit}
                        </p>
                      )}

                      {/* Chat messages */}
                      {practice.messages.length > 0 && (
                        <div className="flex flex-col gap-2">
                          {practice.messages.map((msg, i) =>
                            msg.role === "user" ? (
                              <div key={i} className="flex justify-end">
                                <p className="font-sans text-xs text-gray-800 bg-gray-100 rounded-lg px-3 py-1.5 max-w-[85%]">
                                  {msg.text}
                                </p>
                              </div>
                            ) : (
                              <div key={i} className="flex justify-start">
                                <p className="font-sans text-sm text-gray-800 leading-relaxed">
                                  {msg.text}
                                </p>
                              </div>
                            )
                          )}
                        </div>
                      )}

                      {/* Feedback loading */}
                      {practice.phase === "loading-feedback" && <Skeleton count={2} />}

                      {/* Error */}
                      {practice.error && practice.phase !== "loading-feedback" && (
                        <p className="font-sans text-sm text-red-500">{ERROR_MSG[language]}</p>
                      )}

                      {/* Answer input */}
                      {practice.phase === "awaiting-answer" && (
                        <CustomQuestionInput
                          language={language}
                          value={practiceAnswer}
                          canSubmit={practiceAnswer.trim().length >= 3}
                          inputRef={practiceInputRef}
                          placeholder={language === "it" ? "Scrivi qui…" : "Write here…"}
                          onChange={setPracticeAnswer}
                          onSubmit={() => {
                            const trimmed = practiceAnswer.trim();
                            if (trimmed.length >= 3) {
                              setPracticeAnswer("");
                              practice.submitAnswer(trimmed);
                            }
                          }}
                          onClose={practice.reset}
                        />
                      )}
                    </>
                  )}
                </>
              )}

              {/* Follow-up prompts: only when viewing the category the answer was generated for */}
              {respond.result && !respond.loading && onAnsweredCategory && (
                <PromptBadgeList
                  prompts={respond.result.followUpPrompts[language].map(
                    (label) => ({ label }),
                  )}
                  onSelect={handlePromptSubmit}
                />
              )}

              {/* Custom question */}
              {!respond.loading && mode === "comprehension" && (
                !customQ.isOpen ? (
                  <Badge
                    variant="outline"
                    role="button"
                    tabIndex={0}
                    onClick={customQ.open}
                    onKeyDown={onActivationKey(customQ.open)}
                    className="cursor-pointer h-auto py-1 px-2.5 text-xs whitespace-normal hover:bg-muted hover:text-muted-foreground transition-colors"
                  >
                    {language === "it"
                      ? "Ho un'altra domanda…"
                      : "I have a different question…"}
                  </Badge>
                ) : (
                  <CustomQuestionInput
                    language={language}
                    value={customQ.value}
                    canSubmit={customQ.canSubmit}
                    inputRef={inputRef}
                    onChange={customQ.onChange}
                    onSubmit={() => handlePromptSubmit(customQ.value.trim())}
                    onClose={customQ.close}
                  />
                )
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
