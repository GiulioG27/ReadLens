import { useState } from "react";
import Reader from "./components/Reader";
import type { Language } from "./types";

export default function App() {
  const [language, setLanguage] = useState<Language>(
    () => (localStorage.getItem("language") as Language) ?? "en"
  );

  const [userId] = useState<string>(() => {
    const existing = localStorage.getItem("userId");
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem("userId", id);
    return id;
  });

  function handleLanguageChange(language: Language) {
    localStorage.setItem("language", language);
    setLanguage(language);
  }

  return (
    <Reader
      language={language}
      onLanguageChange={handleLanguageChange}
      userId={userId}
    />
  );
}
