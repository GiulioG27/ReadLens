import { useRef, useState } from "react";
import { createDocument } from "../../lib/documents";
import { extractPdfText } from "../../lib/pdf";
import { Button } from "@/components/ui/button";
import type { DocumentMeta, Language, TextDocument } from "../../types";
import { LABELS } from "./libraryLabels";

type ImportTab = "paste" | "txt" | "pdf";

export function ImportForm({
  userId,
  language,
  onSave,
  onCancel,
}: {
  userId: string;
  language: Language;
  onSave: (doc: TextDocument & { id: string }, meta: DocumentMeta) => void;
  onCancel: () => void;
}) {
  const L = LABELS[language];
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
      let text: string;
      if (tab === "pdf") {
        text = await extractPdfText(file);
      } else {
        text = await file.text();
      }
      setContent(text.replace(/\r\n/g, "\n").replace(/\r/g, "\n"));
      if (!title) setTitle(file.name.replace(/\.(txt|pdf)$/i, ""));
    } catch {
      setError(L.fileError);
    }
    e.target.value = "";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    if (content.trim().length > 500_000) {
      setError(L.tooLong);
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
      setError(L.saveError);
      setSubmitting(false);
    }
  }

  const tabs: { id: ImportTab; label: string }[] = [
    { id: "paste", label: L.tabs.paste },
    { id: "txt", label: L.tabs.txt },
    { id: "pdf", label: L.tabs.pdf },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex items-center gap-3 mb-2">
        <button
          type="button"
          onClick={onCancel}
          className="text-sm text-gray-400 hover:text-gray-700 transition-colors"
        >
          {L.breadcrumbBack}
        </button>
        <span className="text-gray-300">/</span>
        <span className="text-sm text-gray-600 font-sans">
          {L.breadcrumbCurrent}
        </span>
      </div>

      <div>
        <label className="block text-xs font-sans text-gray-500 mb-1">
          {L.titleLabel}
        </label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={L.titlePlaceholder}
          required
          className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm font-sans text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400"
        />
      </div>

      <div>
        <label className="block text-xs font-sans text-gray-500 mb-1">
          {L.authorLabel}{" "}
          <span className="text-gray-400">{L.authorOptional}</span>
        </label>
        <input
          type="text"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder={L.authorPlaceholder}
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
            placeholder={L.pastePlaceholder}
            rows={12}
            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm font-sans text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400 resize-none"
          />
        )}

        {(tab === "txt" || tab === "pdf") && (
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept={tab === "pdf" ? ".pdf" : ".txt"}
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-gray-200 rounded-md py-8 text-sm font-sans text-gray-400 hover:border-gray-300 hover:text-gray-500 transition-colors"
            >
              {content
                ? L.fileLoaded(content.length)
                : L.filePrompt(tab === "pdf" ? "PDF" : ".txt")}
            </button>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-500 font-sans">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          {L.cancel}
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={submitting || !title.trim() || !content.trim()}
        >
          {submitting ? L.saving : L.saveRead}
        </Button>
      </div>
    </form>
  );
}
