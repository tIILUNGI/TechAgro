"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import { TecagroLogo } from "@/components/brand/logo";
import { APP_NAV } from "@/lib/nav";

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const items = APP_NAV.filter((item) => !item.roles || item.roles.includes(user?.role || ""));
  const primary = items.filter((item) => item.section !== "ops");
  const ops = items.filter((item) => item.section === "ops");

  const renderItem = (item: (typeof items)[number], secondary = false) => {
    const Icon = item.icon;
    const active = pathname === item.href || pathname.startsWith(item.href + "/");
    return (
      <Link
        key={item.href}
        href={item.href}
        title={item.description}
        className={cn(
          "group flex items-center gap-3 rounded-xl px-3 transition-all duration-150",
          secondary ? "py-2 text-[12px]" : "py-2.5 text-[13px]",
          active
            ? "bg-[#A5D66F] font-semibold text-[#0b2616] shadow-[0_10px_24px_rgba(0,0,0,0.25)]"
            : secondary
            ? "text-white/55 hover:bg-white/[0.05] hover:text-white/90"
            : "text-white/65 hover:bg-white/[0.06] hover:text-white"
        )}
      >
        <span
          className={cn(
            "flex items-center justify-center rounded-lg transition-colors",
            secondary ? "h-7 w-7" : "h-8 w-8",
            active ? "bg-[#0b2616]/10" : "bg-white/[0.04] group-hover:bg-white/[0.08]"
          )}
        >
          <Icon size={secondary ? 15 : 17} className={active ? "text-[#0b2616]" : "text-white/55 group-hover:text-white/90"} />
        </span>
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <aside className="sidebar-glass thin-scrollbar-dark hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[252px] lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-white/[0.08]">
      <div className="flex h-[74px] shrink-0 items-center border-b border-white/[0.08] px-5">
        <Link href="/dashboard" className="inline-flex items-center" aria-label="TECAGRO - Painel">
          <TecagroLogo variant="light" className="h-11 w-auto max-w-[195px]" />
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4">
        <div className="space-y-1">{primary.map((item) => renderItem(item, false))}</div>
        {ops.length > 0 && (
          <div className="mt-5 border-t border-white/[0.08] pt-4">
            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">Operações do campo</p>
            <div className="space-y-1">{ops.map((item) => renderItem(item, true))}</div>
          </div>
        )}
      </nav>

      <div className="mt-auto shrink-0 space-y-2 border-t border-white/[0.08] p-4">
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0b2417]/80 p-4">
          <img src="/images/aerial-farm.jpg" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0b2417]/60 to-[#0b2417]/90" />
          <div className="relative">
            <p className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles size={15} className="text-[#A5D66F]" /> Assistente agronómico
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/60">
              Rega, pulverização e alertas calculados com dados reais.
            </p>
            <Link
              href="/intelligence"
              className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-[#A5D66F]/15 px-3 py-2 text-xs font-medium text-[#D7F29A] ring-1 ring-[#A5D66F]/25 transition-colors hover:bg-[#A5D66F]/25"
            >
              Abrir assistente
            </Link>
          </div>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-[13px] text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <LogOut size={16} />
          <span>Terminar sessão</span>
        </button>
      </div>
    </aside>
  );
}
