"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { TecagroLogo } from "@/components/brand/logo";

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 100);
}

export default function LoginPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register" | "forgot" | "reset">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");
  const [fullName, setFullName] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else if (mode === "register") {
        await register({
          organization_name: orgName.trim(),
          organization_slug: (orgSlug || slugify(orgName)).trim(),
          full_name: fullName.trim(),
          email: email.trim(),
          password,
        });
      } else if (mode === "forgot") {
        const res = await api.forgotPassword({ email: email.trim() });
        setInfo(res.dev_token ? `Token de reset (modo dev): ${res.dev_token}` : "Se a conta existir, o pedido foi registado.");
        if (res.dev_token) setResetToken(res.dev_token);
        setMode("reset");
      } else {
        await api.resetPassword({ token: resetToken.trim(), new_password: newPassword });
        setInfo("Palavra-passe redefinida. Pode iniciar sessão.");
        setMode("login");
        setPassword("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#071a10]">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        {/* Painel visual */}
        <div className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between p-10 xl:p-14">
          <img src="/images/hero-field.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-br from-[#05170d]/92 via-[#0b2f1d]/80 to-[#123b2a]/65" />

          <div className="relative z-10">
            <Link href="/" className="inline-flex items-center" aria-label="Ir para o site TECAGRO">
              <TecagroLogo variant="light" className="h-16 w-auto max-w-[320px] drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]" />
            </Link>
          </div>

          <div className="relative z-10 max-w-lg">
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-white xl:text-5xl">
              Do solo ao mercado.
              <span className="block text-[#B5E06B]">Com inteligência.</span>
            </h1>
            <p className="mt-5 text-base leading-relaxed text-white/75">
              Aceda ao painel para gerir a sua operação agrícola com dados reais.
            </p>
          </div>

          <div className="relative z-10 text-sm text-white/45">© 2026 TECAGRO</div>
        </div>

        {/* Formulário */}
        <div className="relative flex min-h-screen flex-col justify-center bg-[#071a10] px-5 py-10 sm:px-10 lg:px-14 xl:px-20">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(700px_420px_at_80%_0%,rgba(165,214,111,0.12),transparent_65%)]" />
          <div className="relative mx-auto w-full max-w-md">
            {/* Logo apenas em mobile (no desktop já aparece no painel esquerdo) */}
            <div className="mb-8 lg:hidden">
              <Link href="/" className="inline-flex items-center" aria-label="Ir para o site TECAGRO">
                <TecagroLogo variant="light" className="h-14 w-auto max-w-[260px]" />
              </Link>
            </div>

            <Card>
              <CardHeader className="space-y-2 pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-2xl text-white">
                      {mode === "login" ? "Iniciar sessão" : mode === "register" ? "Criar conta" : mode === "forgot" ? "Recuperar palavra-passe" : "Nova palavra-passe"}
                    </CardTitle>
                    <CardDescription className="mt-1.5">
                      {mode === "login"
                        ? "Aceda ao seu painel TECAGRO."
                        : mode === "register"
                        ? "Crie a sua organização e conta de administrador."
                        : mode === "forgot"
                        ? "Informe o seu email para recuperar o acesso."
                        : "Defina a nova palavra-passe."}
                    </CardDescription>
                  </div>
                  <div className="rounded-xl bg-[#A5D66F]/12 p-2.5 text-[#A5D66F]">
                    <ShieldCheck size={20} />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {(mode === "login" || mode === "register") && (
                  <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/20 p-1">
                    <button
                      type="button"
                      onClick={() => { setMode("login"); setError(null); setInfo(null); }}
                      className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${mode === "login" ? "bg-[#A5D66F] text-[#0b2616] shadow-sm" : "text-white/55 hover:text-white"}`}
                    >
                      Entrar
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMode("register"); setError(null); setInfo(null); }}
                      className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${mode === "register" ? "bg-[#A5D66F] text-[#0b2616] shadow-sm" : "text-white/55 hover:text-white"}`}
                    >
                      Registar
                    </button>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === "register" && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="orgName">Nome da organização</Label>
                        <Input id="orgName" value={orgName} onChange={(e) => { setOrgName(e.target.value); if (!orgSlug) setOrgSlug(slugify(e.target.value)); }} placeholder="Ex.: Fazenda Esperança" required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="orgSlug">Identificador (slug)</Label>
                        <Input id="orgSlug" value={orgSlug} onChange={(e) => setOrgSlug(slugify(e.target.value))} placeholder="ex.: fazenda-esperanca" required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="fullName">Nome completo</Label>
                        <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="O seu nome" required />
                      </div>
                    </>
                  )}

                  {(mode === "login" || mode === "register" || mode === "forgot") && (
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@empresa.ao" required />
                    </div>
                  )}

                  {(mode === "login" || mode === "register") && (
                    <div className="space-y-2">
                      <Label htmlFor="password">Palavra-passe</Label>
                      <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required />
                    </div>
                  )}

                  {mode === "reset" && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="token">Token de recuperação</Label>
                        <Input id="token" value={resetToken} onChange={(e) => setResetToken(e.target.value)} required />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="newPassword">Nova palavra-passe</Label>
                        <Input id="newPassword" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                      </div>
                    </>
                  )}

                  {error && <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</p>}
                  {info && <p className="break-all rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs text-white/65">{info}</p>}

                  <Button type="submit" className="w-full h-11 text-sm font-semibold" disabled={loading}>
                    {loading
                      ? "A processar..."
                      : mode === "login"
                      ? "Entrar no painel"
                      : mode === "register"
                      ? "Criar conta"
                      : mode === "forgot"
                      ? "Continuar"
                      : "Redefinir palavra-passe"}
                  </Button>
                </form>

                {mode === "login" && (
                  <div className="mt-5">
                    <button type="button" className="text-sm text-[#A5D66F] hover:underline" onClick={() => { setMode("forgot"); setError(null); setInfo(null); }}>
                      Esqueci a palavra-passe
                    </button>
                  </div>
                )}
                {(mode === "forgot" || mode === "reset") && (
                  <div className="mt-5">
                    <button type="button" className="text-sm text-[#A5D66F] hover:underline" onClick={() => { setMode("login"); setError(null); }}>
                      Voltar ao início de sessão
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
