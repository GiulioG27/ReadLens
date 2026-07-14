import { Navigate, Route, Routes } from "react-router";
import ReaderPage from "./components/ReaderPage";
import Library from "./components/LibraryComponents/Library";
import ImportPage from "./components/LibraryComponents/ImportPage";
import { useAnalytics } from "./hooks/useAnalytics";

export default function App() {
  const { logEvent } = useAnalytics();

  return (
    <Routes>
      <Route path="/" element={<Library />} />
      <Route path="/import" element={<ImportPage logEvent={logEvent} />} />
      <Route path="/reader/:id" element={<ReaderPage logEvent={logEvent} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
