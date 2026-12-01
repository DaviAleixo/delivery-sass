import React from "react";
import { Link } from "react-router-dom";
import LegalPageShell, { LEGAL_CONTACT_EMAIL } from "@/components/legal/LegalPageShell";

const SECTIONS = [
  { id: "objeto", title: "1. Objeto e Aceitação" },
  { id: "lojistas", title: "2. Regras para Estabelecimentos (SaaS)" },
  { id: "pagamentos-saas", title: "3. Planos, Cobrança e Cancelamento" },
  { id: "clientes", title: "4. Regras para Clientes Finais" },
  { id: "limitacoes", title: "5. Disponibilidade e Responsabilidades" },
  { id: "propriedade", title: "6. Propriedade Intelectual" },
  { id: "foro", title: "7. Alterações e Foro" },
];

export default function TermsOfUse() {
  return (
    <LegalPageShell
      activeTab="terms"
      badge="Contrato de Uso da Plataforma"
      title="Termos de Uso"
      subtitle="Condições gerais para utilização do sistema PedeMuleke por estabelecimentos parceiros e consumidores finais."
      sections={SECTIONS}
    >
      <section id="objeto" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-black text-stone-900">1. Objeto e Aceitação</h2>
        <p>
          Estes Termos de Uso regulam o acesso e a utilização da plataforma <strong>PedeMuleke</strong>, um software
          como serviço (SaaS) voltado à gestão comercial (cardápio digital, pedidos de delivery e retirada, PDV
          balcão, controle de mesas/comandas, KDS, impressão térmica e relatórios).
        </p>
        <p>
          Ao acessar o painel administrativo ou realizar um pedido pelo cardápio online, o usuário declara estar
          ciente e de acordo com estes Termos e com a nossa{" "}
          <Link to="/privacidade" className="font-bold text-[#047857] hover:underline">
            Política de Privacidade
          </Link>
          .
        </p>
      </section>

      <section id="lojistas" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">2. Regras para Estabelecimentos (SaaS)</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Licença de Uso:</strong> A contratação concede ao estabelecimento uma licença não exclusiva,
            intransferível e temporária de uso do software para sua própria operação comercial.
          </li>
          <li>
            <strong>Conteúdo e Operação da Loja:</strong> O estabelecimento é integralmente responsável pelos preços,
            descrições, fotos, estoque, taxas de entrega, preparo, qualidade dos produtos, cumprimento de prazos e
            emissão de documentos fiscais exigidos por lei.
          </li>
          <li>
            <strong>Segurança das Credenciais:</strong> O assinante é responsável por manter suas senhas e acessos de
            operadores em sigilo, respondendo pelas ações realizadas por sua equipe no painel.
          </li>
        </ul>
      </section>

      <section id="pagamentos-saas" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">3. Planos, Cobrança e Cancelamento</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Assinatura Recorrente:</strong> O acesso ao painel está vinculado ao plano contratado e ao
            pagamento pontual das mensalidades pelos meios disponibilizados na plataforma.
          </li>
          <li>
            <strong>Inadimplência:</strong> O atraso no pagamento poderá acarretar a suspensão temporária do painel
            administrativo e do recebimento de novos pedidos até a regularização financeira.
          </li>
          <li>
            <strong>Cancelamento:</strong> Salvo acordo comercial específico em contrário, o estabelecimento pode
            solicitar o cancelamento da assinatura a qualquer momento antes da renovação do próximo ciclo, sem multa
            de fidelidade, mantendo o acesso até o fim do período já pago.
          </li>
        </ul>
      </section>

      <section id="clientes" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">4. Regras para Clientes Finais</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            O PedeMuleke atua exclusivamente como <strong>provedor da tecnologia</strong> do cardápio digital; a relação
            de consumo (compra e venda, entrega, troco, qualidade ou estorno) ocorre diretamente entre o cliente final
            e o estabelecimento escolhido.
          </li>
          <li>
            Regras de <strong>cupons de desconto</strong> e <strong>cashback</strong> (percentual, validade, limite de
            abatimento e valor mínimo) são configuradas livremente por cada estabelecimento e aplicam-se apenas a
            pedidos futuros na mesma loja.
          </li>
        </ul>
      </section>

      <section id="limitacoes" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">5. Disponibilidade e Responsabilidades</h2>
        <p>
          O PedeMuleke emprega boas práticas de engenharia para manter a plataforma disponível e estável, podendo
          realizar manutenções programadas ou atualizações de segurança sem aviso prévio quando necessário.
        </p>
        <p>Não nos responsabilizamos por falhas decorrentes de:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Queda de energia elétrica, instabilidade de internet ou defeitos em computadores, celulares e impressoras térmicas do estabelecimento;</li>
          <li>Erros de digitação de preços, taxas ou configurações cadastradas pelo próprio estabelecimento;</li>
          <li>Indisponibilidade temporária de serviços terceiros (operadoras de pagamento, bancos ou mensageria).</li>
        </ul>
      </section>

      <section id="propriedade" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">6. Propriedade Intelectual</h2>
        <p>
          Todo o código-fonte, layout, marca, mascote, logotipos e funcionalidades do PedeMuleke pertencem
          exclusivamente aos seus titulares, sendo vedada a cópia, engenharia reversa, revenda não autorizada ou
          exploração indevida. As marcas e imagens cadastradas pelas lojas pertencem aos respectivos lojistas.
        </p>
      </section>

      <section id="foro" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">7. Alterações e Foro</h2>
        <p>
          Estes Termos podem ser atualizados periodicamente para refletir melhorias no sistema ou exigências legais,
          passando a valer a partir da publicação nesta página. Fica eleito o foro da legislação brasileira vigente
          para dirimir eventuais controvérsias.
        </p>
        <p className="text-xs text-stone-500">
          Dúvidas ou solicitações:{" "}
          <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="font-bold text-[#047857] hover:underline">
            {LEGAL_CONTACT_EMAIL}
          </a>
        </p>
      </section>
    </LegalPageShell>
  );
}
