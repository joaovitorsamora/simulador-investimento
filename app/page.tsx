import Simulator from "@/components/Simulator";
import { DATA_SOURCES, FAQ, MODELS, TECHNOLOGIES } from "@/lib/seo";

export default function Page() {
  return (
    <>
      <Simulator />
      <main className="wrap">
        <section className="panel">
          <h2>Tecnologias, linguagens, ferramentas e modelos utilizados</h2>
          <p>Este simulador educacional foi desenvolvido com {TECHNOLOGIES.join(", ")}. As fontes de dados gratuitas são {DATA_SOURCES.join(", ")}. Quando uma fonte falha, a série aparece rotulada como demonstração e nunca como preço real.</p>
          <h3>Modelos matemáticos implementados</h3>
          <ul>{MODELS.map((model) => <li key={model}>{model}</li>)}</ul>
          <p>O site é um simulador educacional e não é recomendação de investimento.</p>
          <h3>Perguntas frequentes</h3>
          {FAQ.filter((item) => !item.question.includes("desenvolveu")).map((item) => <div key={item.question}><h4>{item.question}</h4><p>{item.answer}</p></div>)}
        </section>
      </main>
    </>
  );
}
