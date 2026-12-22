"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BrainCircuit,
  CalendarDays,
  CheckCircle2,
  CloudSun,
  Droplets,
  Facebook,
  GraduationCap,
  Headphones,
  Instagram,
  Layers,
  Leaf,
  Linkedin,
  Mail,
  MapPin,
  Menu,
  Quote,
  Satellite,
  ScanEye,
  Settings2,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Sprout,
  Tractor,
  TrendingUp,
  Users,
  Wheat,
  X,
  Youtube,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { TecagroLogo } from "@/components/brand/logo";

const NAV_LINKS = [
  { href: "#inicio", label: "Início" },
  { href: "#solucoes", label: "Soluções" },
  { href: "#produtos", label: "Produtos" },
  { href: "#sobre", label: "Sobre" },
];

const SOLUTIONS = [
  {
    image: "/images/sol-monitoring.jpg",
    tag: "Monitorização",
    title: "Monitorização de Solo e Campo",
    description:
      "Dados reais de solo, clima e satélite por parcela para decisões informadas ao longo de todo o ciclo.",
    href: "/satellite",
  },
  {
    image: "/images/sol-irrigation.jpg",
    tag: "Água",
    title: "Irrigação Inteligente",
    description:
      "Acompanhe precipitação, humidade e observações de campo para otimizar o uso da água e reduzir desperdício.",
    href: "/satellite",
  },
  {
    image: "/images/sol-precision.jpg",
    tag: "Precisão",
    title: "Agricultura de Precisão",
    description:
      "Parcelas georreferenciadas, índices de vegetação (NDVI, NDMI, EVI) e histórico por cultura num só lugar.",
    href: "/farms",
  },
];

const PRODUCTS = [
  {
    image: "/images/prod-weather.jpg",
    title: "Estação Meteorológica",
    description: "Observações de temperatura, chuva, humidade e vento por parcela, com histórico.",
    href: "/satellite",
  },
  {
    image: "/images/prod-sensor.jpg",
    title: "Sensor de Solo",
    description: "Base para monitorização do solo e apoio à decisão de irrigação e fertilização.",
    href: "/satellite",
  },
  {
    image: "/images/prod-health.jpg",
    title: "Monitor de Saúde das Culturas",
    description: "Análise de imagem com modelo experimental transparente e histórico de resultados.",
    href: "/vision",
  },
  {
    image: "/images/prod-farm.jpg",
    title: "Gestão da Exploração",
    description: "Explorações, parcelas, ciclos de cultura, atividades e colheitas organizados.",
    href: "/farms",
  },
];

const SERVICES = [
  {
    icon: BrainCircuit,
    title: "Consultoria",
    description: "Diagnóstico das necessidades da exploração e definição de prioridades.",
  },
  {
    icon: Settings2,
    title: "Instalação & Configuração",
    description: "Criação da organização, utilizadores, parcelas e catálogo de culturas.",
  },
  {
    icon: GraduationCap,
    title: "Formação",
    description: "Capacitação da equipa para tirar partido de cada módulo da plataforma.",
  },
  {
    icon: Headphones,
    title: "Suporte",
    description: "Acompanhamento técnico contínuo e evolução gradual das capacidades.",
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const appEntry = user ? "/dashboard" : "/login";

  return (
    <div className="min-h-screen bg-white text-brand-ink">
      {/* Cabeçalho */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled
            ? "border-b border-white/10 bg-[#071d11]/95 shadow-lg backdrop-blur-xl"
            : "bg-gradient-to-b from-[#03130a]/80 to-transparent"
        }`}
      >
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="inline-flex items-center" aria-label="TECAGRO — Início">
            <TecagroLogo variant="light" className="h-16 w-auto max-w-[320px] sm:h-20 sm:max-w-[380px] drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-white/80 lg:flex">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="transition-colors hover:text-white">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="#solucoes"
              className="hidden h-10 w-10 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white sm:flex"
              aria-label="Explorar soluções"
            >
              <BarChart3 size={18} />
            </a>
            <Link
              href={user ? "/dashboard" : "/login"}
              className="inline-flex items-center gap-2 rounded-full bg-[#8BC34A] px-5 py-2.5 text-sm font-semibold text-[#0b2417] shadow-lg shadow-black/20 transition-colors hover:bg-[#9ed25d]"
            >
              {user ? "Abrir painel" : "Entrar"}
              <ArrowRight size={15} />
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white lg:hidden"
              aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-white/10 bg-[#071d11]/98 px-4 pb-5 pt-3 backdrop-blur-xl lg:hidden">
            <nav className="grid gap-1">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-white/85 hover:bg-white/10 hover:text-white"
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </div>
        )}
      </header>

      {/* Hero */}
      <section id="inicio" className="relative isolate flex min-h-[760px] flex-col justify-center overflow-hidden">
        <img
          src="/images/hero-field.jpg"
          alt="Exploração agrícola com pulverização de precisão ao amanhecer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="landing-hero-overlay absolute inset-0" />

        <div className="relative mx-auto w-full max-w-7xl px-4 pb-48 pt-36 sm:px-6 lg:px-8 lg:pb-52">
          <div className="max-w-2xl">
            <span className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#B5E06B] backdrop-blur">
              <Leaf size={14} /> Agricultura inteligente • Angola
            </span>
            <h1 className="animate-fade-up-delay-1 mt-6 text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Agricultura Inteligente para um{" "}
              <span className="text-[#B5E06B]">Futuro Melhor</span>
            </h1>
            <p className="animate-fade-up-delay-2 mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
              Soluções tecnológicas integradas para aumentar a produtividade, a sustentabilidade e a
              rentabilidade da sua exploração — do solo ao mercado.
            </p>
            <div className="animate-fade-up-delay-2 mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#solucoes"
                className="inline-flex items-center gap-2 rounded-full bg-[#8BC34A] px-6 py-3.5 text-sm font-semibold text-[#0b2417] shadow-xl shadow-black/25 transition-colors hover:bg-[#9ed25d]"
              >
                Explorar Soluções <ArrowRight size={16} />
              </a>
              <Link
                href={user ? "/dashboard" : "/login"}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
              >
                {user ? "Abrir painel" : "Entrar na plataforma"} <ArrowUpRight size={16} />
              </Link>
            </div>


          </div>
        </div>
      </section>

      {/* Barra de destaque sobre o hero */}
      <div className="relative z-20 mx-auto -mt-28 w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-3 rounded-2xl border border-black/5 bg-white p-4 shadow-2xl shadow-black/10 sm:p-5 md:grid-cols-[1fr_1fr_1fr_auto] md:items-center">
          <a href="#solucoes" className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[#f4f6f1]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf4ef] text-brand-green">
              <Sprout size={20} />
            </span>
            <span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
                Agricultura de Precisão
              </span>
              <span className="block text-sm font-semibold text-brand-ink">Mapa por parcela</span>
            </span>
          </a>
          <a href="#produtos" className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[#f4f6f1]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf4ef] text-brand-green">
              <Wheat size={20} />
            </span>
            <span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
                Tipo de Cultura
              </span>
              <span className="block text-sm font-semibold text-brand-ink">Ciclos e catálogo</span>
            </span>
          </a>
          <a href="#sobre" className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[#f4f6f1]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf4ef] text-brand-green">
              <Layers size={20} />
            </span>
            <span>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
                Solução
              </span>
              <span className="block text-sm font-semibold text-brand-ink">NDVI, clima e visão</span>
            </span>
          </a>
          <Link
            href={appEntry}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-forest px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1a4d36]"
          >
            {user ? "Abrir painel" : "Começar agora"} <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      {/* Soluções Populares */}
      <section id="solucoes" className="bg-white py-20 pt-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-green">Soluções</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-brand-ink sm:text-4xl">
                Soluções Populares
              </h2>
            </div>
            <Link
              href={appEntry}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:text-brand-forest"
            >
              Ver todas as soluções <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {SOLUTIONS.map((item) => (
              <article
                key={item.title}
                className="group overflow-hidden rounded-2xl border border-brand-line bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="h-52 overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="p-6">
                  <span className="inline-flex rounded-full bg-[#edf4ef] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-green">
                    {item.tag}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold text-brand-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-brand-muted">{item.description}</p>
                  <Link
                    href={user ? item.href : "/login"}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-forest transition-colors hover:text-brand-green"
                  >
                    Saber mais <ArrowRight size={15} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Porquê a TECAGRO */}
      <section id="sobre" className="bg-[#F4F6F1] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-green">
                Porquê a TECAGRO?
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-brand-ink sm:text-4xl">
                Tecnologia agrícola ao serviço de quem produz
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-brand-muted">
                Combinamos dados de satélite, clima, visão computacional e gestão operacional numa
                plataforma única, pensada para o contexto agrícola angolano e africano.
              </p>

              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                {[
                  {
                    icon: ShieldCheck,
                    title: "Tecnologia Avançada",
                    text: "Índices de vegetação, registo auditável e regras transparentes.",
                  },
                  {
                    icon: TrendingUp,
                    title: "Aumento de Produtividade",
                    text: "Decisões apoiadas em dados reais por parcela e por cultura.",
                  },
                  {
                    icon: Leaf,
                    title: "Soluções Sustentáveis",
                    text: "Melhor gestão de água e insumos com base em observações.",
                  },
                  {
                    icon: Users,
                    title: "Suporte Especializado",
                    text: "Equipa dedicada à configuração e acompanhamento contínuo.",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="flex gap-4">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-brand-green shadow-sm">
                        <Icon size={20} />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-brand-ink">{item.title}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-brand-muted">{item.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="relative">
              <div className="dot-grid absolute -right-4 -top-6 h-32 w-32 rounded-2xl opacity-70" />
              <div className="relative overflow-hidden rounded-[2rem] shadow-2xl shadow-brand-forest/20">
                <img
                  src="/images/why-farmers.jpg"
                  alt="Equipa agrícola a trabalhar numa exploração"
                  loading="lazy"
                  className="h-[440px] w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#071d11]/70 via-transparent to-transparent" />
              </div>
              <div className="absolute -left-4 bottom-8 hidden max-w-[260px] rounded-2xl border border-white/60 bg-white/95 p-4 shadow-xl backdrop-blur sm:block">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-forest text-[#B5E06B]">
                    <Sprout size={18} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-brand-ink">Do solo ao mercado</p>
                    <p className="text-xs text-brand-muted">Uma só plataforma para todo o ciclo.</p>
                  </div>
                </div>
              </div>
              <div className="absolute -right-3 -top-5 hidden h-24 w-24 overflow-hidden rounded-full border-4 border-white shadow-xl md:block">
                <img
                  src="/images/sol-monitoring.jpg"
                  alt="Monitorização de campos agrícolas"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="mt-16 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { icon: Layers, value: "6+", label: "Módulos integrados" },
              { icon: Satellite, value: "3", label: "Índices de vegetação" },
              { icon: ShieldCheck, value: "100%", label: "Lotes rastreáveis" },
              { icon: ClockIcon, value: "24/7", label: "Acesso seguro" },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="flex items-center gap-4 rounded-2xl border border-brand-line bg-white p-5 shadow-sm"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#edf4ef] text-brand-green">
                    <Icon size={22} />
                  </span>
                  <div>
                    <p className="text-2xl font-bold text-brand-ink">{stat.value}</p>
                    <p className="text-xs text-brand-muted sm:text-sm">{stat.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Produtos */}
      <section id="produtos" className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-green">Produtos</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-brand-ink sm:text-4xl">
                Os Nossos Produtos
              </h2>
            </div>
            <Link
              href={appEntry}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:text-brand-forest"
            >
              Explorar plataforma <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PRODUCTS.map((item) => (
              <article
                key={item.title}
                className="group overflow-hidden rounded-2xl border border-brand-line bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="h-44 overflow-hidden">
                  <img
                    src={item.image}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-base font-semibold text-brand-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-brand-muted">{item.description}</p>
                  <Link
                    href={user ? item.href : "/login"}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-forest hover:text-brand-green"
                  >
                    Saber mais <ArrowRight size={15} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Impacto */}
      <section className="bg-[#F4F6F1] pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-brand-forest p-8 sm:p-12">
            <img
              src="/images/aerial-farm.jpg"
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover opacity-25"
            />
            <div className="landing-diagonal absolute inset-0 opacity-85" />
            <div className="relative">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B5E06B]">
                O Nosso Impacto
              </p>
              <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Uma plataforma, todo o ciclo agrícola
              </h2>

              <div className="mt-10 grid grid-cols-2 gap-6 lg:grid-cols-4">
                {[
                  { icon: Layers, value: "6", label: "Módulos integrados do solo ao mercado" },
                  { icon: Satellite, value: "3", label: "Índices de vegetação por parcela" },
                  { icon: ShieldCheck, value: "100%", label: "Rastreabilidade dos lotes registados" },
                  { icon: Droplets, value: "1", label: "Fonte única de dados para a exploração" },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label}>
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#B5E06B]">
                        <Icon size={20} />
                      </span>
                      <p className="mt-4 text-3xl font-bold text-white sm:text-4xl">{item.value}</p>
                      <p className="mt-1 text-sm leading-snug text-white/70">{item.label}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Serviços */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-green">Serviços</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-brand-ink sm:text-4xl">
                Os Nossos Serviços
              </h2>
            </div>
            <Link
              href="#contacto"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:text-brand-forest"
            >
              Contactar equipa <ArrowUpRight size={16} />
            </Link>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-brand-line bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand-green/50 hover:shadow-lg"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#edf4ef] text-brand-green">
                    <Icon size={22} />
                  </span>
                  <h3 className="mt-5 text-base font-semibold text-brand-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-brand-muted">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA final */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="landing-diagonal relative overflow-hidden rounded-3xl">
            <div className="dot-grid absolute right-0 top-0 h-48 w-48 opacity-25" />
            <div className="relative grid items-center gap-8 p-8 sm:p-12 lg:grid-cols-[1.15fr_0.85fr]">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B5E06B]">
                  Comece hoje
                </p>
                <h2 className="mt-3 text-3xl font-bold leading-tight text-white sm:text-4xl">
                  Pronto para cultivar com mais inteligência?
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
                  Crie a sua organização, registe as suas parcelas e comece a acompanhar os seus
                  campos com dados reais — num único painel.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link
                    href={appEntry}
                    className="inline-flex items-center gap-2 rounded-full bg-[#8BC34A] px-6 py-3 text-sm font-semibold text-[#0b2417] transition-colors hover:bg-[#9ed25d]"
                  >
                    {user ? "Abrir painel" : "Começar agora"} <ArrowRight size={16} />
                  </Link>
                  <a
                    href="#contacto"
                    className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
                  >
                    Falar com a equipa
                  </a>
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl border border-white/15 shadow-2xl">
                <img
                  src="/images/hero-field.jpg"
                  alt="Tecnologia agrícola no campo"
                  loading="lazy"
                  className="h-52 w-full object-cover sm:h-64"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Rodapé */}
      <footer id="contacto" className="bg-[#07190f] pb-8 pt-16 text-white/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_0.9fr_0.9fr_1.1fr]">
            <div>
              <TecagroLogo variant="light" className="h-14 w-auto max-w-[280px]" />
              <p className="mt-4 max-w-xs text-sm leading-relaxed">
                Agricultura inteligente para um futuro melhor. Tecnologia integrada do solo ao
                mercado.
              </p>
              <div className="mt-5 flex items-center gap-3">
                {[Facebook, Instagram, Linkedin, Youtube].map((Icon, idx) => (
                  <span
                    key={idx}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/70"
                  >
                    <Icon size={16} />
                  </span>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white">Ligações rápidas</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {NAV_LINKS.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} className="transition-colors hover:text-[#B5E06B]">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white">Plataforma</h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {[
                  { href: "/farms", label: "Explorações" },
                  { href: "/satellite", label: "Monitorização" },
                  { href: "/harvest", label: "Colheita" },
                  { href: "/market", label: "Mercado" },
                ].map((item) => (
                  <li key={item.href}>
                    <Link href={user ? item.href : "/login"} className="transition-colors hover:text-[#B5E06B]">
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-white">Contacto</h3>
              <ul className="mt-4 space-y-3 text-sm">
                <li className="flex items-start gap-2.5">
                  <MapPin size={16} className="mt-0.5 shrink-0 text-[#B5E06B]" />
                  Angola · Plataforma online
                </li>
                <li className="flex items-start gap-2.5">
                  <Mail size={16} className="mt-0.5 shrink-0 text-[#B5E06B]" />
                  <a href="mailto:geral@tecagro.ao" className="hover:text-[#B5E06B]">
                    geral@tecagro.ao
                  </a>
                </li>
                <li className="flex items-start gap-2.5">
                  <CalendarDays size={16} className="mt-0.5 shrink-0 text-[#B5E06B]" />
                  Acompanhamento técnico contínuo
                </li>
              </ul>
              <Link
                href={appEntry}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#8BC34A] px-5 py-2.5 text-sm font-semibold text-[#0b2417] transition-colors hover:bg-[#9ed25d]"
              >
                {user ? "Abrir painel" : "Entrar na plataforma"} <ArrowRight size={15} />
              </Link>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/50 sm:flex-row">
            <p>© 2026 TECAGRO. Todos os direitos reservados.</p>
            <p>Agricultura inteligente para um futuro melhor.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function ClockIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

