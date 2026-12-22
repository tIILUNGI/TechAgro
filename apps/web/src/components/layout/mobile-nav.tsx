"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import { TecagroLogo } from "@/components/brand/logo";

export function MobileNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  const items = [
    { href: "/dashboard", label: "Visão geral", roles: null as string[] | null },
    { href: "/farms", label: "Explorações", roles: null as string[] | null },
    { href: "/satellite", label: "Satélite", roles: null as string[] | null },
    { href: "/vision", label: "Scanner CV", roles: null as string[] | null },
    { href: "/harvest", label: "Colheita", roles: null as string[] | null },
    { href: "/postharvest", label: "Pós-colheita", roles: null as string[] | null },
    { href: "/market", label: "Mercado", roles: null as string[] | null },
    { href: "/intelligence", label: "Inteligência", roles: null as string[] | null },
    { href: "/users", label: "Utilizadores", roles: ["org_admin", "admin", "super_admin"] },
    { href: "/account", label: "Conta", roles: null as string[] | null },
  ].filter((item) => !item.roles || item.roles.includes(user?.role || ""));

  return (
    <div className="lg:hidden border-b border-white/10 bg-[#081a11]/80 backdrop-blur-xl">
      <div className="flex items-center justify-between px-4 py-3">
        <Link href="/dashboard" className="flex items-center" aria-label="TECAGRO">
          <TecagroLogo variant="light" className="h-9 w-auto" />
        </Link>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {open && (
        <nav className="grid grid-cols-2 gap-1 border-t border-white/10 p-3">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={cn(
                "rounded-xl px-3 py-2.5 text-sm",
                isActive(item.href) ? "bg-[#A5D66F] text-[#0b2417] font-medium" : "text-white/70 hover:bg-white/5 hover:text-white"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
