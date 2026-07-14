import { useCallback, useEffect, useState } from "react";
import { apiGet, apiDelete, apiPatch } from "../lib/api";
import type { AnnotationData } from "../types";
import type { LogEvent } from "./useAnalytics";

export function useAnnotations(
  documentId?: string,
  logEvent?: LogEvent,
) {
  const [annotations, setAnnotations] = useState<AnnotationData[]>([]);

  function annotationsUrl() {
    let url = `/api/annotations`;
    if (documentId) url += `?documentId=${encodeURIComponent(documentId)}`;
    return url;
  }

  const refetch = useCallback(() => {
    apiGet<AnnotationData[]>(annotationsUrl())
      .then(setAnnotations)
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Failed to load annotations:", err);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  useEffect(() => {
    const controller = new AbortController();
    apiGet<AnnotationData[]>(annotationsUrl(), controller.signal)
      .then(setAnnotations)
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        console.error("Failed to load annotations:", err);
      });
    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId]);

  const addAnnotation = useCallback((ann: AnnotationData) => {
    setAnnotations((prev) => [ann, ...prev]);
  }, []);

  const removeAnnotation = useCallback(async (id: string) => {
    await apiDelete(`/api/annotations/${encodeURIComponent(id)}`);
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    logEvent?.("annotation_removed", { annotationId: id }, documentId);
  }, [documentId, logEvent]);

  const removeInteraction = useCallback(
    async (annotationId: string, interactionId: string) => {
      await apiDelete(`/api/interactions/${encodeURIComponent(interactionId)}`);
      setAnnotations((prev) =>
        prev.map((a) =>
          a.id === annotationId
            ? { ...a, interactions: a.interactions?.filter((i) => i.id !== interactionId) }
            : a,
        ),
      );
      logEvent?.("interaction_removed", { annotationId, interactionId }, documentId);
    },
    [documentId, logEvent],
  );

  const updateInteractionSaved = useCallback(
    async (annotationId: string, interactionId: string, savedToNote: boolean) => {
      await apiPatch(`/api/interactions/${encodeURIComponent(interactionId)}/saved`, { savedToNote });
      setAnnotations((prev) =>
        prev.map((a) =>
          a.id !== annotationId
            ? a
            : {
                ...a,
                interactions: a.interactions?.map((i) =>
                  i.id !== interactionId ? i : { ...i, savedToNote },
                ),
              },
        ),
      );
    },
    [],
  );

  return { annotations, addAnnotation, refetch, removeAnnotation, removeInteraction, updateInteractionSaved };
}
