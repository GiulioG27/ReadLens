import { useRef, useState } from "react";
import { useDocuments } from "../hooks/useDocuments";
import { fetchDocument, createDocument } from "../lib/documents";
import { extractPdfText } from "../lib/pdf";
import { Button } from "@/components/ui/button";
import type { DocumentMeta, Language, TextDocument } from "../types";
import { LABELS } from "./libraryLabels";

type ImportTab = "paste" | "txt" | "pdf";

function DocumentRow({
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
        <p className="font-serif text-gray-900 text-[1.05rem] truncate">{doc.title}</p>
        {doc.author && (
          <p className="text-sm text-gray-500 font-sans truncate">{doc.author}</p>
        )}
        <p className="text-xs text-gray-400 font-sans mt-0.5">
          {L.chars(doc.charCount)} · {L.date(doc.createdAt)}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {confirming ? (
          <>
            <span className="text-xs text-gray-500 font-sans">{L.confirmPrompt}</span>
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
            <Button size="sm" variant="outline" className="text-xs h-7" onClick={onOpen}>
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

function ImportForm({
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
      const meta = await createDocument(userId, title.trim(), author.trim(), content.trim());
      onSave(
        { id: meta.id, title: meta.title, author: meta.author, content: content.trim() },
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
        <span className="text-sm text-gray-600 font-sans">{L.breadcrumbCurrent}</span>
      </div>

      <div>
        <label className="block text-xs font-sans text-gray-500 mb-1">{L.titleLabel}</label>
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
          {L.authorLabel} <span className="text-gray-400">{L.authorOptional}</span>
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
              onClick={() => { setTab(t.id); setContent(""); }}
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

export default function Library({
  userId,
  language,
  onLanguageChange,
  onOpen,
}: {
  userId: string;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onOpen: (doc: TextDocument & { id: string }) => void;
}) {
  const L = LABELS[language];
  const { documents, loading, addDocument, removeDocument } = useDocuments(userId);
  const [view, setView] = useState<"list" | "import">("list");
  const [openingId, setOpeningId] = useState<string | null>(null);

  async function handleOpen(id: string) {
    setOpeningId(id);
    try {
      const doc = await fetchDocument(id, userId);
      onOpen(doc);
    } catch {
      setOpeningId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      <header className="fixed top-0 left-0 right-0 z-10 bg-[#faf9f6] border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <span className="text-sm text-gray-500 font-sans tracking-wide">{L.header}</span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onLanguageChange(language === "it" ? "en" : "it")}
          className="text-xs font-sans select-none"
        >
          <span className={language === "it" ? "font-bold text-gray-900" : "text-gray-400"}>IT</span>
          <span className="text-gray-400"> / </span>
          <span className={language === "en" ? "font-bold text-gray-900" : "text-gray-400"}>EN</span>
        </Button>
      </header>

      <main className="pt-16 pb-20 px-6 flex justify-center">
        <div className="w-full max-w-[65ch] mt-10">
          {view === "import" ? (
            <ImportForm
              userId={userId}
              language={language}
              onCancel={() => setView("list")}
              onSave={(doc, meta) => {
                addDocument(meta);
                onOpen(doc);
              }}
            />
          ) : (
            <>
              <div className="flex items-center justify-between mb-6">
                <h1 className="font-serif text-2xl font-bold text-gray-900">{L.heading}</h1>
                <Button size="sm" onClick={() => setView("import")}>{L.add}</Button>
              </div>

              {loading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-16 bg-gray-100 rounded animate-pulse" />
                  ))}
                </div>
              ) : documents.length === 0 ? (
                <div className="text-center py-20">
                  <p className="text-gray-400 font-sans text-sm">{L.emptyText}</p>
                  <button
                    onClick={() => setView("import")}
                    className="mt-3 text-sm font-sans text-gray-600 underline hover:text-gray-900"
                  >
                    {L.emptyAction}
                  </button>
                </div>
              ) : (
                <div>
                  {documents.map((doc) => (
                    <DocumentRow
                      key={doc.id}
                      doc={doc}
                      language={language}
                      onOpen={() => handleOpen(doc.id)}
                      onDelete={() => removeDocument(doc.id)}
                    />
                  ))}
                  {openingId && (
                    <p className="text-center text-xs text-gray-400 font-sans mt-4">
                      {L.loading}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
