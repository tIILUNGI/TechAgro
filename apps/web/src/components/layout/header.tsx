"use client";

import { Bell, LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";

const titles: Record<string, { title: string; subtitle: string }> = {
  "/": { title: "Visão geral", subtitle: "Acompanhe o estado operacional do ecossistema TECAGRO." },
  "/farms": { title: "Explorações agrícolas", subtitle: "Registe e consulte explorações e parcelas ligadas ao backend." },
  "/users": { title: "Utilizadores", subtitle: "Gestão de acessos e roles da organização." },
  "/account": { title: "Conta", subtitle: "Segurança da conta e registos de auditoria." },
  "/satellite": { title: "Monitorização satélite", subtitle: "Base preparada para observações NDVI, NDMI e EVI." },
  "/vision": { title: "Scanner de visão computacional", subtitle: "Base preparada para inferência de maturação e qualidade." },
  "/harvest": { title: "Gestão de colheita", subtitle: "Base preparada para planeamento e registo de colheitas." },
  "/postharvest": { title: "Pós-colheita", subtitle: "Base preparada para qualidade, lotes e armazenamento." },
  "/intelligence": { title: "Centro de inteligência", subtitle: "Base preparada para recomendações e risco agrícola." },
};

function initials(name?: string) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || "").join("") || "U";
}

export function Header() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const meta = titles[pathname] || { title: "TECAGRO", subtitle: "Plataforma de inteligência agrícola." };

  return (
    <header className="sticky top-0 z-20 border-b border-brand-line bg-[#fbfcfa]/90 backdrop-blur">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold text-brand-ink">{meta.title}</h1>
          <p className="hidden truncate text-sm text-brand-muted sm:block">{meta.subtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 rounded-lg border border-brand-line bg-white px-3 py-2">
            <span className="h-2 w-2 rounded-full bg-brand-green" />
            <span className="text-xs text-brand-muted">Sessão</span>
            <span className="text-xs font-medium text-brand-ink">{user?.role || "—"}</span>
          </div>

          <button
            type="button"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-brand-line bg-white text-brand-muted hover:text-brand-ink"
            aria-label="Notificações"
            title="Notificações (sem eventos configurados)"
          >
            <Bell size={18} />
          </button>

          <div className="flex items-center gap-3 rounded-lg border border-brand-line bg-white px-2.5 py-1.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e7efe9] text-xs font-semibold text-brand-forest">
              {initials(user?.full_name)}
            </div>
            <div className="hidden text-left sm:block">
              <div className="text-sm font-medium text-brand-ink leading-tight">{user?.full_name || "Utilizador"}</div>
              <div className="text-[11px] text-brand-muted leading-tight">{user?.email || "—"}</div>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-md text-brand-muted hover:bg-[#f6f8f5] hover:text-brand-ink"
              title="Terminar sessão"
              aria-label="Terminar sessão"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
