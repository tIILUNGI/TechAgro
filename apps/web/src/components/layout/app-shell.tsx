"use client";

import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { useAuth } from "@/components/auth/auth-provider";

const PUBLIC_PATHS = ["/login"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (isPublic) {
    return <div className="min-h-screen bg-brand-surface">{children}</div>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-surface flex items-center justify-center text-sm text-brand-muted">
        A carregar sessão...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-brand-surface flex items-center justify-center text-sm text-brand-muted">
        A redirecionar para login...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-surface">
      <MobileNav />
      <div className="flex min-h-screen items-start">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header />
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
