import {
  BrainCircuit,
  LayoutDashboard,
  MapPinned,
  Satellite,
  ScanEye,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  roles: string[] | null;
};

/**
 * Navegação principal focada em inteligência agrícola.
 * As páginas legadas de gestão (colheita, pós-colheita, mercado, utilizadores)
 * continuam acessíveis por URL directa, mas não ocupam a navegação principal.
 */
export const APP_NAV: NavItem[] = [
  { href: "/dashboard", label: "Visão geral", description: "Inteligência agrícola do dia", icon: LayoutDashboard, roles: null },
  { href: "/intelligence", label: "Assistente agronómico", description: "Rega, pulverização, calor e risco fúngico", icon: BrainCircuit, roles: null },
  { href: "/farms", label: "Mapa e localização", description: "Localização exata, pesquisa e parcelas", icon: MapPinned, roles: null },
  { href: "/satellite", label: "Satélite e NDVI", description: "Vigor da vegetação em imagens NASA GIBS", icon: Satellite, roles: null },
  { href: "/vision", label: "Scanner de campo", description: "Diagnóstico visual experimental de plantas", icon: ScanEye, roles: null },
];

export const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Visão geral", subtitle: "O que precisa de fazer hoje na sua exploração, com base em dados reais." },
  "/intelligence": { title: "Assistente agronómico", subtitle: "Necessidades de rega, janelas de pulverização e riscos calculados com meteorologia real." },
  "/farms": { title: "Mapa e localização", subtitle: "Encontre a sua localização exata, pesquise locais em Angola e registe os limites das parcelas." },
  "/satellite": { title: "Satélite e NDVI", subtitle: "Imagem de satélite real e camadas oficiais de vigor da vegetação (NASA GIBS)." },
  "/vision": { title: "Scanner de campo", subtitle: "Análise visual experimental de plantas e frutos com explicação e limitações." },
  "/harvest": { title: "Colheita", subtitle: "Registo legado de colheitas." },
  "/postharvest": { title: "Pós-colheita", subtitle: "Registo legado de pós-colheita." },
  "/market": { title: "Mercado & Stock", subtitle: "Registo legado de stock e mercado." },
  "/users": { title: "Utilizadores", subtitle: "Gestão de acessos e perfis da organização." },
  "/account": { title: "Conta", subtitle: "Segurança da conta e registos de auditoria." },
};

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super administrador",
  admin: "Administrador",
  org_admin: "Administrador da organização",
  farm_manager: "Gestor de exploração",
  agronomist: "Agrónomo",
  field_operator: "Operador de campo",
  viewer: "Visualizador",
};

export function roleLabel(role?: string | null) {
  if (!role) return "-";
  return ROLE_LABELS[role] || role;
}
