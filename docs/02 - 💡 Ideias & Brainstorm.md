# 💡 Ideias & Brainstorm

> **Nota Automática**: Este arquivo é o repositório de ideias e insights das nossas conversas. Conforme você ou a equipe tiverem ideias de diferenciais, melhorias de UX ou modelos de negócio, elas são salvas aqui para amadurecimento antes de irem para o [[01 - 🗺️ Roadmap & Backlog]].

### 🚀 34. Auditoria de Mercado: Os 4 Recursos Críticos que Definem o Sucesso de um SaaS de Cardápio
* **Contexto**: Análise comparativa profunda entre o PedeMuleke e os líderes consolidados de cardápio digital no Brasil (Anota AI, CardápioWeb, Goomer, Yooga, Saipos, InstaDelivery).
* **Onde o PedeMuleke já é nível ERP Sênior (Diferenciais Prontos)**:
  - Spooler nativo Windows em porta 9100 com corte automático e vias de produção/caixa.
  - Fechamento de Turno/Caixa com contagem cega, suprimento, sangria e reconciliação de motoboys.
  - Grade modular de variações (Latão, Long Neck, Açaí, Tamanhos P/M/G) sem poluição visual.
  - PDV Balcão completo com atalhos de teclado ágeis.
  - Automação de cobrança de mensalidades via Asaas em produção com período de testes de 7 dias.
* **Gargalos Críticos que Geram Fricção / Churn em Restaurantes (O que falta para dominar o mercado)**:
  1. **Atendente Virtual / Resposta Automática no WhatsApp (O motor da Anota AI)**:
     - 80% dos clientes pedem pelo WhatsApp mandando "manda o cardápio". Se a loja precisa colar o link manualmente, o lojista sobrecarrega o atendimento. Uma resposta automática com o link do cardápio resolve o maior atrito do lojista.
  2. **Notificação de Status do Pedido para o Cliente no WhatsApp**:
     - O cliente fecha o cardápio web após pedir e fica ansioso. Disparos automáticos avisando "Pedido aceito pela cozinha" e "Saiu para entrega com o motoboy" eliminam 90% das mensagens de "onde está meu lanche?" no WhatsApp da loja.
  3. **Pausa Rápida de Produtos / "Esgotado Hoje" no PDV/KDS**:
     - No meio do rush (sexta à noite), quando um ingrediente ou bebida acaba, o operador precisa de um botão de 1-clique para marcar o item como esgotado sem ter que navegar nas telas administrativas.
  4. **Alerta Sonoro Repetitivo / Alarme Anti-Esquecimento de Pedidos**:
     - Em cozinhas barulhentas, um bip único pode passar batido. Um toque em repetição até o aceite do pedido evita pedidos esquecidos e atrasos operacionais graves.

---

### 💎 35. Estrutura de Planos SaaS (Escada de Valor: Start / Pro / Completo)
* **Estratégia de Conversão (Tráfego Pago + 7 Dias Grátis)**:
  - Durante os **7 dias grátis**, o lojista testa o **Plano Completo** liberado para se encantar com PDV, Mesas, Caixa Cego e Cashback.
  - No 7º dia (ou ao clicar em *Ativar Plano*), ele escolhe entre os 3 planos abaixo — evitando perda de leads que acham R$ 199,90 pesado no início.
* **Divisão dos Planos (Nova Escada Validada — 09/12):**
  1. **Plano Delivery (`R$ 99,90/mês`) — *"Delivery & Retirada"***
     - Cardápio Digital (Delivery/Retirada), Produtos/Categorias/Complementos (incl. Pizza Meio a Meio), Pedidos (Kanban), **Impressão Automática no Delivery (Spooler)**, **PIX Online Automático (Mercado Pago)**, **Relatórios de Vendas**, Bairros/Taxas, Cupons e **Cashback no Delivery**.
  2. **Plano Salão & PDV / Presencial (`R$ 199,90/mês`) — *"Delivery + Atendimento Presencial"***
     - Tudo do Delivery + **PDV Balcão**, **Salão & Mesas** (QR Code, **Autoatendimento na Mesa**, comandas individuais, divisão e 10% opcional), **Cashback no PDV Balcão**, **Impressão por Setor (Cozinha/Bar)** e **CRM de Clientes**.
  3. **Plano Completo (`R$ 249,90/mês`) — *"ERP & Antifraude"***
     - Tudo do Salão & PDV + **KDS (Monitor de Cozinha/Bar)**, **Gestão de Caixa com Fechamento Cego Antifraude**, **Auditoria de Turnos & Quebras** e **Financeiro Completo (Contas, Bancos, Fluxo de Caixa)**.
  - **Add-on Fiscal (Futuro): `+ R$ 70,00/mês`** por CNPJ para emissão automática de **NFC-e** (cobrando à parte para cobrir custo da API fiscal + suporte de NCM/CFOP/A1 com margem saudável).
  - *(Plano opcional interno/SuperAdmin: **Cardápio Vitrine / Somente Visual** a R$ 49,90/mês).*

### 🎲 39. "Roleta da Mesa & Desafio da Rodada" (Gamificação Viral no QR Code)
* **Conceito:** Roleta interativa direto no cardápio da mesa (`Menu.jsx?mesa=X`) usando as próprias comandas/pessoas já abertas na mesa.
* **2 Modos de Uso:**
  1. **"Quem paga a rodada?" (Resenha no Bar):** Puxa os nomes das comandas da mesa, gira a roleta animada no celular e define quem assume a rodada/balde — gera vídeo espontâneo no Instagram/TikTok marcando o bar e aumenta consumo de rodadas.
  2. **"Girou, Ganhou" (Aumento de Ticket Médio):** Pedidos acima de R$ X liberam 1 giro de roleta com prêmios configuráveis pelo dono (ex.: *Porção P grátis na próxima visita*, *Cupom R$ 10*, *Shot/Drink cortesia*).

---

### 🌍 38. Ideias Validadas lá Fora (Ainda Pouco Exploradas nos Cardápios do Brasil)
1. **Checkout & Divisão de Conta direto no QR Code da Mesa via PIX (estilo *SundayApp*):**
   - Cliente escaneia o QR Code da mesa, vê a comanda atualizada, divide por pessoa ou seleciona só os próprios itens e paga via **PIX automático (Mercado Pago)** sem esperar o garçom trazer a maquininha. A mesa fecha/quita automaticamente no painel (`Tables.jsx`).
2. **Preços Dinâmicos / Happy Hour Programado (estilo *Dynamic Pricing* EUA/UK):**
   - Regras automáticas por dia/horário (ex.: *Chopp a R$ 7,90 das 17h às 20h*) ou botão de **1 clique ("Movimento Baixo / Dia de Chuva")** para ativar promoção relâmpago no cardápio sem editar produto por produto.
3. **Reativação Automática de Clientes Sumidos (estilo *Toast / Thanx*):**
   - Detectar clientes no CRM que compravam com frequência e estão há `X` dias (ex.: 21–30 dias) sem pedir, disparando oferta personalizada no WhatsApp para recuperar faturamento sem custo de tráfego pago.

---

### 🔥 37. Módulo "Match no Bar / Correio Elegante Digital" via QR Code da Mesa (Add-on PedeMuleke)
* **Conceito:** "Tinder efêmero do bar/restaurante" integrado diretamente ao QR Code da mesa (`Menu.jsx?mesa=X`), válido apenas para quem está no estabelecimento naquela noite/dia.
* **Fluxo sugerido:**
  1. Cliente escaneia o QR Code da mesa para ver o cardápio e pode ativar o **"Modo Match Hoje"** (selfie/foto + @Instagram ou WhatsApp opcional).
  2. Só visualiza e interage com outras pessoas que ativaram o modo **naquele mesmo bar/dia** (expiração automática na madrugada — ex.: 06h).
  3. **Match mútuo:** libera o Instagram ou WhatsApp escolhido entre os dois (e possibilidade futura de *"Mandar um drink para a mesa"* pelo cardápio).
* **Modelo de Negócio (Por que dentro do PedeMuleke e não SaaS separado):**
  - Elimina a barreira de aquisição (o cliente já está com o cardápio QR Code aberto na mesa).
  - Diferencial viral único frente a concorrentes (Anota AI, Saipos, CardápioWeb) para bares, pubs e baladas.
  - Pode ser vendido como **Add-on Bar & Balada** (ex.: `+ R$ 49,90` a `R$ 79,90/mês`).
  - **Trava LGPD obrigatória:** opt-in explícito por visita, expiração automática dos perfis/fotos após o expediente e liberação de contato apenas após Match mútuo.

---

### 🧾 36. Módulo Fiscal Futuro (NFC-e via API — Risco Zero)
* **Estratégia:** Não travar o lançamento atual. Quando implementar NFC-e (integração com Focus NFe / Nuvem Fiscal + campos NCM/CFOP/CSOSN + Certificado A1 + impressão no Spooler):
  - **Fase 1 (Custo R$ 0):** Lojista conecta a própria chave da API fiscal nas Configurações da loja.
  - **Fase 2 (Escala, 10+ lojas):** Add-on pago à parte (`+ R$ 59,90` a `+ R$ 69,90/mês`) sobre plano Multi-CNPJ.

### 📱 37. App do Garçom (Mobile-First Integrado ao Salão & Mesas)
* **Conceito:** Como já existe o perfil **Garçom** (`Tables`, `Orders`) e o módulo de **Salão & Mesas**, criar um aplicativo dedicado ao garçom com visual 100% focado em salão (sem sidebar administrativa):
  - **Tela limpa de Mesas:** Livre / Ocupada / Conta Pedida com 1 toque.
  - **Lançamento ultra-rápido:** busca de produto, complementos, observação e escolha de Comanda, enviando direto para impressão por setor (Spooler) e KDS.
  - **Notificação de prato pronto:** alerta no celular do garçom quando a cozinha der baixa no KDS.
  - **Botão "Pedir Conta":** sinaliza para o caixa imprimir a conferência.
  - **Login rápido por PIN (4 dígitos) + QR Code da loja:** evita digitar e-mail/senha no salão.
* **Estratégia de Distribuição (sem parecer "site improvisado"):**
  - **Fase 1 (Imediata — Custo R$ 0):** Subdomínio dedicado (ex: `garcom.pedemuleke.com`) + **PWA em tela cheia (`standalone`, sem barra do navegador)** com QR Code de instalação gerado dentro do painel da loja (funciona em Android e iPhone).
  - **Fase 2 (Autoridade Comercial):** Empacotar a mesma interface em **Android App (TWA / Capacitor)** e publicar na **Google Play Store** (taxa única de US$ 25) + opção de `.apk` direto no R2, mantendo PWA para iOS até escalar para App Store (US$ 99/ano).
  - **Posicionamento nos Planos:** entra no **Plano Salão & PDV (`R$ 199,90`)** e **Completo (`R$ 249,90`)**.

### 📡 38. Modo Contingência Offline & Hub Local LAN (via Spooler)
* **Objetivo:** Permitir que o restaurante continue operando **PDV Balcão, Mesas/Garçom, KDS e Impressão** mesmo se a internet da rua cair (mantendo apenas o roteador Wi-Fi interno ligado).
* **Por que o PedeMuleke tem vantagem natural:** O PC do caixa já roda o `pedemuleke-spooler` localmente (`127.0.0.1:9100`), podendo evoluir para um **Hub Local LAN** com banco leve (SQLite).
* **Fases sugeridas (sem complicar cedo demais):**
  - **Fase 1 (Contingência no PDV Balcão):** Cache local do cardápio + fila offline (`IndexedDB`) para lançar vendas rápidas no balcão e imprimir no Spooler local mesmo sem internet, sincronizando com o Supabase assim que a conexão voltar.
  - **Fase 2 (Hub Local LAN completo):** O `pedemuleke-spooler` no PC do caixa passa a servir dados na rede Wi-Fi interna (`192.168.x.x:9100`) para celulares de garçom, KDS e caixa trabalharem juntos offline, com sincronização bidirecional automática ao reconectar.

### 📦 39. Controle de Estoque Automático (Foco em Bares & Bebidas)
* **Por que não manual:** controle manual ninguém mantém na correria. Em bar, o que gera retorno real é a **baixa automática na venda** para itens unitários (cervejas, refrigerantes, energéticos, destilados, combos).
* **Fluxo Enxuto:**
  - `products.track_stock` (`boolean`), `stock_quantity` (`numeric`), `stock_min_alert` (`numeric`) e `auto_pause_when_zero` (`boolean`).
  - **Entrada rápida:** lançamento de compra/reposição (+X unidades) e histórico de movimentações (`stock_movements`).
  - **Baixa & Estorno Automáticos:** ao confirmar pedido (Delivery, PDV Balcão ou Mesa), desconta automaticamente no banco (`create_public_order` / `create_pdv_order`); ao cancelar, estorna automaticamente.
  - **Alerta & Pausa:** badge de "Estoque Baixo" no painel e pausa automática no cardápio digital quando zerar.
* **Fase 2 — Ficha Técnica & CMV (Custo da Mercadoria Vendida para Drinks/Porções):**
  - Cadastro de insumos com custo unitário (`ml`, `g`, `un`) e ficha técnica vinculada ao produto (ex: Gin Tônica = `50ml` Gin + `1` Tônica + `1` Limão).
  - Cálculo automático de **CMV (%)**, margem de lucro real por produto e baixa fracionada dos insumos a cada venda (ideal para posicionar no **Plano Completo R$ 249,90**).

---

## 💡 Ideias de Recursos e Diferenciais Competitivos

### 🛡️ 35. Trilha de Auditoria ("Quem Fez o Quê" — Caixa-Preta da Loja)
* **Objetivo**: Dar ao dono do estabelecimento transparência total sobre ações sensíveis feitas por funcionários no caixa, salão ou cardápio, com data/hora e autor.
* **Arquitetura Enxuta (Zero Peso no Plano Free do Supabase)**:
  - **Tabela `public.audit_logs`**: isolada por `tenant_id` (RLS), guardando `actor_user_id`, `actor_name`, `actor_role`, `action`, `entity_type`, `entity_label`, `summary` (texto legível), `details` (`jsonb` com Antes/Depois), `ip_address` e `created_at`.
  - **Trava Anti-Fraude**: apenas `INSERT` (via RPC `SECURITY DEFINER`) e `SELECT` (para perfil Admin/Dono). **Sem `UPDATE` nem `DELETE`** para usuários da loja.
  - **Consumo no Plano Free (500 MB)**: ~300 a 500 bytes por linha; 1 loja movimentada gera ~10–30 eventos/dia (~0,5 MB/mês). Mesmo 50 lojas ativas consomem ~15–25 MB/mês (~3%–5% do limite), podendo ter limpeza automática opcional após 90–180 dias.
* **Eventos Prioritários (sem poluir com cliques comuns)**:
  1. **Pedidos**: cancelamento (motivo + valor) e estornos.
  2. **Salão & Mesas**: remoção/cancelamento de item lançado, aplicação de desconto, remoção de taxa de serviço e uso de "Liberar Mesa".
  3. **Caixa**: abertura, fechamento (quebra/sobra), sangria e despesa.
  4. **Catálogo & Equipe**: alteração de preço de produto (Antes → Depois), criação/exclusão/permissão de usuários e mudanças em cupons/cashback.
* **Onde Exibir**: Aba exclusiva para Admin/Dono em **Relatórios** ou **Configurações > Usuários & Acessos**, com filtro por funcionário, categoria, período e exportação CSV.
* **Conexão com o Backlog**: Registrado para implementação futura no [[01 - 🗺️ Roadmap & Backlog]].

### 🍕 1. Montador de Pizza Fracionada (Meio a Meio, Tamanhos & Bordas)
* **Contexto**: Pizzaria é um dos maiores mercados de delivery do Brasil e não se encaixa no modelo tradicional de produto único com adicionais. Trata-se de um produto modular e fracionado.
* **Fluxo no Painel Administrativo**:
  1. **Configuração da Loja (`tenants`)**: Regra de precificação fracionada (`highest_price` para maior valor ou `average` para média ponderada das metades).
  2. **Tamanhos & Discos**: Cadastro de tamanhos (Broto 4 fatias máx 1 sabor, Média 6 fatias máx 2 sabores, Grande 8 fatias máx 2 ou 3 sabores, Família 12 fatias máx 3 ou 4 sabores).
  3. **Sabores & Preços**: Sabores com preço por tamanho ou acréscimo proporcional.
  4. **Bordas & Massas**: Grupos vinculados com valores adaptados por tamanho.
* **Fluxo no Cardápio do Cliente (UX Wizard em Etapas)**:
  1. *Etapa 1*: Escolha do Tamanho (ex: Grande 8 fatias).
  2. *Etapa 2*: Quantidade de sabores desejada (1 sabor inteiro, 2 sabores meio a meio, 3 sabores...).
  3. *Etapa 3*: Seleção dos sabores fracionados com campo de observação individual por metade/fatia (ex: "sem cebola na metade de calabresa") e pizza gráfica interativa.
  4. *Etapa 4*: Escolha da massa (fina, tradicional, pan) e da borda recheada (Catupiry original, Cheddar, Chocolate).
  5. *Etapa 5*: Resumo claro da composição com valor total e adição ao pedido.
* **Impressão Térmica / KDS (`desktop-spooler`)**:
  - Comanda formatada para o pizzaiolo com separação clara de frações `[1/2]` e observações específicas por sabor, borda e massa em destaque.
* **Benefício**: Permite vender o SaaS para qualquer pizzaria da cidade com paridade total a plataformas consolidadas (Anota AI, Saipos, CardápioWeb).

### ⭐ 2. Programa de Cashback & Fidelidade da Loja (Zero Custo para o SaaS)
* **Conceito Financeiro**: O cashback **não custa nem 1 centavo para o dono do SaaS**. Trata-se de um crédito virtual de loja (*Store Credit*), concedido pelo próprio restaurante a partir da margem dele, válido única e exclusivamente para abater em pedidos futuros dentro daquele mesmo restaurante. O SaaS atua apenas como o software que gerencia o livro-razão de saldos.
* **Por que é superior ao cupom tradicional**: O cupom queima margem na hora da compra; o cashback força o cliente a voltar e injetar dinheiro novo na loja para poder utilizar o saldo que acumulou.
* **Regras de Ouro e Travas Anti-Prejuízo (Lojista)**:
  1. **Validade com Escassez (7 a 15 dias)**: Acelera o ciclo de recompra do cliente. Se o saldo não for usado, expira automaticamente sem ônus para o lojista.
  2. **Trava de Abatimento Máximo (ex: 30% ou 50%)**: O saldo acumulado nunca quita 100% de uma refeição, obrigando o cliente a pagar a diferença em dinheiro/pix/cartão.
  3. **Blindagem de Frete**: O desconto de cashback incide apenas sobre o valor dos produtos, preservando a taxa integral repassada ao entregador.
  4. **Margem Saudável (5% a 10%)**: Custo de retenção irrisório comparado aos 12% a 27% de comissão do iFood.
* **Experiência do Cliente 100% Nativa no Cardápio Web (Sem necessidade de disparos de WhatsApp)**:
  - O saldo é atrelado unicamente ao número de telefone do cliente informado no pedido (sem download de app nem criação de senhas).
  - Animação de comemoração no checkout informando quanto saldo foi gerado para a próxima compra.
  - Reconhecimento automático no próximo pedido com botão de 1-toque no carrinho: *"💳 Você possui R$ X de saldo! Deseja abater deste pedido?"*.
* **Automação & Blindagem Contra "Esquecimento do Lojista"**:
  - *Problema Operacional*: O lojista na correria da cozinha pode esquecer de clicar em "Entregue" no painel, travando o cashback do cliente.
  - *Solução 1 (Botão do Cliente no Rastreio)*: Botão interativo na tela de status `[ Já recebi meu pedido! 🎁 Liberar Cashback ]`, permitindo ao próprio cliente confirmar o recebimento e liberar o crédito na hora com confetes.
  - *Solução 2 (Auto-Conclusão por Tempo)*: Timer automático de segurança: após 90 a 120 minutos do status "Enviado", se a loja não cancelou, o pedido é concluído automaticamente pelo sistema e o saldo é liberado.
  - *Solução 3 (Virada de Noite / Fechamento de Caixa)*: Qualquer pedido do dia que ficou em aberto é liquidado como entregue ao final do expediente.
* **Benefício Estratégico para o SaaS PedeMuleke**: Gera **Lock-in absoluto** (retenção máxima). Um restaurante com milhares de reais em saldo de cashback distribuído aos seus clientes fiéis na plataforma não pode cancelar a assinatura sem gerar atrito grave com sua própria clientela. Pode ser reservado como diferencial premium dos planos Completo / VIP.

### 📊 3. Relatório de Horários de Pico & Produtos Mais Vendidos
* **Ideia**: Gráficos analíticos no Dashboard que mostram quais dias e faixas de horário geram mais pedidos (ex: Sexta das 19h às 22h).
* **Benefício**: Ajuda o lojista a planejar estoque e equipe de cozinha.

### 📄 4. Emissor de Relatórios Executivos & Fiscais (PDF A4 & Planilhas CSV)
* **Conceito ERP**: Separar o dashboard visual com gráficos do emissor contábil de relatórios formais.
* **Formatos de Saída**:
  1. **Folha A4 Timbrada (PDF Vetorial)**: Com dados fiscais da loja (CNPJ, endereço), resumo contábil de faturamento, discriminação bancária de recebimentos vs dinheiro em espécie, quebras de página nativas e termo de autenticidade com espaço para assinatura de gestores.
  2. **Planilha Tabulada (.CSV compatível com Excel)**: Gerada em milissegundos com codificação UTF-8 BOM para conciliação contábil, apuração do Simples Nacional e conferência de taxas de operadoras de maquininhas.
* **Módulo Implementado**: [[Reports]] integrado com a nova aba *Central de Relatórios (PDF / Excel)*.

### 📊 10. Evolução Estratégica do Dashboard Administrativo
* **Objetivo**: Transformar o Dashboard em uma verdadeira central de comando operacional em tempo real para o lojista, sem poluir visualmente e focando no que realmente gera ação rápida.
* **Métricas & Indicadores de Alto Valor Sugeridos**:
  1. **Ticket Médio do Dia**: Substituir a métrica estática de 'Total de Pedidos Acumulado' por Ticket Médio do expediente de hoje (ex: R$ 42,50). Ajuda o lojista a saber na hora se os clientes estão consumindo combos/adicionais.
  2. **Divisão por Canal Operacional ao Vivo**: Mini-gráfico ou contadores de pedidos de hoje divididos por canal: `Delivery` vs `Retirada Balcão` vs `Mesas/Salão`.

### 🍺 11. Arquitetura Executiva de Cardápio para Distribuidoras de Bebidas & Conveniência (Padrão Zé Delivery vs Aiqfome)
* **Problema Encontrado na Migração (Vício do Aiqfome)**:
  - Lojas cadastradas em marketplaces antigos como o Aiqfome costumam cadastrar o produto com preço zerado ou genérico e criam um grupo de complemento obrigatório "Escolha um tamanho: Latão R$ 6,00", mesmo quando o produto só existe em um único tamanho!
  - *Consequência negativa*: O cliente é forçado a abrir um modal em cada cerveja e marcar a única opção óbvia antes de conseguir colocar no carrinho. Isso gera abandono de compra, lentidão e impressão de amadorismo.
* **Padrão Ouro de Conveniência (PedeMuleke / Zé Delivery / Ambev)**:
  1. **Adição Rápida em 1-Clique (+)**: Produtos sem complementos obrigatórios devem ir para o carrinho com um único toque no botão `+` na vitrine. Compra rápida por impulso.
  2. **Produtos Separados por Embalagem Real**: Em vez de agrupar em tamanhos abstratos, cadastra-se `Heineken Long Neck 330ml (R$ 8,50)` e `Heineken Latão 473ml (R$ 9,50)` com fotos individuais da embalagem física. A foto da lata/garrafa vende mais.
  3. **O que Realmente deve ser Complemento em Bebidas**:
     - Temperatura (`Gelada - Padrão` / `Temperatura Ambiente`).
     - Acessórios reais (`Saco de Gelo 5kg`, `Copos Descartáveis`, `Limão Fatiado`).
  3. **Funil da Cozinha / Operação em Tempo Real**:
     - *Na Cozinha (Preparando)*: X pedidos.
     - *Em Rota (Com Motoboy)*: Y entregas a caminho.
     - *Mesas Ocupadas*: Z mesas consumindo agora.
  4. **Produtos Pausados / Estoque Crítico**: Alerta rápido indicando se há produtos pausados hoje (para evitar esquecer itens importantes desativados no cardápio).
  5. **Comparativo com a Semana Passada (% Crescimento)**: Ex: "Hoje vs mesma segunda-feira da semana anterior (+12%)".
* **Conexão com o Backlog**: Ideias registradas para discussão futura no [[01 - 🗺️ Roadmap & Backlog]].

### 📈 18. Futuras Expansões de Inteligência Analítica (Benchmark Saipos / Toast / iFood)
* **Contexto**: Pesquisa de mercado com os principais sistemas de gestão gastronômica (Saipos, Toast POS, iFood Gestor, Consumer, Anota AI) apontou oportunidades de módulos analíticos avançados para próximas fases do SaaS:
  1. **Lead Time / Tempo Médio de Expedição e Entrega**: Mapear tempo médio entre `pendente` -> `preparando` -> `enviado` -> `entregue` para identificar gargalos da cozinha ou atrasos de motoboy.
  2. **Taxa de Recompra & Cohort de Clientes**: Indicador de retenção (% de clientes que voltam a comprar no restaurante em 30, 60 ou 90 dias vs clientes novos).
  3. **Mapa de Calor por Bairro / Região**: Identificar os bairros que mais geram faturamento no delivery para direcionar campanhas de marketing local e calibrar taxas de entrega.
  4. **CMV Teórico (Custo de Mercadoria Vendida)**: Cálculo automatizado da margem real por prato a partir do cadastro de fichas técnicas e custos de insumos.
* **Conexão com o Backlog**: Ideias catalogadas para fases avançadas no [[01 - 🗺️ Roadmap & Backlog]].
* **Ideia**: Quando o cliente final abrir o cardápio no celular pelo navegador, exibir banner convidativo: *"Deseja instalar o app do [Nome do Restaurante] na tela inicial?"*.
* **Benefício**: Dá a sensação de um aplicativo nativo próprio do restaurante, sem o custo e burocracia de publicar na Google Play ou App Store.

### 🖥️ 11. KDS Dedicado / Modo Kiosk para Cozinha (Padrão Franquias & Grandes ERPs)
* **Contexto**: A equipe de cozinha (chapeiros, cozinheiros, pizzaiolos) não deve ter acesso ao painel gerencial (faturamento, relatórios, caixa, configurações) e não precisa ver a barra lateral de navegação do ERP.
* **Arquitetura em Grandes Redes (McDonalds, Saipos, Totvs, Toast)**:
  1. **URL Standalone / Modo Kiosk (/kds/display ou /:slug/kds)**: Rota limpa sem barra lateral ou cabeçalho administrativo. Ocupa 100% da tela (Full Screen).
  2. **Dispositivos na Parede**: Rodando em Smart TVs, Monitores com Android TV Box / TV Stick ou tablets industriais articulados na linha de chapa/montagem.
  3. **Perfil de Usuário Restrito (Role: Cozinha)**: Login da equipe da cozinha que redireciona automaticamente para o KDS isolado, com bloqueio total das demais rotas gerenciais.
  4. **Filtro por Estações de Cozinha (Fase Futura)**: Divisão de filas por posto de trabalho (ex: Chapa/Hambúrguer, Fritadeira/Porções, Forno/Pizzas, Expedição/Montagem Final).
* **Conexão com o Backlog**: Registrado no brainstorm para planejamento no [[01 - 🗺️ Roadmap & Backlog]].

### 🔔 5. Notificação Sonora Persistente na Cozinha
* **Ideia**: No painel do restaurante (KDS), o alerta sonoro tocar em loop até que o atendente clique em "Aceitar Pedido", garantindo que nenhum pedido passe despercebido em horários de pico barulhentos.

### 🛍️ 6. Canais de Atendimento Customizáveis (Delivery vs. Retirada no Balcão)
* **Contexto**: Diversos estabelecimentos (ex: confeitarias, cozinhas artesanais, marmitarias de bairro, dark kitchens com retirada) operam estritamente com retirada no balcão, sem motoboys ou serviço de delivery próprio.
* **Problema Atual**: O checkout exibe opções fixas (Delivery, Na Mesa, Retirada). Clientes remotos veem "Na Mesa" sem estar no restaurante, e clientes de lojas sem entrega são forçados a passar por opções de frete desnecessárias.
* **Solução Proposta**:
  1. **Configuração da Loja**: Toggles no painel (`accepts_delivery` e `accepts_takeaway`) permitindo ao lojista ativar/desativar cada modalidade.
  2. **Regra de Mesa via QR Code**: "Na Mesa" é 100% omitida do fluxo de delivery normal. Só é ativada se o cliente entrar com `?mesa=X` (escaneando a plaquinha física na mesa) ou em planos exclusivos de salão.
  3. **Checkout Adaptativo**: Se a loja só aceita Retirada, o modal de pedido já abre direto em Retirada, ocultando campos de endereço, CEP e taxa de entrega, gerando uma experiência de compra ultra rápida (15 segundos).

### 🍽️ 7. App do Garçom (Comanda Mobile PWA - Fase Futura)

### 💵 8. Gestão de Caixa Executiva & Descomplicada (Padrão ERP / PDV Sério)
* **Contexto**: Operadores de caixa e proprietários frequentemente não têm formação contábil e se assustam com telas complexas, jargões técnicos ou visual de IA com emojis e gradientes.
* **Solução**: Design minimalista sóbrio, separação nítida entre Gaveta Física e Faturamento Digital (Pix/Cartões), linguagem amigável (Troco, Retirar, Pagar Despesa) e exportação no WhatsApp em 1 clique.
* **Conceito**: Uma rota web dedicada (`/:slug/garcom`) otimizada para smartphones (PWA que o garçom pode instalar na tela inicial do celular com 1 clique). O motor base de mesas e comandas (`table_sessions` + `RestaurantTable`) já está 100% ativo e integrado no sistema.
* **Fluxo de Trabalho & Próximas Evoluções**:
  1. O garçom seleciona o número da mesa em um mapa visual de mesas (livres em verde, ocupadas em amarelo, pré-conta em azul).
  2. Lança os pratos e adicionais rapidamente pelo celular com os mesmos produtos do cardápio.
  3. Ao clicar em "Lançar Pedido", o pedido vai instantaneamente para o KDS/Cozinha e para a impressora térmica com a etiqueta `COMANDA MESA (Garçom X)`.
  4. O cliente pode pedir mais rodadas (bebidas, sobremesas) e tudo vai acumulando na mesma comanda.
  5. **Transferência de Mesas**: Capacidade de transferir pedidos de uma mesa para outra quando os clientes trocarem de lugar no salão.
  6. **Botão de Chamar Garçom**: O cliente pelo QR code da mesa (`?mesa=X`) pode tocar em "Chamar Garçom" ou "Pedir Conta", fazendo o celular da equipe vibrar.
  7. **Divisão de Comanda por Pessoa & Pagamentos Parciais (Implementado)**: Cada pessoa pode fechar sua parte individualmente via Pix, Dinheiro ou Cartão. A mesa amortiza o saldo devedor em tempo real mantendo-se aberta até quitação total, com histórico auditável de cada parcela (ver [[01 - 🗺️ Roadmap & Backlog]]).
  8. **Métricas de Giro de Salão & Lotação Passiva (Sem Fricção de Headcount)**:
     - **Problema de UX no Salão**: Exigir que o garçom conte e digite quantas pessoas sentaram na mesa na hora que os clientes chegam gera estresse, atraso e fricção operacional (em horário de pico ninguém para pra preencher).
     - **Divisão Orgânica por Pedido (`ordersByCustomer`)**: As pessoas dividem a conta com base no que cada uma consumiu de fato (ex: pessoa 1 paga só o hambúrguer dela, pessoa 2 paga o dela + 2 filhos), em vez de fórmulas matemáticas rígidas de divisão uniforme `total / N`.
     - **Telemetria de Giro de Mesa Ativa**: Cronômetro de tempo aberta (`⏱️ Aberta há Xm`) e cronômetro de inatividade do último pedido (`🍽️ < 25m` consumo ativo; `⏳ 25-45m` oportunidade de nova rodada/sobremesa/café; `⚠️ > 45m` mesa parada pronta para fechar/liberar).
     - **Lotação e Capacidade Passiva (Fase Futura)**: A taxa de ocupação do salão pode ser estimada automaticamente cruzando as mesas ativas com a capacidade padrão cadastrada de cada mesa (`capacity`), sem nunca travar o atendimento do garçom com formulários de entrada.

### 🛵 8. App do Entregador / Motoboy (Logística & Rota PWA)
* **Conceito**: Uma rota web mobile (`/:slug/entregador`) onde o motoboy acessa informando seu telefone cadastrado ou PIN.
* **Fluxo de Trabalho**:
  1. O despachante no painel de pedidos vincula o pedido ao motoboy e clica em despachar.
  2. O celular do motoboy vibra/notifica com o novo pedido a entregar.
  3. O motoboy visualiza os detalhes: nome do cliente, itens da bag, troco necessário e botão de **1-Clique para abrir GPS (Google Maps / Waze)**.
  4. Ao chegar no cliente, pode ligar ou mandar WhatsApp direto.
  5. Ao entregar, clica em "Confirmar Entrega" (opcionalmente digitando os últimos dígitos do telefone do cliente para segurança).
  6. Tela de extrato do turno: exibe quantas entregas fez na noite, quanto tem a receber de taxa e quanto em dinheiro vivo precisa entregar para o caixa no fechamento.

### 🖨️ 9. Arquitetura do Spooler Desktop (.exe) para Impressão Automática Silenciosa
* **O Desafio**: O navegador web (Chrome, Edge) por questões de segurança impede que qualquer site envie comandos diretos para a porta USB da impressora térmica sem abrir a caixa de diálogo de confirmação de impressão (`window.print()`).
* **Três Abordagens Possíveis**:
  1. **Abordagem 1: Micro-Agente Spooler Local em Background (.exe - Recomendada estilo iFood/Anota AI)**:
     - Cria-se um mini-serviço em Node.js ou Go empacotado em um único arquivo `pedemuleke-spooler.exe` (~15MB).
     - Roda na bandeja do Windows (System Tray perto do relógio).
     - Abre um servidor HTTP local seguro em `http://127.0.0.1:9100`.
     - O painel web do PedeMuleke, ao aceitar um pedido, faz um `fetch("http://127.0.0.1:9100/print", { method: "POST", body: orderData })`.
     - O `.exe` recebe os dados do pedido, formata para texto ESC/POS térmico e cospe na impressora padrão do Windows via comando de spooler direto (sem nenhuma tela de confirmação).
     - **Vantagem**: O lojista não precisa trocar de tela; continua usando o painel web no navegador normalmente e o .exe roda invisível.
  2. **Abordagem 2: Aplicativo Desktop Nativo (Electron ou Tauri)**:
     - Empacota o painel administrativo inteiro dentro de uma janela desktop instalável (`PedeMuleke.exe`).
     - O Electron tem a API nativa `webContents.print({ silent: true, deviceName: 'EPSON TM-T20' })`.
     - Permite que o restaurante abra o sistema pelo ícone na Área de Trabalho com inicialização automática no Windows.
     - **Vantagem**: Experiência de software instalado (estilo PDV desktop tradicional).
  3. **Abordagem 3: O "Truque Kiosk" do Google Chrome (Zero Linhas de Código / Imediato)**:
     - Cria um atalho no Windows: `"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk-printing "https://pedemuleke.com/painel"`.
     - A flag `--kiosk-printing` faz o Chrome imprimir **instantaneamente e silenciosamente** na impressora padrão sem abrir janela de diálogo!
     - É a forma mais rápida de testar e validar em clientes reais hoje mesmo.

---

## 📝 Anotações Rápidas de Discussões Recentes

### 💳 6. Estratégia de Cobrança Recorrente (Asaas)
* **Decisão de Gateway**: Uso do **Asaas** para gerenciar as assinaturas mensais dos restaurantes (PIX recorrente, Cartão de Crédito e Boleto).
* **Vantagens do Asaas**:
  - Régua de cobrança automática por WhatsApp, SMS e E-mail sem custo extra.
  - Não exige Landing Page pronta para os primeiros clientes: gera link de assinatura direto pelo painel.
* **Cadastro Inicial**:
  - Pode ser iniciado diretamente com **CPF (Pessoa Física)** no Asaas sem precisar de CNPJ no começo.
  - Quando a base de clientes crescer, migra para MEI (abertura gratuita pelo gov.br) para emissão automática de NFS-e.

* **Fluxo Automatizado (Fase Painel/SaaS)**:
  - Botão *"Minha Assinatura"* no Painel Admin da loja.
  - Webhook do Asaas notificando o Supabase para alterar o status `is_active` da tabela `tenants`.
  - Se atrasar > 5 dias, a loja é pausada com tela informativa: *"Sua mensalidade está em aberto. Regularize para reativar o cardápio"*.

### 🌐 7. Análise de Custos de Hospedagem (Vercel vs Cloudflare Pages vs VPS)
* **Mito da Vercel**: A Vercel **NÃO cobra comissão** sobre links de pagamento ou vendas realizadas. Ela cobra apenas por uso de infraestrutura (banda, builds, funções serverless).
* **Termos de Uso Comercial**: O plano Hobby da Vercel é voltado para projetos não comerciais; quando o SaaS começar a faturar alto, o plano Pro custa US$ 20/mês.
* **Alternativa 100% Gratuita e Comercial: Cloudflare Pages**:
  - Tráfego ilimitado e gratuito para uso comercial.
  - Performance global superior para React/Vite.
  - Domínios personalizados gratuitos e sem risco de cobrança surpresa.
* **Alternativa Futura (Fase 2): VPS Própria (Hetzner / Hostinger)**:
  - Servidor dedicado por ~R$ 30 a R$ 40/mês para rodar tanto o frontend quanto o backend Java/Spring Boot quando for lançado.

### 👑 8. Torre de Controle SuperAdmin de Alto Nível ("Estrutura Cabulosa")
### 🎨 9. Arquitetura Visual: Clean Retail SaaS vs. Template VIP Vrumm
* **Problema Identificado**: O tema atual "escuro com vermelho" (Dark & Red) é perfeito para a Vrumm Burguer, mas como padrão genérico de uma plataforma de delivery afasta clientes de outros nichos (sushi, docerias, padarias, açaí, marmitaria).
* **Solução com o Multi-Template Engine (Modo A)**:
  - **Preservação 100% da Vrumm**: O cardápio atual com paleta dark `#0d0a09`, vinho e detalhes vermelhos é encapsulado em `src/custom-menus/vrumm/VrummMenu.jsx` e registrado no `registry.js`. Zero alterações visuais ou funcionais na Vrumm.
  - **Novo Cardápio Padrão da Plataforma (`Menu.jsx`)**: Desenvolvido na estética **Clean Retail** (inspirado em Toast POS, Shopify e Square):
    - Fundo off-white suave (`#F8F9FA` / `#FAFAFA`) que destaca as fotos coloridas de qualquer culinária.
    - Cards brancos com bordas milimétricas cinza (`#E5E7EB`), sem sombras pesadas ou clichês de IA (sem blur exagerado, sem neons roxos).
    - Tipografia sólida em grafite carvão de alta legibilidade sob luz solar no celular.
    - Botões de adicionar objetivos e alta conversão de checkout.
  - **Roteamento Automático**: Restaurantes sem template customizado ou recém-criados abrem no Clean Retail; a rota `/vrumm` ou tenants com `custom_template: 'vrumm'` abrem no tema dark da Vrumm.

* **Tabela Principal Minimalista**:
  - Apenas as colunas essenciais: `Restaurante`, `Link Público`, `Plano` e `Ações`.
  - Zero poluição visual na listagem inicial.
* **Drawer 360° do Cliente (Ao clicar no restaurante)**:
  - Painel lateral deslizante com visão profunda da empresa:
    - **Raio-X Financeiro**: Status Asaas, valor, vencimento, link da fatura.
    - **Métricas de Vendas do Restaurante**: Gráficos de pedidos do mês, faturamento que o restaurante gerou e ticket médio.
    - **Calculadora de Economia vs iFood**: Mostra quantos milhares de reais a loja economizou não pagando taxas de marketplace.
* **Ações em 1-Clique no WhatsApp**:
  - Botão **"Cobrar via WhatsApp"**: Abre o WhatsApp do lojista com mensagem profissional e link de pagamento prontos.
  - Botão **"Suporte / Conversar"**: Abre o WhatsApp com saudação rápida.
* **Alerta de Churn / Retenção (Health Score)**:
  - Sinalizador visual se um restaurante ficar mais de 3 dias sem receber pedidos, alertando o Davi para prestar suporte e reativar o lojista.

### 🤖 9. Onboarding Automático no Asaas & Faturamento Profissional
* **Criação Automática de Cliente + Assinatura**:
  - No modal de cadastro de Nova Empresa no SuperAdmin, ao salvar, o sistema dispara requisições para a API do Asaas (`/v3/customers` e `/v3/subscriptions`).
  - O Asaas cria a assinatura recorrente (R$ 89 ou R$ 149) e já gera o link da primeira fatura (`invoiceUrl`), armazenando-o diretamente no banco da nova empresa.
* **Por que o E-mail e Dados Reais do Cliente são Essenciais**:
  - **Credibilidade**: Na tela da fatura, PIX e boleto, aparece o nome e e-mail real do lojista (não um e-mail aleatório/genérico de teste).
  - **Régua Automática do Asaas**: O Asaas envia a fatura por e-mail com antecedência, aviso de vencimento no dia, e confirmação de pagamento instantânea sem você precisar fazer nada manual.
  - **Dados recomendados no cadastro**: E-mail comercial do lojista, WhatsApp (para lembretes) e CPF/CNPJ (obrigatório pelo Banco Central para emissão de cobranças registradas).
* **Edição de Dados Fiscais pelo Lojista (Autoatendimento)**:
  - O lojista **PODE** atualizar seu E-mail de faturamento, WhatsApp e CPF/CNPJ na aba *Configurações > Minha Assinatura*.
  - Ao salvar, o sistema sincroniza via API com o Asaas (`PUT /v3/customers/{id}`) para que as próximas faturas saiam com o documento e e-mail atualizados.
  - O lojista **NÃO pode** alterar o valor do plano ou a data de vencimento (controle restrito ao SuperAdmin).

### 🍔 10. Métodos de Pagamento dos Restaurantes (Zero Custo & Zero Risco no CPF)
* **Princípio de Ouro**: O Davi vende o **software (SaaS)** e recebe mensalidade fixa. O dinheiro da comida (hambúrguer/pizza) **NUNCA deve passar pela conta ou CPF do Davi**.
* **Abordagem Ideal (Fase 1 - Custo R$ 0,00 e Sem CNPJ)**:
  - **Pagamento na Entrega**:
    - Cartão de Crédito/Débito na maquininha do motoboy (o restaurante usa a máquina que já possui: Stone, PagBank, Cielo, etc.).
    - Dinheiro com campo de troco automático no checkout.
  - **PIX Direto do Restaurante**:
    - O lojista cadastra sua própria chave PIX (CPF/CNPJ/Telefone/Email) em *Configurações > Pagamentos*.
    - Ao finalizar o pedido, o cardápio exibe o botão *"Copiar Chave PIX da Loja"* e o cliente anexa o comprovante ou manda no WhatsApp.
  - **Benefícios**:
    - R$ 0,00 de custo para o Davi e para o restaurante.
    - Zero burocracia bancária.
    - Zero risco com a Receita Federal ou chargeback de cartão de terceiros.
* **Abordagem Futura (Fase 2 - Pagamento Online Automatizado no Cardápio)**:
  - **Como funciona sem o Davi ter CNPJ**: Cada restaurante cria sua conta gratuita no **Mercado Pago** (ou Asaas) usando seu próprio CPF ou CNPJ.
  - No painel da loja (*Configurações > Pagamentos*), o restaurante insere o seu `Access Token` pessoal do Mercado Pago.
  - Ao comprar o lanche, a API gera o Pix ou processa o cartão caindo **100% direto na conta do restaurante**.
  - O Davi não precisa de CNPJ, não paga nenhuma taxa e não tem vínculo com o pagamento da comida.
  - **Por que Mercado Pago é melhor para comida e Asaas para SaaS**: O Mercado Pago cobra apenas 0,99% no Pix de varejo (centavos por lanche) com aprovação em 2 segundos, enquanto o Asaas cobra taxa fixa (~R$ 0,99) ideal para mensalidades maiores (R$ 89/149).

### ⚖️ 11. Comparativo de Gateway & Estratégia Tributária (MEI vs ME)
* **Asaas vs Mercado Pago para SaaS**:
  - **Vencedor para o Davi**: **Asaas** (criado exclusivamente para faturamento B2B, gestão de assinaturas, régua automática via WhatsApp/email e emissão de notas).
  - **Onde o Mercado Pago é bom**: Para o *restaurante* receber vendas avulsas de lanche no checkout ou na máquina Point física.
* **MEI para Software vs ME**:
  - Pela lei estrita, o CNAE de "Desenvolvimento de Software" (6201-5/01) não entra no MEI oficial.
  - **Estratégia Prática de Lançamento (Sem custos pesados de largada)**:
    - **Fase 1 (Validação e Primeiros Clientes)**: Operar via **CPF no Asaas** (totalmente legal e aceito) OU abrir **MEI gratuito** com atividade correlata de apoio/serviço (ex: Suporte técnico, digitador ou promotor de vendas) pagando apenas ~R$ 75/mês de DAS sem gastar com contador.
### 🏆 12. Benchmark Anota AI: Como os Gigantes Estruturam os Pagamentos
* **Como funciona no Anota AI**:
  - O Anota AI **NÃO obriga** pagamento online. Ele divide em 3 blocos:
    1. **Pagamento na Entrega**: Dinheiro (com troco), Maquininha Cartão (Crédito/Débito) e Vale Refeição (Alelo, VR, Sodexo).
    2. **PIX Manual Gratuito**: O restaurante cadastra a chave e o cliente envia o comprovante (zero taxa para a loja).
    3. **Pagamento Online Automático**: Integração com **Mercado Pago** (ou módulo AnotaPay) para gerar QR Code PIX com aprovação instantânea em 2 segundos sem precisar de comprovante.
* **Por que ter somente pagamento online é um tiro no pé**:
  - No Brasil, entre 60% e 75% dos pedidos de delivery à noite são pagos na maquininha do motoboy ou em dinheiro. Se forçar apenas pagamento online no site, a loja perde clientes.
* **Estrutura Ideal para o Nosso SaaS**:
  - Uma aba intuitiva **"Formas de Pagamento"** onde o lojista simplesmente marca caixas de seleção do que aceita (Dinheiro, Cartão na Entrega, PIX da Loja) e, se quiser, ativa o switch *"Aceitar Pagamento Online (Mercado Pago)"*.
  - **Por que ter APENAS o Mercado Pago como gateway online é excelente**:
    - **Padrão da Indústria**: Plataformas consagradas como InstaDelivery (10k+ lojas) e Cardápio Web usam **exclusivamente o Mercado Pago** como gateway online.
    - **Zero atrito**: O lojista não precisa de burocracia bancária; com a conta dele do Mercado Livre/Mercado Pago ele gera o Access Token em 1 minuto.
    - **Alta conversão**: QR Code PIX dinâmico com expiração de 15 minutos e aprovação em 2 segundos sem precisar anexar comprovante.
  - **Arquitetura Técnica de Implementação (Concluída & Ativa)**:
    - **Banco de Dados**: Coluna `payment_methods` na tabela `tenants`, e `payment_status`, `mp_payment_id`, `change_for` na tabela `orders`.
    - **Backend (Supabase Edge Function)**: Endpoint `mercadopago` rodando na nuvem com bypass de CORS, suportando `test_credentials`, `create_pix_payment` e `check_payment_status`.
    - **Painel Administrativo da Loja**: Aba *Configurações > Formas de Pagamento* com teste instantâneo de credencial do Mercado Pago e chave PIX própria.
    - **Experiência do Cliente no Checkout**: Modal de PIX Online dinâmico com QR Code, botão de Copia e Cola, contador de 15 minutos e detecção automática de pagamento a cada 3 segundos, aprovando o pedido na hora.


### 🛠️ 13. Observabilidade e Engenharia Guiada por Especificação (Sentry + Spec Workflow MCP)
* **Sentry MCP**:
  - Permite ao agente de IA inspecionar erros reais de produção, stack traces, breadcrumbs e eventos capturados no Sentry.
  - O agente consegue depurar e corrigir bugs de produção com base no contexto exato do erro ocorrido no usuário final.
* **Spec Workflow MCP**:
  - Organiza o ciclo de vida de desenvolvimento em etapas sequenciais: **Requisitos → Arquitetura / Design → Tarefas → Implementação**.
  - Possui um dashboard visual e trava desvios de contexto para evitar que agentes de IA programem sem especificação validada.

### 🖨️ 14. Tolerância a Quedas de Internet & Fila de Impressão Sequencial (FIFO)
* **O Cenário do Mundo Real**:
  - A internet do restaurante cai por 15 minutos em horário de pico (19h30 às 19h45).
  - Os clientes continuam pedindo normalmente pelo 4G/Wi-Fi deles (os pedidos são salvos na nuvem do Supabase com data/hora original `created_at`).
  - Às 19h45 a internet da loja volta: chegam 5 a 10 pedidos represados de uma vez só!
* **Riscos sem Fila Inteligente**:
  - Pedidos chegam desordenados (o de 19h44 sendo impresso antes do de 19h31).
  - Impressora térmica engasga ou perde comandas por receber requisições simultâneas.
  - Cozinha prepara pedidos recentes e deixa os clientes mais antigos esperando há 30+ minutos.
  - Risco de imprimir comandas duplicadas ao restabelecer a conexão.
* **A Arquitetura de Solução**:
  1. **Ordenação Inegociável (FIFO - First In, First Out)**:
     - Todo o fluxo de busca, KDS e impressão trabalha estritamente com `ORDER BY created_at ASC` (o pedido feito mais cedo sempre sai primeiro).
  2. **Controle de Status de Impressão no Banco (`orders`)**:
     - Colunas de controle: `print_status` (`'pending'`, `'printing'`, `'printed'`, `'failed'`) e `printed_at`.
     - Evita que um pedido seja impresso 2 vezes se o operador atualizar a página.
  3. **Catch-up Sync na Reconexão (`online` event listener)**:
     - Quando o navegador detecta reconexão (`window.addEventListener('online')`), não confia apenas em eventos pontuais de WebSocket; ele faz um `fetch` explícito de todos os pedidos pendentes não impressos na ordem cronológica.
  4. **Fila / Spooler Sequencial com Delay de Segurança**:
     - Processador de fila que envia um pedido por vez para a impressora.
     - Aguarda corte de papel / confirmação (intervalo seguro de ~1.5s entre comandas) antes de mandar o próximo.
  5. **Tarja de Prioridade Máxima na Comanda & KDS**:
     - Se `(now - created_at) > 10 minutos`:
       - No topo do cupom impresso: `⚠️ [PEDIDO RETIDO OFFLINE - 15 MIN DECORRIDOS] - PRIORIDADE MÁXIMA NA COZINHA!`.
       - No KDS: Card nasce destacado no topo esquerdo com cronômetro em vermelho piscante.

### 📱 15. Validação de Telefone / WhatsApp do Cliente & Proteção Anti-Trote
* **O Problema**:
  - No checkout rápido, qualquer usuário pode digitar um número fictício ou incorreto (ex: `(31) 99999-9999`) e enviar um pedido se escolher pagar em dinheiro/cartão na entrega.
  - Para pedidos com **PIX Online**, o risco de prejuízo financeiro é nulo (o restaurante só prepara após confirmação de pagamento).
  - Para pedidos com **Pagamento na Entrega (Dinheiro com Troco / Maquininha)**, pedidos falsos (trotes) geram desperdício de insumos, tempo da cozinha e taxa de entrega do motoboy.
* **Ferramentas de Mercado & Custos**:
  1. **SMS Tradicional (Twilio, Zenvia, Comtele)**:
     - Envio de código OTP de 4 dígitos via SMS.
     - **Custo**: R$ 0,08 a R$ 0,15 por SMS. Para 1.000 pedidos/mês, gera custo fixo de R$ 80 a R$ 150/mês.
     - **Problema de UX**: SMS costuma atrasar no Brasil (redes Claro/Vivo) e faz clientes famintos desistirem.
  2. **WhatsApp OTP Oficial (Meta Cloud API)**:
     - Disparo de código de autenticação pelo WhatsApp oficial da Meta.
     - **Custo**: US$ 0,03 a 0,05 (~R$ 0,15 a 0,25) por mensagem iniciada pelo sistema.
  3. **WhatsApp Bot / API Não Oficial (Evolution API / Z-API)**:
     - Dispara código via WhatsApp usando instância conectada por QR Code.
     - **Custo**: Evolution API é open-source (R$ 0 de custo de mensagem; roda em VPS de ~R$ 20/mês) ou Z-API (~R$ 49/mês ilimitado).
* **Estratégia Recomendada em Fases (Padrão Indústria / Anota AI)**:
  * **Fase 1 (Zero Custo e Sem Atrito)**:
    - **Validação Sintática Rigorosa**: Validar DDD real brasileiro (11 a 99), 11 dígitos obrigatórios e primeiro dígito do celular igual a `9`.
    - **Confirmação Inteligente no 1º Pedido em Dinheiro**:
      - Se for PIX Online: dispensa validação por código (dinheiro já garantido).
      - Se for Dinheiro/Entrega e for a primeira compra daquele telefone: abrir WhatsApp Click-to-Chat com o restaurante ou exigir confirmação em 1 clique para certificar que o número existe.
  * **Fase 2 (SaaS Avançado)**:
    - Conectar **Evolution API** no Supabase para envio automático de código OTP de 4 dígitos via WhatsApp quando o lojista optar por ativar a trava anti-trote nas configurações da loja.

### 💰 16. Estratégia de Precificação & Planos de Mensalidade (Benchmark de Mercado)
* **Faixa de Ouro Recomendada**:
  - **Plano Start / Essencial**: **R$ 79 a R$ 89/mês** (barreira psicológica baixa, valor menor que 2 lanches; ideal para hamburguerias, lanchonetes e pizzarias de bairro).
  - **Plano Pro / Completo**: **R$ 129 a R$ 149/mês** (com PIX Automático Mercado Pago, fila inteligente de impressão térmica FIFO e suporte prioritário).
  - **Plano Premium / White-Label**: **R$ 199 a R$ 249/mês** (domínio próprio `pedir.marca.com.br`, layout customizado e suporte VIP).
* **Taxa de Setup / Implantação (Ouro Oculto)**:
  - Cobrar **R$ 150 a R$ 250 de taxa única de ativação** opcional para você mesmo cadastrar o cardápio completo da loja (fotos, descrições, preços e adicionais) em 24h. Donos de restaurante adoram não ter o trabalho de digitar itens e pagam com gosto por essa comodidade, gerando fluxo de caixa imediato.
* **Argumento Matador de Vendas (Pitch vs iFood)**:
  - O iFood cobra **12% a 27% de comissão** em cada pedido. Se um restaurante fatura R$ 15.000/mês, ele paga de **R$ 1.800 a R$ 4.000 para o iFood**.
  - O nosso SaaS cobra **R$ 89 a R$ 149 fixos com ZERO taxa por pedido**. O cliente economiza milhares de reais todo mês e paga a mensalidade nas 2 primeiras vendas.
* **Projeção de Escala (MRR - Receita Recorrente)**:
  - 10 restaurantes a R$ 99/mês = **R$ 990/mês**
  - 30 restaurantes a R$ 129/mês = **R$ 3.870/mês**
  - 50 restaurantes a R$ 129/mês = **R$ 6.450/mês**
### 🥊 17. Raio-X Anota AI vs Nosso SaaS: "R$ 100/mês é muito trampo para pouco dinheiro?"
* **A Realidade do Anota AI no Mercado**:
  - O Anota AI **NÃO cobra R$ 100**. Na prática, os planos deles variam de **R$ 149 a R$ 299/mês** (muitas vezes com fidelidade de 12 meses e taxa de adesão inicial de R$ 200 a R$ 400).
  - O que o Anota AI vende não é "cardápio", é **"economia de 1 atendente CLT no WhatsApp"** (que custaria R$ 1.800 a R$ 2.400/mês). Por isso o dono do restaurante aceita pagar R$ 200+/mês.
* **A Armadilha dos R$ 100/mês (Suporte Manual vs Software Escalável)**:
  - Cobrar R$ 100 para ter que dar suporte 23h de sábado no WhatsApp é prejuízo e gera esgotamento rápido.
  - **As 4 Saídas Estratégicas para Ganhar Dinheiro de Verdade**:
    1. **Subir o Ticket para R$ 149 a R$ 199/mês**:
       - 20 clientes a R$ 149 = **R$ 2.980/mês**.
       - 35 clientes a R$ 169 = **R$ 5.915/mês**.
       - Com menos clientes, você ganha mais dinheiro e atende com calma restaurantes de ticket mais alto (que dão menos trabalho).
    2. **Taxa de Setup Obrigatória (R$ 197 a R$ 350)**:
       - Filtra clientes ruins (se o dono não tem R$ 200 de entrada, ele vai dar dor de cabeça todo mês).
       - Bota dinheiro imediato no bolso no dia 1 e garante que o cardápio comece bonito e sem erro.
    3. **Plano Anual à Vista (Caixa Imediato & Zero Churn)**:
       - R$ 1.200 a R$ 1.490 à vista por ano (equivale a R$ 100 a R$ 124/mês). 5 clientes anuais = R$ 6.000 a R$ 7.500 no bolso de largada.
    4. **O Tendão de Aquiles do Anota AI**:
       - Suporte robótico impessoal e fila de espera longa nos fins de semana. O lojista local valoriza ter alguém direto que resolve rápido.

### ⚔️ 18. Como Vencer o Anota AI no Mano a Mano e Fazer o Lojista Pagar R$ 150 a R$ 200 Feliz
* **A Grande Ilusão do "Robô do WhatsApp" do Anota AI**:
  - O marketing do Anota AI vende a ideia de que o robô conversa como um humano. Na prática real: **90% das vezes o robô apenas manda uma mensagem padrão com o link do cardápio digital** (*"Olá! Peça pelo nosso link: ..."*).
  - Quando o cliente insiste em digitar o pedido no texto do WhatsApp (*"quero 1 burger sem salada e uma coca"*), o bot do Anota AI frequentemente erra ou pede para o cliente clicar no link do mesmo jeito.
  - O próprio **WhatsApp Business gratuito** já faz essa saudação automática com link em 30 segundos sem gastar um centavo.
* **Os 4 Pontos Fracos do Anota AI que Você Deve Explorar na Venda**:
  1. **Contrato de Fidelidade de 12 Meses**: O Anota AI amarra o restaurante em contrato anual com multa de rescisão abusiva. O seu SaaS tem **Zero Fidelidade** (liberdade total).
  2. **Suporte Robótico nos Finais de Semana**: Quando a impressora ou a internet falham às 20h de sábado, o Anota AI coloca o lojista numa fila de espera com IA de suporte. Você oferece suporte humano, direto e resolutivo.
  3. **Complexidade Excessiva**: O painel do Anota AI é lento e sobrecarregado de opções confusas. O seu painel é minimalista, limpo e direto ao ponto.
  4. **Falta de Ajuda na Implantação**: O Anota AI cobra adesão e manda links de tutoriais para o lojista se virar sozinho. Você oferece implantação assistida com o cardápio já pronto para vender.
### 📱 19. Estratégia Segura Sem Risco de Ban no WhatsApp (Zero Custo de API)
* **O Perigo Real das APIs Não Oficiais (Evolution/Z-API)**:
  - O Davi identificou um risco crítico: se o chip do restaurante for banido pelo WhatsApp da Meta, a operação do restaurante para e o lojista culpa o SaaS.
  - A API Oficial da Meta (Cloud API) é cara (cobra por conversa em dólar) e exige verificação burocrática de empresa.
* **A Solução Elegante e 100% Segura (Padrão de Grandes Redes)**:
  1. **Automação Nativa Gratuita (WhatsApp Business)**:
     - O restaurante ativa a mensagem de ausência/saudação do próprio WhatsApp Business (grátis, nativa da Meta, zero risco de ban): *"Olá! Para fazer seu pedido sem fila com fotos e cálculo de frete, acesse nosso cardápio: seu-app.com/restaurante"*.
  2. **Rastreamento Dinâmico em Tempo Real (Web)**:
     - O cliente acompanha o status do pedido direto na tela do navegador (`/MeusPedidos` ou popup pós-checkout com Stepper: Recebido ➔ Cozinha ➔ Saiu para Entrega) sem precisar de mensagens disparadas por robô.
  3. **Botão Click-to-Chat 1-Toque**:
     - O cardápio possui o botão nativo do WhatsApp que abre o chat direto com o restaurante caso o cliente queira tirar dúvida. Zero custo de servidor e risco zero de ban.

### 🍳 20. Qual a Diferença entre KDS e "Pedido Normal"?
* **Pedido Normal (Visão de Caixa / Gerente / Balcão)**:
  - Foco: **Financeiro e Administrativo**.
  - Tabela com colunas detalhadas: ID do pedido, Nome do Cliente, Telefone, Endereço de entrega, Troco para quanto, Forma de pagamento (Dinheiro, Maquininha, PIX), Botão de reimprimir comanda, histórico do dia.
  - Usado por: Quem fica no caixa recebendo dinheiro e controlando os motoboys.
* **KDS (Kitchen Display System - Tela da Cozinha / Chapa)**:
  - Foco: **Produção e Velocidade na Cozinha**.
  - O cozinheiro/chapeiro com a mão engordurada não quer saber quanto o cliente pagou de troco. Ele precisa saber: **O que cozinhar agora e há quanto tempo está esperando!**
  - Características do KDS:
    - **Cards visuais grandes em Kanban** (Pendentes ➔ Em Preparo ➔ Pronto).
    - **Alerta sonoro contínuo** para a equipe escutar mesmo no barulho do exaustor e fritadeira.
    - **Cronômetro visual de tempo de preparo** (verde nos primeiros 10 min, amarelo aos 15 min, vermelho piscante se passar de 20 min).
    - **Agrupamento de itens** para bater o olho rápido: *"3x X-Salada (sem maionese), 1x Batata Rústica"*.
    - Botão gigante de avançar em 1 toque na tela touch/tablet.
* **No Nosso SaaS**: O restaurante tem as duas visões integradas! O cozinheiro usa o KDS na bancada e o operador usa o painel de pedidos no caixa.

### 🎯 21. Plano de Sobrevivência & Renda Principal (O SaaS como Sustento de Vida)
* **A Realidade**: Não se trata de uma "renda extra de final de semana"; o sustento da vida do Davi depende desse negócio. A estratégia precisa ser de **baixíssimo risco e retorno rápido**.
* **A Matemática da Sobrevivência e da Independência**:
  - Para atingir **R$ 3.000 a R$ 5.000 / mês recorrentes**:
    - A **R$ 139 / mês**: 22 clientes = **R$ 3.058 / mês**
    - A **R$ 149 / mês**: 25 clientes = **R$ 3.725 / mês**
    - A **R$ 149 / mês**: 35 clientes = **R$ 5.215 / mês**
### ⏳ 22. O Plano de Ação dos 90 Dias (Corrida contra o Seguro Desemprego)
* **O Relógio da Sobrevivência**:
  - **Mês 1 (Dias 1 a 30) - Travar Código & Piloto em Campo**:
    - Finalizar estritamente o essencial (impressão de cupom 80mm/58mm, checkout liso).
    - **NÃO** inventar features novas.
    - Colocar a primeira loja (piloto) para rodar numa sexta/sábado.
    - Gravar vídeos reais da comanda imprimindo e do painel apitando.
  - **Mês 2 (Dias 31 a 60) - Atingir 10 Clientes (Ponto de Equilíbrio)**:
    - Focar 70% do tempo em contato com lojas e apenas 30% em manutenção.
    - Meta: 10 lojas a R$ 139 = R$ 1.390/mês + R$ 1.500 de taxa de setup = R$ 2.890 no mês.
  - **Mês 3 (Dias 61 a 90) - Escalar para 25 Clientes (Independência Total)**:
    - 25 lojas a R$ 149 = R$ 3.725/mês recorrente garantido antes do seguro acabar.

* **Como um Desenvolvedor Vende Sem Ser "Vendedor Chato" (O Método Cavalo de Troia)**:
  - Não tente "vender". Dono de restaurante odeia vendedor, mas adora quem **resolve problema de graça primeiro**.
  - **O Script de Abordagem Direta (WhatsApp/Instagram)**:
    > *"Fala [Nome do Dono ou da Hamburgueria], tudo bem? Cara, sou desenvolvedor de software aqui da [Sua Cidade/Bairro]. Vi o Instagram de vocês e os lanches são tops!  
    > Eu criei um sistema próprio de cardápio digital e painel de pedidos para hamburguerias daqui pararem de perder 20% a 27% de comissão pro iFood.  
    > Estou selecionando 3 lojas aqui da região para rodar um teste gratuito de 10 dias sem nenhum compromisso. Eu mesmo cadastro todo o seu cardápio com fotos e preços hoje mesmo. Se você gostar e vender no fim de semana, a gente conversa. Se não gostar, não me deve nada. Posso cadastrar seu cardápio pra você ver como fica?"*
  - **Por que esse script é imbatível**:
    - Você elogia o negócio dele.
    - Toca na ferida da comissão do iFood.
    - Tira o trabalho dele (você mesmo cadastra).
    - Dá risco ZERO para ele (10 dias grátis).
    - Quando o restaurante tem o cardápio rodando e os primeiros pedidos apitando com PIX caindo na conta dele, ele nunca mais desliga o sistema.

### 🔒 23. Módulos Adicionais (Add-ons) & Feature Gating com Asaas
* **Como Funciona na Prática (Divisão de Responsabilidades)**:
  1. **O que o Asaas faz**:
     - O Asaas é puramente a máquina de cobrança. Ele não sabe o que é "KDS", "Cardápio" ou "Cozinha".
     - Ele só armazena o valor da assinatura (`value: 89.00`).
     - A API do Asaas possui o endpoint `PUT /v3/subscriptions/{id}` que permite **alterar o valor da mensalidade na hora** (ex: subir de R$ 89 para R$ 109).
  2. **O que o Seu Sistema (Supabase + React) faz**:
     - O seu código é quem controla o cadeado das telas (Feature Gating).
     - No banco (`tenants`), podemos ter o plano (`plan: 'basic' | 'pro'`) ou flags de módulos: `has_kds: boolean`, `has_auto_print: boolean`.
     - Se o restaurante estiver no plano Básico e tentar abrir o KDS (`/slug/KDS`), o sistema exibe uma tela profissional com cadeado e prévia:  
       > *"🍳 Módulo KDS Cozinha: Quer tela Kanban em tempo real com alarme sonoro na chapa? Adicione por apenas +R$ 20,00/mês na sua assinatura! [Destravar Agora (+R$ 20/mês)]"*
  3. **O Fluxo de 1-Clique de Upgrade**:
     - Ao clicar em destravar:
       1. O sistema chama a Edge Function que atualiza a assinatura no Asaas (`value = 89 + 20 = 109`).
       2. O Supabase atualiza `tenants.has_kds = true`.
       3. A tela do KDS destrava imediatamente para a loja usar no mesmo instante!
     - Na próxima cobrança mensal, o Asaas já gera o Pix/Boleto no valor de R$ 109 automaticamente.

### 🍽️ 24. Módulo Garçom & Gestão de Mesas (Comanda de Salão em Tempo Real)
* **Como Funciona o Módulo**:
  - Voltado para restaurantes com consumo no local (hamburguerias com salão, pizzarias, bares).
  - O garçom acessa uma rota mobile simplificada (`/:slug/garcom` ou modo Garçom no PDV).
  - Seleciona o número da mesa (ex: Mesa 04) e lança itens com adicionais direto pelo celular.
  - O pedido cai instantaneamente no **KDS da Cozinha** com a badge *"MESA 04"* e som de alerta.
  - **Diferencial de Monetização**: Pode ser vendido como add-on avulso (+R$ 25 a R$ 35/mês) ou incluso no plano Premium/Pro.

### 🌐 25. Domínio Próprio 100% Automático (Arquitetura Cloudflare SSL for SaaS)
* **O Objetivo**:
  - O lojista quer usar seu próprio domínio (ex: `pedir.vruumburguer.com.br` ou `cardapio.pizzariadoze.com.br`) em vez da URL genérica `app.seusaas.com/vruum`.
  - O processo deve ser **100% automatizado**, sem você precisar entrar manualmente no Cloudflare ou configurar servidores toda vez que um cliente contratar o recurso.
* **A Ferramenta Padrão da Indústria**: **Cloudflare for Platforms (SSL for SaaS)**.
  - Usado por Shopify, Vercel, Canva, Ghost e Webflow.
  - Oferece **100 domínios personalizados gratuitos** com emissão de certificado SSL (HTTPS) automático.
* **O Fluxo Automatizado Passo a Passo**:
  1. **Configuração Inicial Única do Davi (feita 1 vez só na vida)**:
     - No painel da Cloudflare do seu domínio principal (`seusaas.com.br`), você ativa o **"SSL for SaaS"**.
     - Cria um CNAME de fallback (ex: `cname.seusaas.com.br` apontando para o seu Cloudflare Pages).
  2. **No Painel da Loja (Autoatendimento pelo Lojista)**:
     - O restaurante vai em *Configurações > Domínio Próprio*.
     - Digita o domínio que comprou: `pedir.hamburgueria.com.br` e clica em **"Salvar e Ativar"**.
  3. **A Automação nos Bastidores (Edge Function / API Cloudflare)**:
     - O sistema dispara uma requisição para a API da Cloudflare:  
       `POST https://api.cloudflare.com/client/v4/zones/{ZONE_ID}/custom_hostnames`  
       Payload: `{ "hostname": "pedir.hamburgueria.com.br", "ssl": { "method": "http", "type": "dv" } }`
     - O Cloudflare registra o hostname e fica escutando a validação de SSL.
     - O sistema salva `custom_domain: "pedir.hamburgueria.com.br"` na tabela `tenants` do Supabase.
  4. **Instrução na Tela para o Lojista**:
     - O painel exibe um passo a passo simples com botão de copiar:
       > *"Acesse onde você comprou seu domínio (Registro.br, GoDaddy, Hostgator) e adicione este apontamento:  
       > **Tipo**: CNAME  
       > **Nome**: `pedir`  
       > **Destino**: `cname.seusaas.com.br`"*
  5. **Ativação e Certificado SSL Automático**:
     - Assim que o lojista cria o CNAME, o Cloudflare detecta a propagação do DNS, emite o certificado SSL (cadeado verde) em poucos minutos e conecta ao seu Cloudflare Pages.
  6. **Resolução Dinâmica no Frontend React**:
     - Quando o cliente acessa `https://pedir.hamburgueria.com.br`, o `TenantContext.jsx` lê `window.location.hostname`.
     - Faz a busca: `select * from tenants where custom_domain = window.location.hostname`.
     - Renderiza diretamente o cardápio da loja correspondente, sem precisar do slug na URL!

### 🖨️ 26. Impressão Térmica Silenciosa & 1-Clique: Modo Kiosk vs Spooler Local
* **A Dúvida de Arquitetura**: "Precisa de um programa/backend desktop separado para o cliente baixar se quiser imprimir em 1 clique ou automático na rede?"
* **A Resposta**: **NÃO para a maioria dos casos! O Chrome/Edge já faz isso nativamente.**
* **Abordagem 1: Modo Kiosk do Chrome/Edge (`--kiosk-printing`) — Zero Backend Extra**:
  - O Google Chrome e o Microsoft Edge possuem uma flag nativa do sistema: `--kiosk-printing`.
  - Como funciona na loja:
    - O lojista instala o driver da impressora térmica no Windows (seja ela conectada via cabo USB ou via Cabo de Rede Ethernet com IP).
    - O Windows reconhece a impressora normalmente como impressora padrão.
    - Você cria um atalho do navegador na área de trabalho do restaurante com o parâmetro:
      `chrome.exe --kiosk-printing https://app.seusaas.com/:slug/kds`
    - Quando o nosso hook `useFifoPrintQueue.js` dispara a impressão (ou no clique de imprimir), **o navegador PULA a tela de diálogo do Windows e cospe o papel direto na impressora na hora!**
  - **Vantagens**:
    - Zero backend para baixar ou manter.
    - Não tem problema de antivírus do cliente bloqueando arquivo `.exe` desconhecido.
    - Funciona com USB e com impressora de rede (desde que o driver da impressora esteja instalado no Windows).
* **Abordagem 2: Spooler Local Desktop (Micro-app .exe em Node / Electron / Go)**:
  - Um executável leve instalado na máquina do restaurante que roda em segundo plano (tray do Windows).
  - **Como funciona tecnicamente**:
    - O `.exe` se conecta diretamente ao Supabase Realtime escutando a tabela `orders` com o `tenant_id` da loja.
    - Quando um novo pedido entra, o `.exe` lê as regras de impressão configuradas pela loja:
      - Impressora 1 (Chapa / Cozinha): Envia apenas hambúrgueres e porções via socket TCP (IP `192.168.1.101:9100`).
      - Impressora 2 (Bar / Bebidas): Envia apenas refrigerantes, sucos e sobremesas (IP `192.168.1.102:9100`).
      - Impressora 3 (Balcão / Caixa): Envia comanda completa de conferência com dados do motoboy (USB ou IP `192.168.1.103:9100`).
    - Envia comandos nativos **ESC/POS** em binário com comando de corte automático (`GS V 66 0`).
  - **Decisão**: Excelente diferencial para vender para restaurantes médios e grandes com múltiplas praças de produção.

### 🧾 27. Tipografia de Alta Legibilidade para Impressoras Térmicas
* **O Problema da Fonte Ruim no Papel Térmico**:
  - Impressoras térmicas não usam tinta; elas queimam pontos (dots) de calor na bobina.
  - Tons de cinza (ex: `#4a5568` ou `text-stone-700`) não saem cinza: saem como **pontilhados borrados (dithering)**, ficando ilegíveis na correria da cozinha.
  - Fontes muito finas (light ou mono padrão) ficam tremidas e difíceis de ler.
* **As Regras de Ouro do Cupom Térmico**:
  1. **Preto 100% Puro**: Todo texto e linha divisória deve ser `#000000` (preto chapado).
  2. **Tipografia Encorpada e Nítida**: Usar fonte sem serifa densa ou monospace de traço grosso (ex: `'Consolas', 'Courier New', 'Lucida Console', monospace` com `font-bold` ou `font-black`).
  3. **Hierarquia de Tamanhos para Cozinha**:
     - Número do Pedido e Tipo (ENTREGA / MESA): Grande e em destaque (`20px - 24px`, negrito).
     - Nome dos Itens e Quantidade: Letra grande (`14px - 16px`), com quantidade destacada `(2x)`.
     - Adicionais e Observações: Indentados, mas com fonte forte e legível (`12px - 13px`, negrito).
     - Endereço e Telefone: Linhas separadas e limpas sem poluição visual.


### 💳 28. Ciclo Completo de Resiliência de Pagamentos Online (PIX Mercado Pago: Recusa, Expiração & Anti-Abandono)
* **O Desafio dos Pagamentos Digitais no Delivery**:
  - Nem todo pagamento PIX é aprovado imediatamente: o cliente pode demorar mais de 15 minutos (expiração do BACEN/Mercado Pago), a conta bancária pode ter limite PIX noturno excedido, ou o pagamento pode ser cancelado/rejeitado pelo banco.
  - Se a interface não orientar o cliente de forma clara e amigável, o cliente fica perdido com a tela congelada e o restaurante perde a venda (abandono de carrinho).
* **A Máquina de Estados Ideal para o Checkout**:
  1. `waiting_payment` (Aguardando): Mostra QR Code, Copia e Cola e cronômetro regressivo de 15 minutos com polling ativo a cada 3s. O pedido fica como `aguardando_pagamento` (invisível para a cozinha).
  2. `approved` (Aprovado): Celebração instantânea com som/animação, atualiza status para `paid` e `pendente`, toca a campainha da cozinha e redireciona para a tela de rastreamento `[[MyOrders]]`.
  3. `rejected` (Recusado / Cancelado):
     - Polling para imediatamente para economizar requisições.
     - Tela de aviso claro: *"Pagamento não aprovado pela instituição financeira"*.
     - Ações de recuperação sem atrito:
       - 🔄 **[Gerar Novo PIX]**: Cria uma nova cobrança imediata sem precisar redigitar endereço.
       - 💵 **[Pagar na Entrega (Cartão ou Dinheiro)]**: Converte o pedido para pagamento no recebimento sem perder os itens do carrinho.
  4. `expired` (Expirado):
     - Quando o cronômetro zera (15 min) ou o Mercado Pago reporta `status: cancelled` por timeout:
     - O QR Code antigo é ocultado para evitar que o cliente pague um código inválido no app do banco.
     - Tela de aviso: *"O tempo para pagamento deste QR Code se esgotou (15 minutos)"*.
     - Botão 1-clique para revalidar: **[Reativar Pedido e Gerar Novo PIX]** ou **[Pagar na Entrega]**.
* **Zero-Trust de Retaguarda**:
  - A cozinha **nunca** inicia a produção de pedidos PIX que não estejam com `payment_status: paid`.
  - Pedidos abandonados ou expirados permanecem fora do KDS e da fila de impressão, garantindo que o restaurante nunca gaste insumos com pedidos não pagos.


### ⏰ 29. Padronização de Timezone (Fuso Horário Brasil) & O 'Bug da Meia-Noite' em Deliveries
* **O Diagnóstico da Situação Atual**:
  - Atualmente, as datas e horas no front-end utilizam o relógio nativo do navegador do usuário (`new Date().getHours()` e `format(..., { locale: ptBR })`).
  - Se um cliente estiver com o celular configurado em outro fuso horário (ex: aparelho importado, fuso UTC, ou cliente em Manaus UTC-4 pedindo para parente em SP), o cardápio pode aparecer erroneamente como "Fechado" ou "Aberto", pois compara com o relógio do cliente e não com o relógio da loja.
  - No banco de dados (Supabase/PostgreSQL) e nas Edge Functions, as datas são salvas em padrão universal **UTC ISO 8601** (`Z`).
* **Os 2 Grandes Desafios de Fuso e Horários em Delivery**:
  1. **Fuso Horário Oficial da Loja (`America/Sao_Paulo`)**:
     - Usar `Intl.DateTimeFormat` com `timeZone: 'America/Sao_Paulo'` (ou a timezone configurada no tenant).
     - Isso garante que a verificação de `isStoreOpen` e a data impressa na comanda não dependem do relógio descalibrado do cliente ou do Windows da cozinha.
  2. **O 'Bug da Meia-Noite' (Turno Noturno de Delivery)**:
     - Restaurantes operam cruzando a meia-noite (ex: Segunda das 18:00 às 02:00).
     - Às 01:00 da madrugada de Terça-feira, o dia da semana é Terça (2), mas o expediente de vendas é a extensão da noite de Segunda (1).
     - Se o lojista fechar na Terça, o sistema fecharia a loja na cara do cliente à 00:00 da Segunda para a Terça!
     - A lógica deve verificar se estamos na madrugada e se o dia anterior ainda está dentro do horário de fechamento estendido.

### 🍔 30. Upsell Inteligente no Checkout ("Turbine seu Pedido: Que tal uma Bebida ou Sobremesa?")
* **O Conceito**: Antes de finalizar o pedido (no modal de carrinho ou pré-checkout), exibir sugestões rápidas e atraentes de produtos de alta margem (bebidas geladas, sobremesas, batatas fritas, molhos extras).
* **Impacto**: Aumenta o ticket médio em 15% a 25% automaticamente, sem atrito para o cliente e sem esforço da equipe da loja. Botão de 1 toque (+ R$ 6,00) adiciona diretamente ao pedido sem sair do fluxo.

### 🧾 31. Fechamento de Caixa do Turno (Relatório do Dia / Turno em 1-Clique)
* **O Conceito**: Ao final do expediente (seja no final da tarde ou na madrugada), um botão rápido no topo do painel gera um resumo operacional e financeiro completo com base no horário de abertura ou no dia todo:
  - **Flexibilidade Total (Turno Único vs Turnos Múltiplos)**:
    - Como a maioria absoluta dos restaurantes só opera em **1 único período** (ou só almoço das 11h às 15h, ou só janta das 18h às 23h30), a opção padrão é **📅 Hoje (Dia Todo)**, que calcula 100% dos pedidos do dia (00:00 até agora) sem risco de perder pedidos do meio-dia ou vendas antecipadas.
    - O modo **⏱️ Turno da Loja** detecta dinamicamente a abertura em `open_days` ou `opening_time` (se abrir antes das 16h marca `☀️ Turno Diurno`, se abrir depois marca `🌙 Turno Noturno` com tolerância automática a turnos que cruzam a meia-noite).
    - Opção **🗓️ Ontem** para quem confere o caixa na manhã seguinte.
  - **Abertura / Fechamento Automático vs Manual**: Se a loja fechar pelo switch manual, o sistema dispara toast com botão direto de 1 clique para fechar o caixa. Se fechar no horário programado, o botão fica sempre acessível no cabeçalho e em Relatórios.
  - **Faturamento & Vendas**: Total bruto faturado, quantidade de pedidos (Delivery vs Balcão), ticket médio e cancelados.
  - **Divisão por Forma de Pagamento**: Dinheiro (o que deve estar na gaveta), PIX Online (confirmado em conta), Cartão de Crédito e Cartão de Débito (maquininhas), e Vale Refeição.
  - **Diferença COM vs SEM Entregadores**:
    - **COM Entregador**: Gera o extrato individual de cada motoboy que trabalhou no expediente (quantas viagens fez, quantas comandas entregou, quanto tem a receber de taxa, quanto dinheiro em espécie recolheu e deve devolver ao caixa, e saldo líquido com chave Pix).
    - **SEM Entregador**: Oculta o bloco de motoboys e foca 100% no caixa da loja (taxas de entrega cobradas dos clientes entram como receita da loja, sem deduções).
  - **Impressão Térmica Reutilizada**: Utiliza o mesmo motor de impressão de cupom (`@media print` preto puro 80mm/58mm via `PrintShiftClosing`) para imprimir uma via para a gaveta do caixa, além de botão para copiar o resumo formatado em texto para o WhatsApp do proprietário.

### 🏷️ 32. Filtro Rápido no Painel de Pedidos (Delivery vs Balcão vs Salão/Mesa)
* **O Conceito**: Abas de filtragem instantânea no topo do painel de pedidos (`Todos`, `🛵 Entrega`, `🛍️ Retirada no Balcão`, `🍽️ Mesa/Consumo Local`).
* **Impacto**: Organização visual no pico noturno, permitindo ao expedidor focar apenas nos motoboys sem misturar com retiradas de clientes no caixa.

### 🛵 33. Despacho Ágil de Entregadores & Remuneração Flexível de Motoboys
* **O Conceito**: Módulo operacional leve no painel para vincular entregadores aos pedidos no momento do despacho, com suporte a múltiplas comandas na mesma saída/viagem.
* **Modelos Flexíveis de Remuneração (Totalmente Opcionais por Motoboy)**:
  1. **Por Comanda / Pedido** (ex: R$ 6,00 por comanda entregue - se levar 3 pedidos na bag, recebe 3 x R$ 6 = R$ 18).
  2. **Por Viagem / Saída** (ex: R$ 10,00 por saída da moto, independente de levar 1, 2 ou 3 pedidos).
  3. **Nenhum / Fixo / Diária** (sem taxa por corrida; usado por lojas com motoboys mensalistas/diaristas fixos ou entregadores próprios, servindo para rastrear quem levou e conferir o dinheiro recebido na rua).
* **Prestação de Contas na Volta da Rua**:
  - O sistema calcula exatamente quanto o motoboy recebeu em dinheiro vivo dos clientes e quanto deve devolver para a gaveta do caixa, descontando (ou somando) o que ele tem a receber de taxa.

### 📊 34. Inteligência de Vendas, Horários de Pico e Histórico de Fechamentos
* **O Conceito**: Transformar a aba de Relatórios em um centro de inteligência comercial com 4 pilares:
  1. **Evolução Cronológica de Vendas (Barras por Dia)**: Exibir o faturamento e vendas dia a dia no período selecionado, sem divisão por categoria, permitindo visualizar os picos semanais (ex: sexta e sábado).
  2. **Gráfico Redondo de Categorias com Preservação Histórica (Snapshot)**: Se uma categoria ou produto for excluído do cardápio futuramente, os pedidos antigos mantêm o nome original da categoria em vez de virar 'Outros', mantendo o relatório histórico 100% fiel e sem bugs.
  3. **Mapa de Horários de Pico (Volume por Hora)**: Exibir distribuição das vendas das 00h às 23h, apontando o horário nobre de pedidos (ex: 19h30 - 21h30) para dimensionamento de equipe.
  4. **Histórico Persistido de Fechamentos de Caixa**: Possibilidade de salvar o fechamento do dia/turno, mantendo um livro-caixa digital acessível a qualquer momento com reemissão de cupom térmico e reenvio no WhatsApp.

### 🌐 35. Domínio Próprio para Restaurantes (Custom Domains & Cloudflare for SaaS)
* **O Conceito**: Permitir que o restaurante use seu próprio domínio ou subdomínio personalizado (ex: `cardapio.pizzariadojoao.com.br` ou `pizzariadojoao.com.br`) apontando para o seu cardápio, mantendo a marca 100% própria (White-label) sem expor a URL padrão do SaaS.
* **Por que é um Diferencial Poderoso (SaaS & Vendas)**:
  - **Autoridade e Confiança**: Restaurantes consolidados adoram estampar `cardapio.minhaloja.com.br` no Instagram, caixas e panfletos.
  - **Upsell Natural (Plano Pro/Premium)**: Recurso ideal para diferenciar o plano básico (R$ 89/mês - link padrão) do plano avançado (R$ 149/mês - com domínio próprio incluso ou taxa de ativação).
  - **Retenção Extrema (Anti-Churn)**: Uma vez impresso o domínio próprio em embalagens e divulgado aos clientes, a taxa de cancelamento do restaurante despenca.
* **Arquitetura Técnica Recomendada (Custo R$ 0,00 e SSL Automático)**:
  1. **Cloudflare for SaaS (Custom Hostnames)**:
     - O Cloudflare oferece gratuitamente até **100 domínios personalizados** por zona (`Cloudflare for SaaS`).
     - Emite e renova certificados SSL (HTTPS Let's Encrypt / Google Trust) de forma 100% automática, sem gerenciar servidores Nginx ou Caddy.
     - Proteção DDoS e CDN global de alta performance.
  2. **Apontamento pelo Restaurante (Simples e Rápido)**:
     - O lojista compra ou já possui o domínio no Registro.br, GoDaddy ou Hostinger.
     - Cria apenas 1 entrada **CNAME** simples:
       - **Tipo**: `CNAME`
       - **Nome**: `cardapio` (ou `@`)
       - **Destino**: `domains.seusaas.com.br` (apontando para o CNAME de fallback configurado no Cloudflare Pages).
  3. **Identificação Dinâmica do Tenant no Frontend (`TenantContext.jsx`)**:
     - No carregamento inicial, o sistema inspeciona `window.location.hostname`.
     - Se o hostname não for o domínio principal (`app.vrumm.com.br` ou `localhost`), consulta o Supabase: `supabase.from('tenants').select('*').eq('custom_domain', hostname)`.
     - Se encontrar o restaurante, carrega seus dados e renderiza o cardápio diretamente na rota raiz (`/` ou `/menu`), sem necessidade de expor o slug na URL.
  4. **Camada de Banco de Dados (`tenants`)**:
     - Campos sugeridos: `custom_domain` (VARCHAR único, ex: `cardapio.vruumburguer.com.br`), `custom_domain_status` (`pending`, `active`, `error`) e `custom_domain_ssl_status`.
* **Fluxo de Ativação no Painel**:
  - Aba em *Configurações > Domínio Próprio* (ou gerenciado via painel *SuperAdmin* pelo Davi como serviço VIP).
  - O lojista insere o domínio desejado, o sistema exibe os dados de CNAME e disponibiliza o botão: *"Verificar Apontamento DNS"*.

### 🚨 36. Central de Pendências & Observabilidade com Sentry no SuperAdmin
* **O Conceito**: Uma tela/aba dedicada no painel SuperAdmin do Davi ("Central de Pendências / Alertas") que monitora a saúde operacional de todos os restaurantes em tempo real.
* **Pontos de Monitoramento Críticos**:
  - **Erros em Pedidos**: Rastrear via Sentry falhas de criação de pedidos no Supabase, estouros de validação de schema ou erros de rede no checkout.
  - **Webhooks & Pagamentos**: Listar pagamentos de clientes (Mercado Pago PIX) ou de assinaturas (Asaas) que falharam ou tiveram webhook rejeitado.
  - **Impressão Térmica Represada**: Lojas com mais de 5 pedidos marcados como `pending` na fila de impressão por mais de 10 minutos (indício de impressora desconectada ou computador desligado).
* **Integração com Sentry**:
  - Capturar exceções silenciosas do frontend e das Edge Functions do Supabase com contexto enriquecido: `tenant_id`, `tenant_slug`, `order_id` e rota do usuário.
  - Visualização direta no SuperAdmin com link para o Issue no Sentry ou status consolidado via Sentry API.

### 📑 37. Módulo Fiscal para Restaurantes (NFC-e / SAT / Cupom Fiscal Eletrônico)
* **O Desafio**: Restaurantes que faturam acima do MEI (Simples Nacional / Lucro Presumido) são obrigados por lei a emitir NFC-e (ou SAT em SP/CE) para cada pedido entregue ou retirado.
* **Arquitetura Recomendada (APIs Fiscais Prontas)**:
  - Não desenvolver motor fiscal do zero (a burocracia tributária brasileira de SEFAZ muda constantemente).
  - Integrar com gateways fiscais especialistas via API:
    - **Focus NFe**, **PlugNotas (TecnoSpeed)** ou **Nuvem Fiscal**.
* **Como Funciona na Prática**:
  - O restaurante faz upload do seu **Certificado Digital A1 (.pfx)** e cadastra seu CSC (Código de Segurança do Contribuinte) em *Configurações > Módulo Fiscal*.
  - Configuração simples de tributação padrão por categoria/produto (NCM, CFOP, CSOSN).
  - **Emissão**: Botão no painel de pedidos: *"Emitir NFC-e"* (ou emissão automática quando o pedido for para status `saiu_para_entrega`/`entregue`).
  - Geração do DANFE simplificado em 80mm e envio automático do XML/PDF para o e-mail ou WhatsApp do cliente final.
* **Monetização**: Pode ser vendido como um **Addon Fiscal** (ex: + R$ 49/mês por loja) cobrindo os custos da API e gerando lucro recorrente extra.

### 🎨 38. Fim do Cardápio Genérico: Motor de Temas & Layouts Visuais
* **O Conceito**: Permitir que cada restaurante tenha uma identidade visual marcante e única, fugindo da sensação de "cardápio pronto/padrão".
* **Modelos de Layout Selecionáveis pelo Lojista**:
  1. **Visual / Fotográfico (Destaque para Imagens)**:
     - Focado em hamburguerias, docerias e sushis.
     - Cards grandes, fotos em alta definição em proporção 16:9, carrossel de adicionais bem visual.
  2. **Fast-Food / Compacto (Foco em Agilidade)**:
     - Estilo iFood / Daki: lista rápida, foto lateral redonda ou quadrada pequena, botão de `+` direto no card.
  3. **Clássico / Cardápio Tradicional**:
     - Estilo pizzaria tradicional: itens divididos em colunas limpas, ótimo para leitura rápida de ingredientes sem poluição visual.
* **Customizações de Marca**:
  - Seleção de fontes tipográficas modernas (Inter, Poppins, Outfit, Montserrat via Google Fonts).
  - Estilo de bordas (redondas/pills vs retas elegantes).
  - Banner principal dinâmico (com suporte a vídeo curto ou carrossel animado).
  - Modo Dark / Light ou cores personalizadas com pré-visualização em tempo real no painel do lojista.

### 🏢 39. Arquitetura para Venda de Projetos Personalizados (Enterprise / Dedicado)
* **O Conceito**: Estratégia técnica e comercial para atender restaurantes de grande porte, franquias ou clientes dispostos a pagar um valor alto (R$ 3.000 a R$ 10.000 de setup) por uma versão exclusiva.
* **Estratégia de Código (Como Manter a Sanidade)**:
  - **Evitar o "Frankenstein de código"**: Não criar forks desorganizados que nunca mais recebem atualizações.
  - **Abordagem White-Label Dedicado (Instância Isolada)**:
    - O core do código continua sendo o mesmo motor React + Supabase.
    - Provisiona-se um projeto Supabase dedicado e um repositório clonado com as customizações de frontend exigidas pelo cliente.
    - Se a customização for apenas visual/fluxo, utiliza-se **Feature Flags** baseadas no `tenant.plan` ou `tenant.features`.
* **Modelo Comercial Enterprise**:
  - **Setup Inicial**: R$ 2.500 a R$ 5.000 (taxa de customização, design exclusivo e integração com domínio próprio).
  - **Mensalidade de Suporte / Infra**: R$ 290 a R$ 490/mês (garante receita recorrente contínua do cliente VIP).

### 🚀 40. Landing Page (LP) de Alta Conversão do SaaS
* **O Objetivo**: Página comercial moderna voltada a transformar donos de restaurantes que sofrem com as taxas do iFood em assinantes do seu software.
* **Estrutura Recomendada da LP**:
  1. **Dobra Principal (Hero)**:
     - Título direto e doloroso: *"Chega de deixar 27% do seu faturamento para o iFood. Tenha seu próprio cardápio digital sem taxas por pedido."*
     - Botão CTA pulsante: *"Quero Testar 7 Dias Grátis"* / *"Falar com Consultor no WhatsApp"*.
     - Mockup 3D interativo do cardápio no smartphone e painel de pedidos no computador.
  2. **Calculadora Interativa de Economia**:
     - O lojista move uma barra deslizante com quanto fatura no delivery (ex: R$ 20.000/mês).
     - A calculadora mostra: *"Você deixa cerca de R$ 5.400/mês no iFood. Com o nosso sistema você economiza R$ 60.000+ por ano!"*
  3. **Vitrine dos Recursos-Chave**:
     - Impressão térmica automática, KDS de cozinha, PIX dinâmico com confirmação na hora, controle de motoboys e fechamento de caixa em 1 clique.
  4. **Tabela de Planos Transparente**:
     - Plano Básico (R$ 89) vs Plano Pro com Domínio Próprio (R$ 149).
  5. **FAQ & Prova Social**:
     - Dúvidas frequentes de lojistas (precisa de computador potente? funciona no celular? tem fidelidade?).

### 🖥️ 41. Aplicativo Desktop (.exe) para o Painel da Loja (Electron / Tauri)
* **A Dor do Lojista**: O dono do restaurante ou operador do caixa abre o navegador, fecha a aba sem querer, perde a conexão ou o som para de tocar porque a aba foi suspensa pelo Chrome em segundo plano.
* **A Solução Desktop (.exe)**:
  - Empacotar o painel administrativo e a tela de Pedidos/KDS em um aplicativo nativo para Windows usando **Tauri** (ultraleve, consome menos de 40MB de RAM) ou **Electron**.
* **Superpoderes do App Desktop**:
  - **Inicialização com o Windows**: Liga o computador da loja e o painel já abre automaticamente na tela cheia.
  - **Impressão Direta e Silenciosa (Silent Print)**: O Windows imprime o cupom na impressora térmica sem abrir a caixa de diálogo do navegador (`window.print()`).
  - **Ícone na Bandeja (System Tray)**: Fica rodando no cantinho perto do relógio do Windows; se chegar pedido novo, pisca o ícone e toca o alarme mesmo se a janela estiver minimizada.

### 🖼️ 42. Armazenamento de Fotos e Banners no Cloudflare (R2 / Cloudflare Images)
* **A Dor Atual**: O Supabase Storage gratuito tem limites de cota e pode gerar cobrança extra quando dezenas de lojas começarem a subir fotos pesadas de hambúrgueres e pizzas.
* **A Solução Cloudflare R2**:
  - **Zero Custo de Egress**: O Cloudflare R2 não cobra taxa de tráfego de dados para download de imagens (ao contrário de AWS S3 e Supabase).
  - **Custo Quase Zero**: Os primeiros 10GB de arquivos e 10 milhões de requisições por mês são 100% gratuitos.
  - **Cloudflare Images / Resizing**: Redimensiona e comprime automaticamente as fotos dos lanches em formato WebP moderno, fazendo o cardápio carregar instantaneamente no 4G dos clientes.

### ☁️ 43. Deploy e Hospedagem Completa no Cloudflare Pages
* **Migração de Hospedagem**:
  - Configurar pipeline de deploy contínuo (CI/CD) conectando o repositório GitHub ao **Cloudflare Pages**.
* **Benefícios Práticos para o SaaS**:
  - Tráfego e acessos 100% ilimitados e gratuitos para uso comercial (sem surpresas no cartão).
  - Deploy em rede Anycast global com latência mínima no Brasil (São Paulo, Rio de Janeiro, Fortaleza).
  - Integração perfeita e transparente com o recurso de **Custom Hostnames (Cloudflare for SaaS)** para os domínios próprios das lojas.

### 🏷️ 44. Naming & Branding do SaaS (Identidade Visual da Empresa)
* **O Objetivo**: Criar uma marca proprietária marcante, comercial, curta e profissional para a sua empresa de tecnologia para delivery.
* **Critérios para um Grande Nome de SaaS**:
  - Fácil de pronunciar e soletrar no telefone/WhatsApp.
  - Disponibilidade de domínio `.com.br` e arroba no Instagram (`@seunome`).
  - Associação com agilidade, pedidos, comida ou atendimento rápido.
* **Linhas de Brainstorm de Nomes**:
  - *Linha Ágil / Velocidade*: **Vrumm** (já adotado), **Velô Delivery**, **ProntoPed**, **FastMesa**.
  - *Linha Gastronomia / Cardápio*: **Cardapiou**, **MenuAki**, **ChefHub**, **GulaDigital**.
  - *Linha Conexão / Direto*: **ZapMenu**, **DirectFood**, **ComandaJá**.
* **Kit de Identidade Visual**:
  - Logo horizontal (para cabeçalhos de tela e faturas) e ícone/isotipo quadrado (para favicon, app de celular e WhatsApp).
  - Paleta com cor de ação de alta energia (Laranja Elétrico, Vermelho Intenso ou Roxo Tecnológico).

### 💰 45. Módulo Financeiro do SaaS no Painel SuperAdmin
* **O Conceito**: Transformar o painel SuperAdmin do Davi em uma verdadeira torre de gestão financeira e saúde do negócio (Health SaaS Dashboard).
* **Métricas Executivas em Tempo Real**:
  - **MRR (Monthly Recurring Revenue)**: Soma exata do valor de todas as mensalidades ativas do mês.
  - **Taxa de Inadimplência**: Lista de lojas com faturas vencidas no Asaas há mais de 3, 5 ou 10 dias.
  - **Taxa de Churn (Cancelamentos)**: Quantidade de restaurantes que deixaram o sistema no período.
  - **Volume Transacionado pelas Lojas (GMV)**: Total em R$ de lanches vendidos pelos clientes na plataforma (excelente métrica para marketing: *"Nossos clientes já venderam mais de R$ 1 milhão pelo sistema"*).
### 🎨 46. Arquitetura Multi-Template para Cardápios VIP Personalizados (Modo A)
* **O Desafio**:
  - Como vender cardápios com designs 100% exclusivos sob medida para clientes de ticket alto (hamburguerias temáticas, sushibars de luxo, restaurantes gourmet) sem precisar clonar repositórios, manter múltiplos servidores ou duplicar regras de banco e checkout.
* **A Solução Arquitetural ("Modo A - Single Repo Multi-Template Engine")**:
  - **Coluna no Banco de Dados**: `tenants.custom_template` armazena a chave do layout customizado da loja.
  - **Registro Central Desacoplado (`src/custom-menus/registry.js`)**: Lista todos os front-ends VIP compilados e indexados no sistema.
  - **Vendas Imediatas sem Atrito**: No dia 1 da assinatura, o cliente usa o cardápio padrão da plataforma (`Menu.jsx`) e já começa a vender e faturar.
  - **Ativação em 1-Clique no SuperAdmin**: Quando o front-end sob medida fica pronto e registrado, o Davi abre o SuperAdmin, edita a empresa e seleciona o template no dropdown. Instantaneamente o cardápio público passa a renderizar o novo design VIP!
  - **Fallback Zero-Crash**: Se um identificador de template for inválido, inexistente ou estiver em manutenção, o sistema renderiza o cardápio padrão oficial sem interromper nenhuma venda.
* **Estratégia Comercial & Precificação VIP**:
  - **Taxa de Criação do Design Exclusivo (Setup)**: **R$ 500 a R$ 1.500** de entrada para desenhar e programar a identidade visual do cliente.
  - **Mensalidade VIP**: **R$ 249 a R$ 299/mês** no Asaas (margem altíssima por loja).

### 🏷️ 47. Plano de Entrada: Cardápio Digital Vitrine / QR Code na Mesa (Sem Delivery)
* **O Conceito da Isca Digital**:
  - Existem muitos estabelecimentos que **não fazem delivery** (ex: bares, espetinhos, cafeterias, buffets, restaurantes por quilo, açougues, padarias) ou que já têm garçons e só precisam de um **cardápio em QR Code nas mesas** para não gastar dinheiro reimprimindo folhas de papel a cada troca de preço.
* **Preço Estratégico**:
  - **R$ 39,00 a R$ 49,00 / mês** (Plano "Vitrine / QR Code").
  - Barreira de entrada praticamente zero: qualquer comerciante aceita pagar esse valor sem nem pestanejar.
* **Vantagens Brutais para o Davi (SaaS)**:
  1. **Zero Suporte aos Fins de Semana**: O cliente não opera delivery, não tem impressora térmica conectada nem motoboys rodando. Custo operacional e de atendimento = **ZERO**.
  2. **Isca Perfeita de Upsell**: Quando a loja cresce ou decide abrir entregas no WhatsApp, você faz o upgrade para o plano Pro de R$ 149/mês em 1 clique!
* **Matriz de Funcionalidades & As 2 Modalidades de Mesa**:
  * **Opção 1: Modo Apenas Visual / Informativo (Sem Carrinho)**:
    - O cliente lê o QR Code da mesa, visualiza as fotos, ingredientes e preços no celular.
    - Chama o garçom e pede verbalmente.
    - No painel da loja: tela de Pedidos e som de campainha ficam ocultos para simplificar a vida do lojista.
  * **Opção 2: Modo Autoatendimento na Mesa (Com Pedidos & Impressão no Caixa)**:
    - O cliente senta na Mesa 4, lê o QR Code `?mesa=4` gerado no sistema.
    - O cardápio reconhece automaticamente a Mesa 4 e libera o carrinho.
    - O cliente monta os lanches e clica em **"Enviar Pedido"**.
    - **Sem endereço, sem CEP, sem taxa de frete e sem motoboy**.
    - O pedido cai com alarme sonoro na tela de **Pedidos** do caixa e imprime na impressora térmica: `PARA MESA (Mesa 4)`.
    - A cozinha já começa a preparar sem o garçom precisar ir na mesa anotar!
  * **O que CONTINUA BLOQUEADO nas duas opções (Zero complexidade de Delivery)**:
    - 🚫 **Sem Módulo de Entregadores**: Sem tela de motoboys, sem despacho de saídas.
    - 🚫 **Sem Frete / Bairros / CEP**: Salão físico não tem taxa de entrega.
    - 🚫 **Sem Cadastro de Clientes de Rua**: Foco 100% nas mesas do restaurante.
* **Flexibilidade Total (Escolha do Lojista em Configurações)**:
  - O lojista pode alternar com um switch em Configurações:
    - `[ ] Permitir que clientes enviem pedidos diretamente da mesa pelo QR Code`
    - Se ativado: ativa o carrinho de mesa e a tela de Pedidos com impressão.
    - Se desativado: vira cardápio 100% visual informativo.

### 🏷️ 45. Branding & Naming Oficial do SaaS: PedeMuleke
* **O Nome Escolhido**: **PedeMuleke** (trocadilho carismático, popular e memorável com *"Pede Muleke"* / *"Pé de moleque"*).
* **Posicionamento**:
  - Extremamente sonoro, divertido, direto ao ponto e que gruda na cabeça do consumidor e do lojista.
  - Substitui o antigo codinome técnico `Delivery 1.0` por uma marca comercial autêntica, descontraída e pronta para tração, marketing e vendas.
  - Slogan / Tagline sugerida: *"Bateu a fome? PedeMuleke!"* ou *"O delivery sem taxa abusiva que seu restaurante merece."*

### 📲 48. Autenticação Oficial por WhatsApp (OTP) & Separação Rígida de Guest vs Cliente Cadastrado
* **O Problema Atual**: 
  - Ao comprar sem login, o sistema executa um "auto-cadastro" invisível (`customers` e `user_addresses`), fazendo auto-login na sessão e buscando dados em pedidos anteriores apenas digitando o número de telefone no checkout.
  - Além disso, qualquer pessoa (mesmo visitante não identificado) consegue aplicar cupons de desconto e puxar endereços antigos.
* **A Nova Diretriz de Negócio**:
  1. **Compra como Visitante (Guest Checkout)**: Permitida para não perder conversão rápida, mas é estritamente avulsa. Não cria conta de cliente, não salva endereço para preenchimento futuro e não faz login na sessão.
  2. **Benefícios Exclusivos de Quem se Cadastrar**: 
     - **Endereços Salvos**: Salvar e reutilizar endereços em 1 clique é exclusivo para quem tem cadastro ativo.
     - **Cupons de Desconto**: Exclusivo para clientes que criaram conta formal e estão logados (mesmo que o cliente já tenha pedido antes como visitante).
  3. **Cadastro e Login via WhatsApp Oficial (Meta Cloud API)**:
     - Disparo de código de 6 dígitos (OTP) via WhatsApp Oficial para verificação real do número.
     - Sem senhas difíceis de lembrar: autenticação rápida e segura por WhatsApp.

### 🖨️ 49. Arquitetura do Micro-Spooler Desktop .exe (Impressão Automática Silenciosa Padrão iFood / Anota AI)
* **O Desafio da Impressão Térmica em Navegadores Web**:
  - No navegador puro (Chrome/Firefox/Edge), qualquer comando de impressão (`window.print()`) obriga o usuário a interagir com o diálogo do sistema operacional (popup) e clicar em "Imprimir" ou "Enter".
  - Em cozinhas de alta demanda com 50 a 200 pedidos/dia, operadores de caixa não podem perder 4 segundos por pedido confirmando popups.
* **A Solução Arquitetural Padrão Indústria**:
  - Em vez de transformar todo o SaaS em um aplicativo Electron de 400MB que requer atualizações complexas na máquina de cada restaurante, criamos um **Micro-Spooler Local Autônomo** (`pedemuleke-spooler.exe`).
  - O executável roda silenciosamente no Windows do caixa como um serviço local ouvindo em `http://127.0.0.1:9100`.
  - O painel web do PedeMuleke (hospedado na Cloudflare) faz um `POST /print` passando os dados do pedido em JSON.
  - O spooler compõe a comanda térmica com alinhamento milimétrico para 80mm ou 58mm (`ticketFormatter.js`) e dispara direto para o driver da impressora térmica via PowerShell nativo (`Get-Content | Out-Printer`), executando a impressão em < 0.2 segundos sem abrir janelas.
* **Compatibilidade Total de Conexão (Cabo USB, Rede Wi-Fi/Ethernet e Bluetooth)**:
  - O Spooler comunica-se diretamente com o subsistema de impressão do Windows (`winspool.drv`).
  - **Cabo USB**: Conexão padrão de balcão e caixa.
  - **Rede Local (Ethernet / Wi-Fi via TCP/IP)**: A impressora térmica fica longe (ex: dentro da cozinha ou na área do bar) com um cabo de rede ou Wi-Fi. O Windows a enxerga por IP (ex: `192.168.1.150` na porta 9100) como uma impressora comum. O Spooler a detecta e imprime normalmente!
  - **Rede Compartilhada do Windows (`\\PC-CAIXA\Impressora`)**: Permite que múltiplos terminais imprimam na mesma impressora compartilhada.
  - **Bluetooth**: Suporta mini impressoras térmicas portáteis pareadas no Windows.
* **Visibilidade e Telemetria para o Lojista (Como saber se está ativo)**:
  - **Pílula de Status Global na Navbar**: Em 100% das telas administrativas (ao lado do status 'Loja Aberta'), há um indicador em tempo real:
    - `🟢 Impressora Pronta` (pulso verde vivo com nome da impressora conectada).
    - `⚪ Impressora Offline` (modo navegador ativo com link direto para download do `.exe`).
  - **Notificação Instantânea**: Ao iniciar o executável, o sistema web solta na hora um toast verde avisando a conexão. Se for fechado, avisa que voltou ao modo navegador.
  - **Botão "Testar Impressão"**: Permite emitir um ticket teste de 1-segundo a qualquer instante para conferir a bobina física.
  - **Download 1-Clique no Painel**: Botão direto para baixar o arquivo portátil `pedemuleke-spooler.zip` com instruções simplificadas em 3 passos.
* **Tolerância a Falhas e Modo Adaptativo**:
  - Se o `.exe` estiver fechado ou se o restaurante estiver acessando por tablet/celular/iPad, o hook `useFifoPrintQueue.js` detecta a ausência do spooler e faz fallback automático e transparente para a impressão padrão do navegador, sem travar o sistema.
* **Tecnologia de Distribuição**:
  - Compilado via **Node.js SEA (Single Executable Application)** nativo do Node 22 com `esbuild` e `postject` gerando um binário Windows `.exe` único e portátil (zero dependência de Node.js instalado no computador do cliente).

### 📱 50. App do Garçom (Comanda Digital Mobile / PWA)
* **Objetivo**: Atendimento ágil na ponta da mesa sem blocos de papel.
* **Principais Funcionalidades**:
  - Interface vertical ultra rápida (PWA instalável no celular do garçom).
  - Mapa de mesas com status de ocupação (livre, com clientes, aguardando conta).
  - Lançamento de pedidos, adicionais e observações da cozinha direto na mesa.
  - Disparo instantâneo: ao salvar, já imprime na cozinha/bar e reflete no KDS.
  - Solicitação de pré-conta e fechamento de mesa com 1 clique.

### 🛵 51. App do Entregador (Logística & Roteirização Mobile / PWA)
* **Objetivo**: Organização de rota e acerto financeiro do motoboy.
* **Principais Funcionalidades**:
  - Login rápido por código ou link de WhatsApp.
  - Lista de pedidos despachados para a bag dele com dados de endereço.
  - Botão de rota: abre direto no **Google Maps** ou **Waze** com o destino já preenchido.
  - Botão de confirmação de entrega em campo ("Entregue ao Cliente").
  - Extrato do turno: resumo ao vivo com total de corridas, taxas ganhas e valor em dinheiro a repassar ao caixa no final da noite.

### 🍇 52. Integração com Aiqfome (API V2 & Ecossistema Magalu Delivery Oficial - Em Standby)
> ⏸️ **Decisão Estratégica do Davi (Outubro/2026)**: Funcionalidade congelada temporariamente. O cadastro e publicação de aplicação de integração no ecossistema do ID Magalu exige CNPJ empresarial ativo. Como o foco atual do PedeMuleke é validação comercial imediata com custo zero e sem burocracias fiscais, a integração fica catalogada e pronta para ser implementada assim que o CNPJ/MEI for formalizado.

* **Por que é uma mina de ouro comparado ao iFood**:
  - **Líder no Interior**: O aiqfome domina amplamente cidades de 20 mil a 300 mil habitantes no Brasil (onde o iFood é fraco ou ausente).
  - **Portal Aberto e Acessível**: Enquanto o iFood impõe contratos corporativos complexos para homologação, o aiqfome disponibiliza o portal oficial para desenvolvedores em `developer.aiqfome.com` unificado com o Magalu Delivery.
  - **Novo Padrão Oficial 2026**: A API V1 foi descontinuada e a **API V2 com ID Magalu** tornou-se o padrão único e definitivo para cardápios e pedidos.
* **A Grande Mudança Técnica: Autorização por Loja (Store-Level Auth)**:
  - No modelo antigo (V1), um único token do usuário geria todas as lojas.
  - No novo modelo (**V2 + ID Magalu**), a autorização é estritamente **por loja**. Cada loja possui seu próprio par de `ACCESS_TOKEN` e `REFRESH_TOKEN` individual, garantindo total isolamento multi-tenant.
* **Passo a Passo da Arquitetura & Implementação Técnica**:
  1. **Credenciamento da Plataforma (Você / Davi)**:
     - Cadastro no portal `developer.aiqfome.com` criando uma aplicação do tipo *Aplicativo de Integração*.
     - Configuração dos escopos (`aqf:order:read`, `aqf:order:create`, `aqf:store:read`, `aqf:menu:read`).
     - Obtenção e guarda segura do `CLIENT_ID` e `CLIENT_SECRET` (guardados em variáveis de ambiente das Edge Functions do Supabase).
     - Cadastro da `REDIRECT_URI` (ex: `https://pedemuleke.com.br/api/integrations/aiqfome/callback` ou Edge Function `functions/v1/aiqfome-callback`).
  2. **Vínculo Pré-requisito do Lojista (Painel do Geraldo Seller)**:
     - O dono do restaurante acessa o painel administrativo do aiqfome (**Geraldo**) no menu *Integrações*.
     - Seleciona sua loja e clica em vincular ao **ID Magalu** (usando obrigatoriamente o mesmo e-mail cadastrado no Geraldo).
  3. **Conexão no Painel PedeMuleke (OAuth 2.0 com `state`)**:
     - No painel da loja (*Configurações > Integrações > Aiqfome*), o lojista clica em: **"Conectar Loja Aiqfome"**.
     - O PedeMuleke redireciona para:
       `https://id.magalu.com/login?client_id={CLIENT_ID}&response_type=code&redirect_uri={REDIRECT_URI}&scope=aqf:order:read%20aqf:order:create%20aqf:store:read&state={tenant_id}&choose_tenants=true`
     - **O Segredo do `state`**: O PedeMuleke envia o identificador interno da loja (`tenant_id`) no parâmetro `state` para saber exatamente a qual restaurante vincular os tokens quando o callback retornar.
  4. **Troca do CODE por Tokens & Persistência Segura**:
     - O Magalu redireciona para o callback com `?code={CODE}&state={tenant_id}`.
     - A Edge Function do Supabase dispara um `POST https://id.magalu.com/oauth/token` com `grant_type=authorization_code`, recebendo `access_token`, `refresh_token` e `expires_in` (7200s / 2 horas).
     - Consulta `GET https://plataforma.aiqfome.io/api/v2/store` para obter o `store_id` oficial da loja no aiqfome.
     - Grava os dados na tabela `tenant_integrations` vinculada ao restaurante: `store_id`, `access_token`, `refresh_token`, `expires_at`.
     - Job ou trigger automático roda a cada 90 minutos para renovar o token usando `grant_type=refresh_token`, mantendo a conexão sempre ativa e sem intervenção do lojista.
  5. **Captura & Recepção de Pedidos no KDS**:
     - Worker ou polling leve a cada 30-40 segundos consulta:  
       `GET https://plataforma.aiqfome.io/api/v2/orders?filter[store_ids]={store_id}` (retorna pedidos com `is_read: false`).
     - Ao detectar novos pedidos:
       - O pedido é gravado na tabela `orders` do PedeMuleke com badge `[AIQFOME]`, detalhes de entrega ou retirada, cliente e adicionais.
       - Toca instantaneamente o alarme sonoro contínuo no KDS e na tela de Pedidos.
       - Entra direto na fila FIFO do `pedemuleke-spooler.exe` para impressão térmica automática de 80mm/58mm.
       - A Edge Function marca o pedido como lido no aiqfome (`is_read: true`) e permite avançar status diretamente do painel do PedeMuleke.

### 📅 53. Módulo de Reservas & Fila de Espera Digital (Salão, Aniversários & Eventos)
* **Como os grandes sistemas tratam Reservas**:
  - **SaaS de Delivery Puro (Anota AI, OlaClick)**: 95% não têm módulo de reserva. Eles focam em giro rápido de motoboy e pedidos online de consumo imediato.
  - **SaaS de Salão & Gestão Completa (Consumer, Saipos, GrandChef, Totvs Chef)**: Possuem agenda de reservas integrada ao mapa de mesas.
  - **Plataformas Especializadas (Get In, Tagme, OpenTable)**: Focam estritamente em fila de espera digital no celular e reservas antecipadas (muito comum em restaurantes chiques, churrascarias e bares badalados).
* **Como funciona na prática quando o SaaS tem**:
  1. **Agenda no Painel (`/tables`)**: O gerente visualiza o calendário de datas e turnos (Almoço / Jantar).
  2. **Cadastro da Reserva**: Data, horário, quantidade de pessoas, nome e WhatsApp do cliente, e mesa pré-designada (ex: Mesa 08 para aniversário).
  3. **Sinal / Caução Anti-No-Show (Opcional)**: Cobrança de valor simbólico via Pix (ex: R$ 50) que se transforma em crédito consumível na comanda para evitar que o cliente reserve e não apareça.
  4. **Tarja Visual no Mapa de Mesas**: No horário próximo à reserva (ex: 30 minutos antes), a mesa ganha status roxo/especial: `🟣 Reservada para Davi às 20h`.
  5. **Link Público / Bio do Instagram (`/:slug/reservas`)**: O cliente escolhe a data, horário e quantidade de pessoas sem precisar ficar trocando 20 mensagens no WhatsApp do restaurante.
  6. **Fila de Espera Digital (Hostess)**: Para salões lotados na sexta/sábado, o atendente cadastra o cliente na porta pelo celular e ele recebe um SMS ou WhatsApp quando a mesa dele liberar ("Sua mesa está pronta!"), liberando o cliente para aguardar no carro ou passear na calçada.

### 🪑 54. Gestão do Salão: Pagamentos Flexíveis, Zero Atrito de Lotação & Giro de Mesa (2.C)
* **Visão Prática do Davi**:
  1. **Divisão Engessada Descartada (Opção 1.2)**: A divisão matemática fixa por cabeça ("dividir por 3", "dividir por 4") não reflete a realidade das mesas. Na prática, a Pessoa 1 paga apenas o que consumiu, enquanto a Pessoa 2 pode pagar o dela e o de mais 2 pessoas (ex: filhos ou cônjuge).
  2. **Zero Atrito na Lotação**: Ninguém quer ser obrigado a contar ou digitar pessoas toda vez que um cliente senta na mesa. Na correria do restaurante, qualquer tela obrigatória de "quantas pessoas?" atrapalha a agilidade do atendimento. O preenchimento deve ser 100% opcional (com valor padrão automático) ou inferido naturalmente pelos pedidos enviados via QR Code.
* **Solução para Pagamentos Flexíveis (Liquidação Parcial de Comanda)**:
  - Em vez de forçar divisões matemáticas, o sistema suporta **Abatimento Parcial**:
    - A Pessoa 1 vai ao caixa ou paga na maquininha móvel: *"Vou pagar R$ 54,00 do meu consumo no Pix"*.
    - O caixa dá baixa em R$ 54,00. A comanda registra o pagamento parcial e o saldo restante da mesa cai de R$ 150 para R$ 96.
    - A mesa permanece ocupada até que o saldo restante seja quitado pelas outras pessoas.
* **Foco no Giro de Mesas & Tempo de Permanência (Ideia 2.C - Aprovada para Desenho)**:
  - **Objetivo**: Ajudar o dono do restaurante a maximizar o faturamento e a rotatividade das mesas nas noites de pico (sexta/sábado com fila).
  - **Indicadores Visuais Discretos no Card da Mesa**:
    1. **Tempo Total da Mesa (`⏱️ 1h 20m`)**: Mostra há quanto tempo a mesa foi aberta.
    2. **Tempo do Último Pedido (`🍽️ Último pedido há 42m`)**: Revela quando a mesa parou de pedir.
    3. **Faixas de Alerta por Cores**:
       - 🟢 **Em Consumo Ativo** (< 25 min do último pedido): Mesa jantando normalmente.
       - 🟡 **Potencial de Sobremesa / Saideira** (25 a 45 min sem pedidos): Momento perfeito para o garçom passar oferecendo café, sobremesa ou nova bebida.
       - 🔴 **Mesa Ociosa / Pronta para Fechar** (> 50 min sem consumo): Mesa terminada; oportunidade para levar a pré-conta e liberar o espaço para clientes que aguardam na porta.

### 💵 55. Frente de Caixa Completo: Como Funciona Sangria, Suprimento e Abertura de Gaveta
* **O que é e Por que Existe**:
  - Em qualquer restaurante, bar ou lanchonete, a gaveta de dinheiro físico precisa bater centavo por centavo com o relatório no fim da noite.
  - Hoje o sistema possui o **Fechamento de Caixa do Turno** (que agrupa todos os pedidos finalizados em dinheiro, cartão e Pix, calcula faturamento e taxa de motoboy). No entanto, um Frente de Caixa comercial completo (PDV Financeiro) opera com o ciclo contínuo da gaveta física:
* **As 4 Etapas do Caixa Diário**:
  1. **Abertura de Caixa (Fundo de Troco / Suprimento Inicial)**:
     - Antes de abrir a loja, o dono/gerente coloca um valor em moedas e notas miúdas na gaveta (ex: R$ 150,00 ou R$ 200,00).
     - O operador registra: `Abertura de Caixa: R$ 150,00`.
  2. **Suprimento (Entrada de Dinheiro Avulsa)**:
     - Se o troco acabar no meio da noite e o gerente trouxer mais R$ 50,00 em moedas, isso é um **Suprimento** (entrada de dinheiro que não é proveniente de venda de lanche).
     - Registro: `Suprimento: R$ 50,00 | Motivo: Troco adicional`.
  3. **Sangria (Retirada de Segurança / Despesa de Emergência)**:
     - Por segurança contra assaltos, nunca se deixa acumular R$ 2.000,00 em notas na gaveta. Periodicamente, o gerente retira o excesso e guarda no cofre: isso é uma **Sangria**.
     - Também é usada para despesas miúdas da loja tiradas da gaveta: *"Tirou R$ 35,00 para pagar o saco de gelo ou o botijão de emergência"*.
     - Registro: `Sangria: R$ 500,00 | Destino: Cofre da Gerência` com impressão de comprovante na bobina térmica assinado pelo operador.
  4. **Fechamento Cego & Quebra de Caixa**:
     - No final do turno, o operador não deve ver na tela quanto dinheiro o sistema acha que tem. Ele apenas conta as notas e moedas físicas e digita: *"Contei R$ 680,00"*.
     - O sistema faz a fórmula matemática:
       $$\text{Dinheiro Esperado} = \text{Fundo Inicial} + \text{Vendas em Dinheiro} + \text{Suprimentos} - \text{Sangrias} - \text{Adiantamentos}$$
     - Se o esperado for R$ 700,00 e o operador digitou R$ 680,00, o sistema acusa **Quebra de Caixa: -R$ 20,00** (falta de caixa a ser apurada).

### 📑 56. Emissão Fiscal Eletrônica (NFC-e / NF-e) & Tributação Inteligente com IA
* **Como Funciona na Realidade Brasileira**:
  - Para emitir Nota Fiscal de Consumidor Eletrônica (NFC-e modelo 65) em restaurantes, o software não fala diretamente com a SEFAZ do zero; é necessário um intermediador fiscal (API Gateway) ou biblioteca homologada (ex: **Focus NFe**, **PlugNotas/TecnoSpeed** ou **Nuvem Fiscal**).
  - **Requisitos Obrigatórios do Restaurante**:
    1. **Certificado Digital A1 (.pfx)** do restaurante (arquivo criptografado com senha).
    2. **Inscrição Estadual ativa** e credenciamento na SEFAZ do respectivo estado.
    3. **Código CSC (Código de Segurança do Contribuinte) e Token CSC** fornecidos pelo portal da SEFAZ para gerar o QR Code impresso no cupom.
    4. **Classificação Fiscal dos Produtos (NCM, CFOP e CSOSN)**: Cada item precisa do seu código contábil (ex: NCM de hambúrguer `1602.50.00`, refrigerante `2202.10.00`, pizza `1905.90.90`).
  - **Diferencial com IA (Tributação Rápida)**:
    - O lojista não entende nada de contabilidade. Ao cadastrar um produto (ex: "X-Bacon Especial"), a IA analisa a descrição e sugere automaticamente: `NCM 1602.50.00, CFOP 5102, Tributação Simples Nacional`. O lojista só clica em "Confirmar" com 1 toque.

### 🤖 57. Robô com IA para Atendimento no WhatsApp (Transcrição de Áudios & Pedidos)
* **Contexto**: No Brasil, mais de 40% dos clientes de delivery insistem em mandar áudios de 1 a 2 minutos no WhatsApp ou fazer pedidos em texto corrido ("me manda um burguer sem salada e uma coca zero no pix").
* **Arquitetura da Solução**:
  1. **Webhook de Entrada (WhatsApp Cloud API ou Gateway)**: Recebe a mensagem de texto ou arquivo de áudio (.ogg).
  2. **Transcrição de Voz com OpenAI Whisper**: Áudios do cliente são transcritos para texto em menos de 1 segundo.
  3. **LLM Parser com Contexto do Cardápio**: A IA (Gemini ou GPT-4o-mini) recebe o texto do cliente + a lista de produtos da loja em JSON.
  4. **Montagem e Confirmação**: A IA responde no WhatsApp com o resumo pronto: *"Entendido! 1x X-Burger (sem salada) + 1x Coca-Cola Zero Lata. Total com entrega: R$ 38,00. Qual o endereço e forma de pagamento?"*.
  5. **Injeção Direta no KDS**: Ao confirmar, a API gera o pedido direto na tabela `orders` do restaurante, toca a campainha e imprime a comanda na cozinha sem intervenção humana.

### 🛒 58. Recuperador de Carrinho Abandonado, Cashback & Pixel de Anúncios
* **1. Recuperador de Vendas (WhatsApp)**:
  - Se o cliente adiciona itens ao carrinho, preenche seu telefone e fecha a aba sem pagar/enviar, o sistema agenda um lembrete automático.
  - Após 15 ou 20 minutos, o robô dispara uma mensagem amigável: *"Oi Davi, vimos que seu lanche ficou te esperando na sacola! Quer fechar agora? Use o cupom VOLTEI10 para ganhar 10% de desconto: [link_direto_para_o_carrinho]"*.
* **2. Sistema de Cashback**:
  - Em vez de dar desconto na hora, o restaurante acumula 5% ou 10% do valor da compra em saldo virtual do cliente vinculado ao seu WhatsApp.
  - No próximo pedido, o checkout exibe: *"Você tem R$ 6,50 de saldo de cashback! Deseja abater no total?"*. Gera retenção e fidelidade brutal.
* **3. Pixel de Anúncios (Meta / Google / TikTok)**:
  - Todo restaurante que investe em anúncios no Instagram (tráfego pago) precisa metrificar quanto dinheiro cada anúncio gerou (ROAS).
  - Adicionando o Meta Pixel e Google Tag no cabeçalho do cardápio, a loja dispara eventos automáticos de e-commerce: `PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout` e `Purchase` com o `value: R$ total`.

### 💵 59. Gestão de Caixa Básico Profissional (Regras Fundamentais & Arquitetura)
* **Objetivo**: Fornecer aos restaurantes controle financeiro da gaveta física de dinheiro e do turno de trabalho com padrão profissional, confiabilidade e auditoria, sem transformar o sistema em um ERP complexo.
* **As 9 Regras de Ouro do Caixa**:
  1. **Faturamento não é saldo da gaveta**: O faturamento mede o valor total das vendas concluídas (produtos vendidos). O saldo da gaveta mede o dinheiro físico real disponível nas notas e moedas.
  2. **Sangria não é despesa**: A sangria transfere dinheiro da gaveta física para o cofre ou banco por segurança. Não altera receita nem lucro.
  3. **Suprimento não é receita de venda**: Injeção de moedas ou troco avulso pelo gerente apenas aumenta o saldo físico para troco; não entra no faturamento.
  4. **Fundo de troco inicial não é faturamento**: O valor colocado na gaveta ao abrir o turno é apenas patrimônio de giro para troco.
  5. **Reembolso/Estorno não é apenas cancelamento**: Cancelar um pedido não significa que o dinheiro foi devolvido. Devoluções em dinheiro vivo reduzem a gaveta física; reembolsos eletrônicos (Pix/cartão) não alteram a gaveta.
  6. **Pix e cartão não são dinheiro físico**: Entram na receita da loja, mas nunca no saldo da gaveta de notas.
  7. **Dinheiro com entregador não está na gaveta**: O dinheiro recebido pelo motoboy no delivery permanece em posse do entregador até o momento do acerto físico no balcão.
  8. **Uma movimentação nunca pode ser contabilizada duas vezes**: Trocos, pedidos pagos e sangrias possuem identificadores únicos com travas contra repetição.
  9. **Fechamento não é simplesmente um relatório diário**: É o encerramento formal de um turno de trabalho com conferência cega, apuração de quebra/sobra e congelamento imutável.
* **Estrutura da Página `CashManagement.jsx` (3 Abas)**:
  - **Aba 1 (Caixa Atual)**: Telemetria ao vivo da gaveta (Saldo Esperado = Fundo Inicial + Vendas Balcão + Suprimentos - Sangrias - Saídas de Despesas). Ações rápidas de Abertura, Sangria, Suprimento e Registrar Saída. Tabela com extrato das movimentações do turno.
  - **Aba 2 (Fechamento de Caixa)**: Faturamento bruto/líquido, pedidos por canal, extrato de motoboys, impressão térmica (80mm/58mm), WhatsApp e **Conferência Obrigatória de Gaveta (Contagem Cega & Quebra de Caixa)** com cálculo automático de diferença (Correto / Sobra / Falta) e confirmação irreversível.
  - **Aba 3 (Histórico e Auditoria)**: Livro-caixa com todos os turnos anteriores encerrados, valores esperados vs contados, justificativas de quebra e reimpressão de comprovantes.
### 🧪 60. Arquitetura de Homologação (Staging) & Esteira Segura de Deploy (Cloudflare + Git + Supabase)
> 🚨 **Prioridade de Execução Imediata (Próxima Sessão / Urgente)**: Configurar a esteira profissional para nunca subir código direto na produção (`main`). Qualquer nova funcionalidade passa antes por Homologação (`staging`), é testada no celular/PC e só depois promovida para Produção com 1 comando.

* **O Problema Resolvido**:
  - Subir código direto na branch `main` é arriscado quando há restaurantes operando ao vivo: um bug de sintaxe ou erro de componente pode derrubar o cardápio público ou a tela de pedidos no meio da noite.
  - A separação em dois ambientes isola o desenvolvimento da vida real.

* **Os 3 Pilares da Arquitetura**:
  1. **Git Branches (`staging` vs `main`)**:
     - `staging`: Ramificação de testes. O Davi desenvolve localmente e sobe para cá.
     - `main`: Ramificação de produção. Só recebe código estável e validado via `merge`.
  2. **Cloudflare Pages (Branch Previews Automáticos)**:
     - O Cloudflare Pages já suporta builds por branch de forma nativa e sem custo.
     - Ao fazer `git push origin staging`:
       - Gera automaticamente uma URL dedicada: `https://staging.delivery-sass.pages.dev` (ou subdomínio customizado).
       - O site oficial de produção (`delivery-sass.pages.dev`) não sofre nenhuma alteração.
  3. **Estratégia do Banco de Dados (Supabase)**:
     - **Abordagem Recomendada (2 Projetos Supabase Free)**:
       - No plano gratuito do Supabase, cada conta pode ter até 2 projetos ativos simultâneos.
       - Projeto 1: `delivery-prod` (dados reais dos restaurantes parceiros).
       - Projeto 2: `delivery-staging` (banco de testes, onde podemos criar/apagar 100 pedidos e produtos fakes sem medo).
       - No Cloudflare Pages (*Settings > Environment variables*):
         - Variáveis de **Production** (`main`): `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` de Produção.
         - Variáveis de **Preview** (`staging`): `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` de Homologação.
     - **Abordagem Alternativa Rápida (Mesmo Banco com Tenant de Teste)**:
       - Caso queira manter 1 projeto só no início, cria-se uma loja `loja-teste` no banco atual e todos os testes em `staging` ocorrem restritos a essa loja.

* **O Fluxo Diário de Trabalho do Desenvolvedor**:
  1. **Desenvolvimento Local**:
     - `git checkout staging`
     - Trabalha normalmente no código com `npm run dev`.
  2. **Envio para Homologação**:
     - `git add . ; git commit -m "feat: nova funcionalidade" ; git push origin staging`
     - O Cloudflare Pages compila e sobe em `staging.delivery-sass.pages.dev` em ~1 minuto.
  3. **Validação**:
     - Abre o link de homologação no celular ou computador, simula pedidos, testa cupons e impressora.
  4. **Promoção para Produção (1 Comando ou Pull Request)**:
     - `git checkout main ; git merge staging ; git push origin main`
     - Pronto! O Cloudflare atualiza a produção oficial na hora.

### 💼 61. Estratégia Comercial, Precificação em Faixas (Tiers) & Posicionamento de Vendas
* **A Grande Oportunidade: Os 3 Segmentos Reais de Mercado**:
  1. **Visual / Catálogo (Entrada / R$ 49,90 fixo)**:
     - Indicado para microempreendedores, confeitarias, docerias e lojas que precisam apenas de uma vitrine digital moderna no Instagram/WhatsApp.
  2. **Autoatendimento Presencial (Salão & Mesas - Sem Delivery / R$ 119 a R$ 229)**:
     - **A Maior Mina de Ouro**: Bares, choperias, hamburguerias de praça, cafeterias e restaurantes que não querem dor de cabeça com motoboy.
     - **Dor Central**: Fila no balcão e lentidão de garçom em noites de pico. O dono gasta R$ 2.500/mês para pagar garçons extras na sexta e no sábado.
     - **Solução PedeMuleke**: O cliente senta na mesa, lê o QR Code, monta o pedido e a cozinha/bar recebe na hora no KDS e na impressora térmica sem intermediários.
     - **Pitch Matador**: *"Você economiza o custo de 1 garçom (R$ 2.500/mês). O cliente pede sozinho no celular e a cozinha recebe na hora por R$ 119 a R$ 229/mês."*
     - **Concorrente Batido**: **Goomer** (que cobra mais caro e força o uso de tablets proprietários caros).
  3. **Full Delivery + Salão Completo (Carro-Chefe / R$ 159 a R$ 299)**:
     - O pacote completo para pizzarias, sushis e hamburguerias fortes: Cardápio, KDS, Spooler Térmico (.exe), Despacho de Motoboy, Fechamento de Turno/Caixa com contagem cega e Relatórios.
     - **Pitch Matador contra o iFood**: *"Quanto o iFood tirou do seu bolso mês passado? R$ 2.000? R$ 5.000? Com 0% de taxa por pedido, você paga no máximo R$ 299 e todo o lucro das suas vendas é 100% seu."*
     - **Concorrente Batido**: **Anota AI** (que cobra R$ 299 a R$ 349 e prende o dono do restaurante em contratos anuais com multas de cancelamento).

* **Por que Faixas de Pedidos (Tiers) e Não Comissão por Centavo**:
  - Donos de restaurantes têm aversão psicológica a comissões por pedido (trauma do iFood).
  - Cobrar por pacotes mensais escalonados (Até 150 pedidos, Até 350 pedidos, Ilimitado) reduz o atrito de entrada para quem vende pouco e garante expansão de receita automática (upsell) conforme o restaurante cresce.

* **As 3 Táticas de Venda Prática (Go-To-Market)**:
  1. **"Setup Sem Preguiça"**: O Davi cadastra os primeiros 20 a 25 produtos a partir de foto/PDF do cardápio físico. Elimina a maior barreira de adoção do lojista (a preguiça de preencher dados).
  2. **Vídeo de Demonstração de 20s**: Pedido feito no celular ➔ Alarme soando no KDS ➔ Impressora cuspindo o cupom térmico automaticamente. Esse visual converte clientes imediatamente no WhatsApp.
  3. **Período de Demonstração de 7 Dias**: Liberar o sistema para rodar numa sexta/sábado de pico. Uma vez que o restaurante experimenta a cozinha sem confusão e o cliente pedindo na mesa, ele não consegue mais voltar para a comanda de papel.

### 💳 62. Arquitetura de Cartão de Crédito Online, Bandeiras (Visa, Master, Elo) & Gateways nas Grandes Plataformas (Padrão iFood / Uber / Stripe)
* **Contexto**: Como as gigantes de delivery (iFood, Rappi, Uber) e e-commerces globais processam pagamentos com cartão de crédito direto no aplicativo com alta conversão, zero atrito, blindagem contra vazamento de dados e proteção total contra chargebacks (golpes).

* **1. Os 6 Atores do Ecossistema de Cartões (Como o Dinheiro se Move)**:
  1. **Portador (Cardholder)**: O cliente com fome digitando os dados no cardápio.
  2. **Estabelecimento / SaaS (PedeMuleke)**: A plataforma onde a compra é iniciada.
  3. **Gateway / Subadquirente (Mercado Pago, Asaas, Pagar.me, Stripe)**: Fornece as APIs, SDKs com tokenização, cálculo de parcelas e telas seguras.
  4. **Adquirente / Credenciadora (Stone, Cielo, Rede, Getnet, Adyen)**: A empresa que liquida financeiramente a transação com os bancos e o Banco Central.
  5. **Bandeira (Brand / Card Scheme: Visa, Mastercard, Elo, Hipercard, Amex)**: A rede global que conecta adquirentes aos bancos emissores, definindo as regras de segurança e intercâmbio.
  6. **Banco Emissor (Issuer: Nubank, Itaú, Bradesco, Inter, Santander)**: Quem emite o cartão para o cliente, analisa o limite disponível e aprova ou recusa a cobrança.

* **2. Detecção de Bandeira em Tempo Real no Frontend (BIN & Algoritmo de Luhn)**:
  - **BIN (Bank Identification Number)**: Os primeiros 6 a 8 dígitos do cartão identificam univocamente a bandeira, o banco emissor e o tipo (Crédito vs Débito):
    - **Visa**: Sempre inicia com `4` (tamanho 16 ou 13 dígitos).
    - **Mastercard**: Inicia com `51` a `55` ou faixa `2221` a `2720` (tamanho 16 dígitos).
    - **Elo**: Inicia com faixas brasileiras específicas (`4011`, `4312`, `5041`, `6362`, `6363`...).
    - **American Express (Amex)**: Inicia com `34` ou `37` (tamanho 15 dígitos e CVV de 4 dígitos).
    - **Hipercard**: Inicia com `6062` (muito forte no Nordeste do Brasil).
  - **Algoritmo de Luhn (Módulo 10)**: Validação matemática rápida executada no navegador que checa se o número digitado é plausível antes mesmo de mandar qualquer requisição para a internet, economizando requisições de API e dando feedback imediato ao usuário (borda vermelha ou verde).
  - **UX Dinâmica**: Conforme o cliente digita os primeiros 4 dígitos, o campo exibe dinamicamente o ícone estilizado da bandeira (ex: logotipo da Visa ou Mastercard).

* **3. Tokenização & Blindagem Absoluta PCI-DSS (A Regra de Ouro do SaaS)**:
  - **O Que NUNCA Fazer**: O banco de dados do PedeMuleke (Supabase) **JAMAIS** pode armazenar o número completo do cartão (PAN de 16 dígitos) nem o código de segurança (CVV). Tocar nesses dados em texto puro exige certificação de segurança internacional **PCI-DSS Nível 1** (auditorias anuais com custo de centenas de milhares de dólares).
  - **Como as Grandes Plataformas Fazem (Client-Side Tokenization)**:
    1. O cliente digita os dados no modal do checkout.
    2. O SDK JavaScript oficial do gateway (ex: `MercadoPago.js`, `Stripe.js` ou `Pagarme.js`) intercepta os campos diretamente na memória do navegador.
    3. O SDK envia os dados criptografados direto para os servidores blindados do gateway (PCI-DSS compliant).
    4. O gateway devolve para a aplicação um **token efêmero** (ex: `tok_1a2b3c...`).
    5. O frontend do PedeMuleke envia para a Edge Function apenas o `token` e os metadados públicos seguros:
       - Bandeira (`card_brand: "visa"`)
       - Últimos 4 dígitos (`card_last4: "4242"`)
       - Mês/Ano de validade (`exp_month: 12`, `exp_year: 2029`)
  - **Resultado**: 100% de conformidade com a LGPD e PCI-DSS com zero risco para o SaaS. Se o banco do Supabase sofrer um vazamento hipotético, nenhum dado de cartão de cliente é comprometido.

* **4. Autenticação 3DS 2.0 (3-D Secure / Zero Chargeback)**:
  - **O Maior Pesadelo do Delivery Online**: Golpistas que usam cartões de terceiros clonados na internet para pedir comida cara (combo de sushi/hambúrguer gourmet de R$ 300). No dia seguinte, o dono real do cartão avisa o banco, a compra é estornada (chargeback) e o restaurante toma o prejuízo da comida e da entrega.
  - **A Solução das Gigantes (3DS 2.0)**:
    - Ao tentar aprovar o pagamento, o gateway abre um desafio invisível ou modal nativo do banco emissor.
    - O cliente recebe um pop-up ou notificação push no app do Nubank/Itaú/Inter: *"Confirma a compra de R$ 89,90 no PedeMuleke?"* e autoriza com digital ou reconhecimento facial.
    - **Liability Shift (Transferência de Responsabilidade)**: Quando a compra passa pelo 3DS autenticado, a bandeira/banco assume o risco de fraude. Mesmo se houver contestação futura, o dinheiro permanece garantido na conta do restaurante.

* **5. Motor Antifraude Integrado (ClearSale / Konduto / Cybersource)**:
  - As grandes plataformas nunca aprovam um cartão puramente pelo saldo. Um motor antifraude roda em paralelo em 300ms analisando:
    - **Device Fingerprint**: O mesmo celular tentou passar 5 cartões com nomes diferentes nos últimos 10 minutos? (Fraude óbvia).
    - **Geolocalização vs Endereço de Entrega**: O IP da conexão é da Bahia, mas o pedido está sendo entregue no interior de São Paulo?
    - **Velocidade de Digitação e Histórico do Telefone**: Clientes legítimos costumam ter WhatsApp com foto e histórico estável.

* **6. Split de Pagamento Multi-Tenant (Modelo de Repasse)**:
  - No modelo SaaS profissional de delivery, a plataforma pode optar por:
    - **Modo 1 (Gateway Próprio do Restaurante)**: O restaurante conecta sua própria conta do Mercado Pago/Asaas (via OAuth ou API Key). O dinheiro da venda cai 100% na conta dele, e o PedeMuleke cobra a mensalidade fixa separadamente via Asaas SaaS. (Abordagem atual: zero risco tributário para o Davi).
    - **Modo 2 (Split Nativo no Marketplace)**: Uma única conta mestre processa todas as vendas e divide o dinheiro em tempo real na adquirente: R$ 90,00 vai para o restaurante e R$ 2,00 (ou comissão) vai para a conta bancária do PedeMuleke no mesmo segundo.

---

### 📍 10. Validação Estrita de Bairro por CEP & Exibição de Frete Dinâmico (Estilo iFood / Aiqfome)
* **Contexto**: Quando o restaurante opera com política de taxas por bairro selecionado, pedidos não podem ser despachados para localidades fora da rota de entrega da loja.
* **1. Bloqueio Inteligente por CEP no Checkout**:
  - **Cliente Novo**: Ao preencher o CEP e preencher o endereço, o sistema cruza o bairro com a lista de bairros cadastrados no painel do restaurante. Se o bairro não for atendido, **a compra é bloqueada na hora** com mensagem clara: *"Desculpe, o [Nome da Loja] ainda não realiza entregas no bairro [Nome do Bairro]. Você pode optar por Retirar no Balcão ou informar outro endereço."*
  - **Cliente com Conta / Endereço Salvo**: O sistema valida automaticamente o endereço salvo na abertura do carrinho. Se o bairro salvo não fizer parte da área de entrega (ou se o lojista removeu o bairro), o checkout bloqueia a entrega com aviso proativo e sugere retirar na loja.
* **2. Frete Transparente no Cardápio (UX iFood / Aiqfome)**:
  - **Cliente Reconhecido (com endereço/bairro salvo)**: O cabeçalho do cardápio (logo abaixo do nome da loja, ao lado do tempo de entrega) exibe a taxa exata calculada para o bairro dele: ex: `🛵 Entrega: R$ 6,50` ou `🛵 Entrega Grátis acima de R$ 50`.
  - **Cliente Novo (sem endereço salvo)**: Exibe `🛵 Entrega a partir de R$ 5,00` (com base no menor frete da loja) ou `🛵 Entrega a calcular`.
* **Benefício**: Evita atrito de o restaurante ter que cancelar pedidos no WhatsApp por não entregar no bairro do cliente, e melhora a conversão visual com frete transparente desde o primeiro segundo no cardápio.

---

### 💸 11. Cancelamento Profissional de Pedidos & Estorno Automático PIX (Mercado Pago Refund API)
* **Contexto**: Em operações reais de delivery (padrão iFood/Aiqfome), cancelamentos acontecem diariamente (falta de ingrediente na cozinha, restaurante lotado, erro de endereço, ou desistência do cliente). Em pedidos pagos antecipadamente via PIX Online, a devolução do dinheiro precisa ser **imediata, segura e profissional**, sem atrito manual.
* **1. Como Funciona a Infraestrutura do Mercado Pago (PIX Refund API)**:
  - **Zero Risco Financeiro para o SaaS**: O dinheiro do PIX cai diretamente na conta Mercado Pago do próprio restaurante (`mp_access_token` do lojista). O SaaS PedeMuleke não custodia valores.
  - **Endpoint Oficial do Mercado Pago**:
    `POST https://api.mercadopago.com/v1/payments/{payment_id}/refunds`
  - **Velocidade**: A devolução é processada via **Mecanismo Especial do Banco Central (PIX)** em 2 a 5 segundos diretamente na conta de onde o cliente pagou (Nubank, Itaú, Bradesco, Inter, etc).
  - **Custo Zero de Estorno**: O Mercado Pago não cobra taxa para devolver o Pix e ainda devolve a taxa de transação original do lojista.
  - **Estorno Parcial ou Total**: Permite devolver o valor integral ou apenas a diferença (ex: acabou a batata frita do combo, devolve R$ 12,00 e manda o restante do pedido).
* **2. UX no Painel do Restaurante (Fluxo ao Cancelar)**:
  - Ao clicar em **"Cancelar Pedido"** no card de pedidos:
    - O sistema abre o modal inteligente de cancelamento:
      1. **Motivo do Cancelamento** (obrigatório para relatórios): *Falta de insumos / Loja fechada por imprevisto / Fora da área de entrega / Solicitação do cliente / Outros*.
      2. **Decisão de Reembolso PIX**:
         - Se o pedido foi pago via PIX Online (`payment_method === 'pix_online'` e `payment_status === 'paid'`):
           - `[✓] Estornar PIX automaticamente agora via Mercado Pago (R$ XX,XX)`
           - `[ ] Cancelar apenas o pedido (acerto manual / outro acordo)`
    - Ao confirmar:
      - O backend aciona a API de estorno do Mercado Pago usando as credenciais daquela loja.
      - O pedido é atualizado para `status: "cancelado"` e `payment_status: "refunded"`.
      - Registra metadados: `refund_id`, `cancelled_at`, `cancellation_reason`.
* **3. Devolução Atômica de Cashback e Cupons**:
  - Se o cliente utilizou saldo de **Cashback** no pedido cancelado:
    - O sistema estorna o saldo usado de volta para a carteira dele (`customer_cashback_wallets`) com lançamento `type: "refund"`.
    - O cashback futuro que ele ganharia nesta compra é automaticamente anulado.
  - Se usou **Cupom de uso único**:
    - O registro de uso em `coupon_usages` é liberado para o cliente poder reutilizar o cupom em outra compra.
* **4. Blindagem Anti-Prejuízo (Cancelamento pelo Cliente)**:
  - **Status "Pendente"**: O cliente pode cancelar pelo cardápio web e ter o estorno processado se a cozinha ainda não viu.
  - **Status "Confirmado" / "Preparando" / "Enviado"**: O botão de cancelamento direto pelo cliente é **bloqueado**. A tela avisa: *"Seu lanche já está no fogo! Para alterações ou cancelamentos, contate o restaurante via WhatsApp"*. Isso impede que o restaurante tome prejuízo de comida descartada e motoboy deslocado.
* **5. Notificação Transparente no Cardápio do Cliente**:
  - Na tela de status do pedido (MyOrders / Rastreador):
    - Alerta visual suave: *"Pedido cancelado pelo restaurante. Motivo: [Motivo]. O valor de R$ XX,XX foi devolvido via Pix para a sua conta bancária."*

---

### 🤖 11. Autoatendimento & Cashback: Arquitetura & Fluxo Sem Fricção
* **Cenário**: O cliente chega no restaurante físico (totem na entrada ou QR Code na mesa) e faz o próprio pedido sem garçom.
* **O Desafio do Cashback no Autoatendimento**: No delivery o telefone já é preenchido para entrega. No autoatendimento, como pedir o telefone do cliente sem gerar atrito ou fila?
* **O Fluxo Ideal de Conversão**:
  1. **Início do Pedido**: O cliente navega no cardápio do totem ou celular na mesa normalmente, escolhe os itens e monta lanches/pizzas.
  2. **Isca de Fidelidade no Carrinho**:
     - O carrinho exibe: *"🎁 Digite seu WhatsApp para ganhar R$ X,XX de cashback para sua próxima visita"*.
     - 90%+ dos clientes digitam o DDD + WhatsApp de bom grado pelo benefício financeiro.
  3. **Identificação Instantânea da Carteira**:
     - Se o cliente já comprou antes (mesmo via delivery online), o sistema reconhece o saldo acumulado: *"Você tem R$ 5,00 de crédito acumulado. Deseja abater agora?"*.
     - Se for a primeira compra, cria a carteira no tenant instantaneamente sem exigir senha nem formulário longo.
  4. **Pagamento Integrado**:
     - No **Totem físico**: Paga na maquininha acoplada (TEF) ou via QR Code Pix gerado na tela do totem.
     - Na **Mesa (QR Code)**: Paga direto no celular via Pix ou seleciona "Pagar no Caixa ao Sair".
  5. **Disparo para a Cozinha & Notificação de Saldo**:
     - O pedido cai imediatamente no KDS da cozinha com a identificação do Totem/Mesa e o nome do cliente.
     - Na tela final: *"Pronto! Seu pedido foi para a cozinha. Você acabou de acumular R$ X,XX de cashback válido por 15 dias!"*.

---

### 💳 12. Estudo Técnico e Comercial: Gateway Asaas para o PedeMuleke
* **Por que o Asaas é referência para plataformas SaaS no Brasil?**
  - O Mercado Pago funciona bem para chave do próprio lojista, mas o **Asaas** é especializado em **Infraestrutura BaaS (Banking as a Service) com Split de Pagamentos e Subcontas Automatizadas**.
* **Principais Recursos do Asaas**:
  1. **Subcontas Automáticas via API**:
     - O PedeMuleke pode abrir uma subconta (`walletId`) para cada restaurante parceiro automaticamente.
     - O restaurante recebe os valores de Pix e cartão diretamente na subconta dele com total conformidade fiscal (o SaaS não comete bitributação).
  2. **Split de Pagamento Nativo**:
     - A taxa da transação ou a mensalidade/comissão do SaaS pode ser retida na fonte e repassada automaticamente para a conta principal do PedeMuleke.
  3. **Pix Dinâmico Instantâneo**:
     - QR Code copia-e-cola gerado em milissegundos via API com Webhook confiável que confirma o pagamento em 1 a 2 segundos.
  4. **Cobrança Recorrente de Assinatura (SaaS)**:
     - Permite cobrar as mensalidades dos restaurantes via cartão de crédito com tokenização, boleto bancário ou Pix recorrente.
* **Pontos de Atenção**:
  - A criação de subcontas possui processo de verificação cadastral (KYC/documentos) que pode ter taxa de ativação por subconta dependendo do volume contratado.
  - Para início rápido, o lojista pode cadastrar a chave API/Token do Asaas diretamente no painel de configurações, similar ao fluxo atual do Mercado Pago.

---

### 🍽️ 13. Arquitetura de Pagamento Parcial em Mesas (Salão & Comandas)
* **Problema Real de Restaurante**:
  - Em uma mesa com 4 pessoas, a conta total dá R$ 200,00. A Pessoa A quer pagar R$ 50,00 no Pix, a Pessoa B quer pagar R$ 50,00 no Cartão de Débito, e as Pessoas C e D vão pagar o restante depois.
  - O sistema atual só permitia liquidar a mesa inteira de uma só vez ("Encerrar Mesa").
* **Solução Proposta (Livro-Razão da Sessão de Mesa)**:
  1. **Nova Ação na Comanda**: Botão `[ 💳 Receber Parcial ]` ao lado de `[ Encerrar Mesa ]`.
  2. **Modal de Recebimento Parcial**:
     - Exibe: Total Consumido, Total Já Pago e Saldo Restante Devedor.
     - Campo de valor: o operador informa quanto está recebendo agora (ex: R$ 50,00).
     - Escolha da forma de pagamento (Pix, Dinheiro, Cartão de Crédito, Débito).
  3. **Registro Auditável**:
     - Cria um lançamento em `table_session_payments` vinculado à sessão da mesa.
     - Alimenta o fluxo da Gestão de Caixa em tempo real.
  4. **Status da Mesa**:
     - Se o saldo restante for maior que R$ 0, a mesa permanece aberta com badge `Saldo Restante: R$ 150,00`.
     - Quando o saldo devedor atingir R$ 0,00, a mesa é liberada automaticamente ou permite encerramento limpo com emissão de comprovante.

---

### 🖨️ 14. Impressão & KDS Dinâmico por Setor de Produção (Estilo Saipos)
* **Objetivo**: Permitir que cada loja crie dinamicamente quantos setores quiser (`Chapa`, `Cozinha`, `Bar`, `Fritura`, `Forno`, `Caixa` etc.) e opere simultaneamente com **KDS digital** e/ou **impressão automática separada por setor**, sem criar múltiplos KDS e sem depender de QZ Tray/Java.
* **3 Níveis de Operação (Sem Atrito para Lojas Pequenas)**:
  - **Simples** *(sem setores configurados)*: mantém o comportamento atual — 1 impressora padrão (cupom completo) e KDS único geral.
  - **Intermediário** *(Caixa + Cozinha)*: 2 setores (produção na Cozinha sem preços + cupom completo no Caixa/Motoboy).
  - **Avançado** *(Múltiplos Setores)*: vários setores independentes (`Cozinha`, `Bar`, `Fritura`, `Pizzaria`, `Expedição`), cada um com sua impressora e/ou tela KDS.
* **Vantagem Já Existente no Projeto**:
  - O `pedemuleke-spooler.exe` (`desktop-spooler/server.js`) já roda localmente em `127.0.0.1:9100`, lista todas as impressoras do Windows (`GET /printers`) e aceita `printerName` e `rawText` em `POST /print` via `winspool.drv` (`RAW`). Um único `.exe` no PC do caixa já consegue despachar para várias impressoras USB ou compartilhadas em rede no Windows.
* **Fluxo Dinâmico Proposto (4 Passos)**:
  1. **Cadastro Dinâmico de Setores (`production_sectors`)**: O lojista cria setores livres com: nome, conteúdo (`Só Produção`: itens + obs sem valor/endereço vs `Cupom Completo`: tudo + R$ + troco + endereço), modo (`Só KDS` | `Só Impressão` | `KDS + Impressão`), impressora do Windows, largura (`80mm`/`58mm`), cópias (`1`/`2`) e tipo (`Térmica RAW` vs fallback gráfico/navegador para `Comum A4`).
  2. **Vínculo Categoria → Setor (com override opcional no Produto)**: O lojista escolhe o setor padrão na **Categoria** (todos os produtos herdam automaticamente), podendo sobrescrever em um **Produto** específico se houver exceção. No momento da compra, o pedido grava snapshot de `sector_id` e `sector_name` dentro de cada item.
  3. **KDS Único com Abas Dinâmicas (`?sector=...`)**: O `KDS.jsx` gera as abas do topo dinamicamente a partir dos setores da loja (`Todos | Cozinha | Bar | ...`). TVs/tablets filtram apenas pedidos que tenham itens daquele setor.
  4. **Impressão Fracionada Sem Desperdício (`print_jobs`)**: Ao confirmar pedido válido, gera 1 job por `(order_id, sector_id)` apenas para os setores que possuem itens no pedido (setor sem item não imprime) + via completa do Caixa se configurado.
* **Evolução Técnica & Segurança do Spooler (`.exe`)**:
  - **Etapa 1 (Painel Aberto + Setores)**: Recompilar `pedemuleke-spooler.exe` (incluindo `ticketFormatter.js` atualizado de 29/10 com pizza fracionada e bandeira de cartão), restringir `Access-Control-Allow-Origin` no `server.js` aos domínios do PedeMuleke + token local, e conectar `useFifoPrintQueue.js` à tabela `print_jobs`. (`WritePrinter` = enviado; falhas físicas de papel são tratadas com botão rápido de **Reimprimir**.)
  - **Etapa 2 (Modo Autônomo / Navegador Fechado)**: Evoluir o `.exe` para parear com a loja via código curto (ex: `PM-4829`) e consumir `print_jobs` diretamente via Edge Function autenticada por **token de estação**, imprimindo mesmo com o Chrome fechado.
* **Insights de Campo & Futuras Expansões de Impressão Compacta**:
  - **Filtro de Canal por Setor (`allowed_channels`: Delivery / Balcão / Mesa)**: Seguindo o padrão de mercado (Saipos / Anota AI / Consumer), permitir que o setor `Caixa / Expedição` imprima **somente para Delivery (e opcionalmente Retirada)**, desmarcando `Mesa / Autoatendimento` para não inundar o caixa a cada rodada de mesa/totem (mesa só imprime no caixa ao fechar a conta).
  - **Gatilho de Impressão no Delivery (Ao Aceitar vs Ao Entrar vs Via Motoboy ao Despachar)**: Configuração opcional para disparar produção/caixa após aceite e emitir via específica do motoboy na expedição/despacho.
  - **Autoatendimento / Totem (Cupom Senha Curto)**: Impressão resumida para o cliente (número da senha/pedido e resumo rápido sem dados desnecessários de delivery), enquanto Cozinha/Bar recebem a comanda enxuta `production_only`.
  - **Maquininha Smart POS do Garçom**: No futuro, ao cobrar direto na maquininha na mesa, imprimir recibo/comprovante compacto nela e disparar somente as comandas enxutas para o Bar e Cozinha.
* **Conexão com o Backlog**: Registrado para planejamento futuro no [[01 - 🗺️ Roadmap & Backlog]].

---

### ⚡ 15. Otimização de Consumo Realtime em Escala (`Postgres Changes` vs `Broadcast`)
* **Contexto (Observado na Fase 2)**: Na auditoria de carga sustentada, o gargalo de CPU do plano Nano/Free foi majoritariamente a leitura de WAL (`realtime.list_changes` via `SELECT wal->>...`) com 4 tabelas na publicação `supabase_realtime` (`orders`, `table_sessions`, `restaurant_tables`, `print_jobs`) em `REPLICA IDENTITY FULL`.
* **Oportunidade de Otimização Futura (sem reescrever o sistema)**:
  - Avaliar se `print_jobs` e notificações leves ao cliente final podem usar **Supabase Broadcast** (sem passar pelo WAL/CDC do Postgres) ou `DEFAULT` replica identity quando o filtro por `tenant_id` não exigir payload antigo completo.
  - Manter `postgres_changes` restrito ao que exige consistência estrita no painel da loja via [[realtimeHub]], já multiplexado em 1 WebSocket por aba.

### 🔌 16. Worker Satélite de Integrações (`iFood`, `aiqfome`, `WhatsApp` & Filas)
* **Arquitetura Alinhada (Sem AWS Complexa)**:
  - **Camada 1 (Core Atual)**: React + Vite (Cloudflare Pages) + Supabase Pro (Postgres, Auth, RLS, RPCs atômicas, Realtime).
  - **Camada 2 (Worker Desacoplado Futuro)**: Um serviço leve (ex.: Node/TypeScript em VPS/PaaS) adicionado **somente quando a demanda exigir**, conectado ao mesmo Postgres para lidar com filas duráveis, reconexão contínua e rate limits externos.
* **Padrão de Adaptador Canônico para Marketplaces (`iFood` / `aiqfome`)**:
  - Todo pedido vindo de plataforma externa passa por um normalizador único que converte o JSON externo no formato interno do [[create_public_order]] / pedido do PedeMuleke, respeitando identificação de tenant, idempotência por ID externo e sincronização de status no KDS e `print_jobs`.
  - *Pré-requisito de negócio*: validar previamente credenciamento de parceiro e regras de homologação oficial da API de cada marketplace antes da implementação.

### 🧾 17. Identificação do Cliente no PDV: Balcão Rápido vs. Mesa vs. Delivery
* **Dúvida / Contexto**: No fluxo atual do [[PDV]] (`PDVCart.jsx`), pedidos de **Balcão** exigem obrigatoriamente Nome e Telefone/WhatsApp, enquanto **Mesa / Salão** já trata identificação como opcional. Em vendas rápidas de balcão (ex: bala, refrigerante, salgado), exigir nome e telefone gera fila e atrito.
* **Padrão de Mercado (Saipos, Consumer, CardápioWeb, Anota AI & NFC-e)**:
  1. **Delivery**: Nome e WhatsApp **sempre obrigatórios** (logística de entrega e contato do motoboy).
  2. **Balcão (Venda Rápida)**: Nome e Telefone **opcionais** (padrão "Consumidor Final" / "Cliente Balcão" ou uso da senha/número do pedido `#order_number` no KDS/impressora; permite digitar apenas o primeiro nome para chamada no balcão sem exigir telefone; telefone só entra se o cliente quiser cashback/fidelidade). Na NFC-e presencial, a lei permite "Consumidor Não Identificado".
  3. **Mesa / Salão**: Manter **opcional** também (como já funciona em [[Tables]] e [[OrderModal]] via QR Code), pois a mesa já possui identificador físico (`Mesa X`). Exigir telefone/nome na mesa trava o atendimento do garçom no pico; o nome opcional serve apenas quando o grupo quer separar itens por pessoa na mesma mesa.
* **Cuidados Técnicos Mapeados**:
  - `orderSchema.js` atualmente valida `customer_phone >= 8` dígitos para `balcao`.
  - `orders.customer_phone` no Postgres é `NOT NULL`: enviar string vazia `""` em vez de `"-"` quando não informado, evitando poluir o relatório `get_clients_summary` / [[Clients]] com um cliente fantasma `"-"` e evitando crédito indevido em `process_order_cashback` (que já ignora telefones `< 8` dígitos).

### 💵 18. Evolução & Correções na Gestão de Caixa (Quebra de Caixa, Justificativa & Fechamento Cego)
* **Dúvida / Regra de Negócio Real**: Nenhum PDV de restaurante bloqueia o fechamento se o caixa não bater R$ 0,00 exato, pois trocos e erros de lançamento acontecem na operação. O padrão de mercado (Saipos, Consumer) é **permitir encerrar com Falta ou Sobra (Quebra de Caixa)** exigindo **justificativa obrigatória** (e opcionalmente senha gerencial acima de um limite) + **Fechamento Cego** (o operador conta e digita o físico antes de ver o valor esperado pelo sistema).
* **Bugs & Gargalos Descobertos na Auditoria de [[CashManagement]]**:
  1. **Bug do Botão Travado na Divergência (`CashClosingConfirmModal.jsx`)**: `localJustification` usa `useState(justification)` sem `useEffect` de sincronização quando o modal abre, ignorando a justificativa preenchida na Aba 2 e mantendo o botão `"Confirmar Encerramento"` desabilitado se houver diferença.
  2. **Contagem em Branco Falsa-Exata (`CashManagement.jsx`)**: Quando `countedCashStr === ""`, `countedCash` fica `0` mas `difference` fica `0`, exibindo `"Caixa Correto (Exato)"` mesmo com saldo esperado diferente de zero.
  3. **Estado do Caixa em `localStorage`**: Abertura, `initialFloat` (default `R$ 100,00`), sangrias, suprimentos e despesas ficam apenas no `localStorage` do navegador, sem persistência multi-dispositivo no Supabase e sem limpeza automática de movimentações ao reabrir novo turno.
  4. **Visibilidade do Dono Incompleta**: Na Aba 3 (`CashManagement`), a justificativa aparece truncada sem modal "Raio-X do Turno"; em [[Reports]] (`ShiftClosingHistoryTable`), não exibe operador, quebra/sobra nem justificativa; no cupom térmico (`ShiftClosingThermalSlip`) e WhatsApp (`shiftClosingWhatsAppFormatter`), não constam troco inicial, sangrias, suprimentos, despesas, contado, quebra/sobra nem justificativa.
  5. **Recorte por Sessão Real vs Relógio**: `CashManagement` usa `periodMode = "today"` (`00:00` até agora) em vez de `customRange` da sessão (`opened_at` até `closed_at`), quebrando turnos de madrugada (ex.: 18h–01h) ou 2 turnos no mesmo dia (Almoço + Jantar).
* **Implementado (Padrão Ouro Concluído)**:
  1. **Persistência Real de Sessões de Caixa no Supabase (`cash_sessions` / `cash_movements`)**: dono acompanha de casa/celular ao vivo com trava atômica contra dupla abertura (`uq_cash_sessions_open_tenant`).
  2. **Fechamento Cego Configurável (`tenants.blind_cash_closing`) + Calculadora de Cédulas/Moedas (`BillCoinCalculatorModal.jsx`)**: opção nas Configurações para ocultar o esperado do operador durante todo o turno (inclusive sangria e faturamento), travando a contagem informada antes de revelar Exato/Sobra/Falta.
  3. **Modal "Raio-X do Turno" para o Dono (`CashClosingAuditModal.jsx`) + KPIs de Auditoria**: total de faltas/sobras/divergências na Aba 3, justificativa completa sem corte, extrato cronológico de abertura/suprimentos/sangrias/despesas, quem abriu/fechou, espelhamento em [[Reports]] (`ShiftClosingHistoryTable.jsx`), cupom térmico (`ShiftClosingThermalSlip.jsx`) e resumo no WhatsApp (`shiftClosingWhatsAppFormatter.js`).

### 💰 19. Financeiro Simplão + Conta Cofre (Visão do Dono)
* **Dúvida / Dor**: Ter um módulo Financeiro enxuto e profissional sem parecer "cards genéricos de IA", integrando o dinheiro físico da gaveta com o que o dono guarda fora dela.
* **Por que o Cofre é crucial**: Sem a conta **Cofre**, toda **Sangria** ou recolhimento feito no fechamento de caixa faz o dinheiro "desaparecer" do sistema — o dono não sabe quanto tem guardado em espécie vs. quanto está na gaveta do PDV vs. quanto caiu no banco (Pix/Cartão).
* **Arquitetura Proposta (Página dedicada `Financeiro` no menu lateral, separada de [[CashManagement]])**:
  1. **3 Contas Reais (Saldos estilo extrato bancário)**:
     - `Gaveta (PDV)`: sincronizada ao vivo com o turno aberto.
     - `Cofre (Dinheiro Guardado)`: sobe automaticamente com Sangrias/recolhimentos de fechamento e desce com Suprimentos ou pagamentos de fornecedores em espécie.
     - `Banco / Conta Digital`: recebe Pix/Cartão e paga despesas/boletos.
  2. **Extrato Único (`Lançamentos`)**: tabela limpa (`Data | Descrição | Categoria | Conta | Status | Valor`) com filtro de período/pago/a pagar, botão `+ Nova Despesa` e `Transferir` (`Gaveta ↔ Cofre ↔ Banco`), recebendo vendas e movimentações de caixa automaticamente.
  3. **Resumo do Mês em 3 números**: `Entrou` | `Saiu` | `Sobrou` (Resultado Líquido), sem excesso de gráficos ou cards decorativos.
  4. **Integração com Abertura de Caixa ([[OpenCashModal]])**: sugerir em 1 clique o troco deixado na gaveta no último fechamento (respeitando o Modo Cego), separando o que ficou na gaveta do que foi recolhido ao Cofre.

### 👥 20. Evolução da Tela de Clientes para Mini-CRM & Retenção ([[Clients]])
* **Diagnóstico Atual**: A tela [[Clients]] hoje funciona apenas como uma lista estática de consulta (`Nome`, `Telefone`, `Nº de Pedidos`, `Gasto Total (LTV)`, `Último Pedido`) sem clique na linha, sem filtros de segmentação, sem máscara de telefone e exibindo pedidos cancelados/zerados (`R$ 0,00`), além de rotular `LTV Médio` como `"Ticket Médio por Cliente"`.
* **Melhorias Sugeridas (Foco em Venda do SaaS & Profissionalismo)**:
  1. **Correções de Credibilidade & Linguagem**: Filtrar pedidos `cancelado` em `get_clients_summary`, mascarar telefone `(XX) XXXXX-XXXX`, trocar jargões (`"Lista auditável"`, `"LTV"`) por termos comerciais claros (`"Total Gasto"`, `"Ticket Médio por Pedido"` vs `"Gasto Médio por Cliente"`).
  2. **Drawer / Ficha 360º do Cliente (ao clicar na linha)**: Exibir `last_address` (já retornado pelo banco e hoje ignorado), histórico de pedidos, itens mais pedidos, saldo de cashback disponível e campo de observações internas.
  3. **Segmentação Rápida (Abas/Filtros + Ordenação)**: `Todos`, `VIPs`, `Recorrentes (3+ pedidos)`, `Sumidos (+30 dias)` e `Novos`, além de ordenação clicável por gasto, pedidos e recência.
  4. **Ações Comerciais Diretas**: Botão de WhatsApp com mensagens prontas de reativação/cashback (com `{{nome}}` e `{{cashback}}`) e exportação CSV para listas de transmissão / tráfego pago.

### 🔀 21. Roteamento Inteligente de Pedidos por Canal (Salão, Auto-atendimento & PDV Balcão)
* **Contexto Operacional Real**: Em bares, choperias, lanchonetes e restaurantes com salão e garçom (ou auto-atendimento com QR na mesa), o fluxo de operação é radicalmente diferente do delivery:
  - No Delivery, o operador precisa gerenciar o Kanban de [[Orders]] (`Pendente` -> `Em Preparo` -> `A Caminho` -> `Entregue`) para conferência e despacho de motoboy.
  - No Salão ou Bar, quando uma mesa pede 2 chopes e 1 porção de fritas, o operador de caixa ou garçom não vai ficar arrastando cards na esteira de delivery. O pedido já nasce confirmado na mesa.
  - Para a operação desse tipo de estabelecimento, o que realmente interessa é:
    1. **Imprimir instantaneamente na impressora do setor correto** (ex: chope/drinque no Bar, comida na Cozinha).
    2. **Aparecer na tela do KDS da Cozinha/Bar** (para a equipe preparar e riscar da tela).
    3. Ficar registrado na **Comanda / Mesa** em [[Tables]] para consumo e conferência de conta na hora de pagar no caixa.
* **Problema de não ter essa separação**: Se todo pedido de salão ou venda balcão cair no mesmo Kanban de delivery, a tela de expedição de entregas vira um caos de dezenas de comandas misturadas com saídas de motoboy.
* **Configuração Proposta ([[Settings]] > Operação & Salão / `OperationsTab.jsx`)**:
  - Switches por canal para definir o destino dos pedidos:
    - *Exibir pedidos de Salão & Mesas no Kanban de Pedidos*: `[Desativado por padrão / Opcional]` (quando desativado, o pedido vai estritamente para impressão térmica e/ou KDS, mantendo o Kanban limpo apenas para entregas e retiradas).
    - *Exibir vendas do PDV Balcão no Kanban de Pedidos*: `[Desativado por padrão / Opcional]` (vendas rápidas de balcão já entregues/pagas).
    - *Exibir pedidos de Auto-atendimento no Kanban*: `[Configurável]`.
* **Como o Caixa Reimprime se a Impressora Falhar (Benchmark Saipos / Toast / PedeMuleke)**:
  - *Problema*: Se o pedido de mesa não estiver na esteira de delivery e a bobina acabar ou travar, como o operador reimprime?
  - *Solução 1 (Direto na Mesa / [[Tables]])*: Na tela de Salão & Mesas, ao abrir a Mesa X, a comanda exibe os itens com o botão imediato `[ 🖨️ Reimprimir Comanda / Cozinha ]`. O caixa não precisa sair do salão para caçar a mesa no delivery.
  - *Solução 2 (Filtro por Canal no [[Orders]])*: Abas rápidas no topo de Pedidos: `[ Delivery (12) | Salão & Mesas (6) | Balcão (4) | Todos ]` e campo de busca rápida. O Kanban padrão fica focado em Delivery, mas a qualquer segundo o operador pode alternar a aba ou buscar por "Mesa 04" e clicar em Reimprimir.
  - *Solução 3 (Fila de Impressão no Navbar / `PrinterNavbarControl`)*: Menu suspenso no ícone de impressora do topo com os últimos 10 jobs de impressão e botão `[ Reimprimir ]` em 1 clique de qualquer tela do sistema.
* **Benefício Comercial**: Permite vender o SaaS tanto para uma hamburgueria delivery pura quanto para um bar/pub movimentado com salão, sem engessar a rotina do operador de caixa.

### 🍻 22. Arquitetura de Salão em Bares Reais: Mesa vs Comanda Individual vs Sub-comandas
* **Contexto de Campo (Conversa com Garçom de Bar)**: Em bares, pubs e choperias, a dinâmica de atendimento e cobrança se divide em 3 modelos práticos usados por sistemas de referência (Saipos, Consumer, Colibri, Linx/Degust):
  1. **Modo 1 — Conta Única por Mesa (Restaurante Tradicional)**: Tudo que é pedido vai para a conta geral da `Mesa 10`. No encerramento, a mesa paga o valor total junta, racha igualmente entre os presentes ou faz abatimentos parciais avulsos.
  2. **Modo 2 — Mesa com Várias Comandas/Pessoas dentro (Mesa Híbrida / Bar com Grupos)**: 
     - A **Mesa** (`Mesa 10`) é o contêiner físico onde os itens devem ser entregues pelo garçom/barman.
     - A **Comanda** (`Davi`, `João`, ou número de ficha `Comanda #42`) é a titularidade financeira de quem consome e paga.
     - **Impressão Setorizada Inteligente**: A comanda impressa no Bar/Cozinha exibe:
       ```text
       CONSUMO NO SALÃO: MESA 10
       COMANDA / CLIENTE: JOÃO (#42)
       1x Caipirinha de Limão
       ```
       *Objetivo duplo*: O garçom sabe caminhar até a **Mesa 10**, e entrega direto na mão do **João**, evitando o clássico atrito de fim de noite: *"eu não bebi essa caipirinha!"*.
     - **Fechamento e Saída Parcial sem Trancar a Mesa**: Quando um cliente precisa ir embora mais cedo (ex.: 22h30 enquanto a galera fica até as 02h), o caixa fecha **exclusivamente a comanda dele** (`R$ 45,00 + taxa de serviço individual`), emite a pré-conta/comprovante individual dele, e a `Mesa 10` permanece aberta com os outros integrantes consumindo normalmente.
  3. **Modo 3 — Comanda Individual Numerada Solta (Cartão PVC / Ficha de Entrada — Pub, Choperia & Balada)**:
     - Cada cliente recebe um cartão numerado (`Comanda 001` a `500`) na portaria.
     - O cliente circula livremente pelo salão, balcão e mesas.
     - O garçom lança o pedido vinculado ao **Número da Comanda (`#088`)**, informando a mesa atual apenas para a entrega física imediata.
     - Na saída, o segurança/caixa faz o checkout pela comanda individual (`#088`), liberando a catraca/saída após a quitação.

* **Diagnóstico no [[PedeMuleke]] (O que já temos vs Oportunidades de Evolução)**:
  - **Já Implementado**: O sistema em [[Tables]] já agrupa o consumo por pessoa (`ordersByCustomer`), calculando itens pedidos, % do consumo da mesa e valor proporcional com e sem taxa de serviço (`10%`).
  - **Próximos Passos de Alto Impacto para Bares**:
    1. **Botão de Cobrança Individual Direta na Comanda da Pessoa**: Botão `[ Cobrar Comanda de João (R$ XX,XX) ]` dentro do card de cada pessoa na mesa, abrindo o modal de pagamento já pré-preenchido com o saldo dela e marcando os pedidos daquela pessoa como quitados.
    2. **Seleção Rápida de Comanda Existente**: No momento de lançar novo pedido (PDV ou garçom), listar pílulas/botões das comandas já abertas naquela mesa para evitar redigitar o nome do cliente a cada nova rodada de chopp.
    3. **Impressão de Pré-Conta Individual da Comanda**: Permitir ao garçom imprimir apenas o extrato daquela pessoa que está saindo mais cedo, sem imprimir a soma da mesa inteira.

### 🎛️ 23. Modularidade Total de Canais: Chave Mestra de Salão & Mesas (Modo Dark Kitchen / Distribuidora)
* **Contexto**: Estabelecimentos como distribuidoras de bebidas (ex: ColdBeer), dark kitchens, hamburguerias delivery-only e marmitarias não possuem atendimento presencial com garçom ou mesas físicas. Ter a aba "Salão & Mesas" no menu lateral e o seletor "Mesa / Salão" no PDV gera poluição visual, cliques desnecessários e risco de o operador lançar pedidos em mesas inexistentes por engano.
* **Proposta de Arquitetura (Os 3 Interruptores Mestres de Operação)**:
  - Em **Configurações > Canais de Atendimento / Operação**:
    1. `[x] Entrega (Delivery)` — controla cálculo de taxa de entrega, bairros e motoboys.
    2. `[x] Retirada no Balcão (Takeaway / PDV)` — controla balcão rápido no PDV e retirada pelo cliente.
    3. `[x] Consumo no Local (Salão, Mesas & Comandas)` — chave mestra do módulo de salão (`accepts_dine_in`).
* **Comportamento quando "Salão & Mesas" for DESATIVADO (`accepts_dine_in: false`)**:
  1. **Menu Lateral (Sidebar)**: Oculta compulsoriamente o item **"Salão & Mesas"** (`Tables.jsx`), limpando o menu para a equipe.
  2. **PDV Balcão (`PDV.jsx` / `PDVCart.jsx`)**:
     - Remove o seletor de modo `Balcão | Mesa / Salão` e o seletor de mesas no topo do carrinho.
     - Trava o PDV 100% no modo **Venda Balcão Rápida**, eliminando cliques e indo direto para adicionar itens e pagar.
  3. **Cardápio Online / QR Code (`Menu.jsx`)**:
     - Desativa o modo de leitura de QR Code de mesa (`?table=X` ou `mesa`).
     - Exibe apenas as abas ativas (Delivery e Retirada), impedindo que clientes online tentem abrir mesas falsas.
* **Benefício Comercial**: Torna o SaaS ultra-adaptável. Para um bar ou choperia, é um sistema completo de comandas; para uma distribuidora ou dark kitchen, vira um PDV enxuto e delivery rápido sem excesso de botões.

### 🔗 24. Integração Open Delivery (Padrão Abrasel) — Análise Estratégica & Arquitetura
* **O que é**: Padrão aberto e gratuito da **Abrasel** (APIs REST + OAuth 2.0 + Webhooks/Polling) para conectar PDVs/ERPs (*Merchant*) a marketplaces/apps de pedido (*Ordering App*, como iFood, 99Food, Keeta/outros aderentes) e operadores logísticos sem desenvolver uma integração proprietária diferente para cada canal.
* **Os 2 Papéis Possíveis no [[PedeMuleke]]**:
  1. **Modo PDV / Receptor (mais útil para o lojista)**: O [[PedeMuleke]] recebe pedidos de marketplaces aderentes direto no Kanban ([[Orders]]) e no KDS ([[KDS]]), imprime na térmica e devolve status (`CONFIRMED`, `PREPARING`, `DISPATCHED`, `CONCLUDED`, `CANCELLED`).
  2. **Modo Ordering App (cardápio próprio)**: O [[PedeMuleke]] envia pedidos para outros PDVs grandes (ex.: Linx, Totvs), útil apenas se futuramente quisermos vender só o cardápio para redes grandes.
* **Arquitetura Técnica se for implementar no futuro**:
  - **Edge Functions no Supabase**: `open-delivery-auth` (OAuth 2.0 `client_id`/`client_secret` por loja), `open-delivery-webhook` (recepção de eventos/pedidos e mapeamento para `orders` com idempotência), `open-delivery-sync` (envio de mudanças de status e exportação de cardápio no schema Merchant).
  - **Banco (`tenants` / `open_delivery_integrations`)**: credenciais OAuth encriptadas, `merchant_id`, mapeamento de `external_order_id` e origem do canal no pedido.
* **Veredito Estratégico (Quando Fazer)**:
  - **Não é prioridade para o lançamento inicial**: antes de ter base de lojas ativas, o esforço de homologação/certificação, mapeamento de cardápio externo e suporte a pedidos de terceiros não traz receita direta.
  - **Quando vale muito a pena**: depois de consolidar as primeiras 20–50 lojas no plano **Completo**, oferecer como **módulo/diferencial avançado** (ex.: *"Centralize seus pedidos do iFood/marketplaces + Cardápio Próprio no mesmo PDV/KDS"*), aumentando retenção e ticket médio sem depender só de comissão zero.

### 📱 25. App do Garçom (PWA Mobile-First em `/:slug/garcom`)
* **Estratégia de Distribuição (Zero Custo de Lojas)**:
  - **PWA no mesmo repositório** (`/:slug/garcom`, aproveitando `manifest.webmanifest` e `sw.js` já existentes):
    - **Android (Chrome)**: instala direto pelo navegador ("Instalar aplicativo") em tela cheia, sem precisar pagar/homologar Google Play.
    - **iPhone (Safari)**: "Adicionar à Tela de Início", sem precisar de conta Apple Developer (US$ 99/ano) nem Mac.
  - **Mesmo projeto > Projeto separado**: reaproveita 100% da lógica de [[Tables]], cardápio, complementos/pizzas, [[KDS]], impressão no Spooler e Supabase Realtime sem duplicar código.
* **Fluxo Mobile-First Pensado para o Salão**:
  1. **Login rápido / PIN de garçom**: identificação do atendente sem travar o fluxo e bloqueio automático de telas administrativas/financeiras.
  2. **Grade de Mesas compacta (2–3 colunas)**: status visual (Livre / Ocupada / Aguardando conta), troca de mesa e comandas por pessoa.
  3. **Lançamento em poucos toques**: busca rápida, categorias no topo, modal de complementos/observações e envio imediato para [[KDS]] + impressão térmica por setor.

### 📥 26. Importador Rápido de Cardápio (iFood / Aiqfome / Planilha)
* **Objetivo**: Eliminar o trabalho manual de cadastrar 50–150 produtos na mão ao trazer um restaurante novo para o [[PedeMuleke]].
* **Separação Prática**:
  1. **Importação de Cardápio (Dá para fazer HOJE, sem CNPJ/homologação)**:
     - Botão **"Importar Cardápio"** em [[Products]] / [[SuperAdmin]] aceitando: (a) link público ou JSON/HTML copiado da loja no iFood/Aiqfome (para contornar eventuais bloqueios Cloudflare) e (b) planilha CSV/Excel.
     - Cria automaticamente categorias, produtos, descrições, preços, fotos (opcionalmente subindo para o R2) e grupos de complementos.
  2. **Recebimento de Pedidos ao Vivo (Fase pós-CNPJ)**:
     - Integração oficial via API do **iFood Developer** e API de parceiros do **Aiqfome** (exigem CNPJ e homologação).

### 💳 27. Pagamento no App do Garçom (PIX na Tela + Tap to Pay / Maquininha Smart)
* **PIX na Tela (Qualquer celular, 100% Web/PWA)**:
  - Gerar QR Code PIX dinâmico direto na tela de fechamento do [[Waiter]] via Mercado Pago (já existente) / Pagar.me, com baixa automática via webhook e liberação imediata da mesa.
* **Cartão por Aproximação sem Maquininha (Tap to Pay / SoftPOS)**:
  - Navegador/PWA não tem acesso ao chip NFC PCI por bloqueio de segurança do Android/iOS.
  - Solução possível no futuro: app wrapper Android ou integração via Deep Link com apps certificados (**Mercado Pago Point Tap**, **InfinitePay**, **Stone**) — ou rodar o app do garçom direto em **maquininhas Smart Android** (Stone/PagBank/Mercado Pago).

### 🍽️ 28. Evoluções do App do Garçom & Preparação para Maquininha Smart
* **Catálogo & Lançamento**:
  - Suporte completo a **complementos, adicionais, tamanhos e pizza meio-a-meio** no app do garçom.
  - **Chips rápidos de observação** em 1 toque (`Sem cebola`, `Bem passado`, `Gelo e limão`, `Para viagem`).
  - **Estorno/Cancelamento de item** (com trava/PIN de gerente caso já tenha ido para produção).
* **Operação de Salão**:
  - **Juntar mesas** (ex.: Mesa 4 + Mesa 5) e **transferir item/comanda individual** entre mesas.
  - **Alerta sonoro/vibração** no celular do garçom quando o [[KDS]] marcar o pedido dele como `Pronto` ou quando o cliente chamar pelo QR Code.
* **Integração com Maquininha Smart (Stone P2 / Point Smart / PagBank Smart)**:
  - **Impressão na bobina 58mm embutida** da própria maquininha (pré-conta e recibo sem depender do caixa).
  - **Checkout integrado via SDK/Deep Link** da adquirente (passa cartão/PIX na maquininha e já quita a mesa no [[Waiter]]).

### 👑 29. Garçom Chefe (Maître / Líder de Salão) vs Garçom Normal
* **Conceito**: Criar dois níveis no App do Garçom ([[Waiter]]) usando um novo cargo `garcom_chefe` em **Configurações > Usuários**, mantendo o mesmo aplicativo e destravando controles de liderança/gestão de salão apenas para o Garçom Chefe (e Admin).
* **Central do Garçom Chefe (antes / acima das Mesas)**:
  - **Gerenciar Mesas na hora**: Criar novas mesas (ou mesas extras/temporárias para grupos grandes) e remover/inativar mesas vazias sem depender do PC do caixa.
  - **Relatório ao vivo da Equipe**: Ver faturamento do turno por garçom, nº de mesas atendidas, ticket médio e 10% acumulado de todos os garçons (enquanto o garçom normal vê apenas os próprios números).
  - **Radar do Salão**: Alertas rápidos de mesas paradas há muito tempo sem pedir, chamados de QR Code pendentes e pratos prontos no [[KDS]] aguardando retirada.
* **Alçada Extra dentro das Mesas (Anti-Fraude & Operação)**:
  - **Cancelar / Estornar item enviado** (com motivo obrigatório e registro de quem cancelou) — garçom normal não cancela pedido após envio para cozinha/bar.
  - **Transferir mesa / comanda de outro garçom** (troca de turno ou cobertura).
  - **Receber / Fechar Mesa e Desconto / Isenção de 10%** (opcional: lojas podem deixar o garçom normal apenas lançando pedidos e pedir pré-conta, enquanto o Garçom Chefe fecha e recebe).
  - **Juntar Mesas / Fila de Espera** (fase futura).

### 📊 30. Suíte Completa de Relatórios ERP (Estoque, Vendas, Auditoria & DRE)
* **Já existentes hoje**: Balancete Financeiro (Pagamentos & Canais), Extrato Operacional de Pedidos (com itens), Ranking do Cardápio & Curva ABC, Relatório Contábil de CMV por Produto (Excel/CSV), Inventário Valorizado Bloco H (Excel/CSV), Relatório de 10% dos Garçons e Aba de Movimentações no Estoque.
* **Relatórios ERP importantes para adicionar em sequência**:
  1. **Kardex / Extrato de Movimentações por Item (A4/PDF & CSV)**: Filtro por produto/insumo e período mostrando Saldo Anterior → Entradas → Saídas → Quebras → Saldo Final.
  2. **Consumo de Insumos por Período**: Quanto gastou de cada insumo (`g`, `ml`, `UN`) em receitas vs compras no mês.
  3. **Relatório de Quebras, Perdas & Ajustes (Balanço)**: Itens com divergência no inventário e impacto financeiro em R$.
  4. **Compras por Fornecedor / Notas Fiscais (NF-e)**: Histórico de XMLs importados, total comprado por fornecedor e evolução do preço pago por insumo.
  5. **DRE Gerencial Mensal**: Faturamento Líquido - CMV - Taxas/Impostos - Despesas Financeiras = Lucro Líquido Real.
  6. **Auditoria de Cancelamentos, Estornos & Descontos**: Pedidos cancelados, itens removidos de mesa e descontos aplicados por operador.
  7. **Mapa de Calor / Vendas por Hora e Dia da Semana**: Identificar horários de pico para escala de equipe e Happy Hour.

---

## 🔗 Links Relacionados
* [[00 - 🏠 Inicio]] — Menu Principal
* [[01 - 🗺️ Roadmap & Backlog]] — Tarefas aprovadas e em andamento
* [[03 - 🚀 Especificacao SaaS]] — Modelo de negócio e planos










