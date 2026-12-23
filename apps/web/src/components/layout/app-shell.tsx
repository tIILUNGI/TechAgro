"use client";

import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { useAuth } from "@/components/auth/auth-provider";

const PUBLIC_PATHS = ["/", "/login"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (isPublic) {
    return <div className="min-h-screen">{children}</div>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#071a10] flex items-center justify-center text-sm text-white/60">
        A carregar sessão...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#071a10] flex items-center justify-center text-sm text-white/60">
        A redirecionar para o início de sessão...
      </div>
    );
  }

  return (
    <div className="app-dark relative min-h-screen bg-[#04120b]">
      <div className="pointer-events-none fixed inset-0">
        <img src="/images/hero-field.jpg" alt="" className="h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 app-bg-overlay" />
      </div>
      <div className="relative z-10">
        <MobileNav />
        <div className="flex min-h-screen items-start">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <Header />
            <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-7">{children}</main>
          </div>
        </div>
      </div>
    </div>
  );
}
