"use client";

import { useEffect, useState } from "react";
import { AlertCircle, RefreshCw, ShoppingBasket } from "lucide-react";
import { api } from "@/lib/api";
import type { MarketListing, Order, PostHarvestLot, StockItem } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export default function MarketPage() {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [lots, setLots] = useState<PostHarvestLot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [stockForm, setStockForm] = useState({ product_name: "", quantity_available: "", unit: "kg", postharvest_lot_id: "" });
  const [listingForm, setListingForm] = useState({ stock_item_id: "", title: "", price_per_unit: "", currency: "AOA", quantity_listed: "" });
  const [orderForm, setOrderForm] = useState({ listing_id: "", buyer_name: "", quantity: "", notes: "" });

  async function load() {
    setLoading(true); setError(null);
    try {
      const [s, l, o, ph] = await Promise.all([api.listStockItems(), api.listMarketListings(), api.listOrders(), api.listPostHarvestLots()]);
      setStock(s); setListings(l); setOrders(o); setLots(ph);
      setListingForm((p) => ({ ...p, stock_item_id: p.stock_item_id || s[0]?.id || "" }));
      setOrderForm((p) => ({ ...p, listing_id: p.listing_id || l[0]?.id || "" }));
    } catch (e) { setError(e instanceof Error ? e.message : "Falha ao carregar."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function createStock(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try {
      await api.createStockItem({ ...stockForm, quantity_available: Number(stockForm.quantity_available), postharvest_lot_id: stockForm.postharvest_lot_id || undefined });
      setStockForm({ product_name: "", quantity_available: "", unit: "kg", postharvest_lot_id: "" }); setMsg("Stock criado."); await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro."); }
  }
  async function createListing(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try {
      await api.createMarketListing({ ...listingForm, price_per_unit: Number(listingForm.price_per_unit), quantity_listed: Number(listingForm.quantity_listed) });
      setListingForm((p)=>({ ...p, title: "", price_per_unit: "", quantity_listed: "" })); setMsg("Listagem criada."); await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro."); }
  }
  async function createOrder(e: React.FormEvent) {
    e.preventDefault(); setMsg(null);
    try {
      await api.createOrder({ ...orderForm, quantity: Number(orderForm.quantity), notes: orderForm.notes || undefined });
      setOrderForm((p)=>({ ...p, buyer_name: "", quantity: "", notes: "" })); setMsg("Encomenda criada."); await load();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Erro."); }
  }
  async function fulfillOrder(id: string) {
    try { await api.updateOrder(id, { status: "fulfilled" }); await load(); } catch (e) { setMsg(e instanceof Error ? e.message : "Erro."); }
  }

  const stockName = (id: string) => stock.find((s) => s.id === id)?.product_name || "-";
  const listingTitle = (id: string) => listings.find((l) => l.id === id)?.title || "-";

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A5D66F]">Produção</p>
          <h2 className="mt-1 text-2xl font-semibold text-white">Stock e mercado</h2>
          <p className="mt-1 text-sm text-white/60">Acompanhe o stock disponível, publique lotes e registe encomendas da produção.</p>
        </div>
        <Button variant="secondary" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? "animate-spin" : ""} />Atualizar</Button>
      </div>
      {error && <div className="flex items-center gap-2 rounded-lg border border-[#f0d6d2] bg-[#fbefed] px-4 py-3 text-sm text-[#8f3d33]"><AlertCircle size={16} />{error}</div>}
      {msg && <div className="rounded-lg border border-brand-line bg-white px-4 py-3 text-sm text-brand-muted">{msg}</div>}

      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><ShoppingBasket size={18} className="text-brand-green" />Stock</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={createStock} className="space-y-2">
              <div className="space-y-1"><Label>Produto</Label><Input value={stockForm.product_name} onChange={(e)=>setStockForm({...stockForm,product_name:e.target.value})} required /></div>
              <div className="space-y-1"><Label>Lote pós-colheita (opcional)</Label><Select value={stockForm.postharvest_lot_id} onChange={(e)=>setStockForm({...stockForm,postharvest_lot_id:e.target.value})}><option value="">Sem ligação</option>{lots.map((l)=><option key={l.id} value={l.id}>{l.lot_code}</option>)}</Select></div>
              <div className="grid grid-cols-2 gap-2"><div className="space-y-1"><Label>Qtd</Label><Input type="number" min="0" step="0.01" value={stockForm.quantity_available} onChange={(e)=>setStockForm({...stockForm,quantity_available:e.target.value})} required /></div><div className="space-y-1"><Label>Unidade</Label><Input value={stockForm.unit} onChange={(e)=>setStockForm({...stockForm,unit:e.target.value})} /></div></div>
              <Button type="submit" size="sm">Adicionar stock</Button>
            </form>
            <div className="space-y-2">{stock.map((s)=>{ const lot = lots.find((l)=>l.id===s.postharvest_lot_id); return <div key={s.id} className="rounded border border-brand-line p-2 text-sm"><div className="font-medium">{s.product_name}</div><div className="text-xs text-brand-muted">{s.quantity_available} {s.unit} · {s.status}{lot ? ` · lote ${lot.lot_code}` : ""}</div></div>; })}{stock.length===0 && <p className="text-sm text-brand-muted">Sem stock.</p>}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Listagens</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={createListing} className="space-y-2">
              <div className="space-y-1"><Label>Item de stock</Label><Select value={listingForm.stock_item_id} onChange={(e)=>setListingForm({...listingForm,stock_item_id:e.target.value})} required><option value="">Seleccionar</option>{stock.map((s)=><option key={s.id} value={s.id}>{s.product_name} ({s.quantity_available} {s.unit})</option>)}</Select></div>
              <div className="space-y-1"><Label>Título</Label><Input value={listingForm.title} onChange={(e)=>setListingForm({...listingForm,title:e.target.value})} required /></div>
              <div className="grid grid-cols-2 gap-2"><div className="space-y-1"><Label>Preço/un</Label><Input type="number" min="0" step="0.01" value={listingForm.price_per_unit} onChange={(e)=>setListingForm({...listingForm,price_per_unit:e.target.value})} required /></div><div className="space-y-1"><Label>Qtd</Label><Input type="number" min="0" step="0.01" value={listingForm.quantity_listed} onChange={(e)=>setListingForm({...listingForm,quantity_listed:e.target.value})} required /></div></div>
              <Button type="submit" size="sm" disabled={!listingForm.stock_item_id}>Criar listagem</Button>
            </form>
            <div className="space-y-2">{listings.map((l)=><div key={l.id} className="rounded border border-brand-line p-2 text-sm"><div className="font-medium">{l.title}</div><div className="text-xs text-brand-muted">{stockName(l.stock_item_id)} · {l.quantity_listed} · {l.price_per_unit} {l.currency} · {l.status}</div></div>)}{listings.length===0 && <p className="text-sm text-brand-muted">Sem listagens.</p>}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Encomendas</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={createOrder} className="space-y-2">
              <div className="space-y-1"><Label>Listagem</Label><Select value={orderForm.listing_id} onChange={(e)=>setOrderForm({...orderForm,listing_id:e.target.value})} required><option value="">Seleccionar</option>{listings.filter(l=>l.status==="active").map((l)=><option key={l.id} value={l.id}>{l.title}</option>)}</Select></div>
              <div className="space-y-1"><Label>Comprador</Label><Input value={orderForm.buyer_name} onChange={(e)=>setOrderForm({...orderForm,buyer_name:e.target.value})} required /></div>
              <div className="space-y-1"><Label>Quantidade</Label><Input type="number" min="0" step="0.01" value={orderForm.quantity} onChange={(e)=>setOrderForm({...orderForm,quantity:e.target.value})} required /></div>
              <Button type="submit" size="sm" disabled={!orderForm.listing_id}>Criar encomenda</Button>
            </form>
            <div className="space-y-2">{orders.map((o)=><div key={o.id} className="rounded border border-brand-line p-2 text-sm"><div className="flex items-center justify-between gap-2"><div className="font-medium">{o.buyer_name}</div><Badge tone={o.status==="fulfilled"?"green":"gold"}>{o.status}</Badge></div><div className="text-xs text-brand-muted">{listingTitle(o.listing_id)} · {o.quantity}</div>{o.status!=="fulfilled" && <Button size="sm" variant="secondary" className="mt-2" onClick={()=>fulfillOrder(o.id)}>Marcar cumprida</Button>}</div>)}{orders.length===0 && <p className="text-sm text-brand-muted">Sem encomendas.</p>}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
