import type { Asset, Metrics } from "./types";

export interface FilterState {
  query: string;
  assetClass: string;
  region: string;
  currency: string;
  maxVolatility: number;
  minReturn: number;
  minYield: number;
  minLiquidity: number;
  sort: string;
}
export interface RankedAsset {
  asset: Asset;
  metrics: Metrics;
  score: number;
  demonstration: boolean;
  source: string;
  capmReturn?: number;
  factorScore?: number;
  gordonMargin?: number | null;
  garchVolatility?: number;
  lossProbability?: number;
}
function scale(value: number, min: number, max: number): number {
  if (max === min) return 50;
  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
}
export function scoreAssets(items: Omit<RankedAsset, "score">[]): RankedAsset[] {
  if (!items.length) return [];
  const range = (fn: (x: Omit<RankedAsset, "score">) => number) => {
    const values = items.map(fn);
    return [Math.min(...values), Math.max(...values)] as const;
  };
  const sharpe = range((x) => x.metrics.sharpe);
  const ret = range((x) => x.metrics.annualizedReturn);
  const dd = range((x) => x.metrics.maxDrawdown);
  const yld = range((x) => x.metrics.dividendYield);
  return items.map((x) => ({
    ...x,
    score:
      scale(x.metrics.sharpe, sharpe[0], sharpe[1]) * 0.4 +
      scale(x.metrics.annualizedReturn, ret[0], ret[1]) * 0.25 +
      scale(x.metrics.maxDrawdown, dd[0], dd[1]) * 0.15 +
      scale(x.metrics.dividendYield, yld[0], yld[1]) * 0.1 +
      x.asset.liquidity * 0.1,
  }));
}
export function applyFilters(items: RankedAsset[], f: FilterState): RankedAsset[] {
  const q = f.query.trim().toLowerCase();
  const filtered = items.filter((x) => {
    if (q && !(x.asset.ticker.toLowerCase().includes(q) || x.asset.name.toLowerCase().includes(q))) return false;
    if (f.assetClass !== "todas" && x.asset.assetClass !== f.assetClass) return false;
    if (f.region !== "todas" && x.asset.region !== f.region) return false;
    if (f.currency !== "todas" && x.asset.currency !== f.currency) return false;
    if (x.metrics.volatility > f.maxVolatility) return false;
    if (x.metrics.annualizedReturn < f.minReturn) return false;
    if (x.metrics.dividendYield < f.minYield) return false;
    if (x.asset.liquidity < f.minLiquidity) return false;
    return true;
  });
  const by: Record<string, (a: RankedAsset, b: RankedAsset) => number> = {
    score: (a, b) => b.score - a.score,
    sharpe: (a, b) => b.metrics.sharpe - a.metrics.sharpe,
    retorno: (a, b) => b.metrics.annualizedReturn - a.metrics.annualizedReturn,
    risco: (a, b) => a.metrics.volatility - b.metrics.volatility,
    yield: (a, b) => b.metrics.dividendYield - a.metrics.dividendYield,
    drawdown: (a, b) => b.metrics.maxDrawdown - a.metrics.maxDrawdown,
    capm: (a, b) => (b.capmReturn || -9) - (a.capmReturn || -9),
    fatores: (a, b) => (b.factorScore || 0) - (a.factorScore || 0),
    margem: (a, b) => (b.gordonMargin ?? -9) - (a.gordonMargin ?? -9),
    garch: (a, b) => (a.garchVolatility || 9) - (b.garchVolatility || 9),
    perda: (a, b) => (a.lossProbability || 1) - (b.lossProbability || 1),
  };
  return filtered.sort(by[f.sort] || by.score);
}
