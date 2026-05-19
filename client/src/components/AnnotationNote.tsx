import { useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useClickOutside } from "../hooks/useClickOutside";
import type { AnnotationData, Language } from "../types";

export default function AnnotationNote({
  annotation,
  language,
  onClose,
}: {
  annotation: AnnotationData;
  language: Language;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, onClose);

  return (
    <div ref={ref} className="w-full">
      <Card className="shadow-md p-0">
        <CardContent className="p-4 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-2">
            <p className="font-serif text-sm italic text-gray-500 leading-snug">
              "{annotation.selection}"
            </p>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 shrink-0 text-gray-400"
              onClick={onClose}
            >
              ✕
            </Button>
          </div>
          <p className="font-sans text-sm text-gray-700 leading-relaxed">
            {annotation.minimalResponse[language]}
          </p>
          {annotation.interactions && annotation.interactions.length > 0 && (
            <div className="mt-1 flex flex-col gap-3 border-t border-gray-100 pt-3">
              {annotation.interactions.map((interaction) => (
                <div key={interaction.id} className="flex flex-col gap-1">
                  <p className="font-sans text-xs text-gray-400 font-medium">
                    {interaction.prompt}
                  </p>
                  <p className="font-sans text-sm text-gray-700 leading-relaxed">
                    {interaction.response}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
