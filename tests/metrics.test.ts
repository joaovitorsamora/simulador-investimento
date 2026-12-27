import test from "node:test";
import assert from "node:assert/strict";
import { computeMetrics, maxDrawdown, regressiveTaxRate, simulate } from "../lib/metrics.ts";
import { applyFilters, scoreAssets } from "../lib/filters.ts";
import { CATALOG } from "../lib/catalog.ts";
import { demoSeries } from "../lib/demo.ts";

const points = Array.from({ length: 25 }, (_, i) => ({ date: "2024-" + String((i % 12) + 1).padStart(2, "0") + "-01", close: 100 * Math.pow(1.01, i) }));

test("retorno anualizado de serie constante", () => {
  const m = computeMetrics(points, 0.05, 0.11, undefined, 0.05);
  assert.ok(Math.abs(m.annualizedReturn - (Math.pow(1.01, 12) - 1)) < 0.001);
  assert.ok(m.volatility < 0.001);
  assert.ok(m.realAnnualizedReturn !== null && m.realAnnualizedReturn > 0);
});
test("drawdown maximo", () => {
  assert.equal(maxDrawdown([{ date: "2024-01-01", close: 100 }, { date: "2024-02-01", close: 120 }, { date: "2024-03-01", close: 60 }]), -0.5);
});
test("imposto regressivo", () => {
  assert.equal(regressiveTaxRate(6), 0.225);
  assert.equal(regressiveTaxRate(12), 0.2);
  assert.equal(regressiveTaxRate(24), 0.175);
  assert.equal(regressiveTaxRate(25), 0.15);
});
test("simulacao com aporte e imposto", () => {
  const result = simulate({ points, initial: 1000, monthly: 100, dividendYield: 0, reinvestDividends: false, applyTax: true });
  assert.equal(result.contributed, 1000 + 100 * 24);
  assert.ok(result.finalValue > result.contributed);
  assert.ok(result.tax > 0);
});
test("filtros e ranking", () => {
  const items = CATALOG.slice(0, 20).map((asset) => ({ asset, metrics: computeMetrics(demoSeries(asset, 61), asset.dividendYield), demonstration: true, source: "Demonstracao" }));
  const ranked = applyFilters(scoreAssets(items), { query: "", assetClass: "acoes", region: "brasil", currency: "BRL", maxVolatility: 0.6, minReturn: -1, minYield: 0, minLiquidity: 0, sort: "score" });
  assert.ok(ranked.length > 0);
  assert.ok(ranked.every((x) => x.asset.assetClass === "acoes" && x.asset.region === "brasil"));
  assert.ok(ranked[0].score >= ranked[ranked.length - 1].score);
});
test("catalogo amplo e sem duplicado", () => {
  assert.ok(CATALOG.length >= 70);
  assert.equal(new Set(CATALOG.map((a) => a.ticker)).size, CATALOG.length);
});
