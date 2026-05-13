import { useCallback, useState } from "react";

export interface UseCustomQuestionReturn {
  isOpen: boolean;
  value: string;
  canSubmit: boolean;
  open: () => void;
  close: () => void;
  onChange: (v: string) => void;
}

export function useCustomQuestion(): UseCustomQuestionReturn {
  const [isOpen, setIsOpen] = useState(false);
  const [value, setValue] = useState("");

  const canSubmit = value.trim().length >= 3;

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => {
    setIsOpen(false);
    setValue("");
  }, []);
  const onChange = useCallback((v: string) => setValue(v), []);

  return { isOpen, value, canSubmit, open, close, onChange };
}
