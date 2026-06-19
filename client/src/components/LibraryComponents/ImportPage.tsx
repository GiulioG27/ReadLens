import { useNavigate } from "react-router";
import { LABELS } from "./libraryLabels";
import { ImportForm } from "./ImportForm";
import type { LogEvent } from "../../hooks/useAnalytics";

export default function ImportPage({
  userId,
  logEvent,
}: {
  userId: string;
  logEvent: LogEvent;
}) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#faf9f6]">
      <header className="fixed top-0 left-0 right-0 z-10 bg-[#faf9f6] border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <button
          onClick={() => navigate("/")}
          className="text-sm text-gray-400 font-sans hover:text-gray-700 transition-colors"
        >
          ← {LABELS.header}
        </button>
      </header>

      <main className="pt-16 pb-20 px-6 flex justify-center">
        <div className="w-full max-w-[65ch] mt-10">
          <ImportForm
            userId={userId}
            onCancel={() => navigate("/")}
            onSave={(_doc, meta) => {
              logEvent("document_added", { title: meta.title, charCount: meta.charCount }, meta.id);
              navigate(`/reader/${meta.id}`);
            }}
          />
        </div>
      </main>
    </div>
  );
}
