"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  MapPinned,
  Satellite,
  ScanEye,
  Tractor,
  PackageCheck,
  BrainCircuit,
  Sprout,
  Users,
  Settings,
  ShoppingBasket,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";

const navItems = [
  { href: "/", label: "Visão geral", icon: LayoutDashboard, roles: null as string[] | null },
  { href: "/farms", label: "Explorações", icon: MapPinned, roles: null as string[] | null },
  { href: "/satellite", label: "Monitorização satélite", icon: Satellite, roles: null as string[] | null },
  { href: "/vision", label: "Scanner visão computacional", icon: ScanEye, roles: null as string[] | null },
  { href: "/harvest", label: "Colheita", icon: Tractor, roles: null as string[] | null },
  { href: "/postharvest", label: "Pós-colheita", icon: PackageCheck, roles: null as string[] | null },  { href: "/postharvest", label: "Pós-colheita", icon: PackageCheck, roles: null as string[] | null },
  { href: "/market", label: "Mercado & Stock", icon: ShoppingBasket, roles: null as string[] | null },

  { href: "/intelligence", label: "Centro de inteligência", icon: BrainCircuit, roles: null as string[] | null },
  { href: "/users", label: "Utilizadores", icon: Users, roles: ["org_admin", "admin", "super_admin"] },
  { href: "/account", label: "Conta", icon: Settings, roles: null as string[] | null },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();

  const visibleItems = navItems.filter((item) => !item.roles || item.roles.includes(user?.role || ""));

  return (
    <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:border-r lg:border-brand-line lg:bg-white">
      <div className="flex h-16 items-center gap-3 border-b border-brand-line px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-forest text-white">
          <Sprout size={18} />
        </div>
        <div>
          <div className="text-sm font-semibold tracking-wide text-brand-forest">TECAGRO</div>
          <div className="text-[11px] text-brand-muted">Intelligent Agriculture Ecosystem</div>
        </div>
      </div>

      <div className="px-4 py-5">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-muted">
          Plataforma
        </p>
        <nav className="space-y-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                  active
                    ? "bg-[#edf4ef] text-brand-forest font-medium"
                    : "text-[#4f6158] hover:bg-[#f6f8f5] hover:text-brand-ink"
                )}
              >
                <Icon size={18} className={active ? "text-brand-green" : "text-[#708178]"} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto border-t border-brand-line px-6 py-4">
        <div className="rounded-lg bg-brand-surface p-4">
          <p className="text-xs font-medium text-brand-forest">Fundação técnica</p>
          <p className="mt-1 text-xs leading-relaxed text-brand-muted">
            Auth, RBAC básico e gestão de utilizadores activos na base técnica.
          </p>
        </div>
      </div>
    </aside>
  );
}
