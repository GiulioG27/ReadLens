import { useRef, useState } from "react";
import { createDocument } from "../../lib/documents";
import { Button } from "@/components/ui/button";
import type { DocumentMeta, TextDocument } from "../../types";
import { LABELS } from "./libraryLabels";

type ImportTab = "paste" | "txt";

export function ImportForm({
  userId,
  onSave,
  onCancel,
}: {
  userId: string;
  onSave: (doc: TextDocument & { id: string }, meta: DocumentMeta) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [tab, setTab] = useState<ImportTab>("paste");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      setContent(text.replace(/\r\n/g, "\n").replace(/\r/g, "\n"));
      if (!title) setTitle(file.name.replace(/\.txt$/i, ""));
    } catch {
      setError(LABELS.fileError);
    }
    e.target.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    if (content.trim().length > 500_000) {
      setError(LABELS.tooLong);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const meta = await createDocument(
        userId,
        title.trim(),
        author.trim(),
        content.trim(),
      );
      onSave(
        {
          id: meta.id,
          title: meta.title,
          author: meta.author,
          content: content.trim(),
        },
        meta,
      );
    } catch {
      setError(LABELS.saveError);
      setSubmitting(false);
    }
  }

  const tabs: { id: ImportTab; label: string }[] = [
    { id: "paste", label: LABELS.tabs.paste },
    { id: "txt", label: LABELS.tabs.txt },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-center gap-3 mb-2">
        <button
          type="button"
          onClick={onCancel}
          className="text-sm text-gray-400 hover:text-gray-700 transition-colors"
        >
          {LABELS.breadcrumbBack}
        </button>
        <span className="text-gray-300">/</span>
        <span className="text-sm text-gray-600 font-sans">
          {LABELS.breadcrumbCurrent}
        </span>
      </div>

      <div>
        <label className="block text-xs font-sans text-gray-500 mb-1">
          {LABELS.titleLabel}
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={LABELS.titlePlaceholder}
          required
          className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm font-sans text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400"
        />
      </div>

      <div>
        <label className="block text-xs font-sans text-gray-500 mb-1">
          {LABELS.authorLabel}{" "}
          <span className="text-gray-400">{LABELS.authorOptional}</span>
        </label>
        <input
          type="text"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder={LABELS.authorPlaceholder}
          className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm font-sans text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400"
        />
      </div>

      <div>
        <div className="flex gap-1 mb-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setContent("");
              }}
              className={`text-xs font-sans px-3 py-1.5 rounded-md transition-colors ${
                tab === t.id
                  ? "bg-gray-800 text-white"
                  : "text-gray-500 hover:text-gray-800 hover:bg-gray-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "paste" && (
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={LABELS.pastePlaceholder}
            rows={12}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm font-sans text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400 resize-none"
          />
        )}

        {tab === "txt" && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-gray-200 rounded-md py-8 text-sm font-sans text-gray-400 hover:border-gray-300 hover:text-gray-500 transition-colors"
            >
              {content ? LABELS.fileLoaded(content.length) : LABELS.filePrompt(".txt")}
            </button>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-500 font-sans">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          {LABELS.cancel}
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={submitting || !title.trim() || !content.trim()}
        >
          {submitting ? LABELS.saving : LABELS.saveRead}
        </Button>
      </div>
    </form>
  );
}
