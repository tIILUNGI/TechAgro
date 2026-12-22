"use client";

import { useEffect, useState } from "react";
import { AlertCircle, KeyRound, RefreshCw, Shield } from "lucide-react";
import { api } from "@/lib/api";
import type { AuditLog } from "@/types";
import { useAuth } from "@/components/auth/auth-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default function AccountPage() {
  const { user } = useAuth();
  const isAdmin = ["org_admin", "admin", "super_admin"].includes(user?.role || "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);

  async function loadLogs() {
    if (!isAdmin) return;
    setLogsLoading(true);
    setLogsError(null);
    try {
      const data = await api.listAuditLogs(100);
      setLogs(data);
    } catch (err) {
      setLogsError(err instanceof Error ? err.message : "Falha ao carregar auditoria.");
    } finally {
      setLogsLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setPwError(null);
    setPwSuccess(null);
    try {
      await api.changePassword({ current_password: currentPassword, new_password: newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setPwSuccess("Palavra-passe actualizada com sucesso.");
      await loadLogs();
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Falha ao alterar palavra-passe.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-brand-green">Conta e segurança</p>
        <h2 className="mt-1 text-2xl font-semibold text-brand-ink">Definições da conta</h2>
        <p className="mt-1 max-w-2xl text-sm text-brand-muted">Gestão de palavra-passe e registo de auditoria (admin).</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><KeyRound size={18} className="text-brand-green" />Alterar palavra-passe</CardTitle>
            <CardDescription>Actualize a sua palavra-passe de acesso.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="current">Palavra-passe actual</Label>
                <Input id="current" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new">Nova palavra-passe</Label>
                <Input id="new" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Mínimo 8 caracteres" required />
              </div>
              {pwError && <p className="text-sm text-[#a14538]">{pwError}</p>}
              {pwSuccess && <p className="text-sm text-brand-green">{pwSuccess}</p>}
              <Button type="submit" disabled={saving}>{saving ? "A guardar..." : "Actualizar palavra-passe"}</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2"><Shield size={18} className="text-brand-green" />Auditoria</CardTitle>
              <CardDescription>Eventos registados pela API (visível para administradores).</CardDescription>
            </div>
            {isAdmin && <Button variant="secondary" size="sm" onClick={loadLogs} disabled={logsLoading}><RefreshCw size={14} className={logsLoading ? "animate-spin" : ""} />Actualizar</Button>}
          </CardHeader>
          <CardContent>
            {!isAdmin ? (
              <p className="text-sm text-brand-muted">Apenas administradores podem ver o registo de auditoria.</p>
            ) : logsLoading ? (
              <p className="py-8 text-center text-sm text-brand-muted">A carregar...</p>
            ) : logsError ? (
              <div className="flex items-start gap-2 text-sm text-[#a14538]"><AlertCircle size={16} className="mt-0.5" />{logsError}</div>
            ) : logs.length === 0 ? (
              <p className="py-8 text-center text-sm text-brand-muted">Sem eventos registados.</p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-auto pr-1">
                {logs.map((log) => (
                  <div key={log.id} className="rounded-lg border border-brand-line px-3 py-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Badge tone="muted">{log.action}</Badge>
                        <span className="text-xs text-brand-muted">{log.entity_type}{log.entity_id ? ` · ${log.entity_id.slice(0, 8)}` : ""}</span>
                      </div>
                      <span className="text-xs text-brand-muted">{formatDate(log.created_at)}</span>
                    </div>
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
