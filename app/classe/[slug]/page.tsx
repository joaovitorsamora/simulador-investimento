import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CATALOG, CLASS_LABELS, REGION_LABELS } from "@/lib/catalog";

export function generateStaticParams() {
  return Object.keys(CLASS_LABELS).map((slug) => ({ slug }));
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const label = CLASS_LABELS[slug] || "Investimentos";
  return { title: label + " com risco e retorno", description: "Compare " + label + " por retorno, volatilidade, Sharpe, Sortino, drawdown, dividend yield, CAPM, multifatorial, Gordon, GARCH e Monte Carlo em simulador educacional.", keywords: [label, "risco e retorno", "CAPM", "GARCH", "Monte Carlo", "Sharpe", "drawdown"], alternates: { canonical: "/classe/" + slug }, openGraph: { title: label + " com risco e retorno", description: "Ranking educacional de " + label + " com filtros e modelos matemáticos.", type: "website", locale: "pt_BR", url: "/classe/" + slug }, twitter: { card: "summary", title: label + " com risco e retorno", description: "Ranking educacional de " + label + " com filtros e modelos matemáticos." } };
}
export default async function ClassPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!CLASS_LABELS[slug]) notFound();
  const assets = CATALOG.filter((a) => a.assetClass === slug);
  return (
    <main className="wrap">
      <section className="panel">
        <p><Link href="/">Voltar ao simulador</Link></p>
        <h1>{CLASS_LABELS[slug]}</h1>
        <p className="note">Catalogo inicial desta classe. Abra o simulador para filtrar por regiao, moeda, risco, retorno e yield, e ordenar pelas melhores opcoes no periodo escolhido. Passado nao garante futuro e nada aqui e recomendacao.</p>
        <ul className="classList">
          {assets.map((a) => <li key={a.ticker}><strong>{a.ticker}</strong><br />{a.name}<br />{REGION_LABELS[a.region]} em {a.currency}</li>)}
        </ul>
      </section>
    </main>
  );
}
