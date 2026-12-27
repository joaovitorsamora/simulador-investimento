import test from "node:test";
import assert from "node:assert/strict";
import { capmExpectedReturn, dcfFairValue, estimateGarch, fitAR, gbmLossProbability, gordonFairValue, logisticWalkForward, monteCarloGBM, pairAnalysis } from "../lib/models.ts";
import { CATALOG } from "../lib/catalog.ts";
import { demoSeries } from "../lib/demo.ts";

test("CAPM", () => {
  assert.ok(Math.abs(capmExpectedReturn(0.11, 1.2, 0.06) - 0.182) < 1e-12);
});
test("Gordon e DCF", () => {
  assert.ok(Math.abs((gordonFairValue(10, 0.04, 0.12) || 0) - 130) < 0.001);
  assert.equal(gordonFairValue(10, 0.12, 0.12), null);
  assert.ok((dcfFairValue(10, 0.04, 0.12) || 0) > 80);
});
test("Monte Carlo com semente reproduzivel", () => {
  const a = monteCarloGBM(10000, 1000, 0.1, 0.2, 5, 500, 7);
  const b = monteCarloGBM(10000, 1000, 0.1, 0.2, 5, 500, 7);
  assert.deepEqual(a, b);
  assert.ok(a.p5 < a.p50 && a.p50 < a.p95);
  assert.ok(a.lossProbability >= 0 && a.lossProbability <= 1);
  assert.ok(gbmLossProbability(0.1, 0.2, 5) < gbmLossProbability(-0.05, 0.2, 5));
});
test("GARCH e AR", () => {
  const points = demoSeries(CATALOG[0], 121);
  const garch = estimateGarch(points);
  assert.ok(garch.alpha + garch.beta < 1);
  assert.ok(garch.annualizedVolatility > 0);
  const ar = fitAR(points, 6);
  assert.ok(ar.order >= 1 && ar.order <= 6);
  assert.equal(ar.forecastMonthlyReturns.length, 6);
});
test("pares z-score e ML temporal", () => {
  const a = demoSeries(CATALOG[0], 121);
  const b = demoSeries(CATALOG[1], 121);
  const pair = pairAnalysis(a, b);
  assert.ok(pair.correlation >= -1 && pair.correlation <= 1);
  assert.ok(Number.isFinite(pair.zScore));
  const ml = logisticWalkForward(a);
  assert.ok(ml.trainSize > ml.testSize);
  assert.ok(ml.auc >= 0 && ml.auc <= 1);
});
