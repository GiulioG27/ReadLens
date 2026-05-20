import { useCallback, useEffect, useState } from "react";
import { apiGet, apiDelete } from "../lib/api";
import type { AnnotationData } from "../types";

export function useAnnotations(userId: string) {
  const [annotations, setAnnotations] = useState<AnnotationData[]>([]);

  const refetch = useCallback(() => {
    if (!userId) return;
    apiGet<AnnotationData[]>(`/api/annotations?userId=${encodeURIComponent(userId)}`)
      .then(setAnnotations)
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Failed to load annotations:", err);
      });
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    apiGet<AnnotationData[]>(
      `/api/annotations?userId=${encodeURIComponent(userId)}`,
      controller.signal,
    )
      .then(setAnnotations)
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Failed to load annotations:", err);
      });
    return () => controller.abort();
  }, [userId]);

  const addAnnotation = useCallback((ann: AnnotationData) => {
    setAnnotations((prev) => [ann, ...prev]);
  }, []);

  const removeAnnotation = useCallback(async (id: string) => {
    await apiDelete(`/api/annotations/${encodeURIComponent(id)}?userId=${encodeURIComponent(userId)}`);
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
  }, [userId]);

  const removeInteraction = useCallback(
    async (annotationId: string, interactionId: string) => {
      await apiDelete(`/api/interactions/${encodeURIComponent(interactionId)}?userId=${encodeURIComponent(userId)}`);
      setAnnotations((prev) =>
        prev.map((a) =>
          a.id === annotationId
            ? { ...a, interactions: a.interactions?.filter((i) => i.id !== interactionId) }
            : a,
        ),
      );
    },
    [userId],
  );

  return { annotations, addAnnotation, refetch, removeAnnotation, removeInteraction };
}
