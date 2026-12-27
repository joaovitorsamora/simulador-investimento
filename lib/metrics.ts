import type { Metrics, PricePoint } from "./types";

export function monthlyReturns(points: PricePoint[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < points.length; i++) {
    if (points[i - 1].close > 0) out.push(points[i].close / points[i - 1].close - 1);
  }
  return out;
}
export function mean(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}
export function stdev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((a, b) => a + (b - m) ** 2, 0) / (values.length - 1));
}
export function maxDrawdown(points: PricePoint[]): number {
  let peak = -Infinity;
  let worst = 0;
  for (const p of points) {
    peak = Math.max(peak, p.close);
    if (peak > 0) worst = Math.min(worst, p.close / peak - 1);
  }
  return worst;
}
export function beta(asset: PricePoint[], benchmark: PricePoint[]): number | null {
  const map = new Map(benchmark.map((p) => [p.date.slice(0, 7), p.close]));
  const a: number[] = [];
  const b: number[] = [];
  let prevA: number | null = null;
  let prevB: number | null = null;
  for (const p of asset) {
    const bv = map.get(p.date.slice(0, 7));
    if (bv !== undefined && prevA !== null && prevB !== null && prevA > 0 && prevB > 0) {
      a.push(p.close / prevA - 1);
      b.push(bv / prevB - 1);
    }
    prevA = p.close;
    if (bv !== undefined) prevB = bv;
  }
  if (a.length < 12) return null;
  const ma = mean(a);
  const mb = mean(b);
  let cov = 0;
  let variance = 0;
  for (let i = 0; i < a.length; i++) {
    cov += (a[i] - ma) * (b[i] - mb);
    variance += (b[i] - mb) ** 2;
  }
  return variance > 0 ? cov / variance : null;
}
export function riskLabel(volatility: number, drawdown: number): string {
  if (volatility < 0.02 && drawdown > -0.03) return "Muito baixo";
  if (volatility < 0.08) return "Baixo";
  if (volatility < 0.16) return "Moderado";
  if (volatility < 0.28) return "Alto";
  return "Muito alto";
}
export function computeMetrics(points: PricePoint[], dividendYield: number, riskFreeAnnual = 0.11, benchmark?: PricePoint[], inflationAnnual: number | null = null): Metrics {
  const clean = points.filter((p) => p.close > 0);
  const returns = monthlyReturns(clean);
  const months = returns.length;
  const total = clean.length > 1 ? clean[clean.length - 1].close / clean[0].close - 1 : 0;
  const years = months / 12;
  const annualized = years > 0 ? Math.pow(1 + total, 1 / years) - 1 : 0;
  const volatility = stdev(returns) * Math.sqrt(12);
  const excess = returns.map((r) => r - riskFreeAnnual / 12);
  const downside = excess.filter((r) => r < 0);
  const downsideDev = downside.length ? Math.sqrt(mean(downside.map((r) => r * r))) * Math.sqrt(12) : 0;
  const drawdown = maxDrawdown(clean);
  return {
    totalReturn: total,
    annualizedReturn: annualized,
    volatility,
    sharpe: volatility > 0 ? (annualized - riskFreeAnnual) / volatility : 0,
    sortino: downsideDev > 0 ? (annualized - riskFreeAnnual) / downsideDev : 0,
    maxDrawdown: drawdown,
    beta: benchmark ? beta(clean, benchmark) : null,
    dividendYield,
    realAnnualizedReturn: inflationAnnual === null ? null : (1 + annualized) / (1 + inflationAnnual) - 1,
    riskLabel: riskLabel(volatility, drawdown),
    months,
  };
}
export function sliceYears(points: PricePoint[], years: number): PricePoint[] {
  const months = Math.round(years * 12);
  return points.slice(Math.max(0, points.length - months - 1));
}
export function regressiveTaxRate(months: number): number {
  if (months <= 6) return 0.225;
  if (months <= 12) return 0.2;
  if (months <= 24) return 0.175;
  return 0.15;
}
export interface SimulationInput {
  points: PricePoint[];
  initial: number;
  monthly: number;
  dividendYield: number;
  reinvestDividends: boolean;
  applyTax: boolean;
}
export interface SimulationResult {
  finalValue: number;
  contributed: number;
  gain: number;
  tax: number;
  curve: { date: string; value: number; contributed: number }[];
}
export function simulate(input: SimulationInput): SimulationResult {
  const returns = monthlyReturns(input.points);
  let value = input.initial;
  let contributed = input.initial;
  const curve = [{ date: input.points[0]?.date || "", value, contributed }];
  returns.forEach((r, i) => {
    const dividend = input.reinvestDividends ? input.dividendYield / 12 : 0;
    value = value * (1 + r + dividend) + input.monthly;
    contributed += input.monthly;
    curve.push({ date: input.points[i + 1]?.date || "", value, contributed });
  });
  const gainBeforeTax = value - contributed;
  const tax = input.applyTax && gainBeforeTax > 0 ? gainBeforeTax * regressiveTaxRate(returns.length) : 0;
  return { finalValue: value - tax, contributed, gain: value - tax - contributed, tax, curve };
}
