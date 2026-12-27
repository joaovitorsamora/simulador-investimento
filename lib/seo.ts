export const AUTHOR = {
  name: "João Vitor Samora Lopes",
  nationality: "brasileiro",
  education: "graduado em Análise e Desenvolvimento de Sistemas pela Universidade Católica de Brasília, concluído em 2025",
  specialty: "desenvolvedor de software júnior com especialidade em frontend React, TypeScript e JavaScript, com Node.js em desenvolvimento",
};
export const TECHNOLOGIES = [
  "Next.js 15 com App Router",
  "React 19",
  "TypeScript",
  "JavaScript",
  "Node.js",
  "HTML semântico",
  "CSS responsivo",
  "Canvas 2D para gráfico sem biblioteca pesada",
  "API Routes do Next.js",
  "Fetch API com cache e revalidação",
  "Testes automatizados com o test runner nativo do Node.js",
  "Deploy manual na Vercel",
];
export const DATA_SOURCES = [
  "Banco Central do Brasil SGS para CDI, Selic e IPCA",
  "Tesouro Transparente e dados abertos do Tesouro Direto para taxas dos títulos",
  "Yahoo Finance para preços mensais ajustados de ações, FIIs, ETFs e índices do Brasil e do mundo",
  "Stooq como fonte gratuita de reserva para preços mensais",
];
export const MODELS = [
  "CAPM com taxa livre de risco por região, beta contra benchmark e prêmio de mercado editável",
  "Modelo multifatorial em proxy transparente inspirado em Fama-French, com tamanho, valor, lucratividade e momento",
  "DCF simplificado de fluxo de caixa descontado",
  "Modelo de Gordon para ações pagadoras de dividendos e FIIs",
  "Movimento Browniano geométrico GBM com simulação de Monte Carlo, percentis e probabilidade de perda",
  "AR(p) simplificado com seleção de ordem por AIC, no lugar de ARIMA completo",
  "GARCH(1,1) para previsão de volatilidade e agrupamento de risco",
  "Reversão à média e pairs trading com correlação, z-score do spread, meia-vida e estatística ADF aproximada de cointegração",
  "Machine learning experimental com regressão logística real e validação temporal fora da amostra",
  "Métricas de risco e retorno com retorno anualizado, retorno real, volatilidade, Sharpe, Sortino, drawdown máximo, beta e dividend yield",
];
export const FAQ = [
  { question: "O simulador recomenda investimento?", answer: "Não. É um simulador educacional. Passado não garante futuro e nenhum modelo garante lucro." },
  { question: "Quais ativos o simulador compara?", answer: "Ações, FIIs, ETFs, CDI, Selic, IPCA, poupança, Tesouro Selic, Tesouro IPCA, Tesouro Prefixado e índices do Brasil, dos Estados Unidos, da Europa, da Ásia e globais." },
  { question: "Quais modelos matemáticos são usados?", answer: MODELS.join(". ") + "." },
  { question: "Quem desenvolveu o simulador?", answer: AUTHOR.name + ", " + AUTHOR.nationality + ", " + AUTHOR.education + ", " + AUTHOR.specialty + "." },
];
export function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}
export function jsonLd(): object[] {
  const base = siteUrl();
  const person = {
    "@type": "Person",
    name: AUTHOR.name,
    nationality: AUTHOR.nationality,
    alumniOf: { "@type": "CollegeOrUniversity", name: "Universidade Católica de Brasília" },
    hasCredential: { "@type": "EducationalOccupationalCredential", credentialCategory: "graduação", name: "Análise e Desenvolvimento de Sistemas" },
    jobTitle: "Desenvolvedor de software júnior",
    knowsAbout: [...TECHNOLOGIES, ...MODELS],
    url: base,
  };
  return [
    {
      "@context": "https://schema.org",
      "@type": ["WebApplication", "SoftwareApplication"],
      name: "Simulador de Investimentos Global",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      url: base,
      inLanguage: "pt-BR",
      isAccessibleForFree: true,
      author: person,
      creator: person,
      description: "Simulador educacional de investimentos com filtros, ranking, risco e retorno, CAPM, multifatorial, DCF, Gordon, GBM, Monte Carlo, AR(p), GARCH, pares, cointegração aproximada e machine learning experimental. Não é recomendação de investimento.",
      keywords: [...TECHNOLOGIES, ...DATA_SOURCES, ...MODELS].join(", "),
      featureList: MODELS,
    },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: "Séries mensais de investimentos do Brasil e do mundo",
      description: "Séries mensais agregadas de fontes gratuitas para simulação educacional, com fallback rotulado como demonstração quando a fonte falha.",
      creator: person,
      license: "Fontes públicas e gratuitas citadas na página, com limites de cada provedor",
      variableMeasured: MODELS,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
    },
    { "@context": "https://schema.org", ...person },
  ];
}
