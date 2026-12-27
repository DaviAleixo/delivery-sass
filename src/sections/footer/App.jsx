import { useState } from "react";
import { Link } from "react-router-dom";
import Globe from "./Globe";

const groups = [
  [
    "Navegação",
    [
      ["Benefícios", "#beneficios"],
      ["Controle & Gestão", "#controle"],
      ["Segmentos", "#segmentos"],
      ["Cashback & Cupons", "#diferenciais"],
    ],
  ],
  [
    "Produtos",
    [
      ["Cardápio Digital", "#controle"],
      ["PDV Balcão", "#controle"],
      ["Salão & Mesas", "#diferenciais"],
      ["KDS Cozinha", "#controle"],
    ],
  ],
  [
    "Planos & Dúvidas",
    [
      ["Planos e Preços", "#planos"],
      ["Perguntas Frequentes", "#faq"],
      ["Estoque & CMV", "#controle"],
      ["Entrar no Painel", "/login"],
    ],
  ],
  [
    "Começar",
    [
      ["0% de Comissão", "#beneficios"],
      ["Teste 7 Dias Grátis", "/login?signup=1"],
      ["Termos de Uso", "/termos"],
      ["Política de Privacidade", "/privacidade"],
    ],
  ],
];

const policies = [
  ["Privacidade", "/privacidade"],
  ["Termos de Uso", "/termos"],
];

function Links({ items }) {
  return (
    <ul className="link-list">
      {items.map(([text, url]) => (
        <li key={text}>
          {url.startsWith("#") ? <a href={url}>{text}</a> : <Link to={url}>{text}</Link>}
        </li>
      ))}
    </ul>
  );
}

function Group({ title, items, className = "" }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={"link-group " + className}>
      <button className="group-heading" aria-expanded={open} onClick={() => setOpen(!open)}>
        {title}
        <span aria-hidden="true" className={open ? "chevron open" : "chevron"} />
      </button>
      <div className={"group-links " + (open ? "expanded" : "")}>
        <Links items={items} />
      </div>
    </div>
  );
}

function Roll({ children }) {
  return (
    <span className="roll">
      <span>{children}</span>
      <span aria-hidden="true">{children}</span>
    </span>
  );
}

function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="9.5" />
      <ellipse cx="12" cy="12" rx="4" ry="9.5" />
      <path d="M3 8h18M3 16h18" />
    </svg>
  );
}

export default function Footer() {
  return (
    <footer>
      <nav aria-label="Rodapé">
        <div className="nav-grid">
          {groups.map(([title, items], i) => (
            <Group key={title} title={title} items={items} className={"group-" + i} />
          ))}
          <Group title="Políticas" items={policies} className="mobile-policy" />
          <div className="newsletter">
            <div className="eyebrow">Comece sem compromisso</div>
            <Link className="button" to="/login?signup=1">
              <Roll>Testar 7 dias grátis</Roll>
            </Link>
          </div>
        </div>
      </nav>
      <Globe />
      <div className="bottom">
        <div className="legal">
          <Links items={policies} />
          <span className="copyright">© 2026 PedeMuleke</span>
        </div>
        <div className="bottom-controls">
          <a href="#top" className="button locale-trigger">
            <Roll>Brasil (Português)</Roll>
            <GlobeIcon />
          </a>
        </div>
        <span className="mobile-copyright copyright">© 2026 PedeMuleke</span>
      </div>
    </footer>
  );
}
