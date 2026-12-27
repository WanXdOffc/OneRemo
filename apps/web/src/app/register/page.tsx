import React, { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicNavbar } from "@/components/layout/public-navbar";

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicNavbar />
      <main className="flex flex-1 items-center justify-center">
        <Suspense
          fallback={
            <div className="py-20 text-xs text-muted-foreground">
              Memuat halaman pendaftaran...
            </div>
          }
        >
          <AuthCard mode="register" />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
