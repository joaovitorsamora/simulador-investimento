# Simulador de Investimentos Global

MVP em Next.js com App Router, React e TypeScript. Compara acoes, FIIs, ETFs, CDI, Tesouro, poupanca e indices do Brasil e do mundo, com filtros, ranking por score transparente, metricas de risco e retorno e simulacao de aportes.

## Rodar no Windows

Abra o CMD na pasta do projeto e rode um comando de cada vez:

```bat
npm install
npm run dev
```

Depois abra http://localhost:3000 no navegador.

Testes e build:

```bat
npm test
npm run typecheck
npm run build
```

## Variaveis de ambiente

Copie `.env.example` para `.env.local` se quiser ajustar:

- `NEXT_PUBLIC_SITE_URL`: URL publica final, usada em metadata, sitemap e robots. Sem ela, o projeto usa localhost.
- `BRAPI_TOKEN`: opcional e reservado para uma fonte futura. O MVP nao exige chave nenhuma.

Nunca coloque chave real no repositorio nem no zip.

## Fontes de dados e limites honestos

- Banco Central SGS: CDI, Selic e IPCA, sem chave.
- Tesouro Direto: taxa atual dos titulos. A serie do Tesouro e construida com a taxa atual, sem marcacao a mercado historica, e a interface avisa isso na fonte.
- Yahoo Finance: preco mensal ajustado quando disponivel, com atraso, para B3, EUA, Europa, Asia, ETFs e indices. E fonte gratuita nao oficial e pode limitar ou falhar.
- Stooq: reserva gratuita para preco mensal quando o Yahoo falha.
- Poupanca: sem serie gratuita estavel neste MVP, entao cai no fallback rotulado.
- Fallback: quando a fonte falha, a serie e sintetica e aparece como Demonstracao na tabela e nos cards. Nunca e preco real disfarcado.
- Dividend yield e liquidez do catalogo sao estimativas iniciais para filtro e score, nao dado oficial em tempo real.
- Ativo em moeda estrangeira entra pelo retorno na moeda dele. Conversao cambial historica fica para a proxima versao.
- Imposto regressivo brasileiro e aplicado so na simulacao de renda fixa e Tesouro, sobre o ganho, de forma simplificada. Acoes, FIIs e ETFs tem regras proprias e nao sao tributados nesta versao.
- Passado nao garante futuro. O site nao e recomendacao de investimento.

## Deploy manual na Vercel

1. Suba a pasta para um repositorio seu ou arraste o projeto na Vercel.
2. Framework preset: Next.js. Build command: `npm run build`. Install command: `npm install`.
3. Configure `NEXT_PUBLIC_SITE_URL` com o dominio final quando tiver.
4. Publique e confira a pagina inicial, uma rota `/classe/fiis`, `/sitemap.xml` e `/robots.txt`.

Custo zero no plano gratuito para este tamanho de uso, respeitados os limites da Vercel e das fontes gratuitas.

## Modelos matematicos

- CAPM com taxa livre de risco por regiao, beta contra Ibovespa ou S&P 500 e premio de mercado editavel.
- Multifatorial em proxy transparente de tamanho, valor, lucratividade e momento. Nao e regressao Fama-French com fatores oficiais.
- Gordon e DCF simplificado com dividendo estimado pelo yield, crescimento e desconto editaveis, valor justo e margem de seguranca.
- Monte Carlo GBM com semente fixa, percentis e probabilidade de terminar abaixo do aportado, drift e volatilidade editaveis.
- AR(p) simplificado com ordem de 1 a 6 escolhida por AIC e intervalo aproximado. Nao e ARIMA completo.
- GARCH(1,1) por grade transparente de alpha e beta com maxima verossimilhanca aproximada.
- Pares com correlacao, z-score do spread logaritmico, meia-vida e estatistica ADF aproximada, sem ordem de compra ou venda.
- Machine learning experimental real: regressao logistica treinada nos dados carregados, com validacao temporal fora da amostra, acuracia, AUC e base ingenua. Sem LSTM ou Transformer fingido.
- Ranking pode ordenar por CAPM, score multifatorial, margem Gordon, volatilidade GARCH e probabilidade de perda, separados do retorno historico.


## SEO tecnico

Metadata completa com Open Graph e Twitter, JSON-LD de WebApplication e SoftwareApplication, Dataset, FAQPage e Person, rotas por classe, sitemap e robots com NEXT_PUBLIC_SITE_URL, e textos indexaveis no servidor com tecnologias, fontes de dados e modelos matematicos realmente implementados. Informacoes pessoais de autoria ficam apenas no SEO, nos dados estruturados e nos dados estruturados do site, nao neste README.
