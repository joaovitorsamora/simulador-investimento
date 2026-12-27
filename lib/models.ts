import type { Asset, Metrics, PricePoint } from "./types";
import { mean, monthlyReturns, stdev } from "./metrics.ts";

export const RISK_FREE_BY_REGION: Record<string, number> = { brasil: 0.11, eua: 0.04, europa: 0.025, asia: 0.02, global: 0.04 };
export function capmExpectedReturn(riskFree: number, beta: number, marketPremium: number): number {
  return riskFree + beta * marketPremium;
}
export function gordonFairValue(annualDividend: number, growth: number, discount: number): number | null {
  if (annualDividend <= 0 || discount <= growth) return null;
  return (annualDividend * (1 + growth)) / (discount - growth);
}
export function dcfFairValue(initialCashFlow: number, growth: number, discount: number, years = 10, terminalGrowth = 0.03): number | null {
  if (initialCashFlow <= 0 || discount <= terminalGrowth) return null;
  let value = 0;
  let cash = initialCashFlow;
  for (let year = 1; year <= years; year++) {
    cash *= 1 + growth;
    value += cash / Math.pow(1 + discount, year);
  }
  const terminal = (cash * (1 + terminalGrowth)) / (discount - terminalGrowth);
  return value + terminal / Math.pow(1 + discount, years);
}
export interface FactorScores { size: number; value: number; profitability: number; momentum: number; total: number; }
function clampScore(v: number): number { return Math.max(0, Math.min(100, v)); }
export function factorProxy(asset: Asset, metrics: Metrics): FactorScores {
  const size = clampScore(110 - asset.liquidity);
  const value = clampScore(asset.dividendYield * 650 + 20);
  const profitability = clampScore(45 + metrics.annualizedReturn * 180 + asset.dividendYield * 180);
  const momentum = clampScore(50 + metrics.annualizedReturn * 220 - metrics.volatility * 35);
  return { size, value, profitability, momentum, total: size * 0.2 + value * 0.3 + profitability * 0.25 + momentum * 0.25 };
}
export function normalCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const cdf = 1 - Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI) * poly;
  return x >= 0 ? cdf : 1 - cdf;
}
export function gbmLossProbability(drift: number, volatility: number, years: number): number {
  if (volatility <= 0 || years <= 0) return drift < 0 ? 1 : 0;
  const z = -(drift - 0.5 * volatility * volatility) * Math.sqrt(years) / volatility;
  return normalCdf(z);
}
function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822519);
    state ^= state >>> 13;
    return ((state >>> 0) % 100000) / 100000;
  };
}
export interface MonteCarloResult { p5: number; p25: number; p50: number; p75: number; p95: number; lossProbability: number; meanFinal: number; }
export function monteCarloGBM(initial: number, monthlyContribution: number, drift: number, volatility: number, years: number, paths = 2000, seed = 42): MonteCarloResult {
  const rand = seededRandom(seed);
  const months = Math.max(1, Math.round(years * 12));
  const finals: number[] = [];
  const contributed = initial + monthlyContribution * months;
  for (let path = 0; path < paths; path++) {
    let value = initial;
    for (let month = 0; month < months; month++) {
      const u1 = Math.max(rand(), 0.000001);
      const u2 = rand();
      const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      const monthlyReturn = Math.exp((drift - 0.5 * volatility * volatility) / 12 + volatility * z / Math.sqrt(12)) - 1;
      value = value * (1 + monthlyReturn) + monthlyContribution;
    }
    finals.push(value);
  }
  finals.sort((a, b) => a - b);
  const at = (q: number) => finals[Math.min(finals.length - 1, Math.floor(q * finals.length))];
  return { p5: at(0.05), p25: at(0.25), p50: at(0.5), p75: at(0.75), p95: at(0.95), lossProbability: finals.filter((v) => v < contributed).length / finals.length, meanFinal: mean(finals) };
}
export interface GarchResult { omega: number; alpha: number; beta: number; nextMonthlyVolatility: number; annualizedVolatility: number; logLikelihood: number; }
export function estimateGarch(points: PricePoint[]): GarchResult {
  const returns = monthlyReturns(points);
  const variance = Math.max(0.000001, stdev(returns) ** 2);
  let best: GarchResult | null = null;
  for (const alpha of [0.03, 0.06, 0.1, 0.15, 0.22]) {
    for (const beta of [0.65, 0.75, 0.82, 0.88, 0.92]) {
      if (alpha + beta >= 0.99) continue;
      const omega = variance * (1 - alpha - beta);
      let conditional = variance;
      let logLikelihood = 0;
      for (const r of returns) {
        logLikelihood += -0.5 * (Math.log(2 * Math.PI * conditional) + (r * r) / conditional);
        conditional = omega + alpha * r * r + beta * conditional;
      }
      const candidate = { omega, alpha, beta, nextMonthlyVolatility: Math.sqrt(conditional), annualizedVolatility: Math.sqrt(conditional * 12), logLikelihood };
      if (!best || candidate.logLikelihood > best.logLikelihood) best = candidate;
    }
  }
  return best || { omega: variance * 0.05, alpha: 0.08, beta: 0.87, nextMonthlyVolatility: Math.sqrt(variance), annualizedVolatility: Math.sqrt(variance * 12), logLikelihood: 0 };
}
function solveLinear(matrix: number[][], vector: number[]): number[] | null {
  const n = vector.length;
  const a = matrix.map((row, i) => [...row, vector[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    if (Math.abs(a[pivot][col]) < 1e-12) return null;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const divisor = a[col][col];
    for (let j = col; j <= n; j++) a[col][j] /= divisor;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = a[row][col];
      for (let j = col; j <= n; j++) a[row][j] -= factor * a[col][j];
    }
  }
  return a.map((row) => row[n]);
}
export interface ArResult { order: number; coefficients: number[]; forecastMonthlyReturns: number[]; intervalHalfWidth: number; aic: number; }
export function fitAR(points: PricePoint[], horizon = 6): ArResult {
  const returns = monthlyReturns(points);
  let best: ArResult | null = null;
  for (let order = 1; order <= 6; order++) {
    const rows: number[][] = [];
    const targets: number[] = [];
    for (let i = order; i < returns.length; i++) {
      rows.push([1, ...Array.from({ length: order }, (_, k) => returns[i - k - 1])]);
      targets.push(returns[i]);
    }
    if (rows.length < order + 12) continue;
    const size = order + 1;
    const matrix = Array.from({ length: size }, () => Array(size).fill(0));
    const vector = Array(size).fill(0);
    rows.forEach((row, i) => {
      for (let a = 0; a < size; a++) {
        vector[a] += row[a] * targets[i];
        for (let b = 0; b < size; b++) matrix[a][b] += row[a] * row[b];
      }
    });
    for (let i = 0; i < size; i++) matrix[i][i] += 1e-8;
    const coefficients = solveLinear(matrix, vector);
    if (!coefficients) continue;
    const errors = rows.map((row, i) => targets[i] - row.reduce((sum, v, j) => sum + v * coefficients[j], 0));
    const mse = mean(errors.map((e) => e * e));
    const aic = rows.length * Math.log(Math.max(mse, 1e-12)) + 2 * size;
    const history = [...returns];
    const forecast: number[] = [];
    for (let step = 0; step < horizon; step++) {
      const value = coefficients[0] + Array.from({ length: order }, (_, k) => coefficients[k + 1] * history[history.length - k - 1]).reduce((a, b) => a + b, 0);
      forecast.push(value);
      history.push(value);
    }
    const candidate = { order, coefficients, forecastMonthlyReturns: forecast, intervalHalfWidth: 1.96 * Math.sqrt(mse), aic };
    if (!best || candidate.aic < best.aic) best = candidate;
  }
  return best || { order: 1, coefficients: [mean(returns), 0], forecastMonthlyReturns: Array(horizon).fill(mean(returns)), intervalHalfWidth: stdev(returns) * 1.96, aic: 0 };
}
export interface PairResult { correlation: number; zScore: number; halfLifeMonths: number | null; adfTStat: number; spreadMean: number; spreadStdev: number; observations: number; }
export function pairAnalysis(a: PricePoint[], b: PricePoint[]): PairResult {
  const mapB = new Map(b.map((p) => [p.date.slice(0, 7), p.close]));
  const pairs = a.filter((p) => mapB.has(p.date.slice(0, 7))).map((p) => [p.close, mapB.get(p.date.slice(0, 7)) || 0] as const);
  const returnsA: number[] = [];
  const returnsB: number[] = [];
  const spread: number[] = [];
  pairs.forEach(([av, bv], i) => {
    spread.push(Math.log(av) - Math.log(bv));
    if (i > 0) {
      returnsA.push(Math.log(av / pairs[i - 1][0]));
      returnsB.push(Math.log(bv / pairs[i - 1][1]));
    }
  });
  const ma = mean(returnsA);
  const mb = mean(returnsB);
  let cov = 0;
  let va = 0;
  let vb = 0;
  returnsA.forEach((r, i) => { cov += (r - ma) * (returnsB[i] - mb); va += (r - ma) ** 2; vb += (returnsB[i] - mb) ** 2; });
  const correlation = va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : 0;
  const spreadMean = mean(spread);
  const spreadStdev = stdev(spread);
  const lagged = spread.slice(0, -1);
  const changes = spread.slice(1).map((v, i) => v - spread[i]);
  const ml = mean(lagged);
  const mc = mean(changes);
  let numerator = 0;
  let denominator = 0;
  lagged.forEach((v, i) => { numerator += (v - ml) * (changes[i] - mc); denominator += (v - ml) ** 2; });
  const phi = denominator > 0 ? numerator / denominator : 0;
  const residuals = changes.map((v, i) => v - mc - phi * (lagged[i] - ml));
  const standardError = denominator > 0 ? Math.sqrt(mean(residuals.map((r) => r * r)) / denominator) : 0;
  return {
    correlation,
    zScore: spreadStdev > 0 ? (spread[spread.length - 1] - spreadMean) / spreadStdev : 0,
    halfLifeMonths: phi < 0 && phi > -1 ? -Math.log(2) / Math.log(1 + phi) : null,
    adfTStat: standardError > 0 ? phi / standardError : 0,
    spreadMean,
    spreadStdev,
    observations: pairs.length,
  };
}
export interface MlResult { accuracy: number; auc: number; trainSize: number; testSize: number; baseline: number; weights: number[]; }
export function logisticWalkForward(points: PricePoint[]): MlResult {
  const returns = monthlyReturns(points);
  const features: number[][] = [];
  const labels: number[] = [];
  for (let i = 6; i < returns.length - 1; i++) {
    const window = returns.slice(i - 6, i);
    features.push([returns[i - 1], returns[i - 2], mean(window), stdev(window), returns[i - 1] - returns[i - 4]]);
    labels.push(returns[i] > 0 ? 1 : 0);
  }
  const split = Math.floor(features.length * 0.7);
  const trainX = features.slice(0, split);
  const trainY = labels.slice(0, split);
  const testX = features.slice(split);
  const testY = labels.slice(split);
  const means = trainX[0]?.map((_, j) => mean(trainX.map((row) => row[j]))) || [];
  const scales = trainX[0]?.map((_, j) => stdev(trainX.map((row) => row[j])) || 1) || [];
  const normalize = (row: number[]) => row.map((v, j) => (v - means[j]) / (scales[j] || 1));
  const weights = Array(6).fill(0);
  for (let epoch = 0; epoch < 500; epoch++) {
    const gradient = Array(6).fill(0);
    trainX.forEach((row, i) => {
      const x = [1, ...normalize(row)];
      const score = x.reduce((sum, v, j) => sum + v * weights[j], 0);
      const probability = 1 / (1 + Math.exp(-score));
      x.forEach((v, j) => { gradient[j] += (probability - trainY[i]) * v + (j > 0 ? 0.01 * weights[j] : 0); });
    });
    weights.forEach((_, j) => { weights[j] -= 0.08 * gradient[j] / Math.max(1, trainX.length); });
  }
  const probabilities = testX.map((row) => {
    const x = [1, ...normalize(row)];
    return 1 / (1 + Math.exp(-x.reduce((sum, v, j) => sum + v * weights[j], 0)));
  });
  const accuracy = probabilities.length ? probabilities.filter((p, i) => (p >= 0.5 ? 1 : 0) === testY[i]).length / probabilities.length : 0;
  const positives = probabilities.filter((_, i) => testY[i] === 1);
  const negatives = probabilities.filter((_, i) => testY[i] === 0);
  let wins = 0;
  positives.forEach((p) => negatives.forEach((n) => { wins += p > n ? 1 : p === n ? 0.5 : 0; }));
  const auc = positives.length && negatives.length ? wins / (positives.length * negatives.length) : 0.5;
  return { accuracy, auc, trainSize: trainX.length, testSize: testX.length, baseline: testY.length ? Math.max(mean(testY), 1 - mean(testY)) : 0, weights };
}
