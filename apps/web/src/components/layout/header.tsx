"use client";

import { Bell, LogOut, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";

const titles: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Visão geral", subtitle: "Acompanhe o estado operacional do ecossistema TECAGRO." },
  "/farms": { title: "Explorações agrícolas", subtitle: "Registe e consulte explorações e parcelas ligadas ao backend." },
  "/users": { title: "Utilizadores", subtitle: "Gestão de acessos e perfis da organização." },
  "/account": { title: "Conta", subtitle: "Segurança da conta e registos de auditoria." },
  "/satellite": { title: "Monitorização satélite", subtitle: "Observações NDVI, NDMI, EVI e dados climáticos por parcela." },
  "/vision": { title: "Scanner de visão computacional", subtitle: "Análises de imagem com modelo experimental transparente." },
  "/harvest": { title: "Gestão de colheita", subtitle: "Planeamento e registo de colheitas por lote." },
  "/postharvest": { title: "Pós-colheita", subtitle: "Qualidade, lotes e armazenamento pós-colheita." },
  "/market": { title: "Mercado & Stock", subtitle: "Stock, listagens e encomendas ligadas à produção." },
  "/intelligence": { title: "Centro de inteligência", subtitle: "Alertas e recomendações baseados em regras transparentes." },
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
    <header className="sticky top-0 z-20 border-b border-white/10 bg-[#081a11]/55 backdrop-blur-xl">
      <div className="flex h-20 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="min-w-0">
          <p className="hidden text-[11px] font-medium uppercase tracking-[0.18em] text-[#A5D66F]/80 sm:block">TECAGRO</p>
          <h1 className="truncate text-lg font-semibold text-white">{meta.title}</h1>
          <p className="hidden truncate text-sm text-white/50 md:block">{meta.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden xl:flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white/40">
            <Search size={16} />
            <span>Pesquisar na plataforma</span>
          </div>

          <Link
            href="/intelligence"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white"
            aria-label="Notificações"
            title="Ver alertas e notificações"
          >
            <Bell size={18} />
          </Link>

          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A5D66F]/20 text-xs font-semibold text-[#CFEA9A] ring-1 ring-[#A5D66F]/30">
              {initials(user?.full_name)}
            </div>
            <div className="hidden text-left sm:block">
              <div className="max-w-[160px] truncate text-sm font-medium leading-tight text-white">{user?.full_name || "Utilizador"}</div>
              <div className="max-w-[160px] truncate text-[11px] leading-tight text-white/45">{user?.role || "-"}</div>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/55 hover:bg-white/10 hover:text-white"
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
