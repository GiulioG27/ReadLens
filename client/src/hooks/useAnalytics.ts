import { useCallback } from "react";

export function useAnalytics() {
  const logEvent = useCallback(
    (eventType: string, payload?: Record<string, unknown>, documentId?: string) => {
      // Deliberately not using apiPost: its automatic retry-on-failure is right for
      // user-facing calls but wrong here — a retry after a lost response would silently
      // write a second, indistinguishable event row, since logging has no idempotency key.
      fetch("/api/analytics/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ documentId, eventType, payload }),
      }).catch(() => {});
    },
    [],
  );

  return { logEvent };
}

export type LogEvent = ReturnType<typeof useAnalytics>["logEvent"];
