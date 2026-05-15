import { X, SendHorizontal } from "lucide-react";
import type { Language } from "../../types";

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

export default function CustomQuestionInput({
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
          onClick={() => { if (canSubmit) onSubmit(); }}
          className="shrink-0 text-gray-400 hover:text-gray-600 disabled:opacity-30 transition-colors"
        >
          <SendHorizontal size={14} />
        </button>
      </div>
    </div>
  );
}
