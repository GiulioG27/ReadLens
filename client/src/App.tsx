import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router";
import ReaderPage from "./components/ReaderPage";
import Library from "./components/LibraryComponents/Library";
import ImportPage from "./components/LibraryComponents/ImportPage";
import Login from "./components/Login";
import { useAnalytics } from "./hooks/useAnalytics";
import { apiGet } from "./lib/api";

type AuthState = "checking" | "authenticated" | "unauthenticated";

export default function App() {
  const [authState, setAuthState] = useState<AuthState>("checking");
  const [userId, setUserId] = useState<string | null>(null);
  const [hasSeenWalkthrough, setHasSeenWalkthrough] = useState(true);
  const { logEvent } = useAnalytics();

  useEffect(() => {
    apiGet<{ id: string; hasSeenWalkthrough: boolean }>("/api/participants/me")
      .then(({ id, hasSeenWalkthrough }) => {
        setUserId(id);
        setHasSeenWalkthrough(hasSeenWalkthrough);
        setAuthState("authenticated");
      })
      .catch(() => setAuthState("unauthenticated"));
  }, []);

  if (authState === "checking") {
    return <div className="min-h-screen bg-[#faf9f6]" />;
  }

  if (authState === "unauthenticated" || !userId) {
    return (
      <Login
        onSuccess={(id, seenWalkthrough) => {
          setUserId(id);
          setHasSeenWalkthrough(seenWalkthrough);
          setAuthState("authenticated");
        }}
      />
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Library userId={userId} />} />
      <Route
        path="/import"
        element={<ImportPage logEvent={logEvent} />}
      />
      <Route
        path="/reader/:id"
        element={
          <ReaderPage
            userId={userId}
            logEvent={logEvent}
            hasSeenWalkthrough={hasSeenWalkthrough}
          />
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
