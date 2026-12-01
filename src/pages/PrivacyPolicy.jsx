import React from "react";
import LegalPageShell, { LEGAL_CONTACT_EMAIL } from "@/components/legal/LegalPageShell";

const SECTIONS = [
  { id: "visao-geral", title: "1. Visão Geral e Papel na LGPD" },
  { id: "dados-coletados", title: "2. Quais Dados Coletamos" },
  { id: "finalidades", title: "3. Como Utilizamos os Dados" },
  { id: "compartilhamento", title: "4. Compartilhamento e Operadores" },
  { id: "cookies", title: "5. Cookies e Armazenamento Local" },
  { id: "seguranca", title: "6. Segurança, Retenção e Exclusão" },
  { id: "direitos", title: "7. Seus Direitos (LGPD) e Contato" },
];

export default function PrivacyPolicy() {
  return (
    <LegalPageShell
      activeTab="privacy"
      badge="LGPD • Lei nº 13.709/2018"
      title="Política de Privacidade"
      subtitle="Transparência total sobre como o PedeMuleke coleta, protege e utiliza dados de estabelecimentos parceiros e de clientes finais."
      sections={SECTIONS}
    >
      <section id="visao-geral" className="scroll-mt-24 space-y-3">
        <h2 className="text-lg font-black text-stone-900">1. Visão Geral e Papel na LGPD</h2>
        <p>
          O <strong>PedeMuleke</strong> é uma plataforma tecnológica de gestão para estabelecimentos comerciais
          (atendimento presencial, balcão/PDV, salão/mesas e delivery) e cardápio digital online.
        </p>
        <p>
          Em conformidade com a <strong>Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018)</strong>:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Para dados cadastrais e operacionais dos <strong>estabelecimentos assinantes</strong>, o PedeMuleke
            atua como <strong>Controlador</strong>.
          </li>
          <li>
            Para dados dos <strong>clientes finais</strong> que realizam pedidos nos cardápios digitais das lojas
            parceiras, o respectivo estabelecimento é o <strong>Controlador</strong>, e o PedeMuleke atua como{" "}
            <strong>Operador</strong> de tecnologia, processando os dados estritamente para viabilizar o pedido,
            a entrega e o programa de fidelidade da loja.
          </li>
        </ul>
      </section>

      <section id="dados-coletados" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">2. Quais Dados Coletamos</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-4 space-y-2">
            <h3 className="font-bold text-stone-900 text-xs uppercase tracking-wider">
              Clientes Finais (Cardápio Online)
            </h3>
            <ul className="list-disc pl-4 space-y-1 text-xs text-stone-600">
              <li>Nome completo ou identificação para entrega/retirada;</li>
              <li>Número de telefone/WhatsApp para contato e fidelidade;</li>
              <li>Endereço de entrega, complemento e ponto de referência;</li>
              <li>Histórico de pedidos, itens, observações e forma de pagamento;</li>
              <li>Saldo de cashback e uso de cupons vinculados à loja.</li>
            </ul>
          </div>
          <div className="rounded-xl bg-stone-50 border border-stone-200/80 p-4 space-y-2">
            <h3 className="font-bold text-stone-900 text-xs uppercase tracking-wider">
              Estabelecimentos & Operadores (Painel Admin)
            </h3>
            <ul className="list-disc pl-4 space-y-1 text-xs text-stone-600">
              <li>Razão social/nome fantasia, CNPJ/CPF e endereço comercial;</li>
              <li>E-mail, telefone/WhatsApp e credenciais de acesso (criptografadas);</li>
              <li>Dados financeiros de cobrança da assinatura SaaS;</li>
              <li>Catálogo de produtos, vendas, caixa e registros operacionais.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="finalidades" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">3. Como Utilizamos os Dados</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Registrar, encaminhar, imprimir e acompanhar pedidos de delivery, retirada ou consumo no local;</li>
          <li>Calcular taxas de entrega, descontos de cupons e acúmulo/resgate de cashback da loja;</li>
          <li>Enviar notificações operacionais sobre o andamento do pedido ou acesso ao painel;</li>
          <li>Processar pagamentos online e cobranças recorrentes da assinatura do estabelecimento;</li>
          <li>Prevenir fraudes, duplicidades de pedidos e falhas técnicas de segurança.</li>
        </ul>
      </section>

      <section id="compartilhamento" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">4. Compartilhamento e Operadores</h2>
        <p>
          O PedeMuleke <strong>não vende, aluga ou comercializa dados pessoais</strong> para terceiros. O
          compartilhamento ocorre apenas quando estritamente necessário para a operação:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Com o estabelecimento escolhido:</strong> para preparo, emissão de comanda, atendimento e entrega
            do pedido ao cliente;
          </li>
          <li>
            <strong>Provedores de infraestrutura e nuvem:</strong> hospedagem, banco de dados seguro e armazenamento
            de imagens com isolamento lógico por loja (multi-tenant);
          </li>
          <li>
            <strong>Intermediadores de pagamento e mensageria:</strong> quando habilitados para PIX online,
            assinaturas ou notificações operacionais;
          </li>
          <li>
            <strong>Autoridades legais:</strong> exclusivamente mediante obrigação legal ou ordem judicial.
          </li>
        </ul>
      </section>

      <section id="cookies" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">5. Cookies e Armazenamento Local</h2>
        <p>
          Utilizamos exclusivamente cookies técnicos e armazenamento local do navegador (<code>localStorage</code>){" "}
          <strong>estritamente necessários</strong> para o funcionamento da plataforma — sem rastreamento
          publicitário invasivo dentro dos cardápios.
        </p>
        <div className="overflow-x-auto rounded-xl border border-stone-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 text-stone-600 font-bold uppercase tracking-wider border-b border-stone-200">
              <tr>
                <th className="px-4 py-2.5">Categoria</th>
                <th className="px-4 py-2.5">Finalidade</th>
                <th className="px-4 py-2.5">Tipo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              <tr>
                <td className="px-4 py-2.5 font-semibold text-stone-900">Sessão & Autenticação</td>
                <td className="px-4 py-2.5 text-stone-600">
                  Manter o operador autenticado no painel administrativo e preservar o estado da interface.
                </td>
                <td className="px-4 py-2.5 text-emerald-700 font-semibold">Essencial</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-semibold text-stone-900">Carrinho & Preferências</td>
                <td className="px-4 py-2.5 text-stone-600">
                  Salvar itens do carrinho, endereço recente e identificação rápida do cliente entre recarregamentos.
                </td>
                <td className="px-4 py-2.5 text-emerald-700 font-semibold">Essencial</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-stone-500">
          Você pode limpar cookies e dados de navegação a qualquer momento nas configurações do seu navegador. Caso o
          armazenamento essencial seja bloqueado, recursos como carrinho e login podem não funcionar corretamente.
        </p>
      </section>

      <section id="seguranca" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">6. Segurança, Retenção e Exclusão</h2>
        <p>
          Adotamos conexões criptografadas via HTTPS/TLS, controle de acesso isolado por estabelecimento e proteção
          contra acessos não autorizados. Os dados são mantidos apenas pelo período necessário para prestação do
          serviço, cumprimento de obrigações fiscais/legais ou exercício regular de direitos.
        </p>
      </section>

      <section id="direitos" className="scroll-mt-24 space-y-3 border-t border-stone-100 pt-6">
        <h2 className="text-lg font-black text-stone-900">7. Seus Direitos (LGPD) e Contato</h2>
        <p>
          Nos termos do art. 18 da LGPD, você pode solicitar a confirmação de tratamento, acesso, correção,
          anonimização ou exclusão de seus dados pessoais (observadas as retenções legais obrigatórias).
        </p>
        <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-4 text-xs space-y-1">
          <p className="font-bold text-stone-900">Canal de Privacidade e Encarregado de Dados (DPO):</p>
          <p className="text-stone-700">
            E-mail:{" "}
            <a
              href={`mailto:${LEGAL_CONTACT_EMAIL}`}
              className="font-bold text-[#047857] hover:underline"
            >
              {LEGAL_CONTACT_EMAIL}
            </a>
          </p>
          <p className="text-stone-500">
            Para pedidos realizados em uma loja específica, você também pode entrar em contato diretamente pelo
            WhatsApp exibido no rodapé do respectivo cardápio.
          </p>
        </div>
      </section>
    </LegalPageShell>
  );
}
