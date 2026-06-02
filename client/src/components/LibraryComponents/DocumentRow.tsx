import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { DocumentMeta, Language } from "../../types";
import { LABELS } from "./libraryLabels";

export function DocumentRow({
  doc,
  language,
  onOpen,
  onDelete,
}: {
  doc: DocumentMeta;
  language: Language;
  onOpen: () => void;
  onDelete: () => Promise<void>;
}) {
  const L = LABELS[language];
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
        {doc.author && (
          <p className="text-sm text-gray-500 font-sans truncate">
            {doc.author}
          </p>
        )}
        <p className="text-xs text-gray-400 font-sans mt-0.5">
          {L.chars(doc.charCount)} · {L.date(doc.createdAt)}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {confirming ? (
          <>
            <span className="text-xs text-gray-500 font-sans">
              {L.confirmPrompt}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="text-xs h-7 px-2 text-red-600 border-red-200 hover:bg-red-50"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? "…" : L.confirmDelete}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-xs h-7 px-2"
              onClick={() => setConfirming(false)}
            >
              {L.cancel}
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
              {L.read}
            </Button>
            <button
              onClick={() => setConfirming(true)}
              className="text-gray-300 hover:text-red-400 transition-colors text-lg leading-none"
              title={L.deleteTitle}
            >
              ×
            </button>
          </>
        )}
      </div>
    </div>
  );
}
