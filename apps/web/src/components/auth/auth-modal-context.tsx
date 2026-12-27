"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { AuthModal } from "./auth-modal";

interface AuthModalContextValue {
  openAuthModal: (options?: {
    tab?: "login" | "register";
    nextPath?: string;
  }) => void;
  closeAuthModal: () => void;
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

export function AuthModalProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"login" | "register">("login");
  const [nextPath, setNextPath] = useState<string>("/dashboard");

  const openAuthModal = useCallback(
    (options?: { tab?: "login" | "register"; nextPath?: string }) => {
      setTab(options?.tab ?? "login");
      setNextPath(options?.nextPath ?? "/dashboard");
      setOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setOpen(false);
  }, []);

  const value = useMemo(
    () => ({ openAuthModal, closeAuthModal }),
    [openAuthModal, closeAuthModal]
  );

  return (
    <AuthModalContext.Provider value={value}>
      {children}
      <AuthModal
        open={open}
        initialTab={tab}
        nextPath={nextPath}
        onClose={closeAuthModal}
      />
    </AuthModalContext.Provider>
  );
}

export function useAuthModal(): AuthModalContextValue {
  const ctx = useContext(AuthModalContext);
  if (!ctx) {
    throw new Error("useAuthModal harus dipanggil di dalam <AuthModalProvider>.");
  }
  return ctx;
}
