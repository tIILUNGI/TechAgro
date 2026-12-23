"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Apple,
  Camera,
  CameraOff,
  ImageUp,
  Info,
  Loader2,
  MapPinned,
  PackageCheck,
  RefreshCw,
  ScanEye,
  Sprout,
  X,
  type LucideIcon,
} from "lucide-react";
import { api, API_BASE, getStoredToken } from "@/lib/api";
import type { Parcel, VisionAnalysis } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

type Subject = {
  id: string;
  label: string;
  hint: string;
  task: "maturity" | "quality" | "crop_health";
  icon: LucideIcon;
};

const SUBJECTS: Subject[] = [
  { id: "fruta", label: "Fruta", hint: "Maturação visual", task: "maturity", icon: Apple },
  { id: "produto", label: "Produto", hint: "Qualidade visual", task: "quality", icon: PackageCheck },
  { id: "planta", label: "Planta / cultura", hint: "Saúde da vegetação", task: "crop_health", icon: Sprout },
  { id: "solo", label: "Solo / espaço", hint: "Estado geral da área", task: "crop_health", icon: MapPinned },
];

const LABEL_PT: Record<string, string> = {
  unripe: "Pouco madura",
  ripe: "Madura",
  overripe_or_ripe_red: "Muito madura ou vermelha",
  possible_defect_or_poor_lighting: "Possível defeito ou pouca luz",
  possible_damage_or_bleaching: "Possível dano ou descoloração",
  visually_normal: "Visualmente normal",
  likely_healthy_green: "Vegetação aparentemente saudável",
  possible_stress_yellowing: "Possível stress (amarelecimento)",
  inconclusive_dark_image: "Inconclusivo (imagem escura)",
  inconclusive: "Inconclusivo",
  unsupported_task: "Tarefa não suportada",
};

const TASK_PT: Record<string, string> = {
  maturity: "Maturação",
  quality: "Qualidade",
  crop_health: "Saúde da cultura",
};

function labelPt(label?: string | null) {
  if (!label) return "-";
  return LABEL_PT[label] || label.replace(/_/g, " ");
}

function confidencePct(value: number | string | null | undefined) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "-";
  return `${Math.round(n * 100)}%`;
}

function rawNumber(raw: Record<string, unknown> | null | undefined, key: string): number | null {
  if (!raw) return null;
  const v = raw[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export default function VisionPage() {
  const [parcels, setParcels] = useState<Parcel[]>([]);
  const [items, setItems] = useState<VisionAnalysis[]>([]);
  const [models, setModels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState("fruta");
  const [parcelId, setParcelId] = useState("");
  const [result, setResult] = useState<VisionAnalysis | null>(null);

  const [cameraOn, setCameraOn] = useState(false);
  const [cameraBusy, setCameraBusy] = useState(false);
  const [cameraMsg, setCameraMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const subject = SUBJECTS.find((s) => s.id === subjectId) || SUBJECTS[0];

  const refreshHistory = useCallback(async () => {
    const v = await api.listVisionAnalyses();
    setItems(v);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, v, m] = await Promise.all([
        api.listParcels(),
        api.listVisionAnalyses(),
        fetch(`${API_BASE}/vision/models`, {
          headers: { Authorization: `Bearer ${getStoredToken() || ""}` },
        })
          .then((r) => (r.ok ? r.json() : []))
          .catch(() => []),
      ]);
      setParcels(p);
      setItems(v);
      setModels(Array.isArray(m) ? m : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao carregar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Pré-visualização local da imagem escolhida.
  useEffect(() => {
    if (!file) {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
      if (previewUrlRef.current === url) previewUrlRef.current = null;
    };
  }, [file]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  async function startCamera() {
    setCameraMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraMsg("Este dispositivo ou navegador não disponibiliza acesso à câmara. Use 'Escolher fotografia'.");
      return;
    }
    setCameraBusy(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          /* autoplay pode falhar em alguns browsers; o vídeo continua disponível */
        }
      }
      setCameraOn(true);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      setCameraMsg(
        name === "NotAllowedError" || name === "SecurityError"
          ? "Permissão de câmara negada. Autorize o acesso nas definições do navegador ou escolha uma fotografia."
          : name === "NotFoundError"
          ? "Nenhuma câmara encontrada neste dispositivo. Escolha uma fotografia."
          : "Não foi possível abrir a câmara. Use 'Escolher fotografia'."
      );
    } finally {
      setCameraBusy(false);
    }
  }

  function acceptFile(candidate: File) {
    setError(null);
    if (!ALLOWED_TYPES.includes(candidate.type)) {
      setError("Formato não suportado. Use JPEG, PNG ou WEBP.");
      return;
    }
    if (candidate.size > MAX_BYTES) {
      setError("Ficheiro demasiado grande. O limite é 5 MB.");
      return;
    }
    setResult(null);
    setFile(candidate);
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraMsg("A câmara ainda não está pronta. Aguarde um momento e tente novamente.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraMsg("Não foi possível capturar a imagem.");
          return;
        }
        const captured = new File([blob], `captura-${Date.now()}.jpg`, { type: "image/jpeg" });
        stopCamera();
        acceptFile(captured);
      },
      "image/jpeg",
      0.9
    );
  }

  function clearFile() {
    setFile(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function submit() {
    if (!file) {
      setError("Tire uma fotografia ou escolha uma imagem primeiro.");
      return;
    }
    setSaving(true);
    setError(null);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("task", subject.task);
      if (parcelId) fd.append("parcel_id", parcelId);
      fd.append("file", file);
      const res = await api.createVisionAnalysis(fd);
      setResult(res);
      await refreshHistory();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha na análise.");
    } finally {
      setSaving(false);
    }
  }

  const parcelName = (id?: string | null) => parcels.find((p) => p.id === id)?.name || (id ? id.slice(0, 8) : "-");

  const rawGreen = rawNumber(result?.raw_output, "greenness");
  const rawRed = rawNumber(result?.raw_output, "redness");
  const rawYellow = rawNumber(result?.raw_output, "yellowness");
  const rawBright = rawNumber(result?.raw_output, "brightness");
  const rawSat = rawNumber(result?.raw_output, "saturation");

  return (
    <div className="space-y-5 text-white">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A5D66F]">Visão computacional</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">Scanner de campo</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-white/55">
            Aponte a câmara do telemóvel a uma fruta, produto, planta ou espaço e analise a imagem.
            Modelo <strong className="font-medium text-white/75">experimental</strong> baseado em estatística de cor, não validado agronomicamente.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="secondary" onClick={load} disabled={loading}>
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Atualizar
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-100">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        {/* Scanner */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-[#A5D66F]">
                  <ScanEye size={16} />
                </span>
                Nova leitura
              </CardTitle>
              <CardDescription>Fotografe com a câmara do dispositivo ou escolha uma imagem (JPEG, PNG ou WEBP, máx. 5 MB).</CardDescription>
            </div>
            <Badge tone="gold">Experimental</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Assunto */}
            <div>
              <Label className="mb-2 block">O que está a analisar?</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SUBJECTS.map((s) => {
                  const Icon = s.icon;
                  const active = s.id === subjectId;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSubjectId(s.id)}
                      aria-pressed={active}
                      className={`flex flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? "border-[#A5D66F]/60 bg-[#A5D66F]/15 text-white"
                          : "border-white/10 bg-white/[0.04] text-white/65 hover:bg-white/[0.08] hover:text-white"
                      }`}
                    >
                      <Icon size={16} className={active ? "text-[#A5D66F]" : "text-white/45"} />
                      <span className="text-xs font-medium leading-tight">{s.label}</span>
                      <span className="text-[10px] leading-tight text-white/40">{s.hint}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-white/40">
                <Info size={12} className="mt-0.5 shrink-0" />
                Tarefa enviada ao modelo: <span className="text-white/65">{TASK_PT[subject.task] || subject.task}</span>.
                {subjectId === "solo" ? " Solo e espaço usam a mesma análise de saúde da cultura (verde/amarelo)." : ""}
              </p>
            </div>

            {/* Palco da câmara / pré-visualização */}
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/12 bg-black/40">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cameraOn ? "h-full w-full object-cover" : "hidden"}
              />

              {!cameraOn && previewUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="Pré-visualização da imagem a analisar" className="h-full w-full object-contain" />
              )}

              {!cameraOn && !previewUrl && (
                <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#A5D66F]/12 text-[#A5D66F]">
                    <Camera size={26} />
                  </span>
                  <p className="mt-3 text-sm font-medium text-white/80">Aponte a câmara ao alvo</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-white/45">
                    Fruta, produto, planta ou espaço. Enquadre bem o objeto com boa luz e evite sombras fortes.
                  </p>
                </div>
              )}

              {cameraOn && (
                <>
                  {/* Guias de enquadramento */}
                  <div className="pointer-events-none absolute inset-5">
                    <span className="absolute left-0 top-0 h-6 w-6 rounded-tl-lg border-l-2 border-t-2 border-[#A5D66F]/90" />
                    <span className="absolute right-0 top-0 h-6 w-6 rounded-tr-lg border-r-2 border-t-2 border-[#A5D66F]/90" />
                    <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-lg border-b-2 border-l-2 border-[#A5D66F]/90" />
                    <span className="absolute bottom-0 right-0 h-6 w-6 rounded-br-lg border-b-2 border-r-2 border-[#A5D66F]/90" />
                  </div>
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium text-[#CFEA9A] backdrop-blur">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#A5D66F]" />
                    Câmara activa
                  </span>
                </>
              )}

              {previewUrl && !cameraOn && !saving && (
                <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium text-white/80 backdrop-blur">
                  {subject.label} · {file?.name}
                </span>
              )}

              {saving && (
                <div className="absolute inset-0 bg-[#04120b]/55 backdrop-blur-[2px]">
                  {previewUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewUrl} alt="" className="h-full w-full object-contain opacity-70" />
                  )}
                  <div className="scan-line" />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-8 text-sm font-medium text-[#D7F29A]">
                    <Loader2 size={16} className="animate-spin" /> A analisar imagem...
                  </div>
                </div>
              )}
            </div>

            {cameraMsg && (
              <p className="rounded-xl border border-amber-300/25 bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-amber-100">
                {cameraMsg}
              </p>
            )}

            {/* Controlos */}
            <div className="flex flex-wrap items-center gap-2">
              {cameraOn ? (
                <>
                  <Button onClick={capturePhoto} disabled={saving}>
                    <Camera size={16} /> Capturar fotografia
                  </Button>
                  <Button variant="secondary" onClick={stopCamera}>
                    <CameraOff size={16} /> Fechar câmara
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={startCamera} disabled={cameraBusy || saving} variant={file ? "secondary" : "primary"}>
                    {cameraBusy ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
                    {file ? "Tirar outra" : "Abrir câmara"}
                  </Button>
                  <input
                    ref={fileInputRef}
                    id="vision-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    className="sr-only"
                    onChange={(e) => {
                      const picked = e.target.files?.[0];
                      if (picked) acceptFile(picked);
                      e.target.value = "";
                    }}
                  />
                  <Button variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={saving}>
                    <ImageUp size={16} /> Escolher fotografia
                  </Button>
                  {file && (
                    <Button variant="ghost" size="sm" onClick={clearFile} disabled={saving}>
                      <X size={14} /> Remover
                    </Button>
                  )}
                </>
              )}
            </div>

            {/* Parcela opcional */}
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <div className="space-y-1.5">
                <Label htmlFor="vision-parcel">Associar a uma parcela (opcional)</Label>
                <Select id="vision-parcel" value={parcelId} onChange={(e) => setParcelId(e.target.value)}>
                  <option value="">Sem parcela</option>
                  {parcels.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <Button onClick={submit} disabled={saving || !file || cameraOn} className="h-10">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <ScanEye size={16} />}
                {saving ? "A analisar..." : "Analisar imagem"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Resultado + modelo */}
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-[#A5D66F]">
                  <ScanEye size={16} />
                </span>
                Resultado da análise
              </CardTitle>
              <CardDescription>Saída real do pipeline, com as limitações do modelo.</CardDescription>
            </CardHeader>
            <CardContent>
              {!result ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-10 text-center">
                  <ScanEye size={24} className="text-white/25" />
                  <p className="mt-3 text-sm text-white/55">Ainda sem resultado nesta sessão.</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-white/35">
                    Escolha o assunto, capture ou escolha uma imagem e toque em "Analisar imagem".
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] uppercase tracking-wide text-white/40">Classificação</p>
                      <p className="mt-0.5 text-lg font-semibold leading-snug text-white">{labelPt(result.result_label)}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge tone={result.is_inconclusive ? "gold" : "green"}>
                          {result.is_inconclusive ? "Inconclusivo" : "Conclusivo"}
                        </Badge>
                        <Badge tone="muted">{TASK_PT[result.task] || result.task}</Badge>
                        <Badge tone="muted">{parcelName(result.parcel_id)}</Badge>
                      </div>
                    </div>
                    <div className="shrink-0 text-center">
                      <div
                        className="flex h-[74px] w-[74px] items-center justify-center rounded-full"
                        style={{
                          background: `conic-gradient(${result.is_inconclusive ? "#D4A84B" : "#A5D66F"} ${
                            Math.round(Number(result.confidence) * 100)
                          }%, rgba(255,255,255,0.08) 0)`,
                        }}
                      >
                        <div className="flex h-[58px] w-[58px] flex-col items-center justify-center rounded-full bg-[#0a2116]">
                          <span className="text-sm font-semibold text-white">{confidencePct(result.confidence)}</span>
                          <span className="text-[9px] text-white/45">confiança</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {result.explanation && (
                    <p className="text-sm leading-relaxed text-white/75">{result.explanation}</p>
                  )}

                  {(rawGreen != null || rawRed != null || rawYellow != null || rawBright != null || rawSat != null) && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {[
                        { label: "Verde", v: rawGreen, color: "#A5D66F" },
                        { label: "Vermelho", v: rawRed, color: "#f87171" },
                        { label: "Amarelo", v: rawYellow, color: "#fbbf24" },
                        { label: "Brilho", v: rawBright, color: "#93c5fd" },
                        { label: "Saturação", v: rawSat, color: "#d7eca9" },
                      ]
                        .filter((m) => m.v != null)
                        .map((m) => (
                          <div key={m.label} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                            <p className="text-[10px] uppercase tracking-wide text-white/40">{m.label}</p>
                            <p className="mt-1 text-sm font-semibold text-white">{Number(m.v).toFixed(3)}</p>
                            <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${Math.min(100, Math.max(4, Math.abs(Number(m.v)) * 100))}%`, backgroundColor: m.color }}
                              />
                            </div>
                          </div>
                        ))}
                    </div>
                  )}

                  {result.limitations && (
                    <div className="rounded-xl border border-amber-300/25 bg-amber-400/10 p-3.5 text-xs leading-relaxed text-amber-100">
                      <strong className="font-semibold">Limitações:</strong> {result.limitations}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/40">
                    <span>
                      Modelo {result.model_name} v{result.model_version} · {formatDate(result.created_at)}
                    </span>
                    <span>{result.image_mime} · {(result.image_size_bytes / 1024).toFixed(0)} KB</span>
                  </div>

                  {result.raw_output && (
                    <details className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
                      <summary className="cursor-pointer text-xs font-medium text-white/65">Ver saída técnica (raw_output)</summary>
                      <pre className="mt-2 overflow-auto text-[11px] leading-relaxed text-white/60">
                        {JSON.stringify(result.raw_output, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#A5D66F]/15 text-[#A5D66F]">
                  <Info size={16} />
                </span>
                Modelo em uso (transparência)
              </CardTitle>
              <CardDescription>Estado real dos modelos disponíveis no backend.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {models.length === 0 ? (
                <p className="text-sm text-white/45">Sem informação de modelo.</p>
              ) : (
                models.map((m: any) => (
                  <div key={m.name + m.version} className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-white">{m.name}</span>
                      <Badge tone={m.validated ? "green" : "gold"}>{m.status}</Badge>
                      <span className="text-[11px] text-white/40">v{m.version}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-white/50">
                      Tarefas: {(m.tasks || []).join(", ")} · validado: {m.validated ? "sim" : "não"}
                    </p>
                    {m.notes && <p className="mt-1 text-xs leading-relaxed text-white/55">{m.notes}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Histórico */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Histórico de análises</CardTitle>
            <CardDescription>Registos persistidos na base de dados da sua organização.</CardDescription>
          </div>
          <Badge tone="green">{items.length} análise(s)</Badge>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-white/45">A carregar...</p>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] px-6 py-8 text-center text-sm text-white/45">
              Sem análises registadas. Faça a primeira leitura acima.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-left text-[11px] uppercase tracking-wide text-white/40">
                    <th className="py-2.5 pr-3 font-medium">Data</th>
                    <th className="py-2.5 pr-3 font-medium">Tarefa</th>
                    <th className="py-2.5 pr-3 font-medium">Parcela</th>
                    <th className="py-2.5 pr-3 font-medium">Resultado</th>
                    <th className="py-2.5 pr-3 font-medium">Confiança</th>
                    <th className="py-2.5 pr-3 font-medium">Modelo</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it) => (
                    <tr key={it.id} className="border-b border-white/[0.06] last:border-0">
                      <td className="py-2.5 pr-3 whitespace-nowrap text-white/60">{formatDate(it.created_at)}</td>
                      <td className="py-2.5 pr-3 text-white/70">{TASK_PT[it.task] || it.task}</td>
                      <td className="py-2.5 pr-3 text-white/60">{parcelName(it.parcel_id)}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={it.is_inconclusive ? "gold" : "green"}>{labelPt(it.result_label)}</Badge>
                      </td>
                      <td className="py-2.5 pr-3 text-white/70">{confidencePct(it.confidence)}</td>
                      <td className="py-2.5 pr-3 text-[11px] text-white/45">{it.model_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
