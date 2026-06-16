import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DocumentMeta } from "../../types";
import { LABELS } from "./libraryLabels";

export function DocumentRow({
  doc,
  onOpen,
  onDelete,
}: {
  doc: DocumentMeta;
  onOpen: () => void;
  onDelete: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <div className="flex items-start justify-between gap-4 py-4 border-b border-gray-100 last:border-0">
      <div className="min-w-0">
        <p className="font-serif text-gray-900 text-[1.05rem] truncate">
          {doc.title}
        </p>
        <p className="text-xs text-gray-400 font-sans mt-0.5">
          {LABELS.chars(doc.charCount)} · {LABELS.date(doc.createdAt)}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {confirming ? (
          <>
            <span className="text-xs text-gray-500 font-sans">
              {LABELS.confirmPrompt}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? "…" : LABELS.confirmDelete}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-xs h-7 px-2"
              onClick={() => setConfirming(false)}
            >
              {LABELS.cancel}
            </Button>
          </>
        ) : (
          <>
            <Button
              size="sm"
              variant="outline"
              className="text-xs h-7"
              onClick={onOpen}
            >
              {LABELS.read}
            </Button>
            <Tooltip>
              <TooltipTrigger render={
                <button
                  onClick={() => setConfirming(true)}
                  className="text-gray-300 hover:text-red-400 transition-colors text-lg leading-none"
                />
              }>
                ×
              </TooltipTrigger>
              <TooltipContent>{LABELS.deleteTitle}</TooltipContent>
            </Tooltip>
          </>
        )}
      </div>
    </div>
  );
}
