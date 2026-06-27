import { X, SendHorizontal } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface CustomQuestionInputProps {
  value: string;
  canSubmit: boolean;
  inputRef: React.RefObject<HTMLTextAreaElement>;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  placeholder?: string;
}

export default function CustomQuestionInput({
  value,
  canSubmit,
  inputRef,
  onChange,
  onSubmit,
  onClose,
  placeholder,
}: CustomQuestionInputProps) {
  return (
    <div className="flex flex-col gap-1 mt-0.5 w-full">
      <div className="flex items-end gap-1.5">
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
          placeholder={placeholder ?? "Scrivi la tua domanda…"}
          rows={2}
          className="w-full resize-none rounded-md border border-gray-200 bg-white px-3 py-2 font-sans text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-300"
        />
        <div className="flex flex-col gap-1 mb-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  aria-label="Chiudi"
                  onClick={onClose}
                  className="shrink-0 p-1 text-gray-300 hover:text-gray-600 transition-colors"
                />
              }
            >
              <X size={14} />
            </TooltipTrigger>
            <TooltipContent>Chiudi</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  aria-label="Invia domanda"
                  disabled={!canSubmit}
                  onClick={() => { if (canSubmit) onSubmit(); }}
                  className="shrink-0 p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30 transition-colors"
                />
              }
            >
              <SendHorizontal size={14} />
            </TooltipTrigger>
            <TooltipContent>Invia domanda</TooltipContent>
          </Tooltip>
        </div>
      </div>
      <p className="font-sans text-[10px] text-gray-400 select-none">
        Invio per inviare · Maiusc+Invio per andare a capo · Esc per chiudere
      </p>
    </div>
  );
}
