export type AssetClass = "acoes" | "fiis" | "etfs" | "renda-fixa" | "tesouro" | "indices";
export type Region = "brasil" | "eua" | "europa" | "asia" | "global";
export type SourceKind = "yahoo" | "stooq" | "bcb-cdi" | "bcb-selic" | "bcb-ipca" | "tesouro" | "poupanca";
export interface Asset {
  ticker: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  region: Region;
  currency: string;
  dividendYield: number;
  liquidity: number;
  demoAnnualReturn: number;
  demoVolatility: number;
  beta: number;
  source: SourceKind;
}
export interface PricePoint { date: string; close: number; }
export interface SeriesResult {
  ticker: string;
  source: string;
  demonstration: boolean;
  points: PricePoint[];
  note: string;
}
export interface Metrics {
  totalReturn: number;
  annualizedReturn: number;
  volatility: number;
  sharpe: number;
  sortino: number;
  maxDrawdown: number;
  beta: number | null;
  dividendYield: number;
  realAnnualizedReturn: number | null;
  riskLabel: string;
  months: number;
}
