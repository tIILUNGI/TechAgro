import {
  BrainCircuit,
  LayoutDashboard,
  MapPinned,
  PackageCheck,
  Satellite,
  ScanEye,
  Settings,
  ShoppingBasket,
  Tractor,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  description: string;
  icon: LucideIcon;
  roles: string[] | null;
};

export const APP_NAV: NavItem[] = [
  { href: "/dashboard", label: "Visão geral", description: "Painel operacional da exploração", icon: LayoutDashboard, roles: null },
  { href: "/farms", label: "Explorações", description: "Explorações, parcelas e ciclos", icon: MapPinned, roles: null },
  { href: "/satellite", label: "Monitorização", description: "Satélite, NDVI e clima", icon: Satellite, roles: null },
  { href: "/vision", label: "Scanner", description: "Visão computacional no campo", icon: ScanEye, roles: null },
  { href: "/harvest", label: "Colheita", description: "Lotes e rastreabilidade", icon: Tractor, roles: null },
  { href: "/postharvest", label: "Pós-colheita", description: "Armazenamento e qualidade", icon: PackageCheck, roles: null },
  { href: "/market", label: "Mercado & Stock", description: "Stock, listagens e encomendas", icon: ShoppingBasket, roles: null },
  { href: "/intelligence", label: "Inteligência", description: "Alertas, recomendações e notificações", icon: BrainCircuit, roles: null },
  { href: "/users", label: "Utilizadores", description: "Acessos e perfis da organização", icon: Users, roles: ["org_admin", "admin", "super_admin"] },
  { href: "/account", label: "Conta", description: "Palavra-passe e auditoria", icon: Settings, roles: null },
];

export const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Visão geral", subtitle: "Acompanhe o estado operacional do ecossistema TECAGRO." },
  "/farms": { title: "Explorações", subtitle: "Registe explorações e parcelas no mapa de satélite." },
  "/satellite": { title: "Monitorização", subtitle: "Observações NDVI, NDMI, EVI e dados climáticos por parcela." },
  "/vision": { title: "Scanner", subtitle: "Análise de fruta, cultura, solo ou espaço com visão computacional." },
  "/harvest": { title: "Colheita", subtitle: "Planeamento e registo de colheitas por lote." },
  "/postharvest": { title: "Pós-colheita", subtitle: "Qualidade, lotes e armazenamento pós-colheita." },
  "/market": { title: "Mercado & Stock", subtitle: "Stock, listagens e encomendas ligadas à produção." },
  "/intelligence": { title: "Inteligência", subtitle: "Alertas e recomendações baseados em regras transparentes." },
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
