import { useState } from "react";
import Reader, { Language } from "./components/Reader";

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
