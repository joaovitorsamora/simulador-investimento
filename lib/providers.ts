import type { Asset, PricePoint, SeriesResult } from "./types";
import { demoSeries } from "./demo";

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, { next: { revalidate: 3600 }, headers: { "User-Agent": "Mozilla/5.0" } });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}
async function yahoo(asset: Asset): Promise<PricePoint[]> {
  const url = "https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(asset.symbol) + "?range=10y&interval=1mo&events=div";
  const data = (await fetchJson(url)) as { chart?: { result?: { timestamp?: number[]; indicators?: { adjclose?: { adjclose?: (number | null)[] }[]; quote?: { close?: (number | null)[] }[] } }[] } };
  const result = data.chart?.result?.[0];
  const stamps = result?.timestamp || [];
  const closes = result?.indicators?.adjclose?.[0]?.adjclose || result?.indicators?.quote?.[0]?.close || [];
  const points: PricePoint[] = [];
  stamps.forEach((ts, i) => {
    const close = closes[i];
    if (typeof close === "number" && close > 0) points.push({ date: new Date(ts * 1000).toISOString().slice(0, 10), close });
  });
  if (points.length < 13) throw new Error("serie curta");
  return points;
}
async function stooq(asset: Asset): Promise<PricePoint[]> {
  const symbol = asset.symbol.toLowerCase().replace(".sa", ".br");
  const res = await fetch("https://stooq.com/q/d/l/?s=" + encodeURIComponent(symbol) + "&i=m", { next: { revalidate: 3600 } });
  if (!res.ok) throw new Error(String(res.status));
  const text = await res.text();
  const points: PricePoint[] = [];
  for (const line of text.split("\n").slice(1)) {
    const parts = line.split(",");
    const close = Number(parts[4]);
    if (parts[0] && close > 0) points.push({ date: parts[0], close });
  }
  const recent = points.slice(-121);
  if (recent.length < 13) throw new Error("serie curta");
  return recent;
}
async function bcb(code: number, monthlyRate: boolean): Promise<PricePoint[]> {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear() - 9, now.getUTCMonth(), 1));
  const fmt = (d: Date) => String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") + "/" + d.getUTCFullYear();
  const data = (await fetchJson("https://api.bcb.gov.br/dados/serie/bcdata.sgs." + code + "/dados?formato=json&dataInicial=" + fmt(start) + "&dataFinal=" + fmt(now))) as { data: string; valor: string }[];
  const byMonth = new Map<string, number>();
  for (const row of data) {
    const parts = row.data.split("/");
    if (parts.length !== 3) continue;
    const key = parts[2] + "-" + parts[1];
    const rate = Number(row.valor.replace(",", ".")) / 100;
    if (!Number.isFinite(rate)) continue;
    const factor = 1 + rate;
    byMonth.set(key, (byMonth.get(key) || 1) * factor);
  }
  const points: PricePoint[] = [];
  let value = 100;
  for (const key of [...byMonth.keys()].sort().slice(-121)) {
    value *= byMonth.get(key) || 1;
    points.push({ date: key + "-01", close: value });
  }
  if (points.length < 13) throw new Error("serie curta");
  return points;
}
let tesouroCsvCache: Promise<string> | null = null;
function tesouroCsv(): Promise<string> {
  if (!tesouroCsvCache) {
    tesouroCsvCache = fetch("https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3/resource/796d2059-14e9-44e3-80c9-2d9e30b405c1/download/PrecoTaxaTesouroDireto.csv", { next: { revalidate: 86400 }, headers: { "User-Agent": "Mozilla/5.0" } }).then(async (res) => {
      if (!res.ok) throw new Error(String(res.status));
      return res.text();
    });
  }
  return tesouroCsvCache;
}
async function tesouroRate(asset: Asset): Promise<number> {
  const text = await tesouroCsv();
  const wanted = asset.ticker === "TESOURO-SELIC" ? "selic" : asset.ticker === "TESOURO-IPCA" ? "ipca" : "prefixado";
  let bestDate = "";
  const rates: number[] = [];
  for (const line of text.split("\n")) {
    const parts = line.split(";");
    if (parts.length < 4 || !parts[0].toLowerCase().includes(wanted)) continue;
    if (wanted === "ipca" && parts[0].toLowerCase().includes("juros")) continue;
    if (wanted === "prefixado" && parts[0].toLowerCase().includes("juros")) continue;
    const dateParts = parts[2].split("/");
    if (dateParts.length !== 3) continue;
    const iso = dateParts[2] + "-" + dateParts[1] + "-" + dateParts[0];
    const rate = Number(parts[3].replace(".", "").replace(",", "."));
    if (!Number.isFinite(rate)) continue;
    if (iso > bestDate) { bestDate = iso; rates.length = 0; rates.push(rate); }
    else if (iso === bestDate) rates.push(rate);
  }
  if (!rates.length) throw new Error("taxa nao encontrada");
  rates.sort((a, b) => a - b);
  return rates[Math.floor(rates.length / 2)] / 100;
}
async function tesouro(asset: Asset): Promise<PricePoint[]> {
  const rate = await tesouroRate(asset);
  if (asset.ticker === "TESOURO-SELIC") return bcb(11, false);
  if (asset.ticker === "TESOURO-IPCA") {
    const ipca = await bcb(433, true);
    return ipca.map((p, i) => ({ date: p.date, close: p.close * Math.pow(1 + rate, i / 12) }));
  }
  const points: PricePoint[] = [];
  let value = 100;
  const now = new Date();
  for (let i = 120; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    points.push({ date: d.toISOString().slice(0, 10), close: value });
    value *= Math.pow(1 + rate, 1 / 12);
  }
  return points;
}
export async function getSeries(asset: Asset): Promise<SeriesResult> {
  try {
    if (asset.source === "bcb-cdi") return { ticker: asset.ticker, source: "Banco Central SGS", demonstration: false, points: await bcb(12, false), note: "CDI diario acumulado por mes." };
    if (asset.source === "bcb-selic") return { ticker: asset.ticker, source: "Banco Central SGS", demonstration: false, points: await bcb(11, false), note: "Selic diaria acumulada por mes." };
    if (asset.source === "bcb-ipca") return { ticker: asset.ticker, source: "Banco Central SGS", demonstration: false, points: await bcb(433, true), note: "IPCA mensal acumulado." };
    if (asset.source === "tesouro") return { ticker: asset.ticker, source: "Tesouro Direto", demonstration: false, points: await tesouro(asset), note: "Taxa atual dos dados abertos do Tesouro Transparente combinada com Selic ou IPCA do Banco Central quando aplicavel, sem marcacao a mercado historica." };
    if (asset.source === "poupanca") throw new Error("sem serie gratuita estavel");
    try {
      return { ticker: asset.ticker, source: "Yahoo Finance", demonstration: false, points: await yahoo(asset), note: "Preco mensal ajustado quando disponivel, com atraso." };
    } catch {
      return { ticker: asset.ticker, source: "Stooq", demonstration: false, points: await stooq(asset), note: "Preco mensal de fechamento." };
    }
  } catch {
    return { ticker: asset.ticker, source: "Demonstracao", demonstration: true, points: demoSeries(asset), note: "Fonte gratuita indisponivel agora. Serie sintetica rotulada, nao e preco real." };
  }
}
export async function getMany(assets: Asset[]): Promise<SeriesResult[]> {
  const out: SeriesResult[] = [];
  const queue = [...assets];
  async function worker() {
    while (queue.length) {
      const asset = queue.shift();
      if (asset) out.push(await getSeries(asset));
    }
  }
  await Promise.all(Array.from({ length: 8 }, () => worker()));
  return out;
}
