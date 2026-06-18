import { useState } from "react";
import { Navigate, Route, Routes } from "react-router";
import ReaderPage from "./components/ReaderPage";
import Library from "./components/LibraryComponents/Library";
import ImportPage from "./components/LibraryComponents/ImportPage";

export default function App() {
  const [userId] = useState<string>(() => {
    //per adesso lo userID non importa molto, manca autenticazione
    const existing = localStorage.getItem("userId");
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem("userId", id);
    return id;
  });

  return (
    <Routes>
      <Route path="/" element={<Library userId={userId} />} />
      <Route path="/import" element={<ImportPage userId={userId} />} />
      <Route path="/reader/:id" element={<ReaderPage userId={userId} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
