"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, LogOut, Search } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/lib/api";
import { APP_NAV, roleLabel } from "@/lib/nav";

function initials(name?: string) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() || "").join("") || "U";
}

export function Header() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .listNotifications()
      .then((rows) => {
        if (!active) return;
        setUnread(Array.isArray(rows) ? rows.filter((n: any) => !n.is_read).length : 0);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return APP_NAV.filter((i) => !i.roles || i.roles.includes(user?.role || ""));
    return APP_NAV.filter((i) => {
      if (i.roles && !i.roles.includes(user?.role || "")) return false;
      return (
        i.label.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.href.toLowerCase().includes(q)
      );
    });
  }, [query, user?.role]);

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  return (
    <header className="topbar-glass sticky top-0 z-30 border-b border-white/[0.08]">
      <div className="flex h-[74px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-7">
        {/* Pesquisa de secções */}
        <div className="relative hidden w-full max-w-[420px] md:block">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (results[0]) go(results[0].href);
            }}
          >
            <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
              onBlur={() => window.setTimeout(() => setOpen(false), 150)}
              onKeyDown={(e) => { if (e.key === "Escape") { setOpen(false); setQuery(""); } }}
              placeholder="Pesquisar secções do sistema..."
              aria-label="Pesquisar secções do sistema"
              className="h-11 w-full rounded-xl border border-white/10 bg-black/20 pl-10 pr-4 text-sm text-white placeholder:text-white/35 focus:border-[#A5D66F]/50 focus:outline-none focus:ring-2 focus:ring-[#A5D66F]/15"
            />
          </form>
          {open && (
            <div className="glass absolute left-0 right-0 top-[52px] z-40 overflow-hidden rounded-2xl p-1.5">
              {results.length === 0 ? (
                <p className="px-3 py-3 text-xs text-white/50">Nenhuma secção encontrada.</p>
              ) : (
                results.slice(0, 6).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => go(item.href)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.07]"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A5D66F]/12 text-[#A5D66F]">
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm text-white">{item.label}</span>
                        <span className="block truncate text-[11px] text-white/45">{item.description}</span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 md:ml-auto">
          <Link
            href="/intelligence"
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-white/75 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Alertas e notificações"
            title="Alertas e notificações"
          >
            <Bell size={18} />
            {unread > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#A5D66F] px-1 text-[10px] font-bold text-[#0b2616]">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>

          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.05] p-1.5 pl-2">
            <Link
              href="/account"
              className="flex items-center gap-2.5 rounded-lg py-1 pr-1.5 transition-colors hover:bg-white/[0.05]"
              title="Conta e segurança"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#A5D66F]/20 text-xs font-semibold text-[#CFEA9A] ring-1 ring-[#A5D66F]/30">
                {initials(user?.full_name)}
              </div>
              <div className="hidden text-left sm:block">
                <div className="max-w-[160px] truncate text-sm font-medium leading-tight text-white">{user?.full_name || "Utilizador"}</div>
                <div className="max-w-[160px] truncate text-[11px] leading-tight text-white/45">{roleLabel(user?.role)}</div>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="ml-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/55 transition-colors hover:bg-white/10 hover:text-white"
              title="Terminar sessão"
              aria-label="Terminar sessão"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
