import { useCallback, useEffect, useState } from "react";
import { apiGet, apiDelete } from "../lib/api";
import type { AnnotationData } from "../types";
import type { LogEvent } from "./useAnalytics";

export function useAnnotations(
  userId: string,
  documentId?: string,
  logEvent?: LogEvent,
) {
  const [annotations, setAnnotations] = useState<AnnotationData[]>([]);

  function annotationsUrl() {
    let url = `/api/annotations?userId=${encodeURIComponent(userId)}`;
    if (documentId) url += `&documentId=${encodeURIComponent(documentId)}`;
    return url;
  }

  const refetch = useCallback(() => {
    if (!userId) return;
    apiGet<AnnotationData[]>(annotationsUrl())
      .then(setAnnotations)
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Failed to load annotations:", err);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, documentId]);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    apiGet<AnnotationData[]>(annotationsUrl(), controller.signal)
      .then(setAnnotations)
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Failed to load annotations:", err);
      });
    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, documentId]);

  const addAnnotation = useCallback((ann: AnnotationData) => {
    setAnnotations((prev) => [ann, ...prev]);
  }, []);

  const removeAnnotation = useCallback(async (id: string) => {
    await apiDelete(`/api/annotations/${encodeURIComponent(id)}?userId=${encodeURIComponent(userId)}`);
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    logEvent?.("annotation_removed", { annotationId: id }, documentId);
  }, [userId, documentId, logEvent]);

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
      logEvent?.("interaction_removed", { annotationId, interactionId }, documentId);
    },
    [userId, documentId, logEvent],
  );

  return { annotations, addAnnotation, refetch, removeAnnotation, removeInteraction };
}
