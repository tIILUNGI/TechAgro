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
  Users,
  Settings,
  ShoppingBasket,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import { TecagroLogo } from "@/components/brand/logo";

type NavItem = { href: string; label: string; icon: any; roles: string[] | null };

const groups: { label: string; items: NavItem[] }[] = [
  {
    label: "Painel",
    items: [
      { href: "/dashboard", label: "Visão geral", icon: LayoutDashboard, roles: null },
      { href: "/intelligence", label: "Centro de inteligência", icon: BrainCircuit, roles: null },
    ],
  },
  {
    label: "Operações",
    items: [
      { href: "/farms", label: "Explorações", icon: MapPinned, roles: null },
      { href: "/satellite", label: "Monitorização satélite", icon: Satellite, roles: null },
      { href: "/vision", label: "Scanner visão", icon: ScanEye, roles: null },
      { href: "/harvest", label: "Colheita", icon: Tractor, roles: null },
      { href: "/postharvest", label: "Pós-colheita", icon: PackageCheck, roles: null },
      { href: "/market", label: "Mercado & Stock", icon: ShoppingBasket, roles: null },
    ],
  },
  {
    label: "Sistema",
    items: [
      { href: "/users", label: "Utilizadores", icon: Users, roles: ["org_admin", "admin", "super_admin"] },
      { href: "/account", label: "Conta", icon: Settings, roles: null },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <aside className="hidden lg:flex lg:w-[260px] lg:shrink-0 lg:flex-col lg:border-r lg:border-white/[0.08] lg:bg-[#0a1f14]/80 lg:backdrop-blur-2xl lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
      <div className="flex h-[76px] items-center border-b border-white/[0.08] px-5 shrink-0">
        <Link href="/dashboard" className="flex items-center gap-2" aria-label="TECAGRO">
          <TecagroLogo variant="light" className="h-12 w-auto max-w-[200px]" />
        </Link>
      </div>

      <div className="flex-1 px-3 py-5 space-y-6">
        {groups.map((group) => {
          const visible = group.items.filter((item) => !item.roles || item.roles.includes(user?.role || ""));
          if (visible.length === 0) return null;
          return (
            <div key={group.label}>
              <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/30">
                {group.label}
              </p>
              <nav className="space-y-1">
                {visible.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-all duration-150",
                        active
                          ? "bg-[#9CCC65] text-[#0b2616] font-semibold shadow-[0_8px_20px_rgba(0,0,0,0.18)]"
                          : "text-white/60 hover:bg-white/[0.06] hover:text-white"
                      )}
                    >
                      <span className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
                        active ? "bg-[#0b2616]/10" : "bg-white/[0.04] group-hover:bg-white/[0.08]"
                      )}>
                        <Icon size={17} className={active ? "text-[#0b2616]" : "text-white/55 group-hover:text-white/85"} />
                      </span>
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          );
        })}
      </div>

      <div className="mt-auto border-t border-white/[0.08] p-4 shrink-0 space-y-3">
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#9CCC65]/20 text-xs font-semibold text-[#CFEA9A] ring-1 ring-[#9CCC65]/25">
              {(user?.full_name || "U").trim().split(/\s+/).slice(0,2).map(p=>p[0]?.toUpperCase()||"").join("") || "U"}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white/90">{user?.full_name || "Utilizador"}</p>
              <p className="truncate text-[11px] text-white/40">{user?.role || "-"}</p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => logout()}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] text-white/50 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <LogOut size={17} />
          <span>Terminar sessão</span>
        </button>
      </div>
    </aside>
  );
}

