import { useState } from "react";
import Reader from "./components/Reader";
import type { Language } from "./types";

export default function App() {
  const [language, setLanguage] = useState<Language>(
    () => (sessionStorage.getItem("language") as Language) ?? "it"
  );

  function handleLanguageChange(language: Language) {
    sessionStorage.setItem("language", language);
    setLanguage(language);
  }

  return <Reader language={language} onLanguageChange={handleLanguageChange} />;
}
