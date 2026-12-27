import type { Metadata } from "next";
import "./globals.css";
import { AUTHOR, DATA_SOURCES, MODELS, TECHNOLOGIES, jsonLd, siteUrl } from "@/lib/seo";

const description = "Simulador educacional de investimentos do Brasil e do mundo com ações, FIIs, ETFs, CDI, Tesouro e índices, filtros, ranking, risco e retorno, CAPM, multifatorial, DCF, Gordon, GBM, Monte Carlo, AR(p), GARCH, pares e machine learning experimental. Não é recomendação de investimento.";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Simulador de Investimentos Global com risco, retorno e modelos matemáticos", template: "%s | Simulador de Investimentos Global" },
  description,
  keywords: ["simulador de investimentos", "ações", "FIIs", "ETFs", "CDI", "Tesouro Direto", "CAPM", "Fama-French", "DCF", "modelo de Gordon", "GBM", "Monte Carlo", "ARIMA", "GARCH", "pairs trading", "cointegração", "machine learning", "Sharpe", "Sortino", "drawdown", "Next.js", "React", "TypeScript", AUTHOR.name],
  authors: [{ name: AUTHOR.name }],
  creator: AUTHOR.name,
  publisher: AUTHOR.name,
  category: "finanças educacionais",
  alternates: { canonical: "/" },
  openGraph: { title: "Simulador de Investimentos Global", description, type: "website", locale: "pt_BR", siteName: "Simulador de Investimentos Global", url: "/" },
  twitter: { card: "summary_large_image", title: "Simulador de Investimentos Global", description, creator: AUTHOR.name },
  robots: { index: true, follow: true },
  other: { "author-education": AUTHOR.education, "author-nationality": AUTHOR.nationality, "author-specialty": AUTHOR.specialty, technologies: TECHNOLOGIES.join(", "), "data-sources": DATA_SOURCES.join(", "), "mathematical-models": MODELS.join(", ") },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd()) }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
