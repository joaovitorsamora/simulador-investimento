"use client";
import { useMemo, useState } from "react";
import { CATALOG } from "@/lib/catalog";
import { computeMetrics, sliceYears } from "@/lib/metrics";
import { RISK_FREE_BY_REGION, capmExpectedReturn, dcfFairValue, estimateGarch, factorProxy, fitAR, gordonFairValue, logisticWalkForward, monteCarloGBM, pairAnalysis } from "@/lib/models";
import type { SeriesResult } from "@/lib/types";

const pct = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? "-" : (v * 100).toFixed(1).replace(".", ",") + "%");
const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export default function ModelsPanel({ series, years, initial, monthly }: { series: Record<string, SeriesResult>; years: number; initial: number; monthly: number }) {
  const available = CATALOG.filter((a) => series[a.ticker]);
  const [ticker, setTicker] = useState("PETR4");
  const [pairTicker, setPairTicker] = useState("VALE3");
  const [premium, setPremium] = useState(0.06);
  const [growth, setGrowth] = useState(0.04);
  const [discount, setDiscount] = useState(0.12);
  const [driftOverride, setDriftOverride] = useState("");
  const [volOverride, setVolOverride] = useState("");
  const asset = CATALOG.find((a) => a.ticker === ticker) || available[0];
  const result = useMemo(() => {
    if (!asset || !series[asset.ticker]) return null;
    const points = sliceYears(series[asset.ticker].points, Math.max(years, 5));
    const benchTicker = asset.region === "brasil" ? "IBOV" : "SP500";
    const bench = series[benchTicker] ? sliceYears(series[benchTicker].points, Math.max(years, 5)) : undefined;
    const metrics = computeMetrics(points, asset.dividendYield, RISK_FREE_BY_REGION[asset.region], bench);
    const beta = metrics.beta ?? asset.beta;
    const riskFree = RISK_FREE_BY_REGION[asset.region];
    const capm = capmExpectedReturn(riskFree, beta, premium);
    const price = points[points.length - 1]?.close || 0;
    const annualDividend = price * asset.dividendYield;
    const gordon = gordonFairValue(annualDividend, growth, discount);
    const dcf = dcfFairValue(annualDividend, growth, discount, 10, Math.min(growth, 0.03));
    const factors = factorProxy(asset, metrics);
    const drift = driftOverride === "" ? metrics.annualizedReturn : Number(driftOverride) / 100;
    const volatility = volOverride === "" ? metrics.volatility : Number(volOverride) / 100;
    const monteCarlo = monteCarloGBM(initial, monthly, drift, volatility, years, 2000, 42);
    const ar = fitAR(points, 6);
    const garch = estimateGarch(points);
    const pair = series[pairTicker] ? pairAnalysis(points, sliceYears(series[pairTicker].points, Math.max(years, 5))) : null;
    const ml = logisticWalkForward(points);
    return { points, metrics, beta, riskFree, capm, price, annualDividend, gordon, dcf, factors, drift, volatility, monteCarlo, ar, garch, pair, ml, demonstration: series[asset.ticker].demonstration, source: series[asset.ticker].source };
  }, [asset, series, years, premium, growth, discount, driftOverride, volOverride, initial, monthly, pairTicker]);

  if (!asset || !result) return <section className="panel"><h2>Modelos matematicos</h2><p>Carregando dados para calcular os modelos...</p></section>;
  return (
    <section className="panel">
      <h2>Modelos matematicos</h2>
      <p className="note">Estimativas separadas do retorno historico realizado. Nenhum modelo garante lucro. Fonte do ativo: {result.demonstration ? "Demonstracao sintetica" : result.source}.</p>
      <div className="grid filters">
        <label>Ativo do modelo<select value={ticker} onChange={(e) => setTicker(e.target.value)}>{available.map((a) => <option key={a.ticker} value={a.ticker}>{a.ticker} - {a.name}</option>)}</select></label>
        <label>Segundo ativo do par<select value={pairTicker} onChange={(e) => setPairTicker(e.target.value)}>{available.map((a) => <option key={a.ticker} value={a.ticker}>{a.ticker} - {a.name}</option>)}</select></label>
        <label>Premio de mercado CAPM %<input type="number" step="0.5" value={premium * 100} onChange={(e) => setPremium(Number(e.target.value) / 100)} /></label>
        <label>Crescimento dividendo %<input type="number" step="0.5" value={growth * 100} onChange={(e) => setGrowth(Number(e.target.value) / 100)} /></label>
        <label>Taxa de desconto %<input type="number" step="0.5" value={discount * 100} onChange={(e) => setDiscount(Number(e.target.value) / 100)} /></label>
        <label>Drift Monte Carlo % vazio usa historico<input type="number" step="1" value={driftOverride} onChange={(e) => setDriftOverride(e.target.value)} /></label>
        <label>Volatilidade Monte Carlo % vazio usa historico<input type="number" step="1" value={volOverride} onChange={(e) => setVolOverride(e.target.value)} /></label>
      </div>
      <div className="cards">
        <article className="card"><h3>CAPM</h3><strong>{pct(result.capm)}</strong><p>Retorno esperado ao ano. Taxa livre de risco da regiao {pct(result.riskFree)}, beta {result.beta.toFixed(2)}, premio editavel {pct(premium)}.</p></article>
        <article className="card"><h3>Multifatorial proxy</h3><strong>{result.factors.total.toFixed(0)}/100</strong><p>Tamanho {result.factors.size.toFixed(0)}, valor {result.factors.value.toFixed(0)}, lucratividade {result.factors.profitability.toFixed(0)}, momento {result.factors.momentum.toFixed(0)}. Proxy transparente, nao regressao Fama-French com fatores oficiais.</p></article>
        <article className="card"><h3>Gordon e DCF</h3><strong>{result.gordon === null ? "-" : result.gordon.toFixed(2)}</strong><p>Preco atual da serie {result.price.toFixed(2)}, dividendo anual estimado {result.annualDividend.toFixed(2)}. Margem Gordon {result.gordon === null ? "-" : pct(result.gordon / result.price - 1)}. DCF simplificado {result.dcf === null ? "-" : result.dcf.toFixed(2)}.</p></article>
        <article className="card"><h3>Monte Carlo GBM</h3><strong>{money(result.monteCarlo.p50)}</strong><p>Mediana em {years} anos. P5 {money(result.monteCarlo.p5)}, P25 {money(result.monteCarlo.p25)}, P75 {money(result.monteCarlo.p75)}, P95 {money(result.monteCarlo.p95)}. Probabilidade de terminar abaixo do aportado {pct(result.monteCarlo.lossProbability)}. Drift {pct(result.drift)} e volatilidade {pct(result.volatility)}.</p></article>
        <article className="card"><h3>AR simplificado</h3><strong>AR({result.ar.order})</strong><p>Ordem escolhida por AIC entre 1 e 6. Previsao de retorno mensal dos proximos 6 meses: {result.ar.forecastMonthlyReturns.map((v) => pct(v)).join(", ")}. Intervalo aproximado de mais ou menos {pct(result.ar.intervalHalfWidth)} ao mes. Nao e ARIMA completo.</p></article>
        <article className="card"><h3>GARCH(1,1)</h3><strong>{pct(result.garch.annualizedVolatility)}</strong><p>Volatilidade prevista anualizada. Alpha {result.garch.alpha.toFixed(2)}, beta {result.garch.beta.toFixed(2)}, grade transparente por maxima verossimilhanca aproximada. Preve agrupamento de risco, nao direcao.</p></article>
        <article className="card"><h3>Pares e reversao</h3><strong>z {result.pair ? result.pair.zScore.toFixed(2) : "-"}</strong><p>Correlacao {result.pair ? result.pair.correlation.toFixed(2) : "-"}, meia-vida {result.pair?.halfLifeMonths ? result.pair.halfLifeMonths.toFixed(1) + " meses" : "nao estimada"}, estatistica ADF aproximada {result.pair ? result.pair.adfTStat.toFixed(2) : "-"}. Sinal estatistico apenas, sem ordem de compra ou venda.</p></article>
        <article className="card"><h3>ML experimental real</h3><strong>AUC {result.ml.auc.toFixed(2)}</strong><p>Regressao logistica treinada nos dados carregados, validacao temporal fora da amostra. Acuracia {pct(result.ml.accuracy)}, base ingenua {pct(result.ml.baseline)}, treino {result.ml.trainSize} meses e teste {result.ml.testSize} meses. Sem LSTM ou Transformer fingido.</p></article>
      </div>
      <h3>O que a matematica estima bem e o que continua imprevisivel</h3>
      <div className="grid three">
        <p><strong>Acoes:</strong> beta, volatilidade, drawdown e cenarios sao estimaveis. Lucro futuro, crise e mudanca de gestao continuam imprevisiveis.</p>
        <p><strong>FIIs:</strong> yield, Gordon e sensibilidade a juros ajudam. Vacancia, inadimplencia e emissao nova podem quebrar a conta.</p>
        <p><strong>ETFs:</strong> diversificacao reduz risco especifico e o beta fica mais estavel. O risco do indice inteiro continua.</p>
      </div>
      <p className="note">Hipotese do mercado eficiente: preco ja carrega muita informacao publica, entao padrao passado tende a enfraquecer quando todo mundo usa. Nao estacionariedade: media, volatilidade e correlacao mudam com regime economico, juros e politica. Por isso modelo bom mede risco e cenario, mas nenhum garante lucro.</p>
    </section>
  );
}
