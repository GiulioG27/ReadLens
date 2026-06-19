import { useState } from "react";
import { Navigate, Route, Routes } from "react-router";
import ReaderPage from "./components/ReaderPage";
import Library from "./components/LibraryComponents/Library";
import ImportPage from "./components/LibraryComponents/ImportPage";
import Login from "./components/Login";
import { useAnalytics } from "./hooks/useAnalytics";

export default function App() {
  const [userId, setUserId] = useState<string | null>(() =>
    localStorage.getItem("userId"),
  );
  const { logEvent } = useAnalytics(userId ?? "");

  if (!userId) {
    return <Login onSuccess={setUserId} />;
  }

  return (
    <Routes>
      <Route path="/" element={<Library userId={userId} />} />
      <Route
        path="/import"
        element={<ImportPage userId={userId} logEvent={logEvent} />}
      />
      <Route
        path="/reader/:id"
        element={<ReaderPage userId={userId} logEvent={logEvent} />}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
