import { useState } from "react";
import Reader from "./components/Reader";
import Library from "./components/LibraryComponents/Library";
import type { TextDocument } from "./types";

type StoredDoc = TextDocument & { id: string };

export default function App() {
  const [userId] = useState<string>(() => {
    //per adesso lo userID non importa molto, manca autenticazione
    const existing = localStorage.getItem("userId");
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem("userId", id);
    return id;
  });

  const [currentDoc, setCurrentDoc] = useState<StoredDoc | null>(null);

  if (!currentDoc) {
    return (
      <Library
        userId={userId}
        onOpen={setCurrentDoc}
      />
    );
  }

  return (
    <Reader
      doc={currentDoc}
      documentId={currentDoc.id}
      userId={userId}
      onBack={() => setCurrentDoc(null)}
    />
  );
}
