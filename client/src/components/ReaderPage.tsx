import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import Reader from "./Reader";
import { fetchDocument } from "../lib/documents";
import type { TextDocument } from "../types";
import type { LogEvent } from "../hooks/useAnalytics";

export default function ReaderPage({
  userId,
  logEvent,
  hasSeenWalkthrough,
}: {
  userId: string;
  logEvent: LogEvent;
  hasSeenWalkthrough: boolean;
}) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [doc, setDoc] = useState<TextDocument | null>(null);
  const [error, setError] = useState(false);
  // Guards against StrictMode's dev-only double-invoke of this effect on mount, which would
  // otherwise log "document_opened" twice for a single real page load.
  const loggedOpenIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setDoc(null);
    setError(false);
    fetchDocument(id)
      .then((fetched) => {
        setDoc(fetched);
        if (loggedOpenIdRef.current !== id) {
          loggedOpenIdRef.current = id;
          logEvent("document_opened", { title: fetched.title }, id);
        }
      })
      .catch(() => setError(true));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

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
      logEvent={logEvent}
      hasSeenWalkthrough={hasSeenWalkthrough}
      onBack={() => navigate("/")}
    />
  );
}
