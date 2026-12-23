"use client";

import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw, UserPlus, Shield } from "lucide-react";
import { api } from "@/lib/api";
import type { User } from "@/types";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

const ROLE_OPTIONS = [
  { value: "org_admin", label: "Administrador da Organização" },
  { value: "farm_manager", label: "Gestor de Exploração" },
  { value: "agronomist", label: "Agrónomo" },
  { value: "field_operator", label: "Operador de Campo" },
  { value: "viewer", label: "Visualizador" },
];

function roleLabel(role: string) {
  return ROLE_OPTIONS.find((r) => r.value === role)?.label || role;
}

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    role: "viewer",
  });

  const canManage = ["org_admin", "admin", "super_admin"].includes(currentUser?.role || "");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listUsers();
      setUsers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar utilizadores.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (canManage) load();
    else setLoading(false);
  }, [canManage]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setSuccess(null);
    try {
      await api.createUser({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      setForm({ full_name: "", email: "", password: "", role: "viewer" });
      setSuccess("Utilizador criado com sucesso.");
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Falha ao criar utilizador.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: User) {
    try {
      await api.updateUser(u.id, { is_active: !u.is_active });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atualizar utilizador.");
    }
  }

  async function changeRole(u: User, role: string) {
    try {
      await api.updateUser(u.id, { role });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atualizar role.");
    }
  }

  if (!canManage) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Equipa e acessos</CardTitle>
          <CardDescription>Acesso restrito a administradores da organização.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-white/60">A sua conta não tem permissão para gerir utilizadores.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A5D66F]">Equipa</p>
          <h2 className="mt-1 text-2xl font-semibold text-white">Equipa e acessos</h2>
          <p className="mt-1 max-w-2xl text-sm text-white/60">Adicione pessoas da sua organização e defina o papel de cada uma no acesso à plataforma.</p>
        </div>
        <Button variant="secondary" onClick={load} disabled={loading}>
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Atualizar
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-[#f0d6d2] bg-[#fbefed] px-4 py-3 text-sm text-[#8f3d33]">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <div>{error}</div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><UserPlus size={18} className="text-[#A5D66F]" />Adicionar pessoa</CardTitle>
            <CardDescription>Crie um acesso para um membro da sua organização.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Nome completo</Label>
                <Input id="full_name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Palavra-passe inicial</Label>
                <Input id="password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Mínimo 8 caracteres" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                <Select id="role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </Select>
              </div>
              {formError && <p className="text-sm text-[#a14538]">{formError}</p>}
              {success && <p className="text-sm text-brand-green">{success}</p>}
              <Button type="submit" disabled={saving}>{saving ? "A criar..." : "Criar utilizador"}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2"><Shield size={18} className="text-brand-green" />Utilizadores da organização</CardTitle>
              <CardDescription>Lista real proveniente de <code className="text-xs">GET /api/v1/users</code>.</CardDescription>
            </div>
            <Badge tone="green">{users.length}</Badge>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-8 text-center text-sm text-brand-muted">A carregar...</p>
            ) : users.length === 0 ? (
              <p className="py-8 text-center text-sm text-brand-muted">Sem utilizadores.</p>
            ) : (
              <div className="space-y-3">
                {users.map((u) => (
                  <div key={u.id} className="rounded-lg border border-brand-line p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-brand-ink">{u.full_name}</p>
                          {u.id === currentUser?.id && <Badge tone="muted">Você</Badge>}
                          <Badge tone={u.is_active ? "green" : "danger"}>{u.is_active ? "Activo" : "Inactivo"}</Badge>
                        </div>
                        <p className="text-sm text-brand-muted">{u.email}</p>
                        <p className="mt-1 text-xs text-brand-muted">Criado: {formatDate(u.created_at)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Select value={u.role} onChange={(e) => changeRole(u, e.target.value)} disabled={u.id === currentUser?.id} className="w-[220px]">
                          {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                        </Select>
                        <Button variant="secondary" size="sm" onClick={() => toggleActive(u)} disabled={u.id === currentUser?.id}>
                          {u.is_active ? "Desactivar" : "Activar"}
                        </Button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-brand-muted">Role: {roleLabel(u.role)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
