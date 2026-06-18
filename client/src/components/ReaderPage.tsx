import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import Reader from "./Reader";
import { fetchDocument } from "../lib/documents";
import type { TextDocument } from "../types";

export default function ReaderPage({ userId }: { userId: string }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [doc, setDoc] = useState<TextDocument | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!id) return;
    setDoc(null);
    setError(false);
    fetchDocument(id, userId)
      .then(setDoc)
      .catch(() => setError(true));
  }, [id, userId]);

  if (!id) return null;

  if (error) {
    return (
      <div className="min-h-screen bg-[#faf9f6] flex flex-col items-center justify-center gap-3">
        <p className="text-sm text-gray-500 font-sans">
          Documento non trovato.
        </p>
        <button
          onClick={() => navigate("/")}
          className="text-sm text-gray-400 font-sans hover:text-gray-700 transition-colors"
        >
          ← Libreria
        </button>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="min-h-screen bg-[#faf9f6] flex items-center justify-center">
        <p className="text-sm text-gray-400 font-sans">Caricamento…</p>
      </div>
    );
  }

  return (
    <Reader
      key={id}
      doc={doc}
      documentId={id}
      userId={userId}
      onBack={() => navigate("/")}
    />
  );
}
