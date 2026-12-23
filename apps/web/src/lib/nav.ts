import {
  BrainCircuit,
  LayoutDashboard,
  MapPinned,
  Satellite,
  ScanEye,
  ShoppingBasket,
  Tractor,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  roles: string[] | null;
  /** "primary" = inteligência (destaque). "ops" = operações do campo (funcionais, secundárias). */
  section?: "primary" | "ops";
};

/**
 * Navegação: inteligência agrícola em destaque, operações do campo acessíveis mas secundárias.
 * Todas as funcionalidades permanecem disponíveis; a ênfase visual é na inteligência.
 */
export const APP_NAV: NavItem[] = [
  { href: "/dashboard", label: "Visão geral", description: "Inteligência agrícola do dia", icon: LayoutDashboard, roles: null, section: "primary" },
  { href: "/intelligence", label: "Assistente agronómico", description: "Rega, pulverização, calor e risco fúngico", icon: BrainCircuit, roles: null, section: "primary" },
  { href: "/farms", label: "Mapa e localização", description: "Localização exata, pesquisa e parcelas", icon: MapPinned, roles: null, section: "primary" },
  { href: "/satellite", label: "Satélite e NDVI", description: "Vigor da vegetação em imagens NASA GIBS", icon: Satellite, roles: null, section: "primary" },
  { href: "/vision", label: "Scanner de campo", description: "Diagnóstico visual experimental de plantas", icon: ScanEye, roles: null, section: "primary" },

  { href: "/harvest", label: "Colheitas", description: "Registar e acompanhar colheitas por parcela", icon: Tractor, roles: null, section: "ops" },
  { href: "/postharvest", label: "Pós-colheita", description: "Lotes, armazenamento e qualidade", icon: Warehouse, roles: null, section: "ops" },
  { href: "/market", label: "Stock e mercado", description: "Stock disponível, lotes e encomendas", icon: ShoppingBasket, roles: null, section: "ops" },
  { href: "/users", label: "Equipa e acessos", description: "Pessoas e permissões da organização", icon: Users, roles: ["admin", "org_admin", "super_admin"], section: "ops" },
];

export const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Visão geral", subtitle: "O que precisa de fazer hoje na sua exploração, com base em dados reais." },
  "/intelligence": { title: "Assistente agronómico", subtitle: "Necessidades de rega, janelas de pulverização e riscos calculados com meteorologia real." },
  "/farms": { title: "Mapa e localização", subtitle: "Encontre a sua localização exata, pesquise locais em Angola e registe os limites das parcelas." },
  "/satellite": { title: "Satélite e NDVI", subtitle: "Imagem de satélite real e camadas oficiais de vigor da vegetação (NASA GIBS)." },
  "/vision": { title: "Scanner de campo", subtitle: "Análise visual experimental de plantas e frutos com explicação e limitações." },
  "/harvest": { title: "Colheitas", subtitle: "Registe colheitas por parcela e acompanhe a produção ao longo do tempo." },
  "/postharvest": { title: "Pós-colheita", subtitle: "Acompanhe lotes, armazenamento e controlo de qualidade depois da colheita." },
  "/market": { title: "Stock e mercado", subtitle: "Veja o que está disponível, registe lotes e acompanhe encomendas." },
  "/users": { title: "Equipa e acessos", subtitle: "Pessoas, funções e acessos da organização." },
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
