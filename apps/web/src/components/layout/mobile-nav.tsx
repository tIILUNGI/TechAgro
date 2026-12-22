"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";

export function MobileNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  const items = [
    { href: "/", label: "Visão geral", roles: null as string[] | null },
    { href: "/farms", label: "Explorações", roles: null },
    { href: "/satellite", label: "Satélite", roles: null },
    { href: "/vision", label: "Scanner CV", roles: null },
    { href: "/harvest", label: "Colheita", roles: null },
    { href: "/postharvest", label: "Pós-colheita", roles: null },
    { href: "/intelligence", label: "Inteligência", roles: null },
    { href: "/users", label: "Utilizadores", roles: ["org_admin", "admin", "super_admin"] },
    { href: "/account", label: "Conta", roles: null as string[] | null },
  ].filter((item) => !item.roles || item.roles.includes(user?.role || ""));

  return (
    <div className="lg:hidden border-b border-brand-line bg-white">
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-forest text-white text-xs font-bold">T</div>
          <span className="text-sm font-semibold text-brand-forest">TECAGRO</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-md border border-brand-line px-3 py-2 text-sm text-brand-ink"
        >
          {open ? "Fechar" : "Menu"}
        </button>
      </div>
      {open && (
        <nav className="grid grid-cols-2 gap-1 border-t border-brand-line p-3">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={cn(
                "rounded-md px-3 py-2 text-sm",
                isActive(item.href) ? "bg-[#edf4ef] text-brand-forest font-medium" : "text-brand-muted hover:bg-brand-surface"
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
