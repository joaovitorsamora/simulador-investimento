"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CATALOG, CLASS_LABELS, REGION_LABELS } from "@/lib/catalog";
import { applyFilters, scoreAssets, type FilterState } from "@/lib/filters";
import { computeMetrics, simulate, sliceYears } from "@/lib/metrics";
import type { SeriesResult } from "@/lib/types";
import ModelsPanel from "./ModelsPanel";
import { RISK_FREE_BY_REGION, capmExpectedReturn, estimateGarch, factorProxy, gbmLossProbability, gordonFairValue } from "@/lib/models";

const pct = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? "-" : (v * 100).toFixed(1).replace(".", ",") + "%");
const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const COLORS = ["#2563eb", "#059669", "#d97706", "#dc2626", "#7c3aed", "#0891b2", "#db2777", "#65a30d"];

export default function Simulator() {
  const [series, setSeries] = useState<Record<string, SeriesResult>>({});
  const [loading, setLoading] = useState(true);
  const [years, setYears] = useState(5);
  const [filters, setFilters] = useState<FilterState>({ query: "", assetClass: "todas", region: "todas", currency: "todas", maxVolatility: 0.6, minReturn: -0.2, minYield: 0, minLiquidity: 0, sort: "score" });
  const [selected, setSelected] = useState<string[]>(["BOVA11", "IVVB11", "MXRF11"]);
  const [initial, setInitial] = useState(10000);
  const [monthly, setMonthly] = useState(1000);
  const [reinvest, setReinvest] = useState(true);
  const [tax, setTax] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/series")
      .then((r) => r.json())
      .then((data: { results: SeriesResult[] }) => {
        if (!alive) return;
        const map: Record<string, SeriesResult> = {};
        for (const item of data.results) map[item.ticker] = item;
        setSeries(map);
      })
      .catch(() => undefined)
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const ranked = useMemo(() => {
    const benchBr = series["IBOV"] ? sliceYears(series["IBOV"].points, years) : undefined;
    const benchUs = series["SP500"] ? sliceYears(series["SP500"].points, years) : undefined;
    const ipca = series["IPCA"] ? computeMetrics(sliceYears(series["IPCA"].points, years), 0).annualizedReturn : null;
    const cdi = series["CDI"] ? computeMetrics(sliceYears(series["CDI"].points, years), 0).annualizedReturn : 0.11;
    const items = CATALOG.filter((a) => series[a.ticker]).map((asset) => {
      const item = series[asset.ticker];
      const points = sliceYears(item.points, years);
      const bench = asset.region === "brasil" ? benchBr : benchUs;
      const metrics = computeMetrics(points, asset.dividendYield, cdi, bench, ipca);
      const price = points[points.length - 1]?.close || 0;
      const fair = gordonFairValue(price * asset.dividendYield, 0.04, 0.12);
      return { asset, metrics, demonstration: item.demonstration, source: item.source, capmReturn: capmExpectedReturn(RISK_FREE_BY_REGION[asset.region], metrics.beta ?? asset.beta, 0.06), factorScore: factorProxy(asset, metrics).total, gordonMargin: fair === null || price <= 0 ? null : fair / price - 1, garchVolatility: estimateGarch(points).annualizedVolatility, lossProbability: gbmLossProbability(metrics.annualizedReturn, metrics.volatility, years) };
    });
    return applyFilters(scoreAssets(items), filters);
  }, [series, years, filters]);

  const compareTickers = useMemo(() => {
    const base = [...selected];
    for (const t of ["CDI", "TESOURO-SELIC", "IBOV", "SP500"]) if (!base.includes(t)) base.push(t);
    return base.slice(0, 8);
  }, [selected]);

  const simulations = useMemo(() => compareTickers.filter((t) => series[t]).map((ticker, index) => {
    const asset = CATALOG.find((a) => a.ticker === ticker);
    if (!asset) return null;
    const points = sliceYears(series[ticker].points, years);
    const result = simulate({ points, initial, monthly, dividendYield: asset.dividendYield, reinvestDividends: reinvest, applyTax: tax && (asset.assetClass === "renda-fixa" || asset.assetClass === "tesouro") });
    return { ticker, asset, result, color: COLORS[index % COLORS.length], demonstration: series[ticker].demonstration };
  }).filter(Boolean), [compareTickers, series, years, initial, monthly, reinvest, tax]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !simulations.length) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    const all = simulations.flatMap((s) => s!.result.curve.map((p) => p.value));
    const max = Math.max(...all, 1) * 1.05;
    const min = Math.min(0, ...all);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = 20 + ((height - 50) * i) / 4;
      ctx.beginPath(); ctx.moveTo(70, y); ctx.lineTo(width - 20, y); ctx.stroke();
      ctx.fillStyle = "#475569"; ctx.font = "12px sans-serif";
      ctx.fillText(money(max - ((max - min) * i) / 4), 4, y + 4);
    }
    for (const sim of simulations) {
      const curve = sim!.result.curve;
      ctx.strokeStyle = sim!.color; ctx.lineWidth = 2.5; ctx.beginPath();
      curve.forEach((p, i) => {
        const x = 70 + ((width - 90) * i) / Math.max(1, curve.length - 1);
        const y = 20 + (height - 50) * (1 - (p.value - min) / (max - min || 1));
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }, [simulations]);

  const toggle = (ticker: string) => setSelected((prev) => prev.includes(ticker) ? prev.filter((x) => x !== ticker) : [...prev, ticker].slice(-4));
  const set = (patch: Partial<FilterState>) => setFilters((f) => ({ ...f, ...patch }));
  const currencies = [...new Set(CATALOG.map((a) => a.currency))].sort();

  return (
    <main className="wrap">
      <header className="hero">
        <p className="eyebrow">Brasil e mundo, em uma tela so</p>
        <h1>Simulador de Investimentos Global</h1>
        <p>Compare acoes, FIIs, ETFs, CDI, Tesouro e indices com filtros, ranking transparente, risco, retorno e simulacao de aportes.</p>
        <p className="warn">Passado nao garante futuro. Isto nao e recomendacao de investimento. Series marcadas como demonstracao sao sinteticas porque a fonte gratuita falhou, nunca sao preco real disfarcado.</p>
      </header>

      <section className="panel">
        <h2>Filtros e melhores opcoes</h2>
        <div className="grid filters">
          <label>Buscar ticker ou nome<input value={filters.query} onChange={(e) => set({ query: e.target.value })} placeholder="PETR4, Apple, FII" /></label>
          <label>Classe<select value={filters.assetClass} onChange={(e) => set({ assetClass: e.target.value })}><option value="todas">Todas</option>{Object.entries(CLASS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Pais ou regiao<select value={filters.region} onChange={(e) => set({ region: e.target.value })}><option value="todas">Todas</option>{Object.entries(REGION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Moeda<select value={filters.currency} onChange={(e) => set({ currency: e.target.value })}><option value="todas">Todas</option>{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label>Periodo<select value={years} onChange={(e) => setYears(Number(e.target.value))}>{[1, 3, 5, 10].map((y) => <option key={y} value={y}>{y} {y === 1 ? "ano" : "anos"}</option>)}</select></label>
          <label>Ordenar por<select value={filters.sort} onChange={(e) => set({ sort: e.target.value })}><option value="score">Melhor score geral</option><option value="sharpe">Melhor retorno ajustado ao risco</option><option value="retorno">Maior retorno</option><option value="risco">Menor risco</option><option value="yield">Maior dividend yield</option><option value="drawdown">Menor drawdown</option><option value="capm">Maior retorno esperado CAPM</option><option value="fatores">Maior score multifatorial</option><option value="margem">Maior margem Gordon</option><option value="garch">Menor volatilidade GARCH</option><option value="perda">Menor probabilidade de perda</option></select></label>
          <label>Risco maximo, volatilidade {pct(filters.maxVolatility)}<input type="range" min="0.01" max="0.6" step="0.01" value={filters.maxVolatility} onChange={(e) => set({ maxVolatility: Number(e.target.value) })} /></label>
          <label>Retorno minimo ao ano {pct(filters.minReturn)}<input type="range" min="-0.2" max="0.4" step="0.01" value={filters.minReturn} onChange={(e) => set({ minReturn: Number(e.target.value) })} /></label>
          <label>Dividend yield minimo {pct(filters.minYield)}<input type="range" min="0" max="0.15" step="0.005" value={filters.minYield} onChange={(e) => set({ minYield: Number(e.target.value) })} /></label>
          <label>Liquidez minima {filters.minLiquidity}<input type="range" min="0" max="100" step="5" value={filters.minLiquidity} onChange={(e) => set({ minLiquidity: Number(e.target.value) })} /></label>
        </div>
        <p className="note">Score de 0 a 100 dentro do filtro atual: Sharpe 40%, retorno anualizado 25%, menor drawdown 15%, dividend yield 10% e liquidez estimada 10%. Score alto so ordena o passado, nao promete nada.</p>
        {loading ? <p>Carregando series gratuitas do Banco Central, Tesouro, Yahoo Finance e Stooq...</p> : null}
        <div className="tableWrap"><table>
          <thead><tr><th>#</th><th>Ativo</th><th>Classe</th><th>Regiao</th><th>Score</th><th>Retorno ano</th><th>Retorno real</th><th>Risco</th><th>Volatilidade</th><th>Sharpe</th><th>Sortino</th><th>Drawdown</th><th>Beta</th><th>Yield</th><th>CAPM</th><th>Fatores</th><th>Margem Gordon</th><th>Vol GARCH</th><th>Prob perda</th><th>Fonte</th><th>Simular</th></tr></thead>
          <tbody>{ranked.slice(0, 40).map((x, i) => (
            <tr key={x.asset.ticker}>
              <td>{i + 1}</td><td><strong>{x.asset.ticker}</strong><br /><span>{x.asset.name}</span></td>
              <td>{CLASS_LABELS[x.asset.assetClass]}</td><td>{REGION_LABELS[x.asset.region]} {x.asset.currency}</td>
              <td><strong>{x.score.toFixed(0)}</strong></td><td>{pct(x.metrics.annualizedReturn)}</td><td>{pct(x.metrics.realAnnualizedReturn)}</td>
              <td>{x.metrics.riskLabel}</td><td>{pct(x.metrics.volatility)}</td><td>{x.metrics.sharpe.toFixed(2)}</td><td>{x.metrics.sortino.toFixed(2)}</td>
              <td>{pct(x.metrics.maxDrawdown)}</td><td>{x.metrics.beta === null ? "-" : x.metrics.beta.toFixed(2)}</td><td>{pct(x.metrics.dividendYield)}</td>
              <td>{pct(x.capmReturn)}</td><td>{x.factorScore?.toFixed(0)}</td><td>{pct(x.gordonMargin)}</td><td>{pct(x.garchVolatility)}</td><td>{pct(x.lossProbability)}</td><td>{x.demonstration ? "Demonstracao" : x.source}</td>
              <td><button onClick={() => toggle(x.asset.ticker)}>{selected.includes(x.asset.ticker) ? "Remover" : "Adicionar"}</button></td>
            </tr>))}</tbody>
        </table></div>
        {!loading && ranked.length === 0 ? <p>Nenhum ativo passa nesses filtros. Afrouxe risco, retorno ou yield.</p> : null}
      </section>

      <section className="panel">
        <h2>Simulador de aportes</h2>
        <div className="grid filters">
          <label>Aporte inicial<input type="number" min="0" value={initial} onChange={(e) => setInitial(Number(e.target.value))} /></label>
          <label>Aporte mensal<input type="number" min="0" value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} /></label>
          <label className="check"><input type="checkbox" checked={reinvest} onChange={(e) => setReinvest(e.target.checked)} /> Reinvestir dividendos estimados pelo yield</label>
          <label className="check"><input type="checkbox" checked={tax} onChange={(e) => setTax(e.target.checked)} /> Imposto regressivo na renda fixa e Tesouro</label>
        </div>
        <p className="note">Comparacao automatica com CDI, Tesouro Selic, Ibovespa e S&amp;P 500, alem de ate 4 ativos escolhidos no ranking. Ativo em moeda estrangeira entra pelo retorno na moeda dele, sem conversao cambial historica nesta versao.</p>
        <canvas ref={canvasRef} width={1100} height={420} className="chart" />
        <div className="cards">{simulations.map((s) => (
          <article key={s!.ticker} className="card" style={{ borderTopColor: s!.color }}>
            <h3>{s!.ticker}</h3><p>{s!.asset.name}{s!.demonstration ? " (demonstracao)" : ""}</p>
            <strong>{money(s!.result.finalValue)}</strong>
            <p>Aportado: {money(s!.result.contributed)}<br />Ganho: {money(s!.result.gain)}<br />Imposto estimado: {money(s!.result.tax)}</p>
          </article>))}</div>
      </section>

      <ModelsPanel series={series} years={years} initial={initial} monthly={monthly} />
      <section className="panel">
        <h2>Como ler risco e retorno</h2>
        <div className="grid three">
          <p><strong>Volatilidade</strong> mede o tamanho dos solavancos. Maior volatilidade pede estomago e prazo.</p>
          <p><strong>Sharpe e Sortino</strong> medem retorno acima do CDI por unidade de risco. Sortino olha so a queda.</p>
          <p><strong>Drawdown</strong> e a pior queda do topo ao fundo no periodo. Beta compara o ativo com Ibovespa ou S&amp;P 500.</p>
        </div>
      </section>
      <footer>Dados gratuitos com atraso e limites de fonte. Confira preco, taxa, imposto e liquidez antes de investir.</footer>
    </main>
  );
}
