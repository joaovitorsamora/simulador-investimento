import type { Asset, PricePoint } from "./types";

function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function demoSeries(asset: Asset, months = 121): PricePoint[] {
  let seed = seedFrom(asset.ticker);
  const rand = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519);
    seed ^= seed >>> 13;
    return ((seed >>> 0) % 10000) / 10000;
  };
  const points: PricePoint[] = [];
  let value = 100;
  const now = new Date();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    points.push({ date: d.toISOString().slice(0, 10), close: value });
    const shock = (rand() + rand() + rand() - 1.5) / 1.5;
    const monthly = asset.demoAnnualReturn / 12 + shock * (asset.demoVolatility / Math.sqrt(12));
    value = Math.max(1, value * (1 + monthly));
  }
  return points;
}
