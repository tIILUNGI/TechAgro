"use client";

import { useState } from "react";
import { Sprout, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

function slugify(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "").slice(0, 100);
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
    setLoading(true); setError(null); setInfo(null);
    try {
      if (mode === "login") {
        await login(email.trim(), password);
      } else if (mode === "register") {
        await register({ organization_name: orgName.trim(), organization_slug: (orgSlug || slugify(orgName)).trim(), full_name: fullName.trim(), email: email.trim(), password });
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
    } catch (err) { setError(err instanceof Error ? err.message : "Falha."); }
    finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-brand-surface px-4 py-10">
      <div className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-forest text-white"><Sprout size={22} /></div>
            <div><p className="text-lg font-semibold tracking-wide text-brand-forest">TECAGRO</p><p className="text-sm text-brand-muted">Intelligent Agriculture Ecosystem</p></div>
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-brand-ink sm:text-4xl">Do solo ao mercado.<span className="block text-brand-green">Com inteligência.</span></h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-brand-muted">Aceda à plataforma TECAGRO para gerir explorações, parcelas e operações agrícolas com uma base técnica segura e rastreável.</p>
          </div>
        </div>

        <Card className="shadow-panel">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>{mode === "login" ? "Iniciar sessão" : mode === "register" ? "Criar conta e organização" : mode === "forgot" ? "Recuperar palavra-passe" : "Redefinir palavra-passe"}</CardTitle>
                <CardDescription>{mode === "login" ? "Entre com o seu email e palavra-passe." : mode === "register" ? "Registe a primeira organização e o utilizador administrador." : mode === "forgot" ? "Informe o email para gerar token de reset (dev)." : "Use o token e defina nova palavra-passe."}</CardDescription>
              </div>
              <div className="rounded-lg bg-[#edf4ef] p-2 text-brand-green"><ShieldCheck size={18} /></div>
            </div>
          </CardHeader>
          <CardContent>
            {(mode === "login" || mode === "register") && (
              <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-brand-surface p-1">
                <button type="button" onClick={() => setMode("login")} className={`rounded-md px-3 py-2 text-sm font-medium ${mode === "login" ? "bg-white text-brand-ink shadow-sm" : "text-brand-muted"}`}>Entrar</button>
                <button type="button" onClick={() => setMode("register")} className={`rounded-md px-3 py-2 text-sm font-medium ${mode === "register" ? "bg-white text-brand-ink shadow-sm" : "text-brand-muted"}`}>Registar</button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <>
                  <div className="space-y-2"><Label htmlFor="orgName">Nome da organização</Label><Input id="orgName" value={orgName} onChange={(e) => { setOrgName(e.target.value); if (!orgSlug) setOrgSlug(slugify(e.target.value)); }} required /></div>
                  <div className="space-y-2"><Label htmlFor="orgSlug">Slug da organização</Label><Input id="orgSlug" value={orgSlug} onChange={(e) => setOrgSlug(slugify(e.target.value))} required /></div>
                  <div className="space-y-2"><Label htmlFor="fullName">Nome completo</Label><Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
                </>
              )}

              {(mode === "login" || mode === "register" || mode === "forgot") && (
                <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              )}

              {(mode === "login" || mode === "register") && (
                <div className="space-y-2"><Label htmlFor="password">Palavra-passe</Label><Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
              )}

              {mode === "reset" && (
                <>
                  <div className="space-y-2"><Label htmlFor="token">Token de reset</Label><Input id="token" value={resetToken} onChange={(e) => setResetToken(e.target.value)} required /></div>
                  <div className="space-y-2"><Label htmlFor="newPassword">Nova palavra-passe</Label><Input id="newPassword" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></div>
                </>
              )}

              {error && <p className="text-sm text-[#a14538]">{error}</p>}
              {info && <p className="text-xs text-brand-muted break-all">{info}</p>}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "A processar..." : mode === "login" ? "Entrar" : mode === "register" ? "Criar conta" : mode === "forgot" ? "Gerar token de reset" : "Redefinir palavra-passe"}
              </Button>
            </form>

            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              {mode === "login" && <button type="button" className="text-brand-green hover:underline" onClick={() => { setMode("forgot"); setError(null); setInfo(null); }}>Esqueci a palavra-passe</button>}
              {(mode === "forgot" || mode === "reset") && <button type="button" className="text-brand-green hover:underline" onClick={() => { setMode("login"); setError(null); }}>Voltar ao login</button>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
