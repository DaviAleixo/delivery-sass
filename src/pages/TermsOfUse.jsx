import React from "react";
import { Link } from "react-router-dom";
import LegalPageShell, { LEGAL_CONTACT_EMAIL, TERMS_VERSION } from "@/components/legal/LegalPageShell";

const SECTIONS = [
  { id: "objeto", title: "1. Objeto, Aceitação e Representação" },
  { id: "lojistas", title: "2. Regras para Estabelecimentos (SaaS)" },
  { id: "pagamentos-saas", title: "3. Planos, Inadimplência e Cancelamento" },
  { id: "clientes", title: "4. Regras para Clientes Finais" },
  { id: "limitacoes", title: "5. Disponibilidade e Limitação de Responsabilidade" },
  { id: "anexo-dpa", title: "6. Anexo LGPD / DPA (Controlador e Operador)" },
  { id: "propriedade", title: "7. Propriedade Intelectual" },
  { id: "foro", title: "8. Alterações e Foro" },
];

export default function TermsOfUse() {
  return (
    <LegalPageShell
      activeTab="terms"
      badge={`Contrato SaaS & Anexo DPA • Versão ${TERMS_VERSION}`}
      title="Termos de Uso e Contrato de Adesão"
      subtitle="Condições gerais de licenciamento SaaS para estabelecimentos parceiros, regras para consumidores finais e Acordo de Processamento de Dados (LGPD)."
      sections={SECTIONS}
    >
      <section id="objeto" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-black text-stone-900">1. Objeto, Aceitação e Representação</h2>
        <p>
          Estes Termos de Uso regulam o acesso e a utilização da plataforma <strong>PedeMuleke</strong>, um software
          como serviço (SaaS) voltado à gestão comercial (cardápio digital, pedidos de delivery e retirada, PDV
          balcão, controle de mesas/comandas, KDS, impressão térmica e relatórios).
        </p>
        <p>
          Ao realizar o aceite eletrônico no primeiro acesso ao painel administrativo ou utilizar o cardápio online,
          o usuário declara estar ciente e de acordo com estes Termos e com a nossa{" "}
          <Link to="/privacidade" className="font-bold text-[#047857] hover:underline">
            Política de Privacidade
          </Link>
          .
        </p>
        <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-4 text-xs text-stone-700 space-y-1">
          <p className="font-bold text-stone-900">Declaração de Representação (Onboarding B2B):</p>
          <p>
            A pessoa física que efetua o aceite eletrônico no primeiro acesso ao painel declara possuir plenos poderes
            de representação legal, societária ou administrativa para vincular o estabelecimento contratante a este
            instrumento, nos termos do art. 107 do Código Civil, MP nº 2.200-2/2001 e Lei nº 14.063/2020.
          </p>
        </div>
      </section>

      <section id="lojistas" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">2. Regras para Estabelecimentos (SaaS)</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Licença de Uso:</strong> A contratação concede ao estabelecimento uma licença temporária, não
            exclusiva e intransferível de uso do software para sua própria operação comercial.
          </li>
          <li>
            <strong>Conteúdo e Operação da Loja:</strong> O estabelecimento é integralmente responsável pelos preços,
            descrições, fotos, estoque, taxas de entrega, preparo, qualidade dos produtos, cumprimento de prazos,
            alvarás sanitários e emissão de documentos fiscais (NFC-e / NF-e) exigidos por lei.
          </li>
          <li>
            <strong>Segurança das Credenciais:</strong> O assinante é responsável por manter suas senhas e acessos de
            operadores em sigilo, respondendo pelas ações realizadas por sua equipe no painel.
          </li>
          <li>
            <strong>Inexistência de Vínculo:</strong> Este contrato não estabelece vínculo trabalhista, societário,
            representação comercial ou responsabilidade solidária entre o PedeMuleke e os funcionários, atendentes ou
            entregadores da loja.
          </li>
        </ul>
      </section>

      <section id="pagamentos-saas" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">3. Planos, Inadimplência e Cancelamento</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Assinatura Recorrente:</strong> O acesso ao painel está vinculado ao plano contratado e ao
            pagamento pontual das mensalidades pelos meios disponibilizados na plataforma.
          </li>
          <li>
            <strong>Suspensão por Inadimplência:</strong> Caso não haja confirmação de pagamento após{" "}
            <strong>5 (cinco) dias corridos</strong> do vencimento, o PedeMuleke poderá suspender temporariamente o
            acesso ao painel administrativo e ao recebimento de novos pedidos até a regularização financeira.
          </li>
          <li>
            <strong>Retenção Pós-Suspensão:</strong> Durante a suspensão por inadimplência ou após o cancelamento, os
            dados cadastrais e históricos da loja permanecerão preservados por até{" "}
            <strong>30 (trinta) dias corridos</strong> para eventual reativação ou exportação; após esse prazo, poderão
            ser excluídos ou anonimizados de forma definitiva.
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
        <h2 className="text-lg font-black text-stone-900">5. Disponibilidade e Limitação de Responsabilidade</h2>
        <p>
          O PedeMuleke emprega boas práticas de engenharia para manter a plataforma disponível e estável, podendo
          realizar manutenções programadas ou atualizações de segurança quando necessário.
        </p>
        <p>Não nos responsabilizamos por falhas decorrentes de:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Queda de energia elétrica, instabilidade de internet local ou defeitos em computadores, tablets, celulares,
            balanças e impressoras térmicas do estabelecimento;
          </li>
          <li>Erros de digitação de preços, taxas ou configurações cadastradas pelo próprio estabelecimento;</li>
          <li>Indisponibilidade temporária de serviços terceiros (operadoras de pagamento, bancos, marketplaces ou mensageria).</li>
        </ul>
        <p className="text-xs bg-stone-50 border border-stone-200/80 rounded-xl p-3.5 text-stone-700">
          <strong>Limitação de Responsabilidade Civil:</strong> Em qualquer hipótese, a responsabilidade civil total
          do PedeMuleke por eventuais danos diretos comprovadamente atribuíveis a falhas do software fica limitada ao
          valor total efetivamente pago pelo estabelecimento nos <strong>3 (três) meses</strong> imediatamente anteriores
          ao evento, excluindo-se lucros cessantes ou danos indiretos.
        </p>
      </section>

      <section id="anexo-dpa" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">6. Anexo LGPD / DPA (Controlador e Operador)</h2>
        <p>
          Este Anexo integra os Termos de Uso como{" "}
          <strong>Acordo de Processamento de Dados (DPA — Data Processing Agreement)</strong>, nos termos da Lei nº
          13.709/2018 (LGPD) e orientações da ANPD:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Definição de Papéis:</strong> Em relação aos dados pessoais dos consumidores finais (nome, telefone,
            endereço, histórico de pedidos e cashback), o <strong>Estabelecimento é o Controlador</strong> (definindo a
            finalidade comercial) e o <strong>PedeMuleke atua estritamente como Operador</strong>, sendo expressamente
            vedado utilizar a base de clientes de uma loja em benefício de terceiros ou de outros estabelecimentos.
          </li>
          <li>
            <strong>Segurança da Informação (Art. 46 LGPD):</strong> O PedeMuleke adota criptografia em trânsito (HTTPS/TLS),
            isolamento lógico multi-tenant por loja (Row Level Security), controle de acesso autenticado e backups
            periódicos.
          </li>
          <li>
            <strong>Suboperadores:</strong> O Estabelecimento autoriza o uso de provedores essenciais de infraestrutura em
            nuvem, banco de dados, armazenamento de mídia, intermediadores de pagamento e mensageria, aos quais são
            exigidos padrões compatíveis de segurança.
          </li>
          <li>
            <strong>Notificação de Incidentes:</strong> Caso ocorra incidente de segurança confirmado envolvendo dados
            pessoais sob guarda da plataforma com risco relevante, o PedeMuleke comunicará o Estabelecimento em prazo
            razoável de até <strong>48 (quarenta e oito) horas</strong> após a ciência do ocorrido.
          </li>
          <li>
            <strong>Auxílio aos Direitos dos Titulares (Art. 18 LGPD):</strong> O PedeMuleke fornecerá suporte técnico
            razoável para que o Estabelecimento atenda solicitações de acesso, correção ou exclusão feitas por seus
            consumidores.
          </li>
          <li>
            <strong>Destino dos Dados ao Término:</strong> Encerrado o contrato, o Estabelecimento poderá exportar seus
            relatórios antes da desativação, seguindo-se a exclusão ou anonimização definitiva após o prazo de retenção,
            ressalvadas as guardas obrigatórias por lei.
          </li>
        </ul>
      </section>

      <section id="propriedade" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">7. Propriedade Intelectual</h2>
        <p>
          Todo o código-fonte, layout, marca, mascote, logotipos e funcionalidades do PedeMuleke pertencem
          exclusivamente aos seus titulares, sendo vedada a cópia, engenharia reversa, revenda não autorizada ou
          exploração indevida. As marcas e imagens cadastradas pelas lojas pertencem aos respectivos lojistas.
        </p>
      </section>

      <section id="foro" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">8. Alterações e Foro</h2>
        <p>
          Estes Termos podem ser atualizados periodicamente para refletir melhorias no sistema ou exigências legais.
          Em alterações substanciais, o sistema solicitará novo aceite eletrônico no próximo acesso ao painel
          administrativo. Fica eleito o foro da legislação brasileira vigente para dirimir eventuais controvérsias.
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
