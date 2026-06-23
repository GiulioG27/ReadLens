import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiPost, ApiError } from "../lib/api";

export default function Login({
  onSuccess,
}: {
  onSuccess: (userId: string, hasSeenWalkthrough: boolean) => void;
}) {
  const [participantCode, setParticipantCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = participantCode.trim();
    if (!code) return;
    setSubmitting(true);
    setError(null);
    try {
      const { id, hasSeenWalkthrough } = await apiPost<{
        id: string;
        hasSeenWalkthrough: boolean;
      }>("/api/participants/login", {
        participantCode: code,
      });
      onSuccess(id, hasSeenWalkthrough);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setError("Codice non valido.");
      } else {
        setError("Errore di connessione. Riprova.");
      }
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] flex items-center justify-center px-6">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4">
        <h1 className="font-serif text-2xl font-bold text-gray-900 mb-2">
          Codice partecipante
        </h1>
        <input
          type="text"
          value={participantCode}
          onChange={(e) => setParticipantCode(e.target.value)}
          placeholder="Inserisci il tuo codice"
          autoFocus
          className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm font-sans text-gray-800 bg-white focus:outline-none focus:ring-1 focus:ring-gray-400"
        />
        {error && <p className="text-sm text-red-500 font-sans">{error}</p>}
        <Button type="submit" size="sm" disabled={submitting || !participantCode.trim()}>
          {submitting ? "Verifica…" : "Continua"}
        </Button>
      </form>
    </div>
  );
}
