import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  title: string;
  description: string;
  planned: string[];
  dataPoints: string[];
};

export function ModulePlaceholder({ icon: Icon, title, description, planned, dataPoints }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-brand-green">Módulo em preparação</p>
        <h2 className="mt-1 text-2xl font-semibold text-brand-ink">{title}</h2>
        <p className="mt-1 max-w-2xl text-sm text-brand-muted">{description}</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-[#edf4ef] p-2.5 text-brand-green">
                <Icon size={20} />
              </div>
              <div>
                <CardTitle>Estado da fundação</CardTitle>
                <CardDescription>Este módulo está identificado na navegação e pronto para implementação incremental.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-dashed border-brand-line bg-brand-surface px-5 py-6">
              <div className="flex items-center gap-2">
                <Badge tone="gold">Placeholder</Badge>
                <span className="text-sm font-medium text-brand-ink">Sem dados simulados</span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-brand-muted">
                A interface e a rota estão ativas. A lógica de negócio, endpoints e persistência deste módulo serão implementados nas fases seguintes, sobre a base técnica já configurada (Next.js, FastAPI, PostgreSQL/PostGIS).
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Próximas capacidades</CardTitle>
            <CardDescription>Escopo planeado para este módulo.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {planned.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-brand-muted">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-green" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dados e integrações previstos</CardTitle>
          <CardDescription>Estruturas que serão ligadas ao modelo de dados central do TECAGRO.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {dataPoints.map((item) => (
              <div key={item} className="rounded-lg border border-brand-line bg-white px-4 py-3 text-sm text-brand-ink">
                {item}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
