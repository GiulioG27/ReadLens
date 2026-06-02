import { useState } from "react";
import { useDocuments } from "../../hooks/useDocuments";
import { fetchDocument } from "../../lib/documents";
import { Button } from "@/components/ui/button";
import type { Language, TextDocument } from "../../types";
import { LABELS } from "../LibraryComponents/libraryLabels";
import { DocumentRow } from "./DocumentRow";
import { ImportForm } from "./ImportForm";
import { LanguageToggle } from "../LanguageToggle";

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
  const { documents, loading, addDocument, removeDocument } =
    useDocuments(userId);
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
        <span className="text-sm text-gray-500 font-sans tracking-wide">
          {L.header}
        </span>

        <LanguageToggle language={language} onChange={onLanguageChange} />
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
                <h1 className="font-serif text-2xl font-bold text-gray-900">
                  {L.heading}
                </h1>
                <Button size="sm" onClick={() => setView("import")}>
                  {L.add}
                </Button>
              </div>

              {loading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-16 bg-gray-100 rounded animate-pulse"
                    />
                  ))}
                </div>
              ) : documents.length === 0 ? (
                <div className="text-center py-20">
                  <p className="text-gray-400 font-sans text-sm">
                    {L.emptyText}
                  </p>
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
