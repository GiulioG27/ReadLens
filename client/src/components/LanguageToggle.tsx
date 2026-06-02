import { Button } from "@/components/ui/button";
import type { Language } from "../types";

export function LanguageToggle({
  language,
  onChange,
}: {
  language: Language;
  onChange: (lang: Language) => void;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      data-language-switch
      onClick={() => onChange(language === "it" ? "en" : "it")}
      className="text-xs font-sans select-none"
    >
      <span
        className={
          language === "it" ? "font-bold text-gray-900" : "text-gray-400"
        }
      >
        IT
      </span>
      <span className="text-gray-400"> / </span>
      <span
        className={
          language === "en" ? "font-bold text-gray-900" : "text-gray-400"
        }
      >
        EN
      </span>
    </Button>
  );
}
