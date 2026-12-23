"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogOut, Menu, UserRound, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import { TecagroLogo } from "@/components/brand/logo";
import { APP_NAV } from "@/lib/nav";

export function MobileNav() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  const items = APP_NAV.filter((item) => !item.roles || item.roles.includes(user?.role || ""));
  const primary = items.filter((item) => item.section !== "ops");
  const ops = items.filter((item) => item.section === "ops");

  const renderLink = (item: (typeof items)[number], secondary = false) => {
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setOpen(false)}
        className={cn(
          "flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors",
          secondary && "text-[13px]",
          isActive(item.href)
            ? "bg-[#A5D66F] font-semibold text-[#0b2616]"
            : secondary
            ? "text-white/65 hover:bg-white/[0.06] hover:text-white"
            : "text-white/75 hover:bg-white/[0.06] hover:text-white"
        )}
      >
        <Icon size={15} />
        {item.label}
      </Link>
    );
  };

  return (
    <div className="topbar-glass border-b border-white/[0.08] lg:hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <Link href="/dashboard" className="inline-flex items-center" aria-label="TECAGRO">
          <TecagroLogo variant="light" className="h-9 w-auto max-w-[160px]" />
        </Link>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-white"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {open && (
        <nav className="border-t border-white/[0.08] p-3">
          <div className="grid grid-cols-2 gap-1.5">{primary.map((item) => renderLink(item, false))}</div>
          {ops.length > 0 && (
            <div className="mt-3 border-t border-white/[0.08] pt-3">
              <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">Operações do campo</p>
              <div className="grid grid-cols-2 gap-1.5">{ops.map((item) => renderLink(item, true))}</div>
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-white/[0.08] pt-3">
            <Link
              href="/account"
              onClick={() => setOpen(false)}
              className={cn(
                "col-span-2 flex items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-sm transition-colors",
                isActive("/account") ? "bg-[#A5D66F] font-semibold text-[#0b2616]" : "text-white/75 hover:bg-white/[0.06] hover:text-white"
              )}
            >
              <UserRound size={15} /> Conta e segurança
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-sm text-white/70 hover:bg-white/[0.06] hover:text-white"
            >
              <LogOut size={15} /> Terminar sessão
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
