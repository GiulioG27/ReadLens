import { useState } from "react";
import Reader from "./components/Reader";
import Library from "./components/LibraryComponents/Library";
import type { Language, TextDocument } from "./types";

type StoredDoc = TextDocument & { id: string };

export default function App() {
  const [language, setLanguage] = useState<Language>(
    () => (localStorage.getItem("language") as Language) ?? "en",
  );

  const [userId] = useState<string>(() => {
    //per adesso lo userID non importa molto, manca autenticazione
    const existing = localStorage.getItem("userId");
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem("userId", id);
    return id;
  });

  const [currentDoc, setCurrentDoc] = useState<StoredDoc | null>(null);

  function handleLanguageChange(language: Language) {
    localStorage.setItem("language", language);
    setLanguage(language);
  }

  if (!currentDoc) {
    return (
      <Library
        userId={userId}
        language={language}
        onLanguageChange={handleLanguageChange}
        onOpen={setCurrentDoc}
      />
    );
  }

  return (
    <Reader
      doc={currentDoc}
      documentId={currentDoc.id}
      language={language}
      onLanguageChange={handleLanguageChange}
      userId={userId}
      onBack={() => setCurrentDoc(null)}
    />
  );
}
