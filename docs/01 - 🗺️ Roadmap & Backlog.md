# 🗺️ Roadmap & Backlog Vivo

> **Nota Automática**: Este documento é alimentado e atualizado continuamente durante as nossas conversas de desenvolvimento. Toda nova tarefa, alteração de escopo ou conclusão de funcionalidade é registrada aqui.

---

## 🚀 Em Andamento / Foco Atual

- [x] 📴 **Modo Offline-First no Painel Admin & PDV — Etapa 1 (`AuthContext.jsx`, `offlineDb.js`, `offlineSync.js`, `storage.js`, `PDV.jsx`, `OfflineSyncBanner.jsx`, `sw.js`)**:
  - [x] **Sessão Offline (`AuthContext.jsx`)**: Mantém o usuário autenticado via `localStorage` (`admin_user`) quando abrir/recarregar offline sem expulsar para `/login`.
  - [x] **IndexedDB (`offlineDb.js` + `offlineSync.js`)**: Espelho local de catálogo (`products`, `categories`, `complement_groups`, `complement_items`, `restaurant_tables`, `table_sessions`, `production_sectors`, `orders`) e fila de saída (`offline_outbox` com UUID idempotente + auto-sync ao voltar a internet e detecção de `23505`).
  - [x] **Leitura & Fila no `storage.js` e `PDV.jsx`**: Fallback automático para o IndexedDB na leitura, salvamento local do pedido quando offline (`_offlineQueued`) e barra `OfflineSyncBanner.jsx` no `Layout.jsx` com botão de sincronização manual.
  - [x] **Service Worker (`sw.js`)**: Atualizado para `pedemuleke-admin-v2` salvando a casca da rota visitada (`/__app_shell__`) para abrir o PWA mesmo offline.
- [x] 📴 **Modo Offline — Etapa 2 (Mesas/Comandas & Hub Local no Spooler) (`Tables.jsx`, `offlineDb.js`, `offlineSync.js`, `localHubStore.js`, `server.js`)**:
  - [x] **Mesas & Comandas Offline (`Tables.jsx`)**: Fila `offline_outbox` estendida para RPCs (`runRpcWithOfflineQueue`: `open_table_session`, `create_table_comanda`, `close_table_session`) com estado otimista local e auto-sync FIFO ao reconectar.
  - [x] **Hub Local no `desktop-spooler` (`localHubStore.js`, `server.js`)**: Persistência local atômica (`spooler-local-hub.json`, idempotente por `order.id`) e rotas `POST /local-order` + `GET /local-orders` para imprimir pedidos offline na hora via `dispatchToLocalSpoolerHub` no `PDV.jsx` e `Tables.jsx`.

- [x] 🌐 **Site Institucional Multi-Páginas (`/`, `/solucoes`, `/planos`, `/sobre`) (`SiteShell.jsx`, `LandingPage.jsx`, `SolutionsPage.jsx`, `PlansPage.jsx`, `AboutPage.jsx`, `App.jsx`)**:
  - [x] Criado o site institucional completo com cabeçalho/rodapé compartilhados ([SiteShell.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/marketing/SiteShell.jsx)) e 4 rotas dedicadas: `/` ([LandingPage.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/LandingPage.jsx)), `/solucoes` ([SolutionsPage.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/SolutionsPage.jsx)), `/planos` ([PlansPage.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/PlansPage.jsx) com comparativo completo) e `/sobre` ([AboutPage.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/AboutPage.jsx)), além de animações `framer-motion`, fluxo direto `/login?signup=1` e favicon transparente `/imgs/mascote.png`.

- [ ] 💸 **Pagar & Dividir Conta da Mesa pelo QR Code via PIX (`Menu.jsx`, `Tables.jsx`, Mercado Pago)**:
  - [ ] Permitir que o cliente na mesa (`?mesa=X`) visualize a conta em tempo real, escolha pagar tudo, dividir por pessoa ou pagar apenas sua comanda individual via **PIX automático**, quitando/atualizando a mesa automaticamente no painel.

- [ ] 💳 **Integração Pix Online via Pagar.me (StoneCo) (`Settings.jsx`, `PixOnlineModal.jsx`, Edge Functions)**:
  - [ ] Adicionar o **Pagar.me (StoneCo)** como opção de gateway de **Pix Online** nas configurações de pagamentos da loja (ao lado do Mercado Pago), permitindo gerar **QR Code / Copia e Cola** no cardápio digital e confirmar pedidos automaticamente via webhook.

- [x] 🖥️ **Aplicativo Desktop Windows (.exe) com Spooler Embutido & SQLite Local — Etapa 1 (`desktop-app/`, `desktop-spooler/sqliteStore.js`, `src/lib/offlineDb.js`)**:
  - [x] Criada a estrutura Electron + `electron-builder` em `desktop-app/` para abrir o painel em janela nativa, rodar o `desktop-spooler` embutido via `ELECTRON_RUN_AS_NODE=1` e manter ícone do mascote (`icon.ico`) embutido no `.exe` e na bandeja do Windows.
  - [x] **SQLite Local (`sqliteStore.js` + `sql.js`)**: Criado banco SQLite local em `%APPDATA%\PedeMuleke\pedemuleke.sqlite` com tabelas `catalog_cache` e `offline_outbox`, rotas `/sqlite/*` no `desktop-spooler/server.js` e integração transparente em [offlineDb.js](file:///c:/Users/Davi/Projetos/PedeMuleke/src/lib/offlineDb.js).
  - [x] **Etapa 2 — Pré-carregamento Offline (`offlinePreload.js`, `Layout.jsx`)**: Após o login da loja, pré-carrega em segundo plano os chunks (`PDV`, `Tables`, `Orders`, `KDS`, `CashManagement`, `Products`) no `sw.js` e aquece o catálogo/mesas no IndexedDB + SQLite local.
  - [x] **Etapa 3 — Rede Local do Salão & Auto-Update (`desktop-spooler/server.js`, `SpoolerManagerModal.jsx`, `electron-updater`)**: Spooler liberado na rede local (`0.0.0.0:9100` + `/network/info`), conector de IP do Caixa Mestre no [[01 - 🗺️ Roadmap & Backlog|SpoolerManagerModal.jsx]] para tablets de garçons no Wi-Fi sem internet, e `electron-updater` configurado para `downloads/` no Cloudflare R2.
  - [ ] Subir `PedeMuleke-Setup-1.0.0.exe` e `latest.yml` gerados em `desktop-app/dist-electron/` para `downloads/` no Cloudflare R2.

- [ ] ⚡ **Happy Hour Automático & "Modo Dia de Chuva" (`Products`, `Menu.jsx`)**:
  - [ ] Regras programadas por dia/horário para alteração automática de preços/descontos (ex.: Chopp com valor promocional das 17h às 20h) e botão rápido de **"Movimento Baixo"** no painel para ativar oferta relâmpago em 1 clique.

- [x] 🧾 **Dados Fiscais nos Produtos, Controle de Estoque & Relatório CMV para Contabilidade (`feat/estoque-cmv`, `products`, `Stock.jsx`, `Reports.jsx`)**:
  - [x] **Parte 1 — Banco & Cadastro no Produto (`20261219_stock_and_fiscal_part1.sql`, `Products.jsx`, `sanitizers.js`, `storage.js`)**: Migration salva e aplicada em Homologação (`zecuwijuiqsaoeafonsv`) com colunas opcionais (`track_stock`, `unit`, `stock_qty`, `min_stock_qty`, `cost_price`, `barcode`, `ncm`, `cest`, `cfop`, `csosn`, `origin`, `cst_ibs_cbs`, `c_class_trib`), tabelas `stock_movements` e `stock_supplier_mappings` com RLS multi-tenant, e seção recolhível **"Estoque & Dados Fiscais (Opcional)"** em `Products.jsx`.
  - [x] **Parte 2 — Entrada Manual, Baixa Automática na Venda & Link com Financeiro (`20261219_stock_and_fiscal_part2.sql`, `stockService.js`, `Stock.jsx`, `pages.config.js`, `Layout.jsx`)**: RPCs `register_stock_entry` (com link opcional para `financial_entries`) e `register_stock_adjustment`, trigger de baixa automática com `unit_cost` para CMV na tabela `orders`, serviço puro `stockService.js` e tela de gestão `Stock.jsx` aplicados em Homologação (`zecuwijuiqsaoeafonsv`).
  - [x] **Parte 3 — Importador de XML de Compra (`nfeXmlParser.js`, `NfeXmlImportModal.jsx`, `stockService.js`)**: Leitura de XML NF-e 4.00 no navegador + vínculo persistido em `stock_supplier_mappings` + conversão `CX → UN` + lançamento automático das parcelas `<dup>` no Financeiro.
  - [x] **Parte 4 — Relatório Contábil / CMV & Inventário (`20261219_stock_and_fiscal_part4.sql`, `stockService.js`, `reportExportBuilder.js`, `ReportsCenterTab.jsx`)**: RPCs `get_accounting_cmv_report` e `get_stock_inventory_report` aplicadas em Homologação (`zecuwijuiqsaoeafonsv`) + exportação Excel/CSV na Central de Relatórios (`Reports.jsx`).
  - [x] **Ficha Técnica (Composição) & Guarda de Unidade no XML (`20261220_stock_recipe_and_unit_guard.sql`, `ProductRecipeModal.jsx`, `NfeXmlImportModal.jsx`)**: Tabela `product_stock_recipes` com baixa automática proporcional de insumos na venda (e estorno ao cancelar), além de coluna `supplier_unit` em `stock_supplier_mappings` com alertas visuais quando o fornecedor muda a embalagem ou a unidade da NF-e difere do produto.
  - [x] **Separação Insumos / Matéria-Prima vs Produtos de Venda (`20261229_stock_ingredients_separation.sql`, `Stock.jsx`, `IngredientFormModal.jsx`, `ProductRecipeModal.jsx`)**: Aba dedicada de **Insumos / Matéria-Prima** (`is_ingredient = true`, unidades `ml`, `g`, `UN`, `L`, `KG`, `PCT`, `CX`, `FD`, `GF`, `LT`, `DZ`, calculadora rápida de embalagem), ocultos do cardápio/PDV/garçom, e Ficha Técnica agrupando os insumos com cálculo automático de CMV e margem.
  - [x] **Embalagem de Compra Automática (`20261230_stock_purchase_packaging.sql`, `IngredientFormModal.jsx`, `Stock.jsx`, `stockService.js`)**: Campos `purchase_unit` e `purchase_qty` no insumo (ex.: `1 PCT = 1.000 g` ou `1 GF = 1.000 ml`), exibindo automaticamente o equivalente em pacotes/garrafas no saldo (`1.000 g ≈ 1 PCT`) e pré-preenchendo o modo de entrada por embalagem no modal de Entrada (mantendo opção manual/avulsa).
  - [x] **CMV Sincronizado, Lista de Compras & Balanço de Inventário (`ShoppingListModal.jsx`, `InventoryCountModal.jsx`, `ProductRecipeModal.jsx`, `Stock.jsx`)**: Sincronização automática do CMV da Ficha Técnica no `cost_price` do produto pai, modal de Lista de Compras (cópia formatada para WhatsApp) para itens zerados/abaixo do mínimo e modal de Balanço/Contagem Física em lote com cálculo de quebra/sobra.
  - [x] **Pausa Automática ao Zerar & Fix XML Payables (`20261230_stock_auto_pause_when_zero.sql`, `stockService.js`, `Stock.jsx`)**: Coluna `auto_pause_when_zero` em `products` que oculta automaticamente do cardápio digital ao zerar na venda (e reativa em estorno), além de correção do erro `22P02` em `create_financial_entry` ao importar duplicatas do XML (`sourceId: null`).
  - [x] **Paginação Backend no Histórico do PDV & Extrato de Pedidos com Itens (`PDVOrders.jsx`, `reportExportBuilder.js`, `ReportDocumentPreviewModal.jsx`)**: Paginação real no banco (`.range`, 20 por página, filtro Hoje/Todos) no Histórico do PDV e inclusão da coluna `Itens do Pedido` + classificação correta do canal `Balcão` no Extrato Operacional de Pedidos (A4/PDF e Excel/CSV).
  - [x] **Balanço com Conversão de Unidade & Financeiro Executivo (`InventoryCountModal.jsx`, `Financial.jsx`)**: Seletor de unidade de contagem (`PCT`/`GF`/`KG`/`L`/base) no Balanço de Inventário com exibição da diferença na unidade escolhida, e redesign executivo do Financeiro (KPIs de Saldo Disponível, A Pagar 30d, A Receber, Projeção 30d, alerta de vencidas, distribuição de gastos por categoria e saldos detalhados).
  - [x] **Financeiro Fase 1 — Visão Geral Conta Azul + DRE Gerencial Saipos (`FinancialOverviewTab.jsx`, `FinancialDreTab.jsx`, `Financial.jsx`)**: Módulo Financeiro dividido em 4 abas (`Visão Geral`, `Extrato`, `Contas a Pagar e Receber`, `DRE Gerencial`), com cards `A Receber` / `A Pagar` (`Vencidos`, `Vencem hoje`, `Restante do mês`), gráficos `Fluxo de Caixa Diário` (projeção 15d) e `Entradas vs Saídas`, e DRE mensal comparativo expansível com CMV automático.
  - [x] **Financeiro Fase 2 — Conciliação Bancária, Taxas de Cartão (MDR) & Contas Fixas Recorrentes (`20261230_financial_phase2_reconciliation_and_recurring.sql`, `FinancialReconciliationTab.jsx`, `FinancialRecurringModal.jsx`)**: Aba `Conciliação & Taxas` com conferência 1-clique no extrato pago, configuração de taxas % e prazo `D+` por meio de pagamento com simulação de líquido a receber, e modal `Contas Fixas` com geração mensal idempotente.
  - [x] **Financeiro Fase 3 — Centros de Custo, Plano de Contas, Orçamento & Auditoria (`20261230_financial_phase3_cost_centers_budgets_audit.sql`, `FinancialGovernanceTab.jsx`)**: Aba `Orçamento & Auditoria` com metas mensais por categoria (Orçado vs Realizado), Centros de Custo (`Bar`, `Cozinha`, `Salão`, `Delivery`, `Administrativo`), Plano de Contas customizável e trilha de auditoria imutável via trigger em `financial_entries`.
  - [x] **Importação Bancária (.OFX/.CSV) & Detector de Aumento no XML (`bankStatementParser.js`, `FinancialReconciliationTab.jsx`, `NfeXmlImportModal.jsx`)**: Conciliação automática em lote por extrato `.OFX`/`.CSV` do banco e alerta de alta de preço do fornecedor na NF-e com impacto automático na margem dos pratos/drinks do cardápio.
  - [x] **Conciliação OFX Lado a Lado, Filtro por Conta & Taxas MDR na DRE (`FinancialOverviewTab.jsx`, `FinancialReconciliationTab.jsx`, `FinancialDreTab.jsx`)**: Cards `A receber`/`A pagar` padronizados, conciliação em duas tabelas lado a lado (`Extrato do Banco` ↔ `Lançamentos no Sistema`) com modal de escolha do banco na importação, filtro por conta (`Bancos` vs `Gaveta PDV & Cofre`), botão `+ Lançar`/`Vincular` e DRE conectada às taxas MDR de cartão/Pix com filtros `1 mês`, `3 meses`, `6 meses` e `12 meses`.
  - [x] **Cadastro de Bancos Padrão ERP/SEFAZ & Equipe / Folha de Pagamento (`20270102_financial_bank_erp_fields.sql`, `20270102_financial_employees_payroll.sql`, `FinancialPayrollTab.jsx`, `Financial.jsx`)**: Campos COMPE, agência, conta c/ dígito, CNPJ da instituição (SEFAZ) e máscaras no modal de bancos; nova aba **Equipe & Folha** no Financeiro com cadastro de colaboradores (vinculável a `admin_users`), controle de **Vales/Adiantamentos** com abatimento automático e geração da folha mensal em 1 clique direto no Contas a Pagar e DRE.
  - [ ] **Refinamento & Paridade Financeira com Saipos (`Financial*`)**: Revisar vídeos de referência da Saipos e alinhar fluxos/detalhes visuais no módulo Financeiro & DRE.

- [x] 🧹 **Faxina Automática de Tabelas Temporárias (`20261214_cleanup_ephemeral_logs.sql`, `daily-backup.yml`)**:
  - [x] Criada a função `public.cleanup_ephemeral_logs()` em Produção (`jqwtnzdsaivbjudvjhld`) e Homologação (`zecuwijuiqsaoeafonsv`) para remover `print_jobs` finalizados (> 15 dias) e `whatsapp_otp_codes` expirados (> 2 dias), com `REVOKE` de acesso público (`service_role`/PostgreSQL apenas).
  - [x] Agendada execução diária automática no [[01 - 🗺️ Roadmap & Backlog|daily-backup.yml]] logo após o backup no R2.

- [x] 📱 **App do Garçom PWA (`/:slug/garcom`) + Identificação do Garçom na Comanda (Homologação `feat/app-garcom`)**:
  - [x] **Banco de Dados (`orders.waiter_name`)**: Coluna adicionada em Homologação (`zecuwijuiqsaoeafonsv`) via `20261226_waiter_app_and_waiter_name.sql`.
  - [x] **Cadastro & Redirecionamento**: Cargo `garcom` em [[01 - 🗺️ Roadmap & Backlog|AdminUsersTab.jsx]] / `settingsConstants.js`, redirecionando automaticamente no [[01 - 🗺️ Roadmap & Backlog|AdminLogin.jsx]] para `/:slug/garcom` e travado em modo tela cheia no [Layout.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/Layout.jsx).
  - [x] **Interface Mobile-First & Impressão**: Criada a tela [Waiter.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/Waiter.jsx) sincronizada em tempo real com `Salão & Mesas` (`Tables.jsx`), `KDS` e Spooler, exibindo `Garçom: <nome>` em [ticketFormatter.js](file:///c:/Users/Davi/Projetos/PedeMuleke/desktop-spooler/ticketFormatter.js) e [PrintOrder.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/PrintOrder.jsx).
  - [x] **Suite Completa do Garçom & Preparação Maquininha**: Complementos/tamanhos/pizza meio-a-meio (`ProductDetailModal` / `PizzaBuilderModal`), chips rápidos de observação, cancelamento de pedido, juntar mesas / mover comanda individual, alerta sonoro + vibração no `Pronto` do KDS e chamado de garçom via QR Code (`request_waiter_call` em [Menu.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/Menu.jsx)), PIX dinâmico na tela (`create_table_pix_payment` / `check_table_pix_status` em [mercadopago/index.ts](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/functions/mercadopago/index.ts), exibido somente se a loja tiver Mercado Pago configurado) e fallback de impressão via navegador.
  - [x] **Barra Inferior Multi-Telas (`Mesas`, `Prontos`, `Balcão`, `Meu Turno`)**: Navegação mobile fixa em [Waiter.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/Waiter.jsx) com aba `Prontos` (boqueta condicional quando KDS de salão estiver ativo ou houver pedidos prontos), `Balcão` (venda rápida direta com pagamento) e `Meu Turno` (totais, mesas atendidas, comissão estimada e últimos lançamentos exclusivos do garçom logado).
  - [x] **Garçom Chefe (`garcom_chefe`) com Permissões Granulares (`AdminUsersTab.jsx`, `Settings.jsx`, `Waiter.jsx`, `20261229_head_waiter_role.sql`)**: Novo cargo em Configurações > Usuários com checkboxes opcionais para **Gerenciar Mesas** (`WaiterManageTables` — criar novas mesas e remover mesas livres direto no app) e **Relatório ao Vivo da Equipe** (`WaiterTeamReports` — visualizar faturamento, pedidos, mesas atendidas, ticket médio e 10% de todos os garçons no turno).

- [x] ⚡ **Escalabilidade: Bundle Único do Cardápio Público (`Menu.jsx`, `20261226_scalability_menu_bundle_and_reports_rpc.sql`)**:
  - [x] Consolidada a leitura pública do cardápio (loja via `tenants_public`, categorias, produtos disponíveis, adicionais, grupos/itens de complementos, banners e setores) na RPC `get_public_menu_bundle(p_slug)`, reduzindo 9+ consultas paralelas para 1 única chamada segura (sem `mp_access_token`) com fallback automático.

- [x] ⚡ **Escalabilidade: Paginação & Agregação de Relatórios/Kanban no Banco (`Reports.jsx`, `Orders.jsx`, `20261226_scalability_menu_bundle_and_reports_rpc.sql`)**:
  - [x] Criada a RPC `get_tenant_reports_summary(p_tenant_id, p_start_date, p_end_date)` (protegida por `is_authorized_for_tenant`) e índices `idx_orders_tenant_created_desc` / `idx_products_tenant_available` em Homologação (`zecuwijuiqsaoeafonsv`) e Produção (`jqwtnzdsaivbjudvjhld`), integrada ao [[01 - 🗺️ Roadmap & Backlog|Reports.jsx]] e combinada com paginação sob demanda (`+250` pedidos antigos) no Kanban em [[01 - 🗺️ Roadmap & Backlog|Orders.jsx]].

- [ ] 💎 **Controle de Planos & Trava de Módulos (Delivery `R$ 99,90` / Salão & PDV `R$ 199,90` / Completo `R$ 249,90`) (`tenants`, `Layout.jsx`, `SubscriptionTab.jsx`, `asaas`, `SuperAdmin.jsx`)**:
  - [ ] **Banco (`tenants`)**: Adicionar coluna `plan_tier` (`'delivery' | 'salao_pdv' | 'completo'`), mantendo `'completo'` liberado durante os **7 dias grátis (trial)** e preservando o plano das lojas atuais.
  - [ ] **Regras de Acesso (`planPermissions.js` + `Layout.jsx`)**: Liberar módulos conforme o plano (Delivery: cardápio/kanban/cupons/cashback delivery/1 impressora; Salão & PDV: + PDV/Mesas/QR Code/Múltiplos Setores/Clientes; Completo: + KDS/Gestão de Caixa/Fechamento Cego/Financeiro), exibindo cadeado/tela de upgrade nos bloqueados.
  - [ ] **Asaas & SuperAdmin**: Exibir os 3 cards de planos em [[01 - 🗺️ Roadmap & Backlog|SubscriptionTab.jsx]] / tela de bloqueio com assinatura/upgrade automático via `asaas`, e seletor manual de plano no Drawer do [[01 - 🗺️ Roadmap & Backlog|SuperAdmin.jsx]].

- [x] 📊 **Suíte Completa de Relatórios ERP & DRE Gerencial (`ReportsCenterTab.jsx`, `erpReportsService.js`, `reportExportBuilder.js`, `ReportDocumentPreviewModal.jsx`)**:
  - [x] Central de Relatórios redesenhada em diretório limpo por categorias (**Vendas & Operação**, **Estoque, Compras & CMV**, **Financeiro & Resultado**) com busca rápida, filtro de período e pré-visualização A4/PDF + Excel/CSV em todos os relatórios.
  - [x] Novos relatórios implementados com dados reais: **DRE Gerencial Mensal**, **Kardex (Movimentações)**, **Consumo de Insumos & Compras**, **Quebras/Perdas & Divergências**, **Histórico de Compras & NF-e**, **Horários de Pico & Dias da Semana** e **Auditoria de Cancelamentos & Descontos**, além de pré-visualização A4 para **CMV por Produto** e **Inventário / Bloco H**.

- [ ] 🛒 **Bipador de Código de Barras & Balança no PDV (`PDV.jsx`, `products.barcode`)**:
  - [ ] Leitura rápida por leitor USB (EAN-13) direto no PDV Balcão e suporte a etiquetas de balança (peso/preço) para restaurantes por quilo, açaí e empórios/bares.

- [ ] 🧩 **Ficha Técnica para Complementos & Adicionais (`product_stock_recipes`, `Complements.jsx`)**:
  - [ ] Estender a baixa automática de insumos na venda também para adicionais/complementos pagos (ex.: `+1 carne`, `bacon extra`, `borda recheada`).

- [ ] 🧾 **Emissão Fiscal NFC-e (`feat/fiscal-nfce`, Add-on +R$ 70/mês) (ver [[02 - 💡 Ideias & Brainstorm]])**:
  - [ ] Configuração na loja (Certificado A1 `.pfx` + senha + CSC/Token SEFAZ + Série/Número), Edge Function `emit-nfce` via API Fiscal (Nuvem Fiscal / PlugNotas / Focus NFe) e impressão do DANFE NFC-e no `desktop-spooler`.

- [ ] 🛵 **Integração iFood / aiqfome no Worker Satélite (`Orders.jsx`, `Stock.jsx`) (ver [[02 - 💡 Ideias & Brainstorm]])**:
  - [ ] Receber pedidos dos marketplaces direto no mesmo Kanban, KDS, impressora e baixa de estoque unificada.

- [ ] 💻 **Modo Offline Definitivo: App Desktop Electron `.exe` + SQLite Local (`feat/desktop-electron`) (ver [[02 - 💡 Ideias & Brainstorm]])**:
  - [ ] Empacotar React + Spooler + SQLite local em um único `PedeMuleke-Setup.exe` com sincronização em background para o Supabase.

- [x] 🛟 **Backup & Restauração por Empresa no Painel SuperAdmin (`tenant-backup`, `TenantBackupSection.jsx`, `SuperAdmin.jsx`, `restore-company.js`)**:
  - [x] Criada a Edge Function `tenant-backup` ([supabase/functions/tenant-backup/index.ts](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/functions/tenant-backup/index.ts)) e implantada em Produção (`jqwtnzdsaivbjudvjhld`) e Homologação (`zecuwijuiqsaoeafonsv`), restrita a `super_admin`.
  - [x] Adicionado o bloco **Backup & Restauração da Loja** no Drawer 360° do [[01 - 🗺️ Roadmap & Backlog|SuperAdmin.jsx]] via [TenantBackupSection.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/superadmin/TenantBackupSection.jsx) para exportar `.json` na hora ou subir qualquer `.json` por empresa (inclusive os gerados no R2) com validação de loja e opção de incluir pedidos/cashback.
  - [x] Criado também o script CLI [restore-company.js](file:///c:/Users/Davi/Projetos/PedeMuleke/scripts/restore-company.js) com modo `--dry-run` e `--apply` por `tenant_id`.

- [x] 🎟️ **Cupom Exclusivo de Primeira Compra na Loja (`Coupons.jsx`, `OrderModal.jsx`, `storage.js`, `20261224_coupon_first_order_only.sql`)**:
  - [x] **Banco de Dados (`coupons`)**: Adicionada coluna `first_order_only` (`BOOLEAN NOT NULL DEFAULT false`) e criada a RPC `check_customer_first_order(p_tenant_id, p_phone, p_email)` em Produção (`jqwtnzdsaivbjudvjhld`) e Homologação (`zecuwijuiqsaoeafonsv`).
  - [x] **Painel Admin & Checkout**: Adicionado switch _"Apenas na 1ª compra"_ em [[01 - 🗺️ Roadmap & Backlog|Coupons.jsx]] e validação automática no [[01 - 🗺️ Roadmap & Backlog|OrderModal.jsx]] (exigindo cliente cadastrado via SMS nas lojas reais e liberado na loja `demo`).

- [x] 🚀 **Auto-Cadastro de Lojas ("Crie sua Conta") com Confirmação por E-mail, 7 Dias Grátis & Auto-Checkout Asaas (`AdminLogin.jsx`, `Layout.jsx`, `admin-login/index.ts`, `asaas/index.ts`)**:
  - [x] Adicionado fluxo em 2 passos na tela de login ([[01 - 🗺️ Roadmap & Backlog|AdminLogin.jsx]]) para o empreendedor criar sua própria loja com código/link personalizado, WhatsApp, cidade, e-mail, senha e aceite dos Termos/Privacidade.
  - [x] Implementadas as ações `signup` e `resend_confirmation` na Edge Function `admin-login` (`supabase/functions/admin-login/index.ts`): dispara confirmação por e-mail via Resend/Supabase Auth, cria a loja com **7 dias grátis** (`next_due_date`, `monthly_price: 199.90`) e registra o aceite em `tenant_legal_acceptances`.
  - [x] Adicionada barra do período grátis e auto-pagamento Asaas (CPF/CNPJ + `self_subscribe` em `asaas/index.ts` e [Layout.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/Layout.jsx)) direto no painel e na tela de bloqueio.

- [x] 🧾 **Controle Opcional dos 10% do Garçom por Mesa (`OperationsTab.jsx`, `Settings.jsx`, `Tables.jsx`)**:
  - [x] Adicionado comportamento padrão em _Configurações > Operação & Salão_ (`table_service_fee_default_included`: desmarcada por padrão para o cliente escolher incluir, ou sugerida/marcada podendo tirar).
  - [x] Adicionado seletor em tempo real direto no resumo da conta da mesa em [[01 - 🗺️ Roadmap & Backlog|Tables.jsx]], recalculando na hora o total, saldo restante e divisão por pessoa.
  - [x] Conferência impressa, pré-conta na tela, WhatsApp e fechamento de conta herdam a escolha da mesa, exibindo o total sem taxa de forma transparente quando a taxa estiver ativa e omitindo quando dispensada.

- [x] 👀 **Modo Somente Visual vs Autoatendimento para QR Code das Mesas (`OperationsTab.jsx`, `Settings.jsx`, `Menu.jsx`, `Tables.jsx`)**:
  - [x] Adicionada a opção `QR Code das Mesas apenas para consulta (Somente Visual)` na última posição de _Configurações > Operação & Salão > Fluxo de Pedidos & Esteira de Expedição_ ([[01 - 🗺️ Roadmap & Backlog|OperationsTab.jsx]] / [[01 - 🗺️ Roadmap & Backlog|Settings.jsx]]), salva em `tenants.payment_methods.table_qr_visual_only`.
  - [x] No cardápio com `?mesa=X` ([[01 - 🗺️ Roadmap & Backlog|Menu.jsx]]), removido o card _Atendimento no Salão_; quando o modo visual estiver ativo, oculta carrinho, botões de compra e bloqueia o modal ao clicar no produto, sem afetar Delivery/Retirada.
  - [x] Na impressão dos QR Codes das mesas ([[01 - 🗺️ Roadmap & Backlog|Tables.jsx]]), quando ativo, troca a frase _"Faça seu pedido diretamente da mesa sem esperar garçom!"_ por _"Consulte nosso cardápio digital atualizado"_.

- [x] 🔔 **Pedidos de QR Code da Mesa em `Pendente` com Alarme quando Kanban de Mesa estiver Ativo (`20261202_dine_in_qr_kanban_pending.sql`, `OperationsTab.jsx`)**:
  - [x] Atualizada `create_public_order` em produção ([20261202_dine_in_qr_kanban_pending.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261202_dine_in_qr_kanban_pending.sql)): quando `kanban_show_dine_in` estiver ligado, pedidos feitos pelo cliente no QR Code da mesa chegam como `pendente` no Kanban tocando o alarme para aceite; quando desligado, vão direto como `confirmado` para Impressora/KDS/Mesa.
  - [x] Atualizada a descrição explicativa da opção em [[01 - 🗺️ Roadmap & Backlog|OperationsTab.jsx]].

- [x] 🪙 **Cashback Opcional no PDV Balcão (`20261201_pdv_cashback_support.sql`, `OperationsTab.jsx`, `Settings.jsx`, `PDVPaymentModal.jsx`, `PDV.jsx`)**:
  - [x] Adicionada opção `Permitir Cashback no PDV Balcão (Clientes com Telefone)` em _Configurações > Operação & Salão_ ([[01 - 🗺️ Roadmap & Backlog|OperationsTab.jsx]] / [[01 - 🗺️ Roadmap & Backlog|Settings.jsx]]).
  - [x] Criada a RPC atômica `process_pdv_order_cashback` ([20261201_pdv_cashback_support.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261201_pdv_cashback_support.sql)) no banco de produção e integrado o abatimento/acúmulo no [[01 - 🗺️ Roadmap & Backlog|PDVPaymentModal.jsx]] e [[01 - 🗺️ Roadmap & Backlog|PDV.jsx]] para vendas no balcão com telefone informado.

- [x] 🔐 **Cashback Exclusivo para Clientes Cadastrados no Checkout e no Banco (`OrderModal.jsx`, `Menu.jsx`, `20261201_cashback_require_account.sql`)**:
  - [x] Atualizado [[01 - 🗺️ Roadmap & Backlog|OrderModal.jsx]] para exibir a tag `Clientes Cadastrados`, explicar que o cashback exige conta e oferecer botão direto **"Entrar ou Criar Conta com WhatsApp"** (no card de Cashback e no resumo de valores) sem perder o carrinho.
  - [x] Atualizada a RPC `create_public_order` ([20261201_cashback_require_account.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261201_cashback_require_account.sql)) diretamente no banco de produção (`jqwtnzdsaivbjudvjhld`) para exigir `p_customer_authenticated = true` (ou `auth.uid() IS NOT NULL`) antes de debitar ou creditar cashback.

- [x] 🗺️ **Catálogo de Bairros por Cidade no Supabase & Limpeza de Duplicatas (`20261201_city_neighborhoods_catalog.sql`, `cityNeighborhoods.js`)**:
  - [x] Criada tabela `public.city_neighborhoods` e RPCs `get_city_neighborhoods` / `save_city_neighborhoods` com seed curado de Conselheiro Lafaiete, Congonhas e Ouro Branco (removidos registros inexistentes `"Amigo"`, `"Buena Vista"` e duplicatas `"Residencial ..."`).
  - [x] Atualizado [[01 - 🗺️ Roadmap & Backlog|cityNeighborhoods.js]] para consultar primeiro o Supabase, filtrar Overpass por UF (`ISO3166-2`) e município (`admin_level=8`), validar cidade no fallback Nominatim, aplicar deduplicação normalizada (sem acento/case/prefixo `"Bairro "`), limpar ruídos e salvar automaticamente novas cidades no banco.

- [x] 💰 **Correção de Erro 400 na RPC `create_financial_installments` (`20261201_fix_create_financial_installments.sql`, `financialService.js`)**:
  - [x] Removidas sobrecargas conflitantes de `create_financial_installments`, garantidas colunas de parcelamento/contas em `financial_entries`, adicionado fallback seguro em `resolve_financial_account_id` caso `p_account_id` esteja nulo/obsoleto e validados `p_account_id` / `p_first_due_date` em [[01 - 🗺️ Roadmap & Backlog|financialService.js]].

- [x] 🎟️ **Exibição Completa das Regras dos Cupons para o Cliente (`couponDisplay.js`, `UserProfileSheet.jsx`, `OrderModal.jsx`)**:
  - [x] Criado helper [[01 - 🗺️ Roadmap & Backlog|couponDisplay.js]] para formatar todas as configurações do cupom (porcentagem vs. valor fixo, aplicação no total do pedido vs. produtos selecionados, período de validade `start_date`/`end_date`, limite de usos por cliente/restantes ou usos ilimitados, e valor mínimo).
  - [x] Exibição atualizada na aba de cupons do cliente ([[01 - 🗺️ Roadmap & Backlog|UserProfileSheet.jsx]]) com layout em largura total, badges de status explícito (**`Já utilizado`** / **`Expirado`**), contagem clara de usos restantes/ilimitados e validade, além do resumo ao aplicar o cupom no checkout ([[01 - 🗺️ Roadmap & Backlog|OrderModal.jsx]], com botão de remover cupom).

- [x] ⚡ **Code-Splitting com `React.lazy` e Carregamento Sob Demanda (`pages.config.js`, `App.jsx`, `lazyWithRetry.js`)**:
  - [x] Convertidas todas as rotas de páginas em [[01 - 🗺️ Roadmap & Backlog|pages.config.js]] e [[01 - 🗺️ Roadmap & Backlog|App.jsx]] para carregamento sob demanda via [[01 - 🗺️ Roadmap & Backlog|lazyWithRetry.js]] com `Suspense` e fallback automático de reload único caso um chunk antigo expire após deploy, reduzindo o bundle inicial baixado pelo cliente no cardápio em 4G.

- [x] 📜 **Contrato SaaS B2B, Anexo LGPD/DPA e Aceite Obrigatório no 1º Login (`20261201_tenant_legal_acceptances.sql`, `FirstLoginContractModal.jsx`, `SubscriptionTab.jsx`, `TermsOfUse.jsx`)**:
  - [x] Atualizada a página [[01 - 🗺️ Roadmap & Backlog|TermsOfUse.jsx]] (`/termos`) com **Declaração de Representação**, **Suspensão por Inadimplência (5 dias) e Retenção (30 dias)**, **Limitação de Responsabilidade Civil** e **Anexo LGPD / DPA completo (Controlador vs. Operador, Art. 46 e Art. 18 LGPD, notificação em 48h)**.
  - [x] Criada a tabela `public.tenant_legal_acceptances` e as RPCs `get_tenant_legal_acceptance` e `accept_tenant_legal_terms` ([20261201_tenant_legal_acceptances.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261201_tenant_legal_acceptances.sql)) com captura server-side de IP (`cf-connecting-ip`/`x-forwarded-for`), User-Agent, usuário e versão.
  - [x] Implementado [[01 - 🗺️ Roadmap & Backlog|FirstLoginContractModal.jsx]] integrado ao [[01 - 🗺️ Roadmap & Backlog|Layout.jsx]] bloqueando o primeiro acesso da loja até o aceite eletrônico, painel de consulta e exportação em PDF/impressão ([[01 - 🗺️ Roadmap & Backlog|legalContractPrint.js]]) dentro de _Configurações > Minha Assinatura_ ([[01 - 🗺️ Roadmap & Backlog|SubscriptionTab.jsx]]), além de consulta e botão **"Resetar Aceite"** no drawer do [[01 - 🗺️ Roadmap & Backlog|SuperAdmin.jsx]] ([20261201_superadmin_legal_acceptance_reset.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261201_superadmin_legal_acceptance_reset.sql)).

- [x] 🛡️ **Páginas Legais Públicas (LGPD): Política de Privacidade (`/privacidade`) e Termos de Uso (`/termos`) (`LegalPageShell.jsx`, `PrivacyPolicy.jsx`, `TermsOfUse.jsx`)**:
  - [x] Criadas as páginas [[01 - 🗺️ Roadmap & Backlog|PrivacyPolicy.jsx]] e [[01 - 🗺️ Roadmap & Backlog|TermsOfUse.jsx]] com shell institucional compartilhado ([[01 - 🗺️ Roadmap & Backlog|LegalPageShell.jsx]]), índice rápido lateral, botão de impressão/PDF e conformidade LGPD + regras para lojistas e clientes finais (incluindo tabela transparente de cookies/armazenamento essencial).
  - [x] Registradas as rotas públicas `/privacidade` e `/termos` em [[01 - 🗺️ Roadmap & Backlog|App.jsx]] e [[01 - 🗺️ Roadmap & Backlog|DynamicHead.jsx]] (sem PWA Admin) e adicionados links discretos nos rodapés de [[01 - 🗺️ Roadmap & Backlog|AdminLogin.jsx]] e [[01 - 🗺️ Roadmap & Backlog|Menu.jsx]].

- [x] ✏️ **Chamada Principal da Tela de Login Atualizada para Negócios em Geral (`AdminLogin.jsx`)**:
  - [x] Alterada a headline de _"Gestão completa para o seu delivery"_ para _"Gestão completa para o seu negócio"_ em [[01 - 🗺️ Roadmap & Backlog|AdminLogin.jsx]], refletindo atendimento presencial (salão/balcão) e delivery.

- [x] 📱 **PWA Admin Dinâmico com Nome `PedeMuleke - {Empresa}` e Logo Fixa PedeMuleke (`DynamicHead.jsx`)**:
  - [x] Atualizado [[01 - 🗺️ Roadmap & Backlog|DynamicHead.jsx]] para gerar o manifest dinâmico no Admin com `name: "PedeMuleke - {Empresa}"` (quando logado em uma loja) e `start_url: "/login"`, mantendo **sempre** os ícones da logo PedeMuleke com fundo branco (`/icons/*`) sem sobrescrever por `data:,` ou pela logo do cliente.

- [x] 💬 **Ajuste da Recomendação de Cashback (`OperationsTab.jsx`)**:
  - [x] Atualizada a recomendação do campo `% de Volta por Pedido` para `Recomendado de 0,5% a 5%` (e `min="0.5"` no input) em [[01 - 🗺️ Roadmap & Backlog|OperationsTab.jsx]].

- [x] 📱 **PWA Instalável Exclusivo do Painel Admin (`manifest.webmanifest`, `sw.js`, `index.html`, `main.jsx`)**:
  - [x] **Ícones com Fundo Branco a partir de `mascote.png`**: Gerados ícones em `public/icons/` (`192x192`, `512x512`, `maskable 512x512`, `apple-touch-icon 180x180` e `favicon 64x64`) com fundo branco sólido (`#FFFFFF`) e margem segura.
  - [x] **Abertura Direta no Login Admin (`start_url: "/login"`)**: Configurado [[01 - 🗺️ Roadmap & Backlog|manifest.webmanifest]] com nome _"PedeMuleke Painel Admin"_, modo `standalone` e `scope: "/"` para todas as telas administrativas, removendo o manifest e sem registrar Service Worker nas rotas públicas de cliente (`/menu` e `/myorders`).
  - [x] **Service Worker Seguro (`sw.js`) & Cache Headers**: Network-first para navegações e Cache-first apenas para assets estáticos imutáveis, sem interceptar chamadas do Supabase/APIs externas e com `no-cache` em [[01 - 🗺️ Roadmap & Backlog|_headers]].

- [x] ⏱️ **Formatação de Atraso por Dias, Horas e Minutos no Cronômetro (`OrderCountdownTimer.jsx`)**:
  - [x] Adicionada a função `formatOverdueDuration` em [[01 - 🗺️ Roadmap & Backlog|OrderCountdownTimer.jsx]] para exibir o tempo de atraso de forma legível (`+3d 5h 34m`, `+2h 15m 09s`, ou `+12:34` abaixo de 1h) em vez de acumular milhares de minutos corridos.

- [x] 🪑 **Correção Definitiva de Mesa Voltando a Ficar Ocupada ao Fechar / Liberar (`Tables.jsx`, `close_table_session`) ([20261130_bulletproof_close_table_session.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_bulletproof_close_table_session.sql))**:
  - [x] **Causa Raiz Identificada**:
    1. Em [[01 - 🗺️ Roadmap & Backlog|Tables.jsx]], `handleQuickReleaseTable` e `handleFinalizeSettlement` exibiam `toast.success` otimista _antes_ das chamadas ao banco terminarem e executavam ~8 atualizações sequenciais após o aviso — se o usuário trocasse de página logo em seguida, as queries ficavam incompletas ou a invalidação de cache não rodava, fazendo o retorno à tela ler dados antigos (`open` / `pending`) do `memoryCache`.
    2. A RPC `release_table` era chamada antes de `close_table_session` e travava quando havia pedido em status `'preparando'`.
    3. `close_table_session` mantinha `payment_method = 'comanda_mesa'` (`COALESCE`) e não encerrava eventuais sessões fantasmas nem pedidos vinculados apenas por `table_number`.
  - [x] **Solução Implantada e Testada em Produção**:
    - `close_table_session` atualizada para quitar atomicamente pedidos por `table_session_id` ou `table_number`, substituir `'comanda_mesa'`/`'pagar_no_caixa'` pelo método real pago, encerrar comandas abertas, encerrar todas as sessões abertas daquela mesa física e liberar `restaurant_tables` (`status = 'available'`, `current_session_id = NULL`).
    - [[01 - 🗺️ Roadmap & Backlog|Tables.jsx]] atualizado para aguardar a persistência atômica antes de confirmar sucesso, invalidar caches de mesas/sessões/pedidos no carregamento inicial e após fechar, eliminando o retorno fantasma para `OCUPADA`.

- [x] 💳 **Remoção de "Outros / Não Identificado" e Resolução Real dos Métodos de Pagamento nos Relatórios (`reportsAnalytics.js`, `Reports.jsx`, `PaymentMethodsReport.jsx`)**:
  - [x] Removida a categoria genérica `"Outros / Não Identificado"` em [[01 - 🗺️ Roadmap & Backlog|reportsAnalytics.js]] (`aggregatePaymentMethodsDistribution`) e [[01 - 🗺️ Roadmap & Backlog|PaymentMethodsReport.jsx]].
  - [x] Adicionado mapeamento completo para todos os códigos reais de pagamento (`pix`, `pix_online`, `mercadopago`, `mercado_pago`, `card_delivery`, `cartao_credito`, `cartao_debito`, `dinheiro`, `vale_refeicao`, `comanda_mesa`, `pagar_no_caixa`, `liberacao_rapida`).
  - [x] Integrada a resolução via `tableSessions` em [[01 - 🗺️ Roadmap & Backlog|Reports.jsx]]: pedidos lançados em `comanda_mesa` com sessão fechada passam a refletir os métodos reais pagos no caixa (incluindo divisão proporcional quando a mesa foi paga com múltiplos métodos), mantendo apenas mesas em aberto como `"Comanda / Mesa (Aberto)"`.

- [x] 🛡️ **Auditoria Sênior E2E Completa e Blindagem de Todo o Painel Administrativo em Produção (`ColdBeer` / `jqwtnzdsaivbjudvjhld`) ([20261130_admin_full_audit_and_hardening.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_admin_full_audit_and_hardening.sql), [[02 - 💡 Ideias & Brainstorm]])**:
  - [x] **11 Falhas Críticas e Gargalos Descobertos na Varredura Completa do Admin em Produção**:
    1. **Brecha Crítica de Isolamento Multi-Tenant em `is_authorized_for_tenant`**: A função `SECURITY DEFINER` verificava `current_user = 'postgres'`, que em PostgreSQL é sempre verdadeiro dentro de funções cujo owner é `postgres`, anulando a validação de tenant nas RPCs administrativas. Corrigido para checar `session_user` + `current_setting('role', true)` + `auth.uid()` / `get_auth_tenant_id()`.
    2. **Bloqueio Total em Setores de Produção (`production_sectors`)**: Tabela estava com `ENABLE ROW LEVEL SECURITY` e **0 policies**, impedindo 100% de leitura, criação e edição em _Configurações > Setores & Impressão_, _KDS_ e _Produtos_.
    3. **Spooler Autônomo na Nuvem Ausente (`print_jobs` + 4 RPCs)**: Tabela `print_jobs`, trigger `fn_orders_sync_print_jobs` e RPCs `generate_spooler_pairing_code`, `spooler_pair`, `spooler_poll` e `spooler_ack` não existiam em `jqwtnzdsaivbjudvjhld` (erro 404 ao gerar código de pareamento).
    4. **Suprimento, Sangria e Despesa de Caixa Quebrados (`add_cash_movement` 404)**: RPC `add_cash_movement` estava ausente em produção, impedindo qualquer lançamento manual em `CashManagement.jsx`.
    5. **Crash ao Criar Comanda Individual em Mesas (`create_table_comanda`)**: `table_sessions.payment_details` tinha default `'[]'::jsonb` (array), fazendo `jsonb_set(..., '{comandas}', ...)` falhar com erro `22P02 path element at position 1 is not an integer: "comandas"`.
    6. **Crash ao Pagar Comanda de Mesa (`process_table_payment`) + Cobrança de Item Cancelado**: `process_table_payment` referenciava colunas inexistentes em `cash_movements` (`reason`, `payment_method`, `created_by`), omitia `'extensions'` no `search_path` para `digest()` e filtrava `status <> 'cancelled'` (em inglês), cobrando itens com `status = 'cancelado'`!
    7. **Crash `23502` em Pedidos Presenciais sem Telefone (`orders.customer_phone`)**: `customer_phone` era `NOT NULL` sem default, quebrando lançamentos de mesa/balcão quando o cliente presencial não informava telefone.
    8. **Impossibilidade de Desativar o Frete Grátis (`update_tenant_settings`) + Switches sem Auto-Save (`OperationsTab.jsx`)**: Limpar o campo `free_delivery_threshold` mantinha o valor antigo no banco; switches de Taxa de Serviço, Pizza Meio a Meio e Cashback em [OperationsTab.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/settings/OperationsTab.jsx) agora salvam instantaneamente ao clicar/sair do campo.
    9. **Pedidos Cancelados Inflando Dashboard (`get_sales_metrics`) e Gaveta (`get_financial_overview`)**: Ambos agora filtram `LOWER(COALESCE(status, '')) NOT IN ('cancelado', 'cancelled')`.
    10. **RPCs de Financeiro, Endereços, Perfil e PIX Ausentes (`update_financial_account_name`, `get_customer_addresses`, `save_customer_address`, `delete_customer_address`, `update_customer_name_by_phone`, `get_coupon_usage_count`, `convert_pix_order_to_delivery`)**: Implantadas 100% em produção e policy anônima aberta em `user_addresses` removida.
    11. **5 Edge Functions Verificadas Online (`admin-login`, `r2-upload`, `mercadopago`, `asaas`, `whatsapp-otp`)**: Todas respondendo `200 OK` no preflight CORS e validação JSON íntegra.
  - [x] **Bateria Real de Certificação E2E Executada com o Usuário Admin `rodrigo` da ColdBeer (`10/10` Módulos Aprovados)**:
    - `Auth & JWT`, `Settings Completo`, `Pagamentos & Motoboys`, `Setores & Spooler Cloud E2E`, `Catálogo CRUD Completo`, `Gestão de Caixa (Suprimento/Sangria/Despesa)`, `Salão & Comandas (Ignorando Item Cancelado)`, `Dashboard/Financeiro/CRM`, `Endereços/Perfil` e `Bloqueio Cross-Tenant` — **100% APROVADOS**, `61/61` RPCs presentes e transação revertida mantendo a ColdBeer 100% limpa (`10` pedidos, sequência `10`).

- [x] 🔥 **Auditoria de Estresse, Concorrência Extrema e Blindagem de Alta Carga em Produção (`ColdBeer` / `jqwtnzdsaivbjudvjhld`) ([20261130_stress_hardening_concurrency_and_indexes.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_stress_hardening_concurrency_and_indexes.sql), [[02 - 💡 Ideias & Brainstorm]])**:
  - [x] **Gargalos e Vulnerabilidades Descobertos na 1ª Bateria de Ataque Simultâneo (Pré-Correção)**:
    1. **Vulnerabilidade de Gasto Duplo (Double-Spend) no Cashback**: Sem lock transacional por carteira, 10~15 requisições simultâneas do mesmo cliente liam o mesmo saldo antes do débito, concedendo descontos múltiplos e gerando divergência contábil.
    2. **Falha 100% no Checkout com Cupons (`coupons`)**: A RPC consultava colunas inexistentes (`is_active`, `max_uses`, `max_discount_amount`) em vez do schema real (`active`, `usage_limit`, `apply_to`, `applicable_products`), além da armadilha do PostgreSQL `v_coupon IS NOT NULL` (que retorna `false` se qualquer coluna anulável como `end_date` ou `description` for `NULL`) e ausência de lock `FOR UPDATE` para proteger o limite de usos.
    3. **Falha 100% no Checkout de Mesa / QR Code (`dine_in`)**: A RPC referenciava `active_session_id`, `is_occupied` e `updated_date` em vez de `current_session_id`, `status = 'occupied'`, `updated_at` e `table_number` obrigatório, além de gravar `status = 'aberta'` bloqueado pela trigger `fn_orders_session_comanda_guard` (que exige `'open'`).
    4. **Sobrecarga Órfã `process_order_cashback(text)`**: Removida sobrecarga duplicada legada que gerava risco de ambiguidade `PGRST203` no PostgREST.
    5. **Sequential Scans por Falta de Índices**: Tabelas `order_items`, `coupon_usages` e `product_additionals` não possuíam índices de chave estrangeira para consultas sob carga.
  - [x] **Blindagens Arquiteturais Aplicadas em Produção**:
    - **Anti-Double-Spend Atômico**: `pg_advisory_xact_lock` exclusivo por `(tenant_id, phone)` + `SELECT ... FOR UPDATE` em `customer_cashback_wallets` (zero contenção entre clientes diferentes e 100% de precisão centavo a centavo).
    - **Cupons Concorrentes**: Schema real corrigido + `SELECT ... FOR UPDATE` + flag booleana `v_coupon_valid` + suporte a produtos específicos (`applicable_products`).
    - **Mesas / QR Code Concorrentes**: Schema real corrigido + `SELECT ... FOR UPDATE` em `restaurant_tables` garantindo abertura de uma única sessão `'open'` compartilhada quando vários clientes na mesma mesa pedem juntos.
    - **Idempotência Concorrente (`p_order_id`)**: `pg_advisory_xact_lock` antes do `SELECT/INSERT`, eliminando erros `23505` em cliques duplos ou oscilações de 4G no mesmo milissegundo.
    - **Inserção Vetorizada & 6 Novos Índices B-Tree**: `idx_order_items_order_id`, `idx_order_items_tenant_id`, `idx_coupon_usages_coupon_id`, `idx_product_additionals_tenant_prod`, `idx_table_sessions_table_open` e `idx_orders_clean_phone`.
    - **Alerta Sonoro em Auto-Aceite (`Orders.jsx`)**: Adicionado toque único ordenado (`soundAlert.playOrderChime()` com trava anti-sobreposição) quando pedidos entram já `confirmado` via auto-aceite.
  - [x] **Resultados Certificados Pós-Blindagem na Loja ColdBeer (251 Pedidos Disparados + Base Limpa)**:
    - **Teste 1 (15 Abas Simultâneas Gastando R$ 10,00 de Cashback)**: `15/15` processados, `0` erros, **R$ 0,00 de divergência contábil** (gasto duplo 100% bloqueado).
    - **Teste 2 (15 Pedidos Simultâneos Disputando Cupom `usage_limit = 2`)**: `15/15` pedidos concluídos, `0` crashes, **exatamente 2 cupons concedidos** e 13 sem desconto.
    - **Teste 3 (10 Amigos Simultâneos no QR Code da Mesa 999)**: `10/10` aprovados, **apenas 1 sessão de mesa criada**, todos vinculados à mesma comanda.
    - **Teste 4 (10 Cliques Idênticos Simultâneos `p_order_id`)**: `1` pedido gravado, `9` replays idempotentes limpos, `0` erros de chave primária.
    - **Teste 5 (Pico Extremo — 200 Pedidos Simultâneos em Rajada)**: **200/200 aprovados (`100%` sucesso, `0` falhas)** em **1,55s** (**128,29 pedidos/seg** / **~7.697 pedidos/minuto**), `200` números de pedido únicos, latência mediana `p50 = 476ms`, `p95 = 820ms`, `máx = 925ms`.
    - **Teste 6 (`EXPLAIN ANALYZE` sob carga)**: `0,040ms` em `order_items`, `0,096ms` na fila FIFO do Spooler e `0,089ms` em `coupon_usages` (100% _Index Scan_).
    - **Limpeza Pós-Teste**: Todos os 251 pedidos simulados, carteiras e tabelas temporárias removidos; ColdBeer preservada intacta com seus 10 pedidos originais e sequência em `10`.

- [x] 🎨 **Remoção do Botão WhatsApp e Badge de Status do Cabeçalho no Modal de Rastreamento (`MyOrders.jsx`)**:
  - [x] **Remoção do Botão WhatsApp ("Ajuda no WhatsApp")**:
    - Removido o botão de redirecionamento para o WhatsApp do restaurante no rodapé do modal de rastreamento em tempo real.
    - O botão principal "Fazer Novo Pedido" agora ocupa a largura total (`w-full`), proporcionando um layout limpo, moderno e direto ao ponto.
  - [x] **Remoção da Badge de Status ao lado do Cronômetro**:
    - Removida a tag/badge duplicada que exibia o status do pedido (ex: "Em Preparo", "Pendente") logo ao lado do tempo regressivo (`OrderCountdownTimer`) no cabeçalho do modal.
    - O cabeçalho agora foca exclusivamente no cronômetro regressivo com estimativa em tempo real e na identificação do pedido.

- [x] 🛡️ **Blindagem Arquitetural Definitiva da RPC `create_public_order` no Banco Oficial de Produção (`jqwtnzdsaivbjudvjhld`) ([20261130_bulletproof_create_public_order.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_bulletproof_create_public_order.sql))**:
  - [x] **Diagnóstico da Causa Raiz do Erro `record "v_tenant" has no field "accepts_pickup"`**:
    - Uma migração anterior continha a verificação `IF v_is_pickup AND NOT COALESCE(v_tenant.accepts_pickup, true)`, assumindo um campo que não existe na tabela `public.tenants`.
    - Ao mapear 100% das 68 colunas reais da tabela `tenants`, foi identificado que a coluna oficial de retirada é `accepts_takeaway`. Quando o cliente tentava pedir via balcão ou retirada, o PostgreSQL abortava a transação com erro `400 Bad Request`.
  - [x] **Auditoria Completa de Tipos e Colunas em Toda a Arquitetura de Checkout**:
    - **Tabela `tenants`**: Corrigido para `accepts_takeaway` (substituindo qualquer referência a `accepts_pickup`).
    - **Tabela `products`**: Removida referência à coluna inexistente `sizes` (o catálogo utiliza `pizza_prices` e `price`).
    - **Tabela `categories`**: Removida referência à coluna inexistente `pricing_model` (a regra de precificação de pizza é definida por loja em `tenants.pizza_pricing_rule`).
    - **Tabela `orders`**: Corrigido o campo `change_for` (que é do tipo `numeric` no PostgreSQL) com parser robusto de string monetária para numérico, e garantida a gravação atômica em `orders.items`.
    - **Tabela `order_items`**: Corrigido mapeamento de colunas para `product_price` e envolvido em bloco resiliente.
  - [x] **Testes End-to-End Executados Diretamente no Banco de Produção**:
    - **Teste 1 (Retirada / Balcão)**: Criado pedido com sucesso (`success: true`, status `pendente`, cálculo correto de itens e total).
    - **Teste 2 (Delivery com Abatimento de Cashback)**: Criado pedido com sucesso (`success: true`, status `confirmado` pelo auto-aceite, taxa de entrega calculada, abatimento de R$ 0,45 e cashback acumulado de R$ 1,03 creditado na hora).
    - Cache do PostgREST recarregado com `NOTIFY pgrst, 'reload schema'`.

- [x] 🐛 **Correção de ReferenceError TDZ ao Ativar Abatimento de Cashback (`OrderModal.jsx`)**:
  - [x] **Diagnóstico da Falha**:
    - Ao marcar a opção para abater o saldo de cashback no modal de pagamento, ocorria o erro em tempo de execução `ReferenceError: Cannot access 'Je' before initialization` capturado pelo ErrorBoundary.
    - O cálculo de `effectiveCashbackDiscount = (useCashback && !isDineIn && availableCashbackBalance > 0)` referenciava a variável `isDineIn`, que estava declarada linhas abaixo (`const isDineIn = orderType === 'dine_in'`).
    - Enquanto `useCashback` era `false`, a avaliação em curto-circuito (`false && ...`) nunca tocava em `isDineIn`. Porém, no instante em que o cliente marcava o switch de cashback (`useCashback = true`), o componente re-renderizava e tentava ler `isDineIn` antes de sua inicialização (Temporal Dead Zone).
  - [x] **Correção**:
    - Declaradas as constantes `isDineIn` e `isTakeaway` no topo dos cálculos de valores em [[01 - 🗺️ Roadmap & Backlog|OrderModal.jsx]], antes de qualquer uso condicional de cashback ou frete.
    - Removidas re-declarações redundantes no escopo de submissão.

- [x] 🐛 **Correção de ReferenceError TDZ ao Ativar Abatimento de Cashback (`OrderModal.jsx`)**:
  - [x] **Diagnóstico da Falha**:
    - Ao marcar a opção para abater o saldo de cashback no modal de pagamento, ocorria o erro em tempo de execução `ReferenceError: Cannot access 'Je' before initialization` capturado pelo ErrorBoundary.
    - O cálculo de `effectiveCashbackDiscount = (useCashback && !isDineIn && availableCashbackBalance > 0)` referenciava a variável `isDineIn`, que estava declarada linhas abaixo (`const isDineIn = orderType === 'dine_in'`).
    - Enquanto `useCashback` era `false`, a avaliação em curto-circuito (`false && ...`) nunca tocava em `isDineIn`. Porém, no instante em que o cliente marcava o switch de cashback (`useCashback = true`), o componente re-renderizava e tentava ler `isDineIn` antes de sua inicialização (Temporal Dead Zone).
  - [x] **Correção**:
    - Declaradas as constantes `isDineIn` e `isTakeaway` no topo dos cálculos de valores em [[01 - 🗺️ Roadmap & Backlog|OrderModal.jsx]], antes de qualquer uso condicional de cashback ou frete.
    - Removidas re-declarações redundantes no escopo de submissão.

- [x] ⚙️ **Esclarecimento e Melhoria Visual na Opção de Auto-aceite de Pedidos (`DeliveryFeesTab.jsx`)**:
  - [x] O texto descritivo da opção _"Auto-aceitar Pedidos de Delivery e Retirada"_ em [[01 - 🗺️ Roadmap & Backlog|Configurações > Taxas & Delivery]] foi aprimorado para separar com total clareza a **aprovação de status** da **impressão física**:
    - **O que a opção faz**: Define se o pedido online entra direto com status **Confirmado** (avançando direto para a fila de produção da cozinha/KDS) ou se entra na aba **Pendentes** exigindo que o operador clique em "Aceitar Pedido".
    - **Esclarecimento sobre a Impressão**: Acrescentada nota explicativa destacando que a impressão física dos pedidos segue as regras da sua impressora e do Spooler Desktop (que imprime assim que o pedido é registrado), eliminando a falsa impressão de que essa opção seja o disparador da impressora.
    - Badges atualizadas para `Aprovação Automática` (ativo) e `Aprovação Manual pelo Operador` (desativado).

- [x] 🎁 **Destaque Dinâmico de Frete Grátis no Cardápio & Trava com Aviso Claro de Pedido Mínimo no Checkout (`Menu.jsx`, `OrderModal.jsx`)**:
  - [x] **Card de Entrega do Cardápio com Feedback de Frete Grátis (`Menu.jsx`)**:
    - Quando o restaurante possui `free_delivery_threshold > 0` (ex: R$ 30,00 na ColdBeer):
      - **Antes de atingir o valor**: O card exibe a taxa de entrega mínima calculada e indica `🎁 Grátis acima de R$ X,XX` (ou `${bairro} • Grátis acima de R$ X,XX`). Conforme o cliente adiciona itens ao carrinho, o subtítulo passa a calcular automaticamente em tempo real: `Faltam R$ Y,YY p/ Frete Grátis`.
      - **Ao atingir o valor**: O card atualiza instantaneamente para `Frete do Pedido: Grátis 🎉` (com a taxa anterior riscada) e exibe em destaque verde `✓ Frete Grátis Confirmado!`.
    - Garantida a propagação unificada de `free_delivery_threshold` e `min_order_value` mesclando `tenant` e `settings` para o [[01 - 🗺️ Roadmap & Backlog|OrderModal.jsx]].
  - [x] **Trava Obrigatória e Aviso Visual de Pedido Mínimo no Modal de Pagamento (`OrderModal.jsx`)**:
    - Quando o restaurante configura `min_order_value > 0` (ex: R$ 20,00 na ColdBeer):
      - Se o subtotal em produtos for inferior ao valor mínimo (`isBelowMinOrder`):
        - O botão de confirmação de pedido fica **desativado** (`disabled`), com estilo cinza desabilitado (`cursor-not-allowed`) e rótulo explícito informando o valor mínimo e o valor faltante: `Mínimo: R$ 20,00 (Faltam R$ X,XX)`.
        - Um banner de alerta âmbar no rodapé fixo logo acima dos botões avisa: `Pedido mínimo da loja: R$ 20,00 (Faltam R$ X,XX)`.
        - Na seção de resumo financeiro do pedido, um card informativo explica detalhadamente que a loja exige um pedido mínimo de R$ 20,00 e orienta o cliente a adicionar os itens faltantes.
        - No resumo da taxa de entrega, quando o pedido atinge o frete grátis, é exibida a badge verde `Frete Grátis Confirmado!`, ou a etiqueta `Grátis acima de R$ X,XX` quando abaixo do limite.
        - As validações de envio do formulário (`validateForm` e `handleSubmit`) barram qualquer submissão indevida abaixo do mínimo.

- [x] 🎁 **Destaque Dinâmico de Frete Grátis no Cardápio & Trava com Aviso Claro de Pedido Mínimo no Checkout (`Menu.jsx`, `OrderModal.jsx`)**:
  - [x] **Card de Entrega do Cardápio com Feedback de Frete Grátis (`Menu.jsx`)**:
    - Quando o restaurante possui `free_delivery_threshold > 0` (ex: R$ 30,00 na ColdBeer):
      - **Antes de atingir o valor**: O card exibe a taxa de entrega mínima calculada e indica `🎁 Grátis acima de R$ X,XX` (ou `${bairro} • Grátis acima de R$ X,XX`). Conforme o cliente adiciona itens ao carrinho, o subtítulo passa a calcular automaticamente em tempo real: `Faltam R$ Y,YY p/ Frete Grátis`.
      - **Ao atingir o valor**: O card atualiza instantaneamente para `Frete do Pedido: Grátis 🎉` (com a taxa anterior riscada) e exibe em destaque verde `✓ Frete Grátis Confirmado!`.
    - Garantida a propagação unificada de `free_delivery_threshold` e `min_order_value` mesclando `tenant` e `settings` para o [[01 - 🗺️ Roadmap & Backlog|OrderModal.jsx]].
  - [x] **Trava Obrigatória e Aviso Visual de Pedido Mínimo no Modal de Pagamento (`OrderModal.jsx`)**:
    - Quando o restaurante configura `min_order_value > 0` (ex: R$ 20,00 na ColdBeer):
      - Se o subtotal em produtos for inferior ao valor mínimo (`isBelowMinOrder`):
        - O botão de confirmação de pedido fica **desativado** (`disabled`), com estilo cinza desabilitado (`cursor-not-allowed`) e rótulo explícito informando o valor mínimo e o valor faltante: `Mínimo: R$ 20,00 (Faltam R$ X,XX)`.
        - Um banner de alerta âmbar no rodapé fixo logo acima dos botões avisa: `Pedido mínimo da loja: R$ 20,00 (Faltam R$ X,XX)`.
        - Na seção de resumo financeiro do pedido, um card informativo explica detalhadamente que a loja exige um pedido mínimo de R$ 20,00 e orienta o cliente a adicionar os itens faltantes.
        - No resumo da taxa de entrega, quando o pedido atinge o frete grátis, é exibida a badge verde `Frete Grátis Confirmado!`, ou a etiqueta `Grátis acima de R$ X,XX` quando abaixo do limite.
        - As validações de envio do formulário (`validateForm` e `handleSubmit`) barram qualquer submissão indevida abaixo do mínimo.

- [x] 🚀 **Deploy Crítico das RPCs e Índice de Cashback no Banco Oficial de Produção (`jqwtnzdsaivbjudvjhld`)**:
  - [x] **Diagnóstico da Causa Raiz da Falha em Produção**:
    - As migrações anteriores foram aplicadas no banco de homologação (`zecuwijuiqsaoeafonsv`), enquanto o aplicativo em produção aponta para o projeto oficial `https://jqwtnzdsaivbjudvjhld.supabase.co` (loja ColdBeer `dd356d39-dffd-4c3d-80ed-b6a6fafd6644`).
    - No banco oficial de produção:
      1. A RPC `get_public_orders_by_tokens` **não existia**, causando erro 404 silencioso que deixava a tela "Acompanhar Pedidos" sempre com _"Nenhum pedido encontrado"_.
      2. O índice único parcial `uq_customer_cashback_tx_order_type ON customer_cashback_transactions (order_id, type) WHERE order_id IS NOT NULL` **não existia**, fazendo o `ON CONFLICT` de `process_order_cashback` falhar com erro `42P10` no PostgreSQL ao tentar creditar qualquer cashback.
  - [x] **Execução e Validação Direta no PostgreSQL de Produção (`jqwtnzdsaivbjudvjhld`)**:
    - Criado o índice único `uq_customer_cashback_tx_order_type` em `customer_cashback_transactions`.
    - Deployada a RPC `get_public_orders_by_tokens` com suporte a busca por telefone (`p_phone`), tokens e IDs locais com permissões concedidas para `anon` e `authenticated`.
    - Deployada a RPC `create_public_order` com crédito imediato de cashback e renovação automática da validade.
    - Processado com sucesso o cashback do pedido `#205C4B` (`9f7573ea-48fe-4b51-94d9-c1e583205c4b`) para o cliente Davi (`31982607426`).
    - Validado que a RPC `get_customer_cashback_balance` retorna **R$ 0,45 com 15 dias de validade**.
    - Validado que a RPC `get_public_orders_by_tokens` retorna os 2 pedidos realizados (`#205C4B` de R$ 9,00 e `#51822E` de R$ 15,00).
    - Executado `NOTIFY pgrst, 'reload schema'` para recarregar o cache do PostgREST.

- [x] 🪙 **Crédito Imediato Automático de Cashback ao Criar Pedido (`create_public_order`, `get_customer_cashback_balance`, `20261130_auto_credit_cashback_on_order_create.sql`)**:
  - [x] **Diagnóstico da Causa Raiz do Saldo R$ 0,00 no Perfil**:
    - O card de cashback no perfil do cliente informa _"O valor cai automaticamente na sua conta"_.
    - Contudo, na RPC `create_public_order`, o cálculo de `v_cashback_earned` apenas gravava a coluna do pedido, debitando se houvesse abatimento, mas **nunca creditava na carteira (`customer_cashback_wallets`)**.
    - O crédito estava delegado a um evento secundário em `Orders.jsx` / `KDS.jsx` que só disparava quando o pedido era marcado como "entregue". Como os pedidos de teste permaneciam em status "preparando", o saldo nunca era creditado.
    - Além disso, a validade antiga da carteira havia expirado em 28/11/2026 sem ser renovada pelo novo pedido, fazendo o `get_customer_cashback_balance` retornar R$ 0,00 (`is_expired: true`), e a taxa configurada no tenant estava em `0.5%` em vez de `5.0%`.
  - [x] **Deploy da RPC `create_public_order` com Crédito e Renovação Imediata**:
    - Ao finalizar o pedido pelo cardápio, a RPC agora credita imediatamente o `v_cashback_earned` na carteira do cliente (`customer_cashback_wallets`), insere o registro com `type = 'credit'` em `customer_cashback_transactions` e renova a data de validade (`expires_at = NOW() + validity_days` ou `NULL` para vitalício).
    - Mantida idempotência com `ON CONFLICT (order_id, type) DO NOTHING`, impedindo crédito duplicado se o operador da cozinha finalizar o pedido depois.
    - Atualizada a taxa do tenant PedeMuleke/ColdBeer para `5.0%`.
    - Carteira do cliente Davi (`31982607426`) restaurada e creditada com o cashback pendente do pedido (R$ 2,15), elevando o saldo disponível para **R$ 10,23** com validade renovada para 15 dias.

- [x] 🛵 **Rastreamento em Tempo Real em Formato de Listras e Modal Interativo (`MyOrders.jsx`, RPC `get_public_orders_by_tokens`)**:
  - [x] **Diagnóstico da Causa Raiz do "Nenhum pedido encontrado"**:
    - Em [[01 - 🗺️ Roadmap & Backlog|MyOrders.jsx]], o método de carregamento usava `base44.auth.me()` (descontinuado) em vez de `User.me()`.
    - Ao abrir a tela via menu lateral ou histórico sem parâmetros de URL (`?id=...&token=...`), a busca no Supabase dependia unicamente de `vrumburguer_recent_orders_tokens`. Se o cliente estivesse logado pelo celular (`(31) 98260-7426`), nenhum pedido era retornado mesmo havendo dezenas de pedidos registrados no banco.
  - [x] **Atualização da RPC `get_public_orders_by_tokens` no PostgreSQL Supabase (`20261130_upgrade_get_public_orders_by_tokens.sql`)**:
    - A função agora aceita `p_phone text DEFAULT NULL` e `p_order_ids text[] DEFAULT NULL`.
    - Quando o telefone do cliente é fornecido, pesquisa automaticamente todos os pedidos vinculados ao número (`customer_phone`), além de recuperar pedidos por tracking token e por IDs locais com `SECURITY DEFINER`.
  - [x] **Redesenho da Interface em Listras Elegantes ("Listras")**:
    - Substituídos os cards pesados em bloco inline por uma lista limpa e moderna de listras horizontais clicáveis:
      - Divisão em **Pedidos em Andamento** (com indicador verde pulsante em tempo real) e **Histórico de Pedidos Anteriores**.
      - Cada listra exibe ícone do tipo de entrega (Delivery, Balcão, Mesa), número do pedido `#XXXXXX`, badge de tipo, data/hora em horário de Brasília, resumo de itens, endereço resumido, badge de status e valor total com botão "Rastrear ➔".
  - [x] **Modal Completo de Rastreamento ao Vivo (`Dialog` / `OrderTrackingModal`)**:
    - Ao clicar em qualquer listra, abre o modal de rastreamento com todo o fluxo interativo:
      - Topo em gradiente com número do pedido, badge de status e cronômetro regressivo dinâmico (`OrderCountdownTimer`).
      - Linha do tempo visual animada (Stepper) com 4 etapas: _Recebido_ ➔ _Confirmado / Preparando_ ➔ _A Caminho / Pronto_ ➔ _Entregue_.
      - Card detalhado do destino (Endereço completo de entrega, Mesa ou Balcão).
      - Informações do cliente, WhatsApp e método de pagamento com logotipo oficial da bandeira do cartão.
      - Discriminação dos itens com adicionais e preços.
      - Resumo financeiro (Subtotal, Frete, Desconto, Abatimento de Cashback, Total e destaque do Cashback acumulado).
      - Ações rápidas para "Fazer Novo Pedido" e "Ajuda no WhatsApp" direto com o restaurante.
    - Se o cliente acabou de finalizar um pedido e for redirecionado pelo cardápio (`?id=...`), o modal de rastreamento abre instantaneamente e mantém sincronização em tempo real via polling a cada 12s.

- [x] 🛒 **Correção Crítica no Checkout: Remoção de Coluna Inexistente `is_active` em `products` na RPC `create_public_order` ([20261130_fix_create_public_order_is_active.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_fix_create_public_order_is_active.sql))**:
  - [x] **Diagnóstico da Causa Raiz do Erro ao Finalizar Pedido**:
    - Ao tentar finalizar qualquer pedido pelo cardápio em produção, o PostgreSQL retornava o erro `column "is_active" does not exist` disparado pela RPC `public.create_public_order`.
    - A auditoria revelou que a tabela `products` utiliza a coluna `available BOOLEAN NOT NULL DEFAULT true` e não possui a coluna `is_active`. Na migração anterior de cashback, uma consulta continha `WHERE id = v_prod_id AND tenant_id = p_tenant_id AND is_active = true`, quebrando o checkout.
  - [x] **Deploy e Teste Direto em Produção (`jqwtnzdsaivbjudvjhld.supabase.co`)**:
    - Aplicada a migração [20261130_fix_create_public_order_is_active.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_fix_create_public_order_is_active.sql) no Supabase de produção.
    - Testada a chamada da RPC `create_public_order` com produto real da loja ColdBeer (`products_1794908900376_o2hq1s`), confirmando `success: true`, cálculo correto de cashback acumulado (`cashback_earned: 0.35`) e criação do pedido com sucesso sem nenhum erro.

- [x] 📍 **Sincronização Unificada de Endereços do Cliente entre Perfil e Checkout (`UserProfileSheet.jsx`, `OrderModal.jsx`, `Menu.jsx`, `StoreInfoSheet.jsx`)**:
  - [x] **Diagnóstico da Causa Raiz da Divergência**:
    - No modal de Checkout ([[01 - 🗺️ Roadmap & Backlog|OrderModal.jsx]]), o endereço do cliente era carregado via `fetchCustomerAddresses`, que conta com fallback multinível (RPC Supabase, cache local de `UserAddress.list()`, `localStorage` e histórico de pedidos).
    - No modal de Perfil ([[01 - 🗺️ Roadmap & Backlog|UserProfileSheet.jsx]]), a consulta de endereços ignorava o resolvedor unificado e tentava uma RPC isolada com fallback de tenant incorreto (`a0000000...`), sem consultar o cache local nem o histórico de pedidos. Quando a tabela `user_addresses` na nuvem estava vazia, o perfil exibia _"Nenhum endereço cadastrado"_, mesmo com o endereço aparecendo no checkout.
  - [x] **Unificação da Consulta com `fetchCustomerAddresses`**:
    - `UserProfileSheet.jsx` agora utiliza exatamente a mesma função unificada `fetchCustomerAddresses(userData.phone, userData.email)`.
    - Enriquecido o fluxo com 5 níveis de resolução e resiliência:
      1. RPC segura do Supabase `get_customer_addresses` com o tenant ativo real resolvido dinamicamente.
      2. Fallback local persistente de `UserAddress.list()`.
      3. Fallback do último endereço em LocalStorage (`vrumburguer_last_address` / `pedemuleke_last_address`).
      4. Fallback inteligente a partir do último endereço registrado no histórico de pedidos (`orders`) do cliente.
      5. Auto-sincronização na nuvem via `save_customer_address`, garantindo que endereços resgatados localmente sejam gravados no PostgreSQL do Supabase.
  - [x] **Propagação do Tenant e Eventos Reativos**:
    - `UserProfileSheet.jsx` agora recebe `tenantId` e utiliza `activeTenantId` em todas as operações de cadastro, edição e exclusão de endereço, despachando `customer_address_changed` para manter `Menu.jsx` e `OrderModal.jsx` instantaneamente sincronizados em tempo real.

- [x] 📍 **Sincronização Unificada de Endereços do Cliente entre Perfil e Checkout (`UserProfileSheet.jsx`, `OrderModal.jsx`, `Menu.jsx`, `StoreInfoSheet.jsx`)**:
  - [x] **Diagnóstico da Causa Raiz da Divergência**:
    - No modal de Checkout ([[01 - 🗺️ Roadmap & Backlog|OrderModal.jsx]]), o endereço do cliente era carregado via `fetchCustomerAddresses`, que conta com fallback multinível (RPC Supabase, cache local de `UserAddress.list()`, `localStorage` e histórico de pedidos).
    - No modal de Perfil ([[01 - 🗺️ Roadmap & Backlog|UserProfileSheet.jsx]]), a consulta de endereços ignorava o resolvedor unificado e tentava uma RPC isolada com fallback de tenant incorreto (`a0000000...`), sem consultar o cache local nem o histórico de pedidos. Quando a tabela `user_addresses` na nuvem estava vazia, o perfil exibia _"Nenhum endereço cadastrado"_, mesmo com o endereço aparecendo no checkout.
  - [x] **Unificação da Consulta com `fetchCustomerAddresses`**:
    - `UserProfileSheet.jsx` agora utiliza exatamente a mesma função unificada `fetchCustomerAddresses(userData.phone, userData.email)`.
    - Enriquecido o fluxo com 5 níveis de resolução e resiliência:
      1. RPC segura do Supabase `get_customer_addresses` com o tenant ativo real resolvido dinamicamente.
      2. Fallback local persistente de `UserAddress.list()`.
      3. Fallback do último endereço em LocalStorage (`vrumburguer_last_address` / `pedemuleke_last_address`).
      4. Fallback inteligente a partir do último endereço registrado no histórico de pedidos (`orders`) do cliente.
      5. Auto-sincronização na nuvem via `save_customer_address`, garantindo que endereços resgatados localmente sejam gravados no PostgreSQL do Supabase.
  - [x] **Propagação do Tenant e Eventos Reativos**:
    - `UserProfileSheet.jsx` agora recebe `tenantId` e utiliza `activeTenantId` em todas as operações de cadastro, edição e exclusão de endereço, despachando `customer_address_changed` para manter `Menu.jsx` e `OrderModal.jsx` instantaneamente sincronizados em tempo real.

- [x] 🪙 **Aprimoramento do Programa de Fidelidade & Cashback Sem Limite de Abatimento (`OperationsTab.jsx`, `OrderModal.jsx`, `UserProfileSheet.jsx`, `ClientDetailDrawer.jsx`, RPCs `get_customer_cashback_balance`, `process_order_cashback`, `create_public_order`)**:
  - [x] **Opção Sem Limite de Abatimento (0% ou 100%)**:
    - O lojista agora pode definir `0` ou `100` em _Limite de Abatimento_ em [[01 - 🗺️ Roadmap & Backlog|Configurações > Operação & Canais]] ([OperationsTab.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/settings/OperationsTab.jsx)), exibindo a badge verde _"Sem limite (100%)"_ e a legenda informativa _"Digite 0 ou 100 para abater até 100% do pedido"_.
    - As RPCs do PostgreSQL ([20261130_cashback_no_limit_and_expiration.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_cashback_no_limit_and_expiration.sql)) tratam valores `<= 0` ou `>= 100` como `100.0%`, permitindo a quitação integral do subtotal do pedido com cashback.
  - [x] **Exibição Inteligente da Validade & Contagem Regressiva de Dias para o Cliente**:
    - Onde quer que o saldo de cashback do cliente seja apresentado:
      - Em [[01 - 🗺️ Roadmap & Backlog|Meu Perfil / Carteira]] ([UserProfileSheet.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/menu/UserProfileSheet.jsx)): Se possuir validade configurada, exibe badge destacada com a contagem exata de dias restantes (_"Vence em X dias"_, _"Vence amanhã (1 dia)"_ ou _"Expira hoje"_). Se a loja configurou 0 dias de validade, exibe _"Saldo vitalício"_.
      - No [[01 - 🗺️ Roadmap & Backlog|Checkout / Finalização de Pedido]] ([OrderModal.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/menu/OrderModal.jsx)): Adicionado card interativo dedicado de Cashback com interruptor (switch) para abater o saldo disponível da compra respeitando as regras do lojista (com trava percentual ou sem limite de 100%), exibindo os dias restantes de validade e o cálculo transparente no resumo financeiro.
      - Na [[01 - 🗺️ Roadmap & Backlog|Gaveta de Detalhes do Cliente]] ([ClientDetailDrawer.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/ClientDetailDrawer.jsx)): Visão enriquecida para o operador da loja, exibindo a data de validade formatada e a contagem de dias restantes (`X dias restantes`).
  - [x] **Auditoria e Testes em Produção no Banco Supabase (`jqwtnzdsaivbjudvjhld.supabase.co`)**:
    - Validado cálculo de expiração com renovação por pedido (`expires_at = NOW() + validity_days`).
    - Validado que carteiras expiradas retornam `balance: 0`, `is_expired: true` e `days_left: 0`.
    - Validado que `validity_days = 0` gera saldo vitalício (`expires_at = NULL`).
    - Validado abatimento de 100% sem trava quando `cashback_max_discount_percentage` está configurado para 0 ou 100%.

- [x] 🧹 **Desduplicação de Configuração de Salão & Mesas (`OperationsTab.jsx`)**:
  - [x] **Remoção da Chave Redundante**: Removido o interruptor repetido "Atendimento em Mesas, Salão & Comandas" da aba _Operação & Canais_ ([OperationsTab.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/settings/OperationsTab.jsx)), mantendo a configuração centralizada exclusivamente na aba _Canais & Entregas_ ([DeliveryFeesTab.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/settings/DeliveryFeesTab.jsx)), evitando redundâncias na interface e divergência de estado.

- [x] 🧭 **Posicionamento do KDS na Barra de Navegação Lateral (`Layout.jsx`)**:
  - [x] **Reorganização de Fluxo Operacional**: Movido o item **KDS** (`Flame`) para ficar imediatamente abaixo de **Salão & Mesas** (`UtensilsCrossed`) e acima de Clientes/Produtos, agrupando todas as praças operacionais presenciais de atendimento e cozinha em sequência lógica.

- [x] 📺 **Suporte a Vendas Rápidas de Balcão no KDS (`kds_show_pos`) (`KDS.jsx`, `OperationsTab.jsx`, `Settings.jsx`, `settingsSchema.js`, `update_tenant_settings`, `tenants_public`)**:
  - [x] **Adição da Coluna e Sincronização no Banco de Produção**:
    - Aplicada a migração [20261130_add_kds_show_pos.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_add_kds_show_pos.sql) no Supabase de produção (`jqwtnzdsaivbjudvjhld.supabase.co`).
    - Adicionada a coluna `kds_show_pos BOOLEAN DEFAULT true` na tabela `public.tenants` e exposta na view `public.tenants_public`.
    - Atualizada a RPC `public.update_tenant_settings` para persistir `kds_show_pos`.
    - Ativado `kds_show_pos = true` na loja ColdBeer.
  - [x] **Opção em Configurações > Operação e Canais**:
    - Adicionado o interruptor reativo _"Enviar vendas rápidas do PDV Balcão para a tela do KDS"_ em [OperationsTab.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/settings/OperationsTab.jsx) com suporte a salvamento instantâneo via `handleInstantToggle`.
    - Adicionada a validação do campo em [settingsSchema.js](file:///c:/Users/Davi/Projetos/PedeMuleke/src/schemas/settingsSchema.js) e estado correspondente em [Settings.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/Settings.jsx).
  - [x] **Filtragem e Roteamento Inteligente no KDS (`KDS.jsx`)**:
    - A esteira do [KDS.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/KDS.jsx) agora consulta `kds_show_pos`. Quando desligado, as vendas balcão (`pickup`) vão exclusivamente para impressão direta; quando ligado (padrão), fluem diretamente para os monitores das praças (cozinha, bar, etc.) para preparo e expedição.

- [x] 🔀 **Ativação e Persistência do Fluxo de Pedidos & Esteira de Expedição (`Settings.jsx`, `OperationsTab.jsx`, `update_tenant_settings`, `Orders.jsx`)**:
  - [x] **Diagnóstico da Causa Raiz do Não-Salvamento das Chaves Operacionais**: Ao ativar "Exibir pedidos de Salão & Mesas na esteira de Pedidos (Kanban)" (`kanban_show_dine_in`) ou "Exibir vendas rápidas do PDV Balcão na esteira de Pedidos (Kanban)" (`kanban_show_pos`), os switches não persistiam ou revertiam após recarregar a tela. Duas falhas foram identificadas:
    1. A RPC do PostgreSQL `public.update_tenant_settings` omitia as colunas `kanban_show_dine_in`, `kanban_show_pos`, `kds_show_dine_in`, `blind_cash_closing`, `auto_accept_delivery`, `business_day_cutoff_time`, `accepts_dine_in` e `pizza_pricing_rule` da sua cláusula de `UPDATE`, ignorando-as silenciosamente.
    2. O componente [OperationsTab.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/settings/OperationsTab.jsx) alterava apenas estado local React sem salvar de imediato, dependendo de o usuário localizar o botão "Salvar Alterações" no topo da página.
  - [x] **Deploy da Migração [20261130_fix_update_tenant_settings_rpc.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_fix_update_tenant_settings_rpc.sql)**:
    - Atualizada a função `public.update_tenant_settings` para persistir todas as colunas operacionais da tabela `tenants`.
    - Garantidas as permissões de execução para `authenticated`, `service_role` e `anon` com recarga do cache do PostgREST.
    - Ativadas as flags `kanban_show_dine_in = true` e `kanban_show_pos = true` diretamente para a loja ColdBeer (`dd356d39-dffd-4c3d-80ed-b6a6fafd6644`) no banco de produção.
  - [x] **Salvamento Instantâneo com Feedback Imediato (Toggle Reativo)**:
    - Implementada a função `handleInstantToggle` em [Settings.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/Settings.jsx) e repassada a [OperationsTab.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/settings/OperationsTab.jsx).
    - Ao alternar qualquer switch em "Fluxo de Pedidos & Esteira de Expedição", a alteração é persistida imediatamente via RPC no Supabase com notificação de toast ("Configuração atualizada com sucesso!"), sem exigir salvamento manual no topo da tela.

- [x] 🍽️ **Correção da Liberação de Mesas e Fechamento de Sessão em Produção (`Tables.jsx`, `close_table_session`, `release_table`, `fn_orders_session_comanda_guard`)**:
  - [x] **Diagnóstico da Causa Raiz do "Revert" da Mesa Ocupada**: Ao tentar liberar ou fechar uma mesa no painel, a UI aplicava atualização otimista temporária, mas na sequência a mesa voltava para `occupied`. A auditoria profunda no PostgreSQL revelou dois bloqueios simultâneos:
    1. A trigger `fn_orders_session_comanda_guard` em `orders` barrava comandos de `UPDATE` com `Não é permitido lançar pedidos em uma sessão de mesa fechada ou inexistente`, impedindo que os pedidos vinculados tivessem o `payment_status` atualizado para `paid` ao fechar a mesa.
    2. A procedure `release_table` tentava atualizar a coluna `current_session_id` que não existia em `restaurant_tables`, abortando a transação.
  - [x] **Deploy da Migração [20261130_fix_table_release_and_order_guard.sql](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/migrations/20261130_fix_table_release_and_order_guard.sql)**:
    - Adicionada a coluna `current_session_id UUID` na tabela `restaurant_tables`.
    - Ajustada a trigger `fn_orders_session_comanda_guard` para permitir `UPDATE` de pedidos existentes na mesma sessão (liquidação/quitação e troca de comanda), restringindo a validação de sessão aberta apenas para novas inserções (`INSERT`) ou migrações de sessão.
    - Atualizadas `close_table_session` e `release_table` para liquidar os pedidos em aberto (`payment_status = 'paid'`, `status = 'entregue'`), fechar a sessão e desocupar a mesa de forma atômica.
  - [x] **Saneamento e Liberação em Produção**: Sessão pendente da Mesa 1 encerrada com sucesso, pedido liquidado e mesa desocupada para `available` em tempo real.

- [x] 🪟 **Correção de Camadas, Empilhamento e Posição do Modal de Login por SMS no Checkout (`WhatsAppAuthModal.jsx`, `dialog.jsx`, `OrderModal.jsx`)**:
  - [x] **Eliminação do Conflito de Classes CSS no Tailwind (`relative` vs `fixed`)**: Identificada a causa raiz de o modal de autenticação por SMS ("Já tem conta? Entrar") sumir da tela ao ser clicado no checkout. O `WhatsAppAuthModal.jsx` continha a classe `relative`, que no resolvedor `tailwind-merge` (`cn`) anulava o `position: fixed` herdado de `DialogPrimitive.Content`. Sem `fixed`, o conteúdo do modal era empurrado para o final da página (fora do viewport), enquanto o backdrop `fixed inset-0 bg-black/80` cobria e escurecia a tela sem mostrar nada.
  - [x] **Hierarquia de Camadas e Z-Index Estrito (`z-[55]` e `z-[60]`)**: Adicionado suporte à prop `overlayClassName` em [dialog.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/ui/dialog.jsx) e atribuído `overlayClassName="z-[55]"` com `className="fixed z-[60] ..."` em [WhatsAppAuthModal.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/menu/WhatsAppAuthModal.jsx). O modal de SMS agora abre perfeitamente centralizado e destacado à frente do modal principal de finalização do pedido (`z-50`).

- [x] 📲 **Estabilização & Alta Disponibilidade do Envio de Código SMS OTP (`UserProfileSheet.jsx`, `WhatsAppAuthModal.jsx`, `OrderModal.jsx`, `whatsappOtpService.js`, `whatsapp-otp/index.ts`, RPC `request_whatsapp_otp`, RPC `verify_whatsapp_otp`)**:
  - [x] **Eliminação de Travamento/Timeout no Frontend (`whatsappOtpService.js`)**: Implementada a função utilitária `fetchOtpWithTimeout` com limite estrito de 7 segundos (`AbortController`) tanto para o envio (`send_otp`) quanto para a verificação (`verify_otp`). Caso o endpoint principal falhe ou demore, aciona o fallback instantaneamente, impedindo que o botão fique em "Enviando..." indefinidamente.
  - [x] **Correção da Foreign Key e Resolução Dinâmica de Tenant nos Dois Ambientes Supabase (`zecuwijuiqsaoeafonsv` e `jqwtnzdsaivbjudvjhld`)**: Identificado que na base `zecuwijuiqsaoeafonsv`, a RPC `request_whatsapp_otp` e a RPC `verify_whatsapp_otp` ainda continham o fallback estático para o UUID inexistente `'a0000000-0000-0000-0000-000000000001'`, disparando erro 400 (`whatsapp_otp_codes_tenant_id_fkey`). Atualizadas ambas as funções SQL em produção para resolver o tenant dinamicamente via `ORDER BY created_date ASC LIMIT 1`, garantindo integridade e resposta imediata (<2s) via gateway Comtele SMS.
  - [x] **Diagnóstico e Correção da Falha Crítica de Foreign Key em Produção (`jqwtnzdsaivbjudvjhld`)**: Identificada a causa raiz de envios intermitentes. A RPC `request_whatsapp_otp` possuía fallback para o UUID fictício `a0000000-0000-0000-0000-000000000001` (inexistente em produção), disparando violação da constraint `whatsapp_otp_codes_tenant_id_fkey` e abortando o envio com erro 400. Corrigida a RPC no PostgreSQL de produção para resolver o tenant de forma segura contra a tabela `tenants`.
  - [x] **Repasse Explícito de `tenantId` no Frontend**: Atualizados [UserProfileSheet.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/menu/UserProfileSheet.jsx), [WhatsAppAuthModal.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/menu/WhatsAppAuthModal.jsx) e [OrderModal.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/menu/OrderModal.jsx) para sempre passar o `tenantId` da sessão ativa, garantindo consistência multi-tenant em todos os pontos de autenticação do cliente.
  - [x] **Ajuste Sensato de Rate Limiting e Cooldown Anti-Bloqueio**: Substituída a escala anterior excessivamente punitiva (que travava o usuário por 5 a 10 minutos após 2 tentativas) por uma escada suave e amigável: 40s (1ª solicitação) -> 60s (2ª) -> 60s (3ª) -> 90s (4ª). O lojista e seus clientes agora conseguem reenviar o código em segundos sem enfrentar bloqueios demorados.
  - [x] **Auditoria do Gateway Comtele & Deploy da Edge Function**: Confirmado saldo positivo ativo (R$ 49,44 / ~550 SMS) na Comtele, deploy da versão otimizada da Edge Function `whatsapp-otp` no Supabase oficial de produção e teste ponta a ponta com resposta HTTP 200 `success: true`.

- [x] 🎛️ **Modularização dos 3 Canais de Venda & Chave Mestra de Salão e Mesas (`accepts_dine_in`) (`Settings.jsx`, `OperationsTab.jsx`, `DeliveryFeesTab.jsx`, `PDV.jsx`, `PDVCart.jsx`, `Menu.jsx`, `OrderModal.jsx`, `SuperAdmin.jsx`)**:
  - [x] **Interruptor Mestre em Configurações > Operação e Canais**: Adicionado o controle de ativação "Atendimento em Mesas, Salão & Comandas" (`accepts_dine_in`) com sincronização automática em `tenants`.
  - [x] **PDV Balcão Puro e Desobstruído (`PDV.jsx`, `PDVCart.jsx`)**: Quando o lojista desativa mesas, o PDV oculta completamente o seletor `Balcão | Mesa / Salão` e o seletor de mesas no cabeçalho do carrinho. O PDV opera 100% focado no Balcão rápido, economizando espaço em tela e eliminando cliques acidentais em mesas inexistentes.
  - [x] **Ocultação da Aba no Menu Lateral (`Layout.jsx`)**: A aba "Salão & Mesas" fica oculta na barra lateral caso `accepts_dine_in === false`, além de redirecionar com segurança caso um operador tente acessar a rota manualmente.
  - [x] **Desativação de QR Code no Cardápio (`Menu.jsx`, `OrderModal.jsx`)**: Se o salão estiver desativado, o cardápio ignora o parâmetro `?mesa=X`, remove a tarja de mesa ativa e desabilita a aba "Na Mesa" no checkout público, aceitando apenas Delivery e Retirada.
  - [x] **Gestão Completa no SuperAdmin (`SuperAdmin.jsx`)**: Inclusão do canal "🍽️ Salão & Mesas" nos modais de criação, edição e drawer de detalhes da empresa, permitindo definir se novas empresas nascem com salão ativo ou desligado.

- [x] ⚡ **Estabilização de Estado, Persistência Contínua de Telas & Eliminação de Recarregamento Involuntário (`AuthContext.jsx`, `Layout.jsx`, `PDV.jsx`, `Orders.jsx`, `Settings.jsx`)**:
  - [x] **Eliminação de Recarregamento Fantasma ao Alternar Abas no Navegador (`AuthContext.jsx`)**: Corrigido o disparo falso de `SIGNED_IN` do GoTrue ao trocar de aba no navegador, que executava `setIsLoadingAuth(true)` e desmontava o componente raiz com `<LoadingSpinner />`. Blindagem com `userRef` garantindo que o loading só ocorra na carga inicial fria.
  - [x] **Compatibilidade de Código e Slug na Guarda Anti-Cross-Tenant (`Layout.jsx`)**: Rota agora valida tanto por `tenant_slug` quanto por `tenant_code`, impedindo redirecionamentos involuntários para o dashboard ao usar URLs numéricas como `/11/pdv`.
  - [x] **Persistência de Rascunho no PDV (`PDV.jsx`)**: Carrinho, cliente, telefone, e-mail, tipo de entrega e mesa são persistidos no `localStorage` (`pdv_draft_*`), mantendo tudo intacto mesmo se o operador trocar de aba no menu lateral ou recarregar.
  - [x] **Persistência de Sub-abas Ativas (`Orders.jsx`, `Settings.jsx`)**: Manutenção da aba selecionada no `sessionStorage` (`admin_orders_tab`, `admin_settings_tab`).
  - [x] **Enquadramento Perfeito do PDV no Viewport (`Layout.jsx`, `PDVCart.jsx`)**: Bloqueio de overflow no layout do PDV para garantir que o botão "Finalizar Pedido" fique perfeitamente visível e acessível acima da barra de tarefas do Windows.

- [x] ⚡ **Estabilização de Estado, Persistência Contínua de Telas & Eliminação de Recarregamento Involuntário (`AuthContext.jsx`, `Layout.jsx`, `PDV.jsx`, `Orders.jsx`, `Settings.jsx`)**:
  - [x] **Eliminação de Recarregamento Fantasma ao Alternar Abas no Navegador (`AuthContext.jsx`)**: Corrigido o disparo falso de `SIGNED_IN` do GoTrue ao trocar de aba no navegador, que executava `setIsLoadingAuth(true)` e desmontava o componente raiz com `<LoadingSpinner />`. Blindagem com `userRef` garantindo que o loading só ocorra na carga inicial fria.
  - [x] **Compatibilidade de Código e Slug na Guarda Anti-Cross-Tenant (`Layout.jsx`)**: Rota agora valida tanto por `tenant_slug` quanto por `tenant_code`, impedindo redirecionamentos involuntários para o dashboard ao usar URLs numéricas como `/11/pdv`.
  - [x] **Persistência de Rascunho no PDV (`PDV.jsx`)**: Carrinho, cliente, telefone, e-mail, tipo de entrega e mesa são persistidos no `localStorage` (`pdv_draft_*`), mantendo tudo intacto mesmo se o operador trocar de aba no menu lateral ou recarregar.
  - [x] **Persistência de Sub-abas Ativas (`Orders.jsx`, `Settings.jsx`)**: Manutenção da aba selecionada no `sessionStorage` (`admin_orders_tab`, `admin_settings_tab`).
  - [x] **Enquadramento Perfeito do PDV no Viewport (`Layout.jsx`, `PDVCart.jsx`)**: Bloqueio de overflow no layout do PDV para garantir que o botão "Finalizar Pedido" fique perfeitamente visível e acessível acima da barra de tarefas do Windows.

- [x] 🍽️ **Módulo Profissional de Salão, Mesas, Comandas, Rateios Compartilhados e Pagamentos (`Tables.jsx`, `RestaurantTable.js`, `MIGRATION_PROFESSIONAL_TABLES_COMANDAS.sql`)**:
  - [x] **Arquitetura Relacional & Integridade Financeira no Banco de Dados (`PostgreSQL` / `Supabase`)**:
    - [x] Criação das tabelas relacionais oficiais multi-tenant: `table_comandas`, `table_payments`, `table_payment_allocations`, `table_payment_refunds`, `table_payment_refund_allocations`.
    - [x] Isolamento estrito de tenant com constraints compostas `(tenant_id, ...)` e `ON DELETE RESTRICT` em comandas, pagamentos e alocações (zero desaparecimento acidental de dados financeiros).
    - [x] Trigger `trg_orders_session_comanda_guard` em `orders` impedindo lançamento de itens em sessões fechadas ou comandas canceladas.
    - [x] RLS ativado com políticas restritivas e revogação de inserções/atualizações diretas via REST (`REVOKE INSERT, UPDATE, DELETE FROM authenticated, anon`), forçando o tráfego estritamente por RPCs transacionais seguras.
  - [x] **Motor Transacional de Pagamentos, Estornos e Liberação de Mesa (`Security Definer RPCs`)**:
    - [x] **RPC `process_table_payment`**: Hierarquia canônica de locks anti-deadlock (`cash_sessions` -> `restaurant_tables` -> `table_sessions` -> `table_comandas (id ASC)`), verificação de idempotência em duplo check (antes e após os locks), canonicalização de payload JSON com hash SHA-256 e gravação simultânea em `table_payments`, `table_payment_allocations`, `cash_movements` e retrocompatibilidade com `payment_details->'payments'`.
    - [x] **RPC `refund_table_payment`**: Estorno parcial e total auditado com rateio comanda a comanda (`table_payment_refund_allocations`), sangria (`bleed`) no caixa ativo e reabertura automática de comanda se e somente se o saldo pós-estorno for devedor (`balance > 0`).
    - [x] **RPC `release_table`**: Validação estrita impedindo liberação com pedidos pendentes na cozinha/KDS ou com comandas com saldo devedor pendente.
    - [x] **RPCs `create_table_comanda` e `update_table_comanda_name`**: Gestão segura e concorrente de comandas individuais com nomes automáticos (`Comanda 01`, `Comanda 02`...).
  - [x] **Backfill Idempotente & Auditoria de Dados Legados (`sp_backfill_table_comandas_idempotent`)**:
    - [x] Migração de comandas e pagamentos históricos armazenados em JSONB sem duplicidade (`legacy_source_key` estável).
    - [x] Auditoria de pedidos e pagamentos ambíguos em tabelas segregadas (`migration_unlinked_orders_log`, `migration_unallocated_payments_log` e `migration_divergent_records_log`), com zero suposição arbitrária via `MIN(id)` e compatibilidade com pagamentos históricos sem caixa comprovado.
    - [x] Execução e validação completa tanto em homologação (`zecuwijuiqsaoeafonsv`) quanto em produção (`jqwtnzdsaivbjudvjhld`).
  - [x] **Evolução da Interface do Salão (`Tables.jsx`)**:
    - [x] **Abertura Inteligente de Mesas & Design Executivo 100% Livre de Emojis**: Modal com layout responsivo mobile/desktop (ação principal destacada no topo "Abrir Mesa e Lançar Pedido" com ícone vetorial Lucide `Plus`, botões secundários "Cancelar" e "Comanda Vazia" em grid alinhado), eliminação total de emojis em todo o módulo de mesas e padronização com o design system executivo sóbrio.
    - [x] **Sincronização de RPCs em Produção (`jqwtnzdsaivbjudvjhld`)**: Deploy e validação de `auto_deliver_stale_orders`, `get_financial_overview`, `get_payables_receivables_overview`, `get_clients_summary_paged`, `get_client_crm_detail`, `update_tenant_info` (com 9 parâmetros incluindo `p_admin_email`), `get_master_tenants`, `verify_admin_reset_email` e `get_my_admin_recovery_info`, com permissões e recarga de schema PostgREST.
    - [x] **Configuração Oficial de SMTP Brevo em Produção (`jqwtnzdsaivbjudvjhld`)**: Chave oficial SMTP (`xsmtpsib-...`) autenticada com sucesso no servidor Brevo (`smtp-relay.brevo.com:587`), remetente `PedeMuleke <contato.pedemuleke@gmail.com>`, domínios autorizados (`pedemuleke.com`), assunto em português e template executivo em HTML [recovery.html](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/templates/recovery.html), testado e validado com retorno `HTTP 200 OK`.
    - [x] **Blindagem Anti-Mojibake & Redirecionamento Direto para "Criar Nova Senha" (`AdminLogin.jsx`, `AuthContext.jsx`, `recovery.html`)**:
      - [x] **Entidades HTML Puras (Zero Mojibake)**: Conversão integral de caracteres acentuados para entidades HTML (`solicita&ccedil;&atilde;o`, `voc&ecirc;`, `n&atilde;o`, `altera&ccedil;&atilde;o`, `seguran&ccedil;a`, `Gest&atilde;o`, `Card&aacute;pio`) no template [recovery.html](file:///c:/Users/Davi/Projetos/PedeMuleke/supabase/templates/recovery.html), logo apontando para `https://pedemuleke.com/imgs/logo-painel.png` e sincronizado no Supabase de produção (`jqwtnzdsaivbjudvjhld`).
      - [x] **Redirecionamento Confiável para Criação de Senha**: O `redirectTo` agora repassa compulsoriamente `?mode=recovery`. O `AdminLogin.jsx` e `AuthContext.jsx` inicializam no modo `recovery` imediatamente ao detectar a intenção na URL ou no `sessionStorage`, impedindo que a limpeza de hash do GoTrue reverta o usuário para o formulário de login padrão. Limpeza automática ao salvar a senha ou cancelar.
    - [x] **Gestão de Comandas Individuais**: Cartões dedicados para cada cliente/comanda com status visual (`🟢 Quitado`, `🟡 Parcial`, `Aberta`), extrato individual, lançamento rápido de itens e cobrança individual.
    - [x] **Modal Completo de Cobrança em 3 Abas**:
      - Aba 1: _Individual / Geral_ (quitação individual da comanda ou do saldo geral).
      - Aba 2: _Pagamento Compartilhado_ (distribuição livre de um valor entre múltiplas comandas, ex: João paga seus itens e R$ 10 da conta do Pedro).
      - Aba 3: _Divisão de Conta_ (calculadora instantânea em 2x, 3x, 4x, 5x, 6x com preenchimento em 1 clique).
    - [x] **Liberação de Mesa com Trava de Segurança**: Integração de fechamento otimista e persistência formal via RPC `release_table`, garantindo que a mesa permaneça aberta caso haja saldo pendente.

- [x] 🔒 **Blindagem Estrita de Rotas & Isolamento Multi-Tenant Anti-Invasão (`Layout.jsx`, `storage.js`, `TenantContext.jsx`, `App.jsx`)**:
  - [x] **Guarda de Rota Centralizada Anti-Cross-Tenant (`Layout.jsx`)**: Bloqueio ativo no layout administrativo. Se um administrador ou colaborador autenticado da Loja A alterar manualmente a URL para a Loja B (ex: `/coldbeer/dashboard`, `/coldbeer/orders`, `/coldbeer/settings`, `/coldbeer/pdv`), o sistema detecta a divergência entre o slug da rota e o `user.tenant_slug` cadastrado, bloqueia a renderização, dispara toast de _"Acesso Não Autorizado"_ e redireciona imediatamente para o painel da sua própria loja (`/${user.tenant_slug}/dashboard`).
  - [x] **Bloqueio de Sobrescrita de Configurações (`loadSettings` em `Layout.jsx`)**: Impede que a troca manual de URL no navegador sobrescreva `current_tenant_slug` ou `current_tenant_id` no `localStorage` com credenciais ou identidades da loja vizinha.
  - [x] **Defesa em Profundidade na Camada de Dados (`storage.js` > `getActiveTenantId`)**: Para qualquer chamada administrativa interna (`Order.list()`, `Product.list()`, `CashSession`, `Financial`, etc.), se o usuário for operador/admin de restaurante (não `super_admin`), `getActiveTenantId()` trava compulsoriamente no `admin_user.tenant_id` oficial dele, impedindo qualquer injeção de parâmetros via rota ou consulta forçada de dados alheios.
  - [x] **Proteção de Redirecionamento de Rotas Soltas (`App.jsx` > `SlugRedirect`)**: Ao digitar rotas soltas sem slug (ex: `/dashboard`, `/orders`), o sistema prioriza compulsoriamente o `tenant_slug` do lojista logado.
  - [x] **Preservação de Acesso SuperAdmin & Cardápio Público**: O SuperAdmin (Davi) mantém privilégios irrestritos de auditoria e suporte global em qualquer loja, e os cardápios públicos (`/:slug/menu`, `/:slug/myorders`) continuam acessíveis a clientes de qualquer estabelecimento.

- [x] 💳 **Migração e Homologação Asaas em Produção & Estabilização do SuperAdmin**:
  - [x] **Deploy de Edge Functions em Produção (`jqwtnzdsaivbjudvjhld`)**: Realizado o deploy com sucesso de todas as 5 Edge Functions essenciais (`asaas`, `mercadopago`, `whatsapp-otp`, `admin-login`, `r2-upload`) no Supabase oficial de produção com token CLI de organização.
  - [x] **Validação da API Asaas de Produção & Webhook Ativo**: Chave oficial `$aact_prod_...` testada e validada contra `https://api.asaas.com/v3/customers` com status 200. Webhook configurado e testado com token de segurança `whsec_...` garantindo bloqueio 401 para requisições inválidas e 200 para eventos oficiais.
  - [x] **Desativação de Cobranças por Notificação Paga no Asaas**: Desabilitadas notificações pagas via WhatsApp e SMS (`whatsappEnabledForCustomer: false`, `smsEnabledForCustomer: false`) em todos os clientes e na Edge Function, mantendo e-mail gratuito e evitando tarifas de R$ 0,55 por disparo.
  - [x] **Implementação do Período de Testes de 7 Dias Grátis (Trial)**: Configurado padrão de 7 dias de avaliação gratuita na criação de novos restaurantes e emissão de assinaturas Asaas, com badge dedicado (`Avaliação Gratuita - 7 dias`) e banner explicativo em [SubscriptionTab.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/settings/SubscriptionTab.jsx).
  - [x] **Refatoração da Tabela de Restaurantes do SuperAdmin (`SuperAdmin.jsx`)**:
    - [x] Remoção das colunas obsoletas "Plano" e "Status da Loja".
    - [x] Inclusão da coluna **Cobrança & Vencimento** com status (Pendente, Vencida, Em dia ou Isento), valor da mensalidade e data de vencimento.
    - [x] Inclusão das colunas analíticas **Pedidos no Ciclo** (contagem precisa baseada no ciclo mensal da fatura de cada restaurante) e **Pedidos Totais** (histórico consolidado).
    - [x] Destaque visual vermelho integral (`bg-rose-50/70`, borda esquerda vermelha, texto em destaque e badge `⛔ Pausada`) para lojas inativas/pausadas.
  - [x] **Fallback e Resiliência em `asaasService.js`**: Roteamento prioritário para o endpoint de produção com fallback seguro e remoção de endpoints obsoletos de sandbox.
  - [x] **Correções Críticas de UI & Acesso no SuperAdmin (`SuperAdmin.jsx`, `AdminLogin.jsx`, `SubscriptionTab.jsx`)**:
    - [x] Resolução de login SuperAdmin mapeando usuários internos para `davialeixo_nogueira@outlook.com`.
    - [x] Correção de import ausente do ícone `Zap` em `SuperAdmin.jsx`.
    - [x] Exibição e persistência do plano isento/gratuito (`R$ 0,00`) tratando valores zero sem cair no fallback padrão de R$ 149,00.
    - [x] Seleção dinâmica de data de vencimento (Vence Hoje, Vence Amanhã, 3, 5 ou 10 dias) e edição imediata de valor da mensalidade no drawer do SuperAdmin para emissão de assinaturas Asaas.
    - [x] Simplificação e padronização da nomenclatura comercial de planos: unificado para **"Plano Completo"** em [SubscriptionTab.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/components/admin/settings/SubscriptionTab.jsx) e [SuperAdmin.jsx](file:///c:/Users/Davi/Projetos/PedeMuleke/src/pages/SuperAdmin.jsx).
    - [x] Correção da RPC `get_store_admin_users(p_tenant_id UUID DEFAULT NULL)` resolvendo erro 404 em chamadas da tela de configurações.

- [x] ⚡ **Paginação no Backend (CRM Clientes & Fechamento de Caixa) e Otimização do Cardápio/PDV**:
  - [x] **Remoção da Categoria "Todos" no Cardápio & PDV (`Menu.jsx`, `PDVProductGrid.jsx`)**: Eliminado o botão sintético "Todos" da barra de categorias tanto do cardápio público quanto da grade do PDV Balcão; a interface agora inicializa selecionada diretamente na primeira categoria real cadastrada pelo restaurante, simplificando a navegação.
  - [x] **Enquadramento Fixo do PDV no Viewport & Botão "Finalizar Pedido" Sempre Visível (`Layout.jsx`, `PDVCart.jsx`)**: Corrigido o overflow vertical de ~50px causado pela navbar superior no container administrativo. O PDV agora trava em `h-screen overflow-hidden` com filhos em `min-h-0`, garantindo que o resumo ("Quantidade de itens", "Total") e o botão de ação principal **"Finalizar Pedido"** fiquem 100% visíveis dentro da tela em qualquer monitor, sem rolagem de janela e sem cortar na barra de tarefas do Windows. Substituído caractere unicode por ícone vetorial `CheckCircle`.
  - [x] **Paginação no Servidor para o Mini-CRM de Clientes (`Clients.jsx`, `clientsService.js`, `get_clients_summary_paged`)**: Implementada a RPC PostgreSQL `get_clients_summary_paged` com paginação em fatias de 25 clientes, busca por nome/telefone/email e filtro por segmentos (VIP, Recorrente, Sumido, Novo), calculando as métricas globais e o percentil VIP no banco de dados e eliminando o consumo excessivo de memória em bases volumosas.
  - [x] **Correção de ReferenceError na Ficha 360º do Cliente (`Clients.jsx`)**: Corrigida a referência da prop `vipSpentThreshold` para consumir o estado `vipThreshold` sincronizado com o backend, eliminando a quebra do `ErrorBoundary` e limpando imports não utilizados.
  - [x] **Paginação do Histórico de Fechamentos de Caixa (`CashManagement.jsx`)**: Implementada paginação (15 turnos por página) e botão dinâmico de carregamento sob demanda (`+ Carregar mais do banco`) no histórico e auditoria de fechamentos de turno (Aba 3), evitando travamento em lojas com centenas de turnos arquivados.
  - [x] **Preservação de Turno Ativo no Kanban de Pedidos (`Orders.jsx`)**: Mantido o escopo focado do turno do dia em `Orders.jsx` conforme aprovado pelo lojista, sem cortes arbitrários de pedidos em andamento.

- [x] 🧹 **Depreciação & Remoção Completa do Template Legado Vrumm (`src/custom-menus/vrumm/`, `registry.js`, `Menu.jsx`)**:
  - [x] **Exclusão Definitiva dos Arquivos Legados**: Removida integralmente a pasta `src/custom-menus/vrumm/` (`VrummMenu.jsx`, `VrummCart.jsx`, `VrummPopularProductsRow.jsx`, `VrummProductCard.jsx`, `VrummProductDetailModal.jsx`, `VrummRecentOrdersRow.jsx`), eliminando duplicidade de código, dependências mortas e reduzindo 60 kB do bundle final do app.
  - [x] **Unificação do Registro de Cardápios (`registry.js`, `Menu.jsx`)**: Removida a entrada `vrumm` do catálogo de templates e removido o override hardcoded de slug em `Menu.jsx`; agora todas as lojas e rotas utilizam exclusivamente a arquitetura oficial, robusta e modular do cardápio padrão (`Menu.jsx`).
  - [x] **Substituição Global de Emojis de Prato e Copo por Ícone Sóbrio de Pacote (`Package` / Foto 2)**: Eliminados todos os emojis de comida (`🍽️`, `🥤`, `🍕`, `📦`) usados como fallback quando o produto não tem imagem cadastrada em **todo o sistema** (incluindo o **PDV Balcão** em `PDVProductGrid.jsx`, os carrinhos `Cart.jsx`, a seção de Upsell "Complete seu Pedido", os carrosséis de pedidos recentes `RecentOrdersRow.jsx`, modal de pizzas `PizzaBuilderModal.jsx`, `Dashboard.jsx`, `Home.jsx` e `ProductViewShared.jsx`), padronizando com o contêiner neutro e ícone minimalista `<Package className="... text-stone-300 stroke-[1.5]" />` em fundo suave `bg-stone-50 border border-stone-100`.
  - [x] **Padronização e Remoção de Placeholders Legados de Marca (`Products.jsx`, `ProductDetailModal.jsx`)**: Substituído o placeholder restrito de hamburgueria `"Ex: Vrum Bacon Especial"` por exemplos genéricos e universais para qualquer nicho de alimentação e bebidas (`"Ex: Heineken 600ml, X-Salada, Coca-Cola 2L..."`), descrição ajustada para `"Descreva detalhes, ingredientes ou características do produto..."` e observações para `"Ex: Sem gelo, ponto da carne, sem cebola, talher descartável..."`.

- [x] 🗄️ **Sincronização e Segregação do Supabase de Produção (`jqwtnzdsaivbjudvjhld`)**:
  - [x] Isolamento de credenciais: ambiente de homologação (`zecuwijuiqsaoeafonsv` / `staging`) separado do banco de produção oficial (`jqwtnzdsaivbjudvjhld` / `main`).
  - [x] Credenciais PostgreSQL de Produção alinhadas para rotinas de backup (`pg_dump` no Supabase `jqwtnzdsaivbjudvjhld`).
  - [x] Unificação dos fallbacks de serviços (`asaasService`, `mercadoPagoService`, `whatsappOtpService`, `export-data`, `daily-backup`, `server.js`) para apontar por padrão para o Supabase de Produção oficial (`https://jqwtnzdsaivbjudvjhld.supabase.co`).
  - [x] Configuração das variáveis de ambiente em produção no Cloudflare Pages (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, etc.).
  - [x] **Remoção da Grade Semanal de Horários (`GeneralSettingsTab.jsx`) & Limpeza do Header do Cardápio (`Menu.jsx`)**: Removida a Seção de "Dias & Horários de Funcionamento da Loja" das Configurações Gerais (a operação segue 100% manual via controle de Abrir/Fechar Loja), e removido o indicador de horário (`| 🟢 18:00 - 23:59`) da barra superior verde do cardápio, mantendo estritamente o tempo estimado de entrega (`Entrega em até X-Y min`).
  - [x] **Unificação de Contato Exclusivo via WhatsApp Oficial (`Menu.jsx`, `Footer.jsx`, `Home.jsx`)**: Eliminado o campo legador de telefone fixo com sequências vazias de zeros (`00000000000`) da seção "Localização & Contato" do rodapé e páginas públicas, exibindo e linkando exclusivamente o número do WhatsApp comercial da loja.
  - [x] Provisionamento de schema, colunas críticas de `tenants`, `categories`, `products`, `admin_users` e `whatsapp_otp_codes`.
  - [x] Criação da view pública `tenants_public` com compatibilidade retroativa e políticas de RLS para acesso público ao cardápio.
  - [x] Execução direta e validação via conexão PostgreSQL oficial do script DDL/DML consolidado `PRODUCAO_SYNC_TOTAL.sql` e do hotfix `PROD_HOTFIX_ORDERS_CASH_RPC.sql` (`orders.cash_session_id`, `cash_sessions`, `cash_movements` e RPC `get_store_admin_users`).
  - [x] **Sincronização de RPCs e Colunas Financeiras e de Mesas em Produção (`supabase/PROD_CASH_AND_TABLES_SYNC.sql`)**: Aplicadas colunas `retained_float`, `collected_to_safe`, `shift_closing_id` em `cash_sessions`, coluna `blind_cash_closing` em `tenants`, e as RPCs vitais `open_cash_session`, `close_cash_session`, `get_orphan_orders_for_tenant`, `attach_orphan_orders_to_session`, `is_authorized_for_tenant`, `add_table_session_partial_payment`, `close_table_session`, `open_table_session`, sanando integralmente erros 400 e 404 de abertura de caixa e salão em produção.
  - [x] Catálogo instantâneo de bairros embutido para Conselheiro Lafaiete e região no serviço de entregas (`cityNeighborhoods.js`).

- [x] 🍧 **Motor Avançado de Complementos & Adicionais + Grade de Variações por Categoria (Padrão iFood / Aiqfome / Zé Delivery - [[02 - 💡 Ideias & Brainstorm#🍺 11. Arquitetura Executiva de Cardápio para Distribuidoras de Bebidas & Conveniência Padrão Zé Delivery vs Aiqfome|Ideias & Brainstorm]])**:
  - [x] **Grade de Variações / Embalagens por Categoria — Matriz Aiqfome (`pizzaPricing.js`, `Categories.jsx`, `Products.jsx`, `Menu.jsx`, `ProductCard.jsx`, `ProductDetailModal.jsx`)**:
    - [x] **Motor Desacoplado com Responsabilidade Única (`src/utils/pizzaPricing.js`)**: suporte nativo ao modelo `variation_grid` nas categorias (além de `standard` e `pizza`), com presets prontos em 1 clique para **Cervejas** (`Latão`, `Long Neck`, `Mega Latão`, `600ml`, `Lata`), **Refrigerantes** (`Lata 350ml`, `600ml`, `1L`, `2L`), **Copos / Açaí** (`300ml`, `500ml`, `700ml`, `1L`) e **Tamanhos (`P`, `M`, `G`)**.
    - [x] **Matriz de Preços por Produto & Medidas Exclusivas (`Products.jsx`, `pizzaPricing.js`)**: ao selecionar uma categoria com Grade de Variações, o lojista preenche apenas o valor nas embalagens/tamanhos que aquela marca possui; opções deixadas em branco (`---`) ficam ocultas automaticamente para aquele produto. Além disso, adicionado o botão **`+ Medida deste Produto`** para criar tamanhos personalizados específicos para aquele item (ex: Caixinha 200ml, Pack c/ 6, Garrafa 1L), gravados em `pizza_prices.__custom_names__` sem afetar a categoria ou outros produtos.
    - [x] **Geração Automática no Cardápio (`buildCategoryVariationComplementGroup`, `ProductCard.jsx`, `ProductDetailModal.jsx`)**: no cardápio do cliente, cada produto exibe o resumo das embalagens disponíveis (incluindo as medidas exclusivas daquele produto) e abre o seletor de escolha única com apenas as variações ativas daquela marca, estampando `size_id` para validação server-side na RPC `create_public_order`. Se o produto tiver apenas 1 opção (ex: apenas `Latão`), exibe o preço direto sem o prefixo `"A partir de"`.
    - [x] **Resiliência e Blindagem na Resolução da Grade de Variações (`pizzaPricing.js`, `Menu.jsx`, `ProductCard.jsx`, `sanitizers.js`)**:
      - [x] **Matching Flexível de Categorias (`findMatchingCategory`)**: resolução tolerante a discrepâncias entre ID vs Nome, acentuação, maiúsculas/minúsculas e emojis (ex: `'cerveja 🍻'` vs `'cerveja'`), assegurando que a categoria correta seja encontrada para o produto tanto no cardápio (`Menu.jsx`), cards (`ProductCard.jsx`) e modal (`ProductDetailModal.jsx`).
      - [x] **Parse Seguro de JSON (`parsePizzaPrices`, `parseCategorySizes`)**: parsing defensivo de `pizza_prices` e `pizza_sizes` prevenindo falhas de serialização de texto/JSON no Supabase e localStorage (`typeof !== 'object'`).
      - [x] **Fallback Automático para Categorias com Grade**: se uma categoria for configurada como `variation_grid`, mas um produto específico tiver apenas preço base cadastrado, as opções da grade da categoria são disponibilizadas no modal do cliente garantindo que o seletor de escolha única nunca fique oculto.
      - [x] **Enriquecimento no Catálogo (`enrichedProducts`)**: produtos pertencentes a categorias com grade de variações agora recebem dinamicamente o menor valor de variação ativo (`min_size_price`), exibindo `"A partir de R$ X,XX"` e alimentando filtros e busca com precisão.
      - [x] **Design Sóbrio, Profissional & Título Customizável (`Categories.jsx`, `ProductDetailModal.jsx`, `Products.jsx`)**:
        - [x] **Galeria Executiva de Modelos Prontos (`Categories.jsx`, `pizzaPricing.js`)**: substituídas as pílulas amadoras de texto por um seletor em cards modernos com ícones temáticos discretos (`Beer`, `CupSoda`, `GlassWater`, `Layers`), contador de tamanhos, chips com prévia das embalagens cadastradas e selo dinâmico `✓ Em uso` / `Usar este modelo →`.
        - [x] **Humanização Completa das Explicações (Zero Jargão Técnico)**: eliminados termos de ERP confusos como "Grade de Variações", "Matriz" e "Preencher apenas opções disponíveis". Substituído por linguagem direta: **"Vários Tamanhos ou Doses"** com explicação ilustrada em 2 passos paralelos simples (Passo 1: cadastre os tamanhos da categoria uma única vez; Passo 2: no cadastro de cada produto, preencha apenas os tamanhos disponíveis — o que ficar sem preço não aparece para o cliente).
        - [x] **Hierarquia Intuitiva no Cadastro de Produtos (`Products.jsx`)**: reordenado o grid do formulário para exibir **Categoria primeiro** e **Preço depois**. Como a categoria é quem dita as regras de precificação (Preço Único vs Vários Tamanhos), a seleção prévia da categoria guia o lojista com fluidez natural.
        - [x] **Eliminação de Cores Saturadas & Estilo Neutro**: substituídos os badges azul/laranja/verde berrantes e bordas azuis em `Categories.jsx` e `Products.jsx` por tags e contêineres sóbrios em escala neutra (`stone-100`, `stone-700`, `border-stone-200`) em conformidade com o design system executivo PedeMuleke.
        - [x] **Personalização de Título de Variação (`variation_title`)**: campo limpo em `Categories.jsx` permitindo ao lojista definir o texto do seletor (com fallback automático e padrão oficial para `"Escolha a opção"`).
        - [x] **Inicialização Limpa de Tamanhos em Novas Categorias (`Categories.jsx`)**: ao criar uma nova categoria e escolher "Vários Tamanhos ou Doses", a lista de tamanhos agora inicia 100% vazia (`[]`) em vez de carregar compulsoriamente os tamanhos de cerveja. Inclui empty state elegante orientando o lojista a clicar em `+ Adicionar Opção` ou aplicar um modelo pronto sob demanda.
        - [x] **UX Executiva no Modal do Cliente (`ProductDetailModal.jsx`)**: seletor de tamanho/variação não mais colapsável e sem seta de acordeom ou badge numérico `1/1`; agora renderizado com tag sutil `"Obrigatório"` e indicador `"Selecione 1"`, garantindo clareza total ao cliente.
    - [x] **Migração & Saneamento Automático da Loja ColdBeer em Produção (`jqwtnzdsaivbjudvjhld`)**: categoria `cervejas` convertida para `variation_grid` (`Latão`, `Long Neck`, `Mega Latão`, `600ml`, `Lata`), todas as 21 cervejas migradas para a matriz de preços e os 6 grupos de complementos repetidos de cerveja removidos, deixando a aba de complementos enxuta e organizada.
  - [x] **Modal Adaptativo Executivo de Grupos & Edição de Opções Integradas (`Complements.jsx`, `Products.jsx`)**:
    - [x] **Unificação de Grupo e Opções em 1 Único Modal**: eliminado o antigo bloco prolixo de texto azul com emojis infantis (`🔘`, `➕`, `🍕`, `💡`). No lugar da explicação teórica, inserida a área ativa de **Adicionar e Gerenciar Opções/Itens** diretamente no modal do grupo (com nome, preço em `CurrencyInput` e exclusão rápida). Ao salvar o grupo, todas as opções são sincronizadas e gravadas simultaneamente no Supabase.
    - [x] **Design Sênior & Sóbrio**: eliminadas as cores azuis berrantes e emojis, adotando cartões executivos limpos com ícones vetoriais Lucide (`CheckCircle2`, `Plus`, `Pizza`), anotação interna e campos de mínimo/máximo com estilo corporativo PedeMuleke (`stone-900`, `stone-600`, `border-stone-200`, `#047857`).
  - [x] **Criação Rápida de Complementos Direto na Edição do Produto (`QuickComplementModal.jsx`, `Products.jsx`)**: Botão de criação rápida `+ Criar Complemento` integrado diretamente na seção de Adicionais do modal de produtos. O lojista define nome, anotação interna, regra de escolha (Única vs Múltipla) e cadastra todas as opções com preço na mesma tela sem sair do cadastro do produto. Ao salvar, o novo grupo é criado no banco, recarregado na lista e **vinculado/marcado automaticamente** no produto atual, sem perder nenhum dado já digitado no formulário.
  - [x] **Regra de Cortesia com Cobrança de Excedentes (`free_quantity`)**: Suporte nativo para Açaí e Combos (ex: _"Escolha até 4 adicionais gratuitos; a partir do 5º cobra o valor do excedente"_). Cálculo no carrinho (`ProductDetailModal.jsx`) ordenando itens pelo menor preço para máxima justiça fiscal ao cliente. Corrigido bug de UX no modal de cadastro onde o switch desmarcava e fechava a gaveta ao apagar o número `1`. Removido emoji de presente (`🎁`) no badge e aprimorada a exibição de preços: os itens marcados contemplados pela franquia de cortesia exibem explicitamente o status **"Grátis"** em vez de mostrar o valor com `+ R$`, mesmo após o limite de cortesias ser atingido.
  - [x] **Grupos de Escolha Única com Preço Base Substituto vs Versões Sem Custo**: Suporte completo no cardápio público (`ProductDetailModal.jsx`) com radio buttons modernos (círculo nativo). Se a opção for sem custo (R$ 0,00), exibe tag suave "Incluso" e preserva o preço do produto. Se a opção tiver valor (ex: R$ 6,00 vs R$ 12,00), o preço do produto é dinâmico. No cadastro de produto (`Products.jsx`), o campo de preço só é dispensado se o grupo de escolha única possuir itens com valores cadastrados; se forem opções gratuitas (ex: Coca Normal ou Zero), o preço base do produto permanece obrigatório.
  - [x] **Modal de Detalhes Limpo & Sem Emojis/Fundo Preto (`ProductDetailModal.jsx`, `ProductCard.jsx`, `PopularProductsRow.jsx`)**: Removido o bloco hero preto com hambúrguer quando o produto não tem imagem (modal abre 100% branco e elegante com botão de voltar/fechar integrado). Removido o badge azul invasivo de tamanho no cabeçalho do grupo. Fallback de imagem limpo e neutro em todo o cardápio. Descrição de grupos de complementos removida do cardápio do cliente e mantida como anotação interna exclusiva do lojista no admin (`Complements.jsx`). Removida a exibição redundante do nome da categoria ("cervejas") no card e no modal de produtos. Na seção "Mais pedidos", ajustada a exibição para mostrar apenas o valor direto (ex: R$ 6,00) de forma limpa e compacta, sem o prefixo "A partir de".
  - [ ] **Adição em 1-Toque na Vitrine (`+`)**: Itens de conveniência/bebidas sem complementos obrigatórios caem direto no carrinho sem abrir modal, maximizando a velocidade de compra.

- [x] 🌐 **Infraestrutura de Domínio & Roteamento SPA no Cloudflare Pages (`pedemuleke.com`, `homolog.pedemuleke.com`)**:
  - [x] Configuração de CNAME no Cloudflare apontando para `delivery-sass.pages.dev` (substituindo IP antigo da Hostinger).
  - [x] Ativação de domínios customizados no Cloudflare Pages com certificado SSL.
  - [x] **Blindagem da Rota de Login (`App.jsx`, `public/_redirects`)**: import direto de `AdminLoginPage` sem condicionais frágeis e guards de rota em `StoreRootRedirect` e `StoreMenuRoute` para impedir que a rota `/login` seja tratada como slug multi-tenant e redirecionada para `/login/menu`. Regra de SPA rewrite com flag `200!`.

- [x] ⚡ **Blindagem de Tenant Multi-Loja & Finalização de Pedidos no Checkout (`Menu.jsx`, `OrderModal.jsx`, `PizzaBuilderModal.jsx`)**:
  - [x] **Resolução do `product_id` em Pizzas Customizadas (`PizzaBuilderModal.jsx`, `OrderModal.jsx`, `Menu.jsx`)**: O montador de pizzas gerava um ID dinâmico temporário (`pizza-media-1792...`) para agrupar as metades no carrinho. Ao submeter para a RPC `create_public_order`, o PostgreSQL buscava esse ID sintético na tabela `products`, disparando o erro `"Produto não encontrado no cardápio desta loja"`. Corrigido para atribuir e sanitizar o `product_id` com o ID real do sabor base/catálogo e estampar `id`/`product_id` em cada sabor do array `pizza_flavors`.
  - [x] **Resolução Dinâmica do Tenant no Checkout**: Eliminada a dependência de ID estático (`a0000000-0000-0000-0000-000000000001`) que causava o erro na RPC `create_public_order`. Agora o sistema prioriza o `tenant_id` dos produtos reais presentes no carrinho/cardápio antes de qualquer fallback de sessão ou localStorage.
  - [x] **Preservação de Contexto do Carrinho**: Inclusão de `tenant_id` em cada item mapeado no carrinho dentro de `OrderModal.jsx` e passagem do tenant correto para a chave de idempotência e criação segura do pedido.
  - [x] **Ajuste Fino de Layout do Banner & Cards de Entrega/Cashback**: Reduzido o recuo do cardápio sobre o banner (`-mt-2.5 sm:-mt-3`) e altura calibrada para visualização íntegra da imagem sem cortes, preservando cantos arredondados (`rounded-t-[24px]`).
  - [x] **Alerta Sonoro de Novos Pedidos (`soundAlert.js`)**: Trava de concorrência (`isPlaying`) e intervalo de 2.5s entre repetições eliminando a sobreposição de áudio ("som em cima do outro"), com sequência harmônica limpa de 3 toques ordenados.
  - [x] **Cashback Vitalício (Sem Vencimento / 0 Dias)**: Suporte completo a saldo sem expiração no banco Supabase (`v_new_expires_at := NULL`), painel administrativo com selo _"Para sempre (Sem validade / Crédito vitalício)"_ e visualização no extrato do cliente como _"Saldo vitalício"_.

- [x] 📱 **Autenticação & OTP Multi-Canal (SMS Dev + Comtele SMS + Fallback Meta WhatsApp - `whatsapp-otp`, `Supabase Edge Functions`)**:
  - [x] **Integração com SMS Dev API v1 (`whatsapp-otp/index.ts`)**: Suporte nativo ao gateway de SMS nacional SMS Dev (`POST https://api.smsdev.com.br/v1/send`) via secret `SMSDEV_API_KEY`, garantindo envio rápido sem burocracia por R$ 0,05 a R$ 0,07 por mensagem.
  - [x] **Integração com Comtele SMS API v2 (`whatsapp-otp/index.ts`)**: Suporte nativo ao gateway Comtele via secret `COMTELE_API_KEY`.
  - [x] **Fallback e Coexistência com Meta Cloud API & Modo Simulação**: A Edge Function prioriza envio por SMS via Comtele quando a chave estiver ativa, mantendo contingência Meta WhatsApp e modo de simulação em desenvolvimento.
  - [x] **Atualização da Interface do Usuário (`WhatsAppAuthModal.jsx`, `UserProfileSheet.jsx`, `whatsappOtpService.js`)**: Modais e notificações adaptados para comunicação de código de verificação via SMS/Celular.
  - [ ] **Configuração e Registro da WABA no Meta Developers (Status: Desativada/Bloqueada pela Meta)**:
    - [x] Criação e identificação da WABA comercial `1126913376908908` (App ID `1133124069684887`, Phone Number ID `1496118243581329`, número comercial `+55 31 98660-6935`).
    - [ ] _Recurso Meta_: Conta desativada preventivamente pelo robô da Meta; recurso para análise humana solicitado. Alternativa de SMS com Comtele implementada para produção imediata.
  - [x] **Infraestrutura Backend Supabase & Edge Functions (100% Pronta)**:
    - [x] Tabela `whatsapp_otp_codes` e funções RPC `request_whatsapp_otp` e `verify_whatsapp_otp` criadas.
    - [x] Edge Function `whatsapp-otp` implementada com suporte a envio Graph API v19, Comtele SMS API (prioritária com `x-api-key`) e SMS Dev como contingência.
    - [x] Rate limit / Backoff progressivo anti-spam implementado com isolamento estrito por número (1 min -> 5 min -> 10 min -> 30 min -> 1 hora), reset automático pós-login e restauração por janela deslizante de 1 hora de inatividade.
  - [x] **Frontend Checkout & Login (100% Pronto)**:
    - [x] Serviço `whatsappOtpService.js` com suporte a OTP real por SMS e captura de rate limiting.
    - [x] Componentes de login (`WhatsAppAuthModal.jsx`, `UserProfileSheet.jsx`, `OrderModal.jsx`) 100% alinhados para envio de SMS/Celular, com timer formatado, persistência em localStorage e bloqueio de cliques repetidos.
    - [x] **Fluxo Unificado Padrão iFood / Uber em 3 Etapas**:
      - Etapa 1: Apenas o número de celular com formatação automática e botão `Continuar`.
      - **Modal de Confirmação Pré-Disparo (Padrão WhatsApp)**: Card de confirmação (_"Confirme seu número"_) antes do envio real do SMS, com opção de `Editar` ou `Sim, enviar SMS`, impedindo desperdício de créditos por digitação errada.
      - Etapa 2: Código SMS de 6 dígitos com validação instantânea ao digitar o 6º dígito, timer de bloqueio progressivo e opção `Alterar número`.
      - Etapa 3 (condicional): Se cliente já cadastrado com nome, login imediato direto sem atrito; se novo cliente, solicitação elegante de nome completo (_"Como podemos te chamar?"_) e conclusão imediata.
    - [x] **Proteção Total Anti-Refresh (Front & Back)**: O tempo de cooldown (1 min, 5 min, etc.) utiliza timestamp absoluto gravado em `localStorage` e é validado no servidor Supabase PostgreSQL; se a página for recarregada ou aberta em nova aba, o tempo não se perde e o cliente continua bloqueado até o término real.
    - [x] **Design Executivo Sóbrio**: 100% livre de emojis (`🔒`, `🛡️`), cores pastéis infantis ou estética genérica de IA; tipografia nítida, botões sóbrios e microcopy institucional de segurança.
    - [x] Correção do recarregamento de tela e reset indesejado ao alternar de aba/aplicativo (`AuthContext.jsx` atualizado para não desmontar a árvore React em `TOKEN_REFRESHED`).
    - [x] Dimensionamento Comtele: recarga de R$ 50,00 garante ~555 disparos de SMS a R$ 0,09 na Rota 17 Premium sem expiração e sem necessidade de webhook.

- [x] 🛒 **Redesenho Executivo Completo do Checkout do Cliente (`OrderModal.jsx`)**:
  - [x] **Seletor de Canal (Segmented Pill iOS/macOS)**: Seletor Delivery / Retirada em barra segmentada moderna com transição suave, sem bordas verdes grossas.
  - [x] **Card Executivo de Identificação ("Seus Dados")**: Card unificado com ícone sóbrio (`User`), campo formatado de WhatsApp com busca automática em tempo real, campo de Nome com auto-focus e botão elegante de login com WhatsApp. Eliminados botões duplicados de alteração e badges coloridos soltos.
  - [x] **Formulário de Endereço em Grid Uniforme de 12 Colunas**: Layout padronizado para CEP, Identificação/Apelido, Rua, Número, Complemento, Bairro, Cidade e UF com proporções milimétricas, feedback de taxa de entrega em pill badge esmeralda e remoção de faixas amarelas ou banners repetidos de autenticação.
  - [x] **Card Executivo de Retirada no Balcão**: Card profissional com ícone `Store` e badge `Sem taxa de entrega`, substituindo textos longos com emojis infantilizados.
  - [x] **Card Único Agrupado de Pagamento com Divisórias Finas (Padrão iFood / Apple / Stripe)**: Eliminado o efeito de "muro de tijolos" com 5 caixas brancas soltas e repetitivas. Todas as opções de pagamento agora habitam um **único contêiner refinado** com divisórias elegantes de 1px (`divide-y divide-stone-150`).
  - [x] **Squircles Pastéis com Textura Nobre**: Cada forma de pagamento agora tem seu ícone alojado em um squircle suave com fundo pastel e borda sutil de 1px (PIX em esmeralda, Crédito em azul, Débito em índigo, Vales em âmbar e Dinheiro em verde).
  - [x] **Eliminação de Amarelos e Infantilidades no Troco e Cupom**: Substituído o antigo bloco amarelo de "Precisa de troco?" por um card executivo em fundo branco e bordas neutras `stone-200`, com botões sóbrios e feedback verde esmeralda. O badge "Clientes Cadastrados" no cupom foi migrado de amarelo para cinza neutro institucional.
  - [x] **Subtítulos Padronizados & Revelação Sob Demanda**: Eliminada a lista de nomes de bandeiras no subtítulo de Vale Alimentação e removidos mini-badges antes do clique; a seleção de bandeiras agora é revelada de forma limpa exclusivamente ao clicar na opção.
  - [x] **Comportamento Retrátil Bidirecional (Toggle de Abertura/Fechamento)**: Clicar novamente na forma de pagamento já selecionada (Cartão ou Vale) ou no botão `Recolher` agora fecha a gaveta de bandeiras suavemente, mantendo a opção selecionada sem ocupar espaço na tela.
  - [x] **Lista Acordeão Integrada com Cores Oficiais**: Ao selecionar Cartão ou Vale, a opção expande uma lista integrada com os logos das bandeiras em suas cores originais e nomes por extenso.
  - [x] **Observações do Pedido em Card Estruturado**: Textarea integrada com ícone de mensagem, cantos arredondados sutis e placeholder claro.
  - [x] **Cupom de Desconto Corporativo**: Input em caixa alta com botão de aplicação em verde esmeralda (`#047857`), badge sutil de elegibilidade e feedback limpo de validação.
  - [x] **Resumo Financeiro & Totalização Executiva**: Substituído o total em vermelho alarme (`text-red-600`) por tipografia de peso institucional (`text-stone-950 font-black text-2xl`), detalhamento de subtotal, desconto e taxa de entrega com frete grátis em destaque limpo. Zero emojis.

- [x] 💳 **Redesenho Executivo da Aba Formas de Pagamento (`PaymentMethodsTab.jsx`)**:

- [x] 💳 **Redesenho Executivo da Aba Formas de Pagamento (`PaymentMethodsTab.jsx`)**:
  - [x] **Eliminação de Caixas Coloridas Infantilizadas**: Removidos os caixotes azul bebê e amarelo-queijo com bordas berrantes e ícones coloridos fragmentados.
  - [x] **Padrão Stripe / Toast POS**: Substituídos os blocos soltos por uma lista executiva unificada com linhas de 1px (`divide-y divide-stone-150`), cabeçalho neutro sóbrio e tipografia profissional.
  - [x] **Grid Uniforme de Bandeiras**: Cards de bandeiras (Cartões e Vales) padronizados com altura e proporção uniformes, logos em preto-e-branco elegante quando desmarcados e cores originais nítidas com mini checkmark corporativo verde (`#047857`) no topo direito quando ativos.
  - [x] **Ações Rápidas Sutis**: Substituído o link chamativo por botões minimalistas (`Marcar todas` • `Desmarcar`) e contador dinâmico de bandeiras ativas (ex: `5 de 5 ativas`).
  - [x] **Transparência Real no Logotipo do Pix (`pix.webp`)**: Substituída a imagem que continha um fundo quadriculado falso ("fake transparent checkerboard") por um ícone com canal Alpha transparente 100% puro e nítido.

- [x] 🍻 **Evolução de Salão & Bar: Sub-Comandas por Pessoa na Mesa & Cobrança Parcial Desacoplada ([[Tables]], [[02 - 💡 Ideias & Brainstorm#🍻 22. Arquitetura de Salão em Bares Reais Mesa vs Comanda Individual vs Sub-comandas|Ideias & Brainstorm]])**:
  - [x] **Nome Opcional com Sequencial Automático (`Comanda 1`, `Comanda 2`, `Comanda 3`...)**: Ao abrir uma mesa ou adicionar uma nova comanda sem preencher o nome, o sistema detecta as comandas já existentes e gera automaticamente o próximo nome sequencial (`Comanda 1`, `Comanda 2`, etc.), permitindo também nomes personalizados (ex: `Davi`, `Lucas`, `Ficha 12`).
  - [x] **Gestão de Comandas na Gaveta da Mesa (`+ Nova Comanda`)**: Botão dedicado `+ Nova Comanda` na aba _Por Comanda/Pessoa_ e no modal de lançamento de itens, permitindo criar sub-comandas a qualquer momento antes ou durante o consumo.
  - [x] **Seleção Rápida de Comanda Existente no Lançamento (`Tables.jsx`)**: Pílulas interativas com todas as comandas registradas da mesa no modal `+ Lançar Itens`, com atalho para nova comanda instantânea e seleção padrão automática.
  - [x] **Cobrança Individual em 1 Clique (`Cobrar Comanda (R$ X,XX)`)**: Botão direto em cada comanda da aba _Por Pessoa_. Abre o modal de quitação já focado exclusivamente no saldo restante daquela pessoa (+ taxa proporcional de serviço). Ao confirmar, amortiza o valor via RPC `add_table_session_partial_payment` registrando o nome do pagador e exibe badge `🟢 Quitado`, mantendo a mesa aberta no salão para as demais comandas.
  - [x] **Pré-Conta Térmica Individual por Comanda & WhatsApp**: Alternador no modal de conferência permitindo visualizar e imprimir tanto `🍽️ Toda a Mesa` quanto o extrato específico de uma sub-comanda (`*** PRÉ-CONTA INDIVIDUAL: COMANDA X (MESA Y) ***`), com envio formatado para o WhatsApp.

- [x] 🖨️ **Roteamento Inteligente de Pedidos (Kanban vs Impressão Direta vs KDS) & Reimpressão por Rodada na Mesa (`OperationsTab.jsx`, `Settings.jsx`, `Orders.jsx`, `KDS.jsx`, `Tables.jsx`, `useFifoPrintQueue.js`, `20261113_order_routing_kanban_kds.sql`)**:
  - [x] **Fluxo de Pedidos & Esteira de Expedição ([[Settings]] > Operação & Salão / `OperationsTab.jsx`)**:
    - [x] `kanban_show_dine_in` (padrão `false`): define se pedidos de Salão & Mesas entram na esteira de Pedidos (`Orders.jsx`) ou vão direto para impressão por setor (Bar/Cozinha) e KDS sem poluir a tela de despacho de delivery.
    - [x] `kanban_show_pos` (padrão `false`): define se vendas rápidas finalizadas no PDV Balcão aparecem na esteira de Pedidos.
    - [x] `kds_show_dine_in` (padrão `true`): define se pedidos de Salão & Mesas fluem para o monitor KDS da cozinha (`KDS.jsx`).
  - [x] **Escuta Global de Impressão em Qualquer Tela (`useFifoPrintQueue.js`)**: a fila FIFO agora assina `useOrdersRealtime` globalmente no painel administrativo, garantindo impressão automática imediata de novos pedidos (QR Code da mesa, Delivery ou PDV) mesmo quando o operador está com a tela de `Salão & Mesas` aberta e a aba `Pedidos` fechada.
  - [x] **Reimpressão Individual por Rodada na Comanda da Mesa (`Tables.jsx`, `PrintOrder.jsx`, `ticketFormatter.js`)**:
    - [x] Na gaveta da mesa, adicionado atalho rápido para **Reimprimir Última Rodada** no topo e botão **Reimprimir Pedido** em cada card individual da aba _Por Rodada_ (`Rodada #1`, `Rodada #2`...), reimprimindo apenas os itens daquele pedido específico nas impressoras dos seus setores (Bar/Cozinha) com carimbo `[2a VIA / REIMPRESSAO]`, sem reimprimir a conta inteira da noite (que permanece exclusiva do botão _Pré-Conta_).

- [x] 💳 **Logotipos Oficiais das Bandeiras de Cartão e Vales no Admin e no Checkout (`paymentBrands.js`, `PaymentMethodsTab.jsx`, `OrderModal.jsx`, `PDVPaymentModal.jsx`, `MyOrders.jsx`)**:
  - [x] **Logotipo Oficial do PIX no Mercado Pago e no Checkout do Cliente (`PaymentMethodsTab.jsx`, `OrderModal.jsx`, `PixOnlineModal.jsx`)**:
    - [x] **Configurações da Loja**: No bloco de PIX Automático na Tela (Mercado Pago), substituído o ícone genérico pelo logotipo oficial do Pix (`/bandeiras/pix.webp`) em squircle com borda suave.
    - [x] **Checkout do Cardápio**: Na lista de formas de pagamento do cliente, o método PIX Online agora exibe o logotipo oficial do Pix no slot de ícone (com destaque em fundo branco quando selecionado) e no alerta explicativo de QR Code.
    - [x] **Modal de Pagamento PIX**: No modal de QR Code do cliente (`PixOnlineModal.jsx`), o badge do Mercado Pago agora traz o logo do Pix ao invés de bolinha pulsante. Zero emojis.
  - [x] **Configurações da Loja ([[Settings]] > Formas de Pagamento / `PaymentMethodsTab.jsx`)**: Substituídos os botões de texto simples por cards executivos com contêiner dedicado para o logo da bandeira, efeito grayscale/opacidade quando desmarcada, cor vibrante, anel suave e checkmark (`CheckCircle2`) quando aceita pelo restaurante.
  - [x] **Seleção Visual no Checkout do Cliente (`OrderModal.jsx`)**: Grade de seleção de bandeiras para cartões de crédito/débito e vales-alimentação/refeição atualizada com os logotipos oficiais em tamanho nítido (`max-h-7 object-contain`), facilitando a identificação imediata pelo cliente para o motoboy levar a maquininha certa.
  - [x] **Consistência no PDV e Rastreamento do Pedido (`PDVPaymentModal.jsx`, `MyOrders.jsx`)**: Mini-logos nos botões de bandeira do PDV balcão e no badge de forma de pagamento na tela "Meus Pedidos" do cliente. Zero emojis.

- [x] 📊 **Central de Relatórios Oficiais — Reformulação Executiva & UX de Ponta (`ReportsCenterTab.jsx`, `ReportDocumentPreviewModal.jsx`, `reportExportBuilder.js`)**:
  - [x] Eliminado o antigo assistente burocrático de 3 passos e checkboxes técnicos que geravam confusão e operavam no escuro.
  - [x] **Cascata Fiscal Completa (Bruto vs Descontos vs Líquido)**: adicionado cálculo oficial de `(+) Faturamento Bruto (Cardápio + Taxas)`, `(-) Descontos Concedidos (Cupons & Promoções)` e `(=) Faturamento Líquido Efetivo`, tanto no card executivo na tela quanto na folha A4 timbrada e na planilha CSV, atendendo com precisão à legislação do Simples Nacional e auditoria contábil.
  - [x] **Design Executivo de Alto Padrão**: cards de dossiê de documentos com cabeçalho timbrado, badges de categoria fiscal/operacional, mini-demonstrativos com caixas brancas sobre fundo neutro, prévia viva de métricas e sincronização assíncrona automática com o Supabase ao trocar o período para garantir 100% dos dados históricos.
  - [x] Implementado o padrão dos gigantes (Toast POS / Stripe): seletor de período único com presets rápidos e recomendação contábil para o fechamento mensal, permitindo emissão direta em 1 clique para **PDF A4 Timbrado** ou planilha **Excel (.CSV)**.
  - [x] Adicionado protocolo de conformidade contábil e autenticidade no rodapé da central.

- [x] 🎫 **Card de Acompanhamento "Meus Pedidos" no Cardápio (`Menu.jsx`, `VrummMenu.jsx`)**:
  - [x] Substituída a barra escura flutuante antiga pelo novo card moderno e clean (inspirado fielmente no design da Foto 1).
  - [x] Layout com fundo branco, cantos arredondados (`rounded-2xl`), ícone de ticket em squircle verde suave (`bg-emerald-50 text-emerald-600`), título **Meus pedidos**, subtítulo _"Acompanhe o status do seu pedido"_, pill badge elegante com indicador pulsante (`1 ativo`) e chevron (`>`), levando diretamente à tela de rastreamento com 1 clique.
  - [x] Ajustado espaçamento vertical equilibrado (`my-3 sm:my-3.5`) para não grudar na borda superior da capa/banner do cardápio.

- [x] 🛠️ **Correção de Warning React no Checkout (`OrderModal.jsx`)**:
  - [x] Eliminado o aviso _"Can't perform a React state update on a component that hasn't mounted yet"_ emitido no console ao carregar a página de cardápio (`MenuPage` / `OrderModal`).
  - [x] Extraído o cálculo das formas de pagamento ativas para um `useMemo` (`availablePaymentMethods`) e a seleção inicial da forma padrão para um `useEffect` controlado por `isOpen`, removendo o `setTimeout` que disparava atualização de estado assíncrona durante a renderização JSX.

- [x] 🛵 **Rastreamento de Pedidos do Cliente (`MyOrders.jsx`)**:
  - [x] Removido o bloco amarelo de _"Consultar por WhatsApp / Telefone"_ (busca manual por telefone).
  - [x] Removido o banner verde com emoji de celebração (_"🎉 Pedido Confirmado pela Cozinha!..."_) e o botão de _"Falar com o Restaurante no WhatsApp"_, mantendo o layout direto, limpo e profissional focado no status ao vivo e na opção de _"Fazer Novo Pedido"_.
  - [x] **Redesenho do Bloco de Entrega & Cliente**: layout reestruturado em padrão executivo estilo comprovante/recibo (ícone `MapPin` com endereço formatado em destaque e linhas de metadados elegantes com ícones discretos `User`, `Phone` e `CreditCard`, alinhando cliente, telefone `(XX) XXXXX-XXXX` e forma de pagamento com bandeira em tag discreta sem caixas empilhadas repetitivas). Zero emojis.

- [x] ⚡ **Monitor de Pedidos / KDS — Remoção de Botão Fantasma de Paginação (`Orders.jsx`)**:
  - [x] Removido o botão _"Carregar Mais Pedidos (+25)"_ e a limitação artificial de 35 pedidos: todos os pedidos em andamento do turno (`Pendentes`, `Confirmados`, `Preparando`, `Enviados`) e do expediente atual agora são carregados integralmente via WebSocket/Realtime sem necessidade de cliques nem cortes de tela.

- [x] 📊 **Limpeza, Desacoplamento & Redesenho Executivo da Tela de Relatórios (`Reports.jsx`)**:
  - [x] Removida redundância antiga do botão `"Fechamento de Caixa"` e da aba `"Histórico de Fechamentos"`, já que todo o fechamento do turno, conferência de gaveta e histórico auditável com reimpressão ocorrem com maestria em **Gestão de Caixa** (`/caixa`) e são integrados ao **Financeiro & Cofre** (`/financeiro`).
  - [x] Tela de Relatórios agora 100% focada nas suas atribuições: **Vendas & Análise** e **Central de Relatórios (PDF / Excel)**, reduzindo queries desnecessárias e deixando o cabeçalho mais limpo e rápido.
  - [x] **Padronização do Seletor de Períodos**: substituição do dropdown volumoso pelo padrão de pílulas rápidas (`Hoje`, `Ontem`, `Últimos 7 dias`, `Últimos 30 dias`, `Este Mês`, `Mês Anterior`, `Este Ano`, `Personalizado`), sincronizado e com badge de contagem de pedidos no período.
  - [x] **Régua Executiva de KPIs Compactos (Anti-Scroll)**: substituição dos cards gigantes de 2 linhas por uma régua de 5 colunas enxutas (`Receita Total`, `Total Pedidos`, `Ticket Médio`, `Itens Vendidos` e `Cancelados / Perdas` consolidado com taxa de cancelamento). Redução de mais de 60% no espaço vertical, trazendo os gráficos de Evolução Diária e Horários de Pico imediatamente para a primeira dobra da tela (above-the-fold).
  - [x] **Suite Analítica Inspirada nos Concorrentes Líderes (Saipos, Toast, iFood Gestor, Consumer)**:
    - [x] **Origem das Vendas & Canais (`SalesChannelsReport.jsx`)**: decomposição visual dos canais `Delivery`, `Balcão (Retirada)` e `Salão (Mesas/Comandas)` com faturamento, volume de pedidos, % de representatividade e Ticket Médio individual de cada canal.
    - [x] **Ranking dos Top 10 Produtos Mais Vendidos & Curva ABC (`TopProductsRanking.jsx`)**: classificação dos produtos campeões de saída com toggle para ordenar por Faturamento (R$) ou Quantidade (Un.), badges de pódio (#1 ouro, #2 prata, #3 bronze), barra de participação e classificação ABC (Classe A = 80% do faturamento).
    - [x] **Padrão Semanal de Vendas (`DayOfWeekReport.jsx`)**: consolidação dos 7 dias da semana (Seg a Dom) com destaque visual automático para o Dia de Pico (melhor dia) e Menor Movimento, cálculo da representatividade do fim de semana e sugestão inteligente de promoções para dias mais fracos.
    - [x] **DRE Simplificada de Vendas (`FinancialBreakdownStrip.jsx`)**: desmembramento retrátil auditável entre `Produtos Brutos`, `Fretes Delivery`, `Taxas de Serviço`, `Descontos/Cupons`, `Cashback Usado`, `Cancelamentos` e o `Líquido Apurado` final.
    - [x] **Identidade Visual Verde Esmeralda no Gráfico Diário (`DailySalesChart.jsx`)**: substituição do degradê vermelho/laranja legado por gradiente corporativo verde esmeralda (`#047857` -> `#10b981`), alinhando o gráfico de Evolução Diária de Vendas com o tema da marca PedeMuleke.
    - [x] **Arquitetura de Sub-Abas Temáticas na Análise (`Reports.jsx`)**: divisão modular da aba de análise em 4 categorias de alto foco para eliminar sobrecarga e rolagem excessiva:
      1. `Visão Geral & Faturamento` (DRE Simplificada, Gráfico de Evolução Diária verde e Padrão Semanal Seg a Dom).
      2. `Produtos & Cardápio` (Top 10 Curva ABC, Donut de Categorias e Tabela Detalhada com snapshot histórico).
      3. `Canais & Operação` (Delivery vs Balcão vs Salão, Horários de Pico 00h-23h e Taxas de Serviço acumuladas).
      4. `Meios de Pagamento` (Painel consolidado Pix, Cartões, Dinheiro e Vales com ticket médio e parcelamento).
    - [x] **Padronização Visual das Abas (Estilo Financeiro / Tabs Radix)**: unificação do design system de abas em [[Reports]] (abas principais e sub-abas) e [[Settings]] (todas as 6 abas de configuração) seguindo a estética premium e limpa de [[Financial]] (`bg-stone-100 p-1 rounded-xl border border-stone-200`, `data-[state=active]:bg-white data-[state=active]:shadow-xs px-4 py-2`).
    - [x] **Virada do Dia Comercial & Horário de Corte da Madrugada (Cutoff / 04:00 AM)** (`dateTime.js`, `reportsAnalytics.js`, `Settings.jsx`, `GeneralSettingsTab.jsx`, `SuperAdmin.jsx`, `DayOfWeekReport.jsx`, `20261113_business_day_cutoff_time.sql`):
      - [x] **Agregação Fiel ao Turno Noturno (`getBusinessDayParts`)**: Pedidos realizados na madrugada (entre 00:00 e o horário de corte configurado, padrão `04:00`) são automaticamente vinculados ao expediente da noite anterior nos relatórios de faturamento diário e no Padrão Semanal (Segunda a Domingo).
      - [x] **Configuração Intuitiva para o Lojista ([[Settings]] > Geral & Loja)**: Opções rápidas para `04:00` (Padrão Recomendado - Bares e Deliveries), `05:00` (Madrugada Estendida), `06:00` (Casas Noturnas e Baladas) e `00:00` (Meia-noite / Lojas exclusivamente diurnas).
      - [x] **Gestão Administrativa no [[SuperAdmin]]**: Campo de corte do dia comercial integrado ao modal de edição de empresas para suporte técnico direto aos lojistas.
      - [x] **Transparência e Feedback nos Relatórios ([[Reports]] / `DayOfWeekReport`)**: Exibição de badge informativo discreto (`Corte: 04:00`) no card de Padrão Semanal, eliminando qualquer dúvida do lojista sobre pedidos pós-meia-noite.
      - [x] **Persistência e Segurança Multi-Tenant (`20261113_business_day_cutoff_time.sql`)**: Adicionada coluna `business_day_cutoff_time` em `public.tenants`, atualizada view `tenants_public` e RPCs `update_tenant_settings` e `get_master_tenants` com permissões estritas.
    - [x] **Reformulação Executiva & Desacoplamento da Tela de Configurações ([[Settings]] / `Settings.jsx`, `GeneralSettingsTab.jsx`, `OperationsTab.jsx`, `DeliveryFeesTab.jsx`)**:
      - [x] **Eliminação Total de Cards Repetidos e Aninhados**: Substituição do modelo amador de caixas dentro de caixas pelo padrão de **Linhas Executivas de Configuração (Setting Rows estilo Stripe/Linear/Shopify)**, com divisórias limpas de 1px (`divide-y divide-stone-100`) e switches nativos Radix (`Switch`).
      - [x] **Desacoplamento e Resgate da Grade Semanal de Horários (`GeneralSettingsTab.jsx`)**: Resgatada a configuração completa de funcionamento semanal (Segunda a Domingo) com switches por dia, horários de abertura/fechamento, atalho de cópia rápida para todos os dias e integração com a identidade da marca e endereço com CEP.
      - [x] **Nova Aba "Operação & Salão" (`OperationsTab.jsx`)**: Centralização dedicada para as regras do negócio (Virada do Dia Comercial às `04:00`, Fechamento Cego de Caixa antifraude, Taxa de Garçom `10%` com input percentual e Cobrança de Pizza Meio a Meio maior valor vs média).
      - [x] **Unificação de Canais & Logística (`DeliveryFeesTab.jsx`)**: Canais de venda (Switch de Delivery, Retirada no Balcão e Auto-aceite de pedidos da cozinha) integrados no topo das regras de entrega e tabela de bairros.
      - [x] **Navegação Executiva Limpa**: Barra de abas unificada em 7 categorias claras: `Loja & Horários`, `Operação & Salão`, `Canais & Entregas`, `Formas de Pagamento`, `Setores & Impressão`, `Usuários & Acessos` e `Minha Assinatura`.
      - [x] **Ajuste de Grid e Layout de Endereço & Horários (`GeneralSettingsTab.jsx`, `Settings.jsx`, `Layout.jsx`)**:
        - [x] **Unificação do Scroll no Navegador (Fim dos Dois Scrolls / `Layout.jsx`)**: Removido o scroll interno restrito (`overflow-y-auto`) da div de conteúdo e destravado o layout para `min-h-screen`, mantendo o Navbar superior com fixação suave (`sticky top-0 z-20`) e a Sidebar fixa na lateral. Agora a página possui **apenas um único scroll normal e natural do navegador**, permitindo descer suavemente com a roda do mouse por toda a extensão da tela até o final.
        - [x] **Unificação do Grid de Endereço (`GeneralSettingsTab.jsx`)**: Fusão das 3 linhas fragmentadas de endereço em um único contêiner `grid grid-cols-1 sm:grid-cols-12 gap-4` com larguras canônicas: CEP (4 cols), Rua (8 cols), Número (3 cols), Complemento (4 cols), Bairro (5 cols), Cidade (9 cols) e UF (3 cols), com textos de apoio descritivos padronizados.
        - [x] Eliminação do clipping de texto auxiliar (`overflow-hidden` substituído por `rounded-2xl` com cantos suaves) e garantia de normalização defensiva do `open_days` com `normalizeOpenDays`.
        - [x] Ajuste do contêiner da página em `Settings.jsx` (`pb-24` com `max-w-6xl mx-auto`), garantindo rolagem limpa, natural e completa até o botão final "Salvar Configurações".
    - [x] **Avanço Direto em 1-Clique sem Modal de Entregador & Impressão Automática da Via do Motoboy (`Orders.jsx`, `PrintOrder.jsx`, `desktop-spooler/ticketFormatter.js`)**:
      - [x] **Eliminação Total do Modal de Despacho (`Orders.jsx`)**: Removida a interceptação e o modal `DispatchOrderModal`. Ao clicar para avançar o pedido para `A Caminho` / `Enviado`, a transição ocorre imediatamente em 1 clique sem abrir popups ou telas pedindo seleção de entregador.
      - [x] **Impressão Automática da Via do Motoboy no Delivery (`PrintOrder.jsx`, `ticketFormatter.js`)**: Sempre que um pedido for do tipo `delivery`, tanto o Spooler Térmico Desktop (`ticketFormatter.js`) quanto a impressão em navegador/iframe (`PrintOrder.jsx`) imprimem automaticamente a **Via 2 (Via do Motoboy / Entrega)** separada por linha de picote/corte (`✂ - - - CORTE AQUI - - - ✂`), com endereço completo em destaque, WhatsApp do cliente, status de pagamento claro (se já está pago no Pix ou valor exato a cobrar com troco) e conferência de itens do pacote.

- [x] 🎟️ **Cupons de Desconto — Modo Lista Zebrada, Copiar Código em 1 Clique, Zero Emojis & Modais Executivos (`Coupons.jsx`, `CouponViewShared.jsx`, `CouponListTable.jsx`, `CouponCardGrid.jsx`)**:
  - [x] **Modo Lista Padrão**: Criada tabela zebrada (`odd:bg-white even:bg-stone-50/90`) com alternância **Lista** (em primeiro e salva em `localStorage`) | **Cards**, eliminando emojis (substituídos por ícones `lucide-react`).
  - [x] **Copiar em 1 Clique**: Código do cupom em badge mono com ação de cópia rápida para a área de transferência (`navigator.clipboard` com feedback via `toast`).
  - [x] **KPIs Clicáveis**: Barra de indicadores estratégicos compactos (`Total de Cupons`, `Ativos`, `Pausados`, `Expirados`) que filtram a listagem com 1 clique.
  - [x] **Ações Rápidas & Modal Executivo**: Switch de ativação/pausa de cupom em 1 clique direto na linha/card; modal com cabeçalho fixo, corpo rolável em seções brancas (`bg-[#F7F9F8]`) e rodapé fixo com feedback `toast`.

- [x] 🧩 **Complementos & Categorias — Modo Lista Zebrada, Duplicação, Zero Emojis & Modais Executivos (`Complements.jsx`, `ComplementViewShared.jsx`, `ComplementListTable.jsx`, `ComplementCardGrid.jsx`, `Categories.jsx`)**:
  - [x] Removidos todos os emojis das telas de [[Complements]] e [[Categories]] (incluindo remoção da flag/banner de combos em `Categories.jsx`, `Menu.jsx` e `VrummMenu.jsx`), substituídos por ícones `lucide-react`.
  - [x] Novo layout executivo em [[Complements]]: KPIs compactos e clicáveis (`Total`, `Obrigatórios`, `Opcionais`, `Pausados`), dica colapsável de bordas em 1 linha, busca por grupo/opção, filtro por regra e alternância **Lista** (padrão zebrado `odd:bg-white even:bg-stone-50/90`) | **Cards** salva em `localStorage`.
  - [x] Pause/ativação em 1 clique por opção individual nos modos Lista e Cards, clonagem completa em 1 clique (**Duplicar Grupo** + opções) e modais padronizados com cabeçalho fixo, corpo rolável (`bg-[#F7F9F8]`) e rodapé fixo usando `toast`.

- [x] 📦 **Produtos & Cardápio — Modo Lista Zebrada + Precificação Profissional de Pizzas (`Products.jsx`, `Categories.jsx`, `pizzaPricing.js`, `ProductViewShared.jsx`)**:
  - [x] Removidos emojis do título (`Produtos & Cardápio`), filtros de status, placeholder de imagem e estado vazio (substituídos por ícones `lucide-react`); barra superior compacta para dar mais espaço à lista.
  - [x] Extraídos componentes compartilhados (`ProductThumbnail`, `ProductPrice`, `ProductActionButtons`) para eliminar duplicação entre os modos **Lista** (padrão, em primeiro) e **Cards**, com preferência salva em `localStorage`.
  - [x] Novo modo **Lista** (`ProductListTable.jsx`) com linhas zebradas (`odd:bg-white even:bg-stone-50/90`), miniatura da foto, categoria, preço (`A partir de` + resumo de tamanhos para pizzas), switch de visibilidade e ações de editar/excluir.
  - [x] **Precificação de Pizzas (`pizzaPricing.js`, `Categories.jsx`, `ProductCard.jsx`, `PopularProductsRow.jsx`)**: cálculo único do menor preço positivo real em `pizza_prices` (garantindo que Broto sempre prevaleça no `"A partir de"`), exibição dos preços por tamanho na lista/card do admin e **Preço Padrão por Tamanho** na categoria para pré-preencher novos sabores automaticamente (ou aplicar em 1 clique com `"Usar padrão"`).

- [x] 👥 **Mini-CRM & Relacionamento na Tela de Clientes (`20261112_clients_crm_and_notes.sql`, `Clients.jsx`, `ClientDetailDrawer.jsx`)**:
  - [x] **Banco & Segurança Multi-Tenant**: Tabela `customer_crm_notes` com RLS estrita (`is_authorized_for_tenant(tenant_id) IS TRUE`), upgrade de `get_clients_summary` (excluindo pedidos `cancelado`, normalizando telefone por dígitos e trazendo `cashback_balance`, `last_address`, `crm_notes`, `last_order_type` e `last_payment_method`), e novas RPCs `get_client_crm_detail` e `upsert_client_crm_note` (sem acesso `anon`).
  - [x] **Painel Executivo & Segmentação ([[Clients]], `clientsService.js`)**: Cards estratégicos (`Total de Clientes` com % de recorrentes, `Saúde da Base (30d)` com ativos vs sumidos, `Gasto Médio por Cliente` com `Ticket médio por pedido`), filtros rápidos (`Todos`, `VIPs`, `Recorrentes (3+)`, `Sumidos (+30d)`, `Novos (7d)`), ordenação clicável por colunas, telefone formatado `(XX) XXXXX-XXXX`, badge de cashback e Popover de WhatsApp com templates de reativação/cashback (sem exportação CSV).
  - [x] **Ficha 360º do Cliente (`ClientDetailDrawer.jsx`)**: Drawer lateral ao clicar no cliente exibindo endereço, canal/pagamento preferido, itens mais pedidos, saldo/validade de cashback, observação interna editável e histórico dos últimos 15 pedidos.

- [x] 💰 **Financeiro Simplão + Conta Cofre + Sugestão Inteligente de Troco (`20261112_financial_vault_and_ledger.sql`)**:
  - [x] **Segurança & Idempotência no Supabase**: Tabelas `financial_accounts` (`safe`, `bank`) e `financial_entries` com RLS multi-tenant, índices únicos `uq_financial_entries_idempotency` / `uq_financial_entries_source` contra duplicação, e RPCs atômicas `FOR UPDATE` (`get_financial_overview`, `create_financial_entry`, `mark_financial_entry_paid`, `delete_financial_entry`).
  - [x] **Integração Sem Duplicação com Caixa (`CashManagement`, `CashClosingConfirmModal`, `OpenCashModal`)**: Separação no fechamento entre `Troco mantido na gaveta (retained_float)` e `Recolhido para o Cofre (collected_to_safe)`; sugestão em 1 clique do último troco ao reabrir o caixa (respeitando Modo Cego); sincronização idempotente de Sangrias (`Gaveta → Cofre`), Despesas da Gaveta e Vendas do Turno (`Banco` / `Gaveta`).
  - [x] **Nova Página [[Financial]] (`Financeiro & Cofre`)**: Saldos reais de `Gaveta (PDV)`, `Cofre (Guardado)` e `Banco / Conta Digital`, resumo líquido (`Entrou` / `Saiu` / `Sobrou`) e extrato único com baixas de contas a pagar, novas despesas e transferências entre contas.

- [x] 🛡️ **Auditoria Forte Multi-Tenant (20 Empresas) & Hardening Completo de Segurança/Concorrência**:
  - [x] **Ambiente de Stress Multi-Empresa (20 Lojas Ativas)**: Preservadas integralmente `PedeMuleke` (`teste`, 28 pedidos originais), `Vruum Burguer` e `visual`, com adição de 17 lojas de teste (`test-empresa-04`..`20`) com mensalidade `R$ 0,00` cobrindo planos e modos distintos (`full`, `table_only`, `showcase`), setores de produção, cupons, mesas e cashback.
  - [x] **Blindagem de RLS & RPCs (`20261111_security_and_concurrency_hardening.sql`, `20261111_fix_create_public_order_record_binding.sql`, `20261111_fix_public_menu_anon_rls_policies.sql`)**:
    - Criada view pública `tenants_public` (removendo `mp_access_token`, credenciais e dados de cobrança do acesso anônimo); isoladas tabelas sensíveis (`orders`, `tenants`, `customer_cashback_wallets`, `shift_closings`, `system_issues`, `print_jobs`) por `tenant_id = get_auth_tenant_id()` / `is_super_admin()`.
    - Revogado `anon` de RPCs administrativas (`create_store_admin_user`, `update_store_admin_user`, `delete_store_admin_user`, `update_tenant_payment_methods`, `update_tenant_delivery_drivers`, `update_tenant_settings`, `open_table_session`, `close_table_session`, `process_order_cashback`, `revert_order_cashback`, `generate_spooler_pairing_code`, etc.).
    - Políticas `SELECT` públicas separadas (`TO anon` vs `TO authenticated`) em catálogo/cupons/banners para impedir erro de permissão em itens inativos.
    - Reescrito checkout atômico `create_public_order` com cálculo oficial no servidor (produtos, pizzas, adicionais/complementos, bairros, cupom com `FOR UPDATE` + `coupon_usages`, cashback lock e abertura de sessão de mesa) + `pg_advisory_xact_lock` para `order_number`, eliminando 100% das colisões e race conditions (`process_order_cashback`, `open_table_session` com índice único parcial `uq_table_sessions_active_table`).
    - Adicionados 18 índices de chaves estrangeiras pendentes e otimizado trigger `trg_orders_sync_print_jobs`.
  - [x] **Edge Functions & Frontend Seguro**:
    - `mercadopago` (v7) e `asaas` (v5): validação estrita de JWT/tenant para ações administrativas, remoção de segredo fallback, filtro de cupons por `tenant_id` e recálculo completo de adicionais/pizzas/cashback no servidor.
    - Frontend ([[Menu]], [[OrderModal]], [[PixOnlineModal]], [[MyOrders]], [[Orders]], [[Dashboard]], [[Reports]], [[CashManagement]], [[SuperAdmin]], `AuthContext`, `TenantContext`, `Layout`, `storage.js`, `issueTracker.js`): uso exclusivo de `create_public_order` e RPCs por `tracking_token`, remoção do bypass de OTP `"123456"` e fallbacks de `localStorage.admin_auth`/`admin_user` em `Layout.jsx` quando Supabase está ativo, paginação completa em [[Reports]] (sem teto de 500 pedidos), guarda anti-loop do Sentry e carregamento real de permissões da equipe.
  - [x] **Validação Pós-Correção**: `35/35` testes na suíte anterior e `16/16` no teste extremo de caos (`1.732` pedidos concorrentes gravados no banco sem colisões de `order_number` nem duplicação de cashback/cupons/mesas/spooler).
  - [x] 🏴‍☠️ **Remediação Completa do Pentest Red Team (`20261111_pentest_remediation_customer_sessions_and_auth_privacy.sql` + `20261111_fix_three_valued_null_auth_checks.sql`)**:
    - [x] `r2-upload` Edge Function (v3): removidas credenciais R2 hardcoded do fonte, exigido JWT + vínculo em `tenant_admins`, bloqueio de upload cross-tenant e whitelist estrita para imagens (`.webp`, `.png`, `.jpg`).
    - [x] Nova Edge Function `admin-login` (v1) + revogação de `resolve_admin_login_email` e `verify_admin_reset_email` para `anon`/`authenticated`, eliminando enumeração de e-mails reais de lojistas e SuperAdmin e carregando `permissions` reais já no login.
    - [x] Token de sessão de cliente (`customer_sessions` com SHA-256) emitido via `verify_whatsapp_otp`, exigido em `get_customer_addresses`, `save_customer_address`, `delete_customer_address` e `lookup_customer_by_phone`, além da remoção de `customer_name` anônimo em `get_customer_cashback_balance` e correção de lógica booleana trivalente `NULL` via `is_authorized_for_tenant()`.
    - [x] Sanitização contra CSV Formula Injection (`=`, `+`, `-`, `@`) em `reportExportBuilder.js`, protocolo `https?://` em `href={paymentLink}` (`Layout.jsx`, `SuperAdmin.jsx`), escape HTML no `<title>` de `TableQRCodeModal.jsx`, e remoção de wildcards `*.vercel.app` / `*.pages.dev` + exigência de `application/json` no `desktop-spooler/server.js`.
    - [x] Re-verificação pós-correção: `npm run lint`, `npm run typecheck`, `npm run build`, `redteam_kali_pentest.mjs` (`8/8` checks aprovados) e `verify_spooler_and_edge_cases.mjs` (`exit 0`).
  - [x] 💳 **Hardening de Integridade de Pagamentos (`20261111_payment_integrity_hardening.sql` & `mercadopago` v8)**:
    - [x] Removido fallback `body.accessToken` em `create_pix_payment`, `check_payment_status` e `refund_payment` (credenciais lidas exclusivamente do cadastro do tenant no banco); bloqueio de `check_payment_status` para `paymentId` divergente ou ausente de `orders.mp_payment_id` (`422`), além de validação de `external_reference` e `transaction_amount` em helper compartilhado `reconcileMpPaymentStatus`.
    - [x] Adicionado receptor oficial de Webhook/IPN (`action=webhook` / `type=payment`) com `notification_url` enviada em `create_pix_payment`, verificação opcional HMAC SHA-256 (`MP_WEBHOOK_SECRET`) e reconsulta zero-trust na API do Mercado Pago.
    - [x] Tornada `refund_payment` idempotente (`X-Idempotency-Key` determinística + curto-circuito se `pix_refund_status = 'refunded'` + gravação imediata de `pix_refund_status`, `pix_refund_id` e `pix_refund_amount` no Postgres; `mercadoPagoService.js` e `Orders.jsx` atualizados).
    - [x] Protegida `public.convert_pix_order_to_delivery` contra conversão de pedidos já pagos (`LOWER(COALESCE(v_order.payment_status, '')) = 'paid'`).
    - [x] Validação ao vivo (`tests/payment_integrity_test.mjs`): `14/14` testes aprovados com limpeza integral dos pedidos sintéticos.
  - [x] 🔁 **Idempotência de Pedidos Ponta a Ponta (`20261111_order_idempotency_hardening.sql` & `checkoutIdempotency.js`)**:
    - [x] Chave de idempotência persistida por sessão de checkout + assinatura do carrinho (`sessionStorage` via `src/utils/checkoutIdempotency.js`) integrada ao [[OrderModal]], [[Menu]] e [[VrummMenu]], rotacionando somente quando o carrinho muda ou o pedido/pagamento conclui com sucesso.
    - [x] RPC `create_public_order` atualizada com `pg_advisory_xact_lock` por `p_order_id`, retorno idempotente antecipado (`idempotent_replay: true`) com validação de vínculo (`tenant_id` + telefone/mesa) antes de consumir cupom/cashback/`order_number`, e `ON CONFLICT (id) DO NOTHING` no `INSERT INTO public.orders`.
    - [x] Validação ao vivo (`tests/order_idempotency_test.mjs`): `9/9` verificações aprovadas (incluindo rajada simultânea de 10 requisições com mesmo `p_order_id`, cupom de uso único e cashback sem duplicação de efeitos colaterais).
  - [x] ⚙️ **Transações, Concorrência & Regras de Negócio (`20261111_transactions_concurrency_business_rules.sql`)**:
    - [x] **Tables & PDV**: Criadas RPCs `add_table_session_partial_payment` e `remove_table_session_partial_payment` com lock `FOR UPDATE` (eliminando Lost Update no pagamento parcial de [[Tables]]) e migrados lançamentos de mesa no [[PDV]] para `open_table_session` atômico (eliminando sessões fantasma sem `table_session_id`).
    - [x] **Validações estritas em `create_public_order`**: bloqueio quando loja fechada (`manual_store_open = false`), validação de `payment_methods` aceitos pela loja, filtro `available = true` em `pizza_flavors`, conferência de vínculo/máximo por adicional e cumprimento de `complement_groups` (`required`, `min_quantity`, `max_quantity`).
    - [x] **Impressão & Cashback/RLS**: `fn_orders_sync_print_jobs` cancela automaticamente jobs `pending`/`printing` para `cancelled` ao cancelar pedido; `process_order_cashback` zera saldo expirado antes de novos créditos; eliminada lógica trivalente `NULL` via `is_authorized_for_tenant(...) IS TRUE` nas 6 RPCs administrativas restantes (`process_order_cashback`, `revert_order_cashback`, `update_tenant_settings`, `create_store_admin_user`, `update_store_admin_user`, `delete_store_admin_user`).
    - [x] Validação ao vivo (`tests/transactions_business_rules_test.mjs` + suítes de regressão): `13/13` testes de concorrência/regras aprovados, além de regressão completa aprovada.
  - [x] 🔄 **Realtime & Sincronização Multi-Dispositivo (`20261111_realtime_sync_hardening.sql` & `realtimeHub`)**:
    - [x] **Publicação `supabase_realtime`**: adicionadas `table_sessions`, `restaurant_tables` e `print_jobs` com `REPLICA IDENTITY FULL` na publicação oficial `supabase_realtime`, além de expandido o `storage.js` (`REALTIME_TABLES`) e assinaturas com filtro `tenant_id` em [[Tables]] e [[PDV]].
    - [x] **Multiplexador WebSocket por Aba**: criados `src/lib/realtimeHubCore.js` e `src/lib/realtimeHub.js` compartilhando 1 canal único por `(tabela, filtro)` entre [[Layout]], `useOrdersRealtime`, [[Orders]], [[KDS]], [[Tables]] e [[PDV]], com redução/skip de pollings paralelos enquanto o WebSocket estiver conectado.
    - [x] **Limpeza no Cardápio Público**: bloqueadas chamadas anônimas mortas (`401/403`) a `TableSession`/`RestaurantTable` em [[Menu]] quando o Supabase está ativo (delegando integralmente à `create_public_order`).
    - [x] Validação ao vivo (`tests/realtime_sync_test.mjs`): `6/6` testes aprovados confirmando multiplexação `3->1` e entrega WebSocket real de `restaurant_tables`, `table_sessions` (abertura + pagamento parcial), `print_jobs` e `orders` com isolamento cross-tenant (`0` vazamentos).
  - [x] 🗄️ **Estrutura PostgreSQL, Unicidade & Advisors (`20261111_db_structure_unique_order_number_and_advisors.sql`)**:
    - [x] Saneada a 1 duplicata histórica pré-existente de `(tenant_id, order_number)` na loja `teste` (usando a lacuna #4 livre) e criado índice único no DDL `uq_orders_tenant_order_number` (`UNIQUE (tenant_id, order_number) WHERE order_number IS NOT NULL`).
    - [x] Atualizada `public.delete_tenant` com `is_super_admin() IS TRUE` e limpeza explícita ordenada de todas as 25 tabelas filhas (preservando `system_issues` via `SET NULL` + exclusão completa de `auth.identities` / `auth.users`).
    - [x] Eliminados todos os 4 avisos de `multiple_permissive_policies` para `authenticated` no Supabase Advisors (`tenants`, `tenant_admins` e `system_issues`).
  - [x] 🧪 **Suíte Consolidada de Regressão da Auditoria (`npm run test:audit` → `tests/run_phase2_audit_suite.mjs`)**:
    - [x] Criado executor único cobrindo todas as brechas apontadas na auditoria (`payment_integrity_test.mjs` `14/14`, `order_idempotency_test.mjs` `9/9`, `transactions_business_rules_test.mjs` `14/14` + unicidade DDL `23505`, `realtime_sync_test.mjs` `6/6`, `verify_spooler_and_edge_cases.mjs` e `redteam_kali_pentest.mjs` `8/8`) — **6/6 suítes aprovadas ao vivo**.
  - [x] 📈 **Fase 2 — Carga Sustentada Progressiva (`tests/phase2_sustained_load_test.mjs`)**:
    - [x] Criada suíte progressiva com coleta de latência (`p50/p95/p99`), taxa de erro, colisões/duplicidade, replay idempotente, latência WebSocket Realtime→KDS e _circuit breakers_ automáticos + trava de proteção para plano Free (`20 → 500` bloqueado sem `--authorize-paid-env`).
    - [x] Executado ao vivo no perfil `free-safe` (`PHASE2_LOAD_1794387243345` — `17` lojas isoladas, `15` WebSockets KDS): sustentou `761` requisições em `608s` (~`10,1 min`) antes do _Circuit Breaker_ interromper por exaustão de CPU compartilhada do plano Free/Nano (`p95 = 12.158ms` + `6` `statement timeout` no instante `idx 726..735`).
    - [x] **Indicadores observados**: `p50 = 153ms` | `p95 = 442ms` (`188ms` no Estágio 1) | `p99 = 10.705ms`, taxa de erro `0,788%` (`0` HTTP 429), `0` colisões de `order_number`, `37/37` replays idempotentes válidos, **`695/695` (`100%`) entregas Realtime KDS** (`p50 = 451ms`, `p95 = 752ms`), conexões Postgres `29/60` (`cache_hit = 100%`) e limpeza integral restaurando `1.760` pedidos originais.
    - [ ] **Recomendação de Produção**: estágios `100 / 250 / 500` empresas (`10.000` pedidos / `60 min`) ficam pendentes para execução após upgrade para Supabase Pro (`Small` 2 GB RAM / `90` conns+) em projeto staging separado.
  - [x] 💳 **Fase 3 — Concorrência Financeira & Máquina de Estados Atômica (`20261111_phase3_financial_concurrency_hardening.sql` & `mercadopago` v9)**:
    - [x] Criados índices únicos DDL no ledger (`uq_cashback_tx_order_type` e `uq_coupon_usages_coupon_order`) + RPCs atômicas `service_role`-only (`attach_mp_payment_atomic`, `reconcile_mp_payment_atomic`, `finalize_mp_refund_atomic`) impedindo downgrade por webhook fora de ordem e impedindo ressurreição de pedido `cancelado` (sinalizando `pix_refund_status = 'refund_pending'`).
    - [x] Blindadas `process_order_cashback` e `revert_order_cashback` sob `FOR UPDATE` contra corrida entre crédito e estorno/cancelamento (marcador preventivo `0.00` `'reversal'`, bloqueio de crédito pós-estorno e bloqueio de estorno fantasma sem débito/crédito prévio) e ajustado [[Orders]] para preservar `payment_status = 'refunded'` / `refund_pending`.
    - [x] Validação ao vivo (`tests/phase3_financial_concurrency_test.mjs` + bloco SQL `PHASE3_ATOMIC_SQL_OK`): **`9/9` cenários financeiros aprovados** (2 pagamentos simultâneos na mesa/PIX, 100 webhooks repetidos em paralelo, corrida reembolso vs cashback, 10 pedidos drenando o mesmo saldo de cashback, cupom `UNICO5` x15, cancelamento vs cobrança PIX, mismatch/out-of-order e retries pós-falha de rede).
  - [x] 🛠️ **Fase 4 — Resiliência a Falhas Operacionais (`20261111_phase4_operational_resilience.sql`, `desktop-spooler`, `useFifoPrintQueue.js`, `Orders.jsx`)**:
    - [x] Bloqueada reativação de pedido `cancelado` e regressão de `entregue` via trigger `trg_orders_guard_status_transition` (impedindo sobrescrita entre 2 operadores simultâneos no KDS/Caixa) com reconciliação na UI de [[Orders]].
    - [x] Evoluído `desktop-spooler` (`server.js` e `printerService.js`) com verificação `WorkOffline` no Windows, diferenciação explícita das 3 etapas (`spooler_received` → `windows_spool_accepted`/`rejected` → `physicalConfirmationSupported: false`), fila persistente `pendingAcks` salva em disco para sobreviver quedas de rede/reinício, e dead-letter (`>= 5` tentativas) + idempotência de `print_count` em `spooler_poll` / `spooler_ack`.
    - [x] Adicionado Catch-up Sync em `visibilitychange` no `useFifoPrintQueue.js` após retorno de hibernação/aba congelada.
    - [x] Validação ao vivo (`tests/phase4_operational_failures_test.mjs` com proxy HTTP isolado + subprocesso Spooler + `PHASE4_SPOOLER_RECOVERY_SQL_OK`): **`6/6` cenários operacionais aprovados**.
  - [x] 🔐 **Fase 5 — Segurança Multi-Tenant, Storage & Spooler Local (`20261111_phase5_storage_and_security_hardening.sql`, `r2-upload` v4, `desktop-spooler/server.js`)**:
    - [x] Removido `image/svg+xml` de `restaurant-images`, revogado `INSERT` anônimo em `storage.objects` e isoladas políticas `INSERT`/`UPDATE`/`DELETE` por prefixo `tenants/<tenant_id>/` (ou SuperAdmin).
    - [x] Adicionada validação anti-DNS-rebinding no cabeçalho `Host` (`127.0.0.1` / `localhost` apenas) em `desktop-spooler/server.js`, alinhado `Content-Type: application/json` em `useFifoPrintQueue.js` e priorizada checagem cross-tenant `403` antes de `503` em `r2-upload` v4.
    - [x] Validação ao vivo (`tests/phase5_multitenant_security_test.mjs`): **`9/9` blocos aprovados** (leitura/alteração cross-tenant, cashback/cupons, manipulação de `tenant_id`, IDOR, permissões administrativas/SuperAdmin, Edge Functions, Storage anti-SVG/cross-tenant e endpoints locais do Spooler).
  - [x] 🗄️ **Fase 6 — Integridade do Banco, Deadlocks, `UNIQUE (tenant_id, order_number)` & Backup (`scripts/export-data.js`)**:
    - [x] Auditadas todas as 28 tabelas `public`: `0` índices inválidos, `0` transações preparadas travadas, `0` `idle in transaction` travados, `0` deadlocks (`pg_stat_database`), `0` chaves estrangeiras sem índice, `0` registros órfãos (`orders`/`order_items`/`print_jobs`) e `0` duplicidades de `(tenant_id, order_number)`.
    - [x] Reconfirmada restrição DDL `uq_orders_tenant_order_number` (`23505` sob tentativa duplicada) e validado snapshot+restore isolado em tabelas temporárias (`PHASE6_SQL_INTEGRITY_AND_RESTORE_OK`).
    - [x] Corrigidos `scripts/export-data.js` (`npm run backup:export`) e `.github/workflows/daily-backup.yml`, que antes usavam `VITE_SUPABASE_ANON_KEY` (retornaria `0` registros com RLS ativo): agora exigem `SUPABASE_SERVICE_ROLE_KEY` (pendente cadastrar o secret `SUPABASE_SERVICE_ROLE_KEY` no GitHub Actions), exportam 18 tabelas operacionais com paginação, mascaram `mp_access_token` e gravam `checksum_sha256` + `row_counts`.
    - [x] Validação ao vivo (`tests/phase6_db_integrity_test.mjs`): **`4/4` checks aprovados** (`0` deadlocks/colisões sob 12 pedidos concorrentes, `23505` DDL, reconciliação cashback e guarda do script de backup).
  - [x] 🖥️ **Fase 7 — Testes de Interface & Operação Real (Playwright E2E + Bugs Críticos Corrigidos)**:
    - [x] Simulada operação completa em navegador real (Desktop `1440x900`, Tablet `768x1024`, Mobile `390x844`): Delivery completo no cardápio (`Menu`/`OrderModal`/`MyOrders`), QR Code por mesa (`?mesa=2`), PDV presencial balcão (`PDV`/`PDVOrders`), preparo no `KDS` por setor (`Cozinha`, `Bar & Bebidas`), geração automática de `print_jobs` por setor, cancelamento em `Orders`, adição de itens + recebimento + liberação em `Tables`, fechamento de caixa em `CashManagement`, navegação por teclado (`Tab`/`Enter`/`Escape`), estados de erro/carregamento e reconexão após `setOffline(true/false)`.
    - [x] **Bugs críticos de produção descobertos e corrigidos durante a execução real:**
      - `src/components/menu/OrderModal.jsx`: definida `isCardOrMeal` antes de montar `orderData` (evitava `ReferenceError` em todo checkout).
      - `src/pages/MyOrders.jsx`: adicionados `supabase` e `isSupabaseConfigured` ausentes para rastreamento real do pedido.
      - `src/components/menu/UserProfileSheet.jsx` & `src/components/ErrorBoundary.jsx`: removidas chamadas órfãs (`setIsLookingUpPhone`/`setFoundNameMessage`) e substituído `process.env.NODE_ENV` por `import.meta.env?.DEV`.
      - `src/pages/Dashboard.jsx`, `src/components/menu/UserProfileSheet.jsx` & `src/pages/Tables.jsx`: envolvido `PostgrestBuilder` com `Promise.resolve(...)` (`.rpc/.from` não possuem `.catch()` nativo e disparavam `TypeError` no dashboard e na liberação/fechamento de mesas).
      - `src/entities/storage.js`: corrigido `shift_closings` (`isUuidTable` + `created_at` em vez de `created_date` + propagação de erro real para não simular sucesso local após HTTP `400`), validado com HTTP `201` real no fechamento de caixa.
      - `src/pages/Menu.jsx` & `eslint.config.js`: corrigido rótulo duplicado `"Mesa Mesa X"` + subtotal `R$ 0,00` na confirmação de mesa, e ativada regra `"no-undef": "error"` no ESLint.

- [x] 🔐 **Redesign da Tela de Login, E-mail Unificado do Lojista & Recuperação de Senha (`AdminLogin.jsx`, `SuperAdmin.jsx`)**:
  - [x] **Login Responsivo Claro (Mobile & Desktop)**: Novo visual com `/imgs/backgroundloginmobile.png`, `/imgs/backgroundlogin.png` e `/imgs/logo-painel.png`, card branco arredondado, coluna institucional no desktop e remoção da menção a `superadmin` do placeholder.
  - [x] **Resolução Automática de SuperAdmin no Login (`AdminLogin.jsx`)**: Corrigido mapeamento de autenticação ao digitar `superadmin` / `davi` para resolver nativamente para a identidade oficial (`davialeixo_nogueira@outlook.com`), garantindo login instantâneo com a senha mestre.
  - [x] **E-mail Unificado na Edição (`update_tenant_info` & `get_master_tenants`)**: Migration `20261110_unified_admin_email_and_recovery.sql` sincronizando `auth.users.email`, `auth.identities` e `tenants.email` ao editar um restaurante no [[SuperAdmin]].
  - [x] **Fluxo "Esqueci minha senha?" (`AdminLogin.jsx`)**: Envio de link de recuperação via Supabase Auth (`resetPasswordForEmail` usando código da loja + usuário ou e-mail), SMTP configurado via Brevo + template HTML `recovery.html`, e retorno direto ao login (`exitRecoveryToLogin`) preservando loja e usuário após redefinir a senha.

- [x] 📋 **Redesign Mestre-Detalhe da Tela de Pedidos (`Orders.jsx`, `OrderDetailPanel.jsx`, `orderDisplayHelpers.js`)**:
  - [x] **Layout 2 Colunas 50/50 (Desktop) & Drawer Mobile**: Tabela compacta à esquerda (`Pedido / Cliente` com horário abaixo, `Itens`, `Origem` com canal + cashback, `Total`) sem barra de filtros, destaque verde na linha ativa e painel direito compacto com rodapé fixo (`Total do Pedido` + `[ Imprimir | ⌄ ]` + CTA principal) para confirmar pedidos sem precisar rolar a página.

- [x] 🍳 **Isolamento de Links por Setor & Separação Cozinha x Expedição no [[KDS]] (`KDS.jsx`, `Orders.jsx`, `OrderDetailPanel.jsx`, `MyOrders.jsx`)**:
  - [x] Removidos botão `Modo TV Cozinha`, badge `Modo TV`, botão `Sair do Modo TV`, badge `Setor Exclusivo`/`Online` e subtexto FIFO do monitor KDS; substituído ícone de fogo pelo mascote (`/imgs/mascote.png`).
  - [x] Nos links exclusivos de setor (`?sector=...&kiosk=true`, ex.: KDS Bar), ocultada a barra de troca de seções (`Todos` e demais setores) e adicionada guarda para setor inexistente/inativo, mantendo visíveis apenas os pedidos e itens daquele setor.
  - [x] Removida da Coluna 3 do [[KDS]] a permissão de `Despachar` / `Concluir` (ficando apenas indicativo de aguardando motoboy/retirada + botão `Voltar p/ Preparo`).
  - [x] Na aba `Preparando` de [[Orders]], pedidos com status `pronto` agora sobem para o topo com destaque próprio (linha âmbar + badge `✓ Pronto` + aviso no painel lateral), integrando também ao modal `DispatchOrderModal` e exibindo o status correto sem antecipar `"A Caminho"` em [[MyOrders]].
  - [x] **Roteamento de Todos os Canais (Delivery, Balcão e Mesa) & Fallback para Itens sem Setor no [[KDS]] (`KDS.jsx`, `sectorUtils.js`)**:
    - [x] Garantido que pedidos de Delivery, Balcão (`pickup`/`balcao`/`takeaway`/`takeout`) e Mesa (`dine_in`/`mesa`) cheguem juntos ao [[KDS]], filtrados apenas por setor de produção (`Cozinha`, `Bar`, etc.) e normalizados via `normalizeOrderChannel` + `parseOrderItems`.
    - [x] Corrigido `resolveItemSector` (com lookup por ID/nome de categoria e fallback por nome do produto) e adicionado `getDefaultKdsFallbackSector` para que itens sem setor explícito caiam automaticamente no setor padrão da cozinha (`Cozinha`), mantendo itens de outros setores (ex.: `Bar / Bebidas`) isolados nos seus respectivos monitores.
    - [x] Corrigido carregamento de `tenant?.id` via `useTenant()`, upsert em tempo real no `useOrdersRealtime` (`onUpdate`) com aviso/som na liberação de PIX pago, e invalidação de cache no refresh manual (`handleManualRefresh`).
  - [x] **Refinamento Visual, Badges Uniformes (`Mesa X`, `Balcão`, `Delivery`) & Fluxo Único por Coluna no [[KDS]] (`KDS.jsx`)**:
    - [x] Pedidos marcados como `pronto` agora saem da Coluna 2 (`Em Preparo`) e ficam exclusivamente na Coluna 3 (`Prontos • Expedição & Retirada`), evitando duplicidade em duas colunas.
    - [x] Padronizadas as tags e filtros de origem para exibir explicitamente `Mesa <número>` (em vez de apenas o número), `Balcão` e `Delivery`.
    - [x] Removido o ícone de fogo do botão `Iniciar Preparo` (substituído por `Play`) e elevado o visual executivo dos cards com faixa lateral de status, `KDSTimer` limpo para atraso, observações em âmbar legível e estados vazios estruturados.
    - [x] Adicionado botão **`Finalizar Entrega`** na Coluna 3 (`Prontos`) exclusivamente para **Mesa** e **Balcão** (gravando `status: "entregue"`, `delivered_at` e disparando `process_order_cashback` sem fechar a conta da mesa em [[Tables]]), enquanto **Delivery** permanece em `Aguardando Motoboy`.

- [x] 💰 **Separação Caixa x Pedidos & Ocultação Temporária de Entregadores (`Orders.jsx`, `Layout.jsx`, `CashManagement.jsx`, `ShiftClosingModal.jsx`, `ShiftClosingThermalSlip.jsx`, `ShiftClosingHistoryTable.jsx`, `shiftClosingWhatsAppFormatter.js`)**:
  - [x] Removido o atalho `Fechamento de Caixa` da tela de [[Orders]], mantendo o fechamento centralizado no módulo de Caixa (`CashManagement`).
  - [x] Ocultada a aba `Entregadores` no menu lateral (`Layout.jsx` com `hidden: true`) sem excluir rotas ou páginas.
  - [x] Ocultados temporariamente via `SHOW_DRIVER_CLOSING_SECTIONS = false` (`shiftClosingCalculator.js`) todos os blocos e colunas relacionados a entregadores/motoboys no fechamento de caixa (aba Caixa/Fechamento, histórico de fechamentos, modal detalhado, cupom térmico e resumo WhatsApp).

- [x] 🎨 **Padronização Light & Ações de Edição no [[SuperAdmin]] (`SuperAdmin.jsx`)**:
  - [x] Corrigidos contrastes mistos de tema escuro/claro no cabeçalho, abas, tabela, drawer lateral 360° e modais de criação/edição/exclusão.
  - [x] Adicionado botão direto **Editar** na coluna de ações da tabela e campos de contato/cobrança (`email`, `phone`, `cpf_cnpj`, `subscription_status`) no modal de edição.

- [x] 🖨️ **Hardening da Fila de Impressão & Correção de Imports (`useFifoPrintQueue.js`, `VrummMenu.jsx`)**:
  - [x] Polling do Spooler (`127.0.0.1:9100`) e `syncPendingOrders` restritos ao painel administrativo autenticado (eliminando requisições no cardápio público), com janela de 12h para evitar reimpressão de pedidos de dias anteriores.
  - [x] Corrigidos imports ausentes (`useState`, `useEffect`, `Order`) em `VrummMenu.jsx`.

- [x] 🧹 **Remoção de Créditos de Desenvolvedor e Telefone nos Rodapés (`Menu.jsx`, `Footer.jsx`, `Home.jsx`, `VrummMenu.jsx`)**:
  - [x] Removida a linha `"Desenvolvido por Davi Aleixo | 31982607426"` de todos os rodapés do sistema (cardápio público, componente footer padrão, home institucional e cardápio temático).
  - [x] Rodapé centralizado de forma limpa, mantendo apenas o copyright oficial da loja (`© [Ano] [Nome do Restaurante]. Todos os direitos reservados.`).

- [x] 🖼️ **Centralização & Espaçamento Equidistante da Logo PedeMuleke na Sidebar (`Layout.jsx`)**:
  - [x] **Espaçamento Exato em Todos os Lados (`p-4` = 16px)**: O container da logo (`SidebarHeader`) agora possui padding uniforme e idêntico em cima, embaixo e nas laterais (`p-4`), garantindo a mesma quantidade de pixels em todas as bordas.
  - [x] **Alinhamento Centralizado (`mx-auto object-center justify-center`)**: A imagem da logo foi centralizada horizontal e verticalmente, eliminando o alinhamento preso à esquerda (`object-left`) e os vazios assimétricos.

- [x] 📱 **Responsividade & Redesign Elegante do Modal "Meu Perfil" no Mobile (`UserProfileSheet.jsx` & `sheet.jsx`)**:
  - [x] **Largura 100% no Mobile (`w-full sm:max-w-md`)**: Corrigido o `sheetVariants` global e o componente do modal para ocupar a largura total no celular (`w-full`), eliminando o aperto claustrofóbico de 75% (`w-3/4`) que deixava o conteúdo comprimido. Em telas maiores, mantém o formato de gaveta lateral elegante (`sm:max-w-md`).
  - [x] **Card do Cliente Limpo & Simplificado**:
    - Avatar circular perfeito de 48px (`w-12 h-12`) com letra centralizada e sombra suave, sem corte/bug de tamanho.
    - Removido o lápis sobreposto no avatar e o badge de "Conectado".
    - Mantido apenas o botão discreto de edição de nome ao lado do nome do cliente (`davi ✏️`).
    - Telefone com badge suave e sem quebras de linha (`font-mono whitespace-nowrap`).
  - [x] **Card de Cashback da Loja**:
    - Proporção equilibrada entre a taxa ("X% de volta") e a caixa de saldo acumulado ("Saldo acumulado: R$ X,XX").
    - Marca d'água de porcentagem sutil no fundo, tipografia fluida e rodapé com ícone de moedas sem corte de texto.
  - [x] **Lista de Endereços**:
    - Espaçamento confortável para nome do local e endereço completo com linha única (`line-clamp-1`).
    - Botões de ação (editar e excluir) com área de toque confortável (`w-8 h-8 rounded-lg`) e remoção de chevron redundante.
  - [x] **Store Info Sheet**: Ajustado também o modal de Informações da Loja (`StoreInfoSheet.jsx`) para responsividade full-width no celular.

- [x] 🎨 **Redesign do Cardápio Público Mobile Inspirado na Referência Visual (100% Concluído & Integrado)**:
  - [x] **Cards de Destaque 100% Dinâmicos & Auto-Responsivos**:
    - **Visibilidade Condicional Inteligente**: O card de Entrega só é exibido se o restaurante aceitar delivery e tiver taxa/bairros configurados; o card de Cashback só é exibido se o cashback estiver ativado com taxa > 0%.
    - **Grid Flexível (2 vs 1 vs 0 Cards)**:
      - Se ambos estiverem ativos: exibidos lado a lado em 2 colunas (`grid-cols-2`).
      - Se apenas um estiver ativo: o card ativo expande automaticamente ocupando a largura total dos dois (`grid-cols-1 w-full`), mantendo o design preenchido sem buracos.
      - Se nenhum estiver configurado/ativo: o container desaparece completamente sem deixar espaço vazio.
    - **Valores e Percentuais Reais**: A taxa de entrega exibe o frete mínimo real da loja (ou calculado para o endereço do cliente) e o cashback exibe a alíquota exata configurada no painel.
  - [x] **Pílulas de Categorias & Barra de Busca `rounded-full`**:
    - Abas em formato pill suave (`rounded-full`) com categoria ativa em verde escuro (`#046c4e`) e inativas em tom sóbrio `stone-100`.
    - Campo de busca `rounded-full` com ícone de lupa e fundo limpo.
  - [x] **Barra Superior**: Formatação executiva `[ 🛵 Entrega em até 60 - 80 min | 🟢 01:00 - 00:00 ]` com indicador luminoso e horários de funcionamento da loja.
  - [x] **Seção 'Mais Pedidos' (Top 7)**: Adicionado link direto `Ver todos >` no cabeçalho e preservado o carrossel horizontal de cards com foto 4:3 e botão verde circular `+`.
  - [x] **Cards de Produtos por Categoria (`ProductCard.jsx`)**:
    - Reestruturado fielmente à referência: Imagem quadrada com cantos arredondados (`rounded-2xl`) no lado **esquerdo**, nome, descrição e preço no **centro**, e botão circular verde `+` no lado **direito**.
    - Link `Ver todos >` incorporado ao título de cada categoria.
  - [x] **Modal de Detalhes do Produto (`ProductDetailModal.jsx`)**: Removido o botão residual de 3 pontinhos (`MoreVertical`) que ficava sobreposto debaixo do botão circular de fechar `✕`.

- [x] 🎯 **Validação Estrita de Bairro/CEP no Checkout & Gestão Clara de Atendimento (100% Concluído & Integrado)**:
  - [x] **Checkbox de Atendimento Direto no Painel (`DeliveryFeesTab.jsx`)**: O checkbox ao lado de cada bairro agora controla exclusivamente o atendimento (`active: true` vs `active: false`), eliminando a confusão de seleção em lote:
    - ☑️ **Marcado (Verde):** `✓ Entregamos Aqui` — Entrega liberada no checkout com a taxa definida.
    - ⬜ **Desmarcado (Cinza/Rosa):** `✕ Não Entregamos (Bloqueado)` — Entrega bloqueada no checkout com sugestão de Retirada no Balcão.
  - [x] **Persistência Imediata (Salvamento Automático)**: Ao marcar ou desmarcar qualquer bairro, a alteração é gravada imediatamente no banco de dados Supabase via `handleToggleNeighborhood`, exibindo notificação toast de confirmação sem exigir que o lojista procure o botão inferior de salvar.
  - [x] **Ações Rápidas em Lote**: Botões rápidos `[ ✓ Ativar Todos ]` e `[ ✕ Pausar Todos ]` com auto-save imediato, e gaveta retrátil `[ ⚡ Reajustar Valores em Lote ]` para atualizar o preço de todos os bairros filtrados de uma só vez.
  - [x] **Trava Educada & Conversão em Balcão no Checkout (`OrderModal.jsx`)**:
    - Se o cliente digitar um bairro desmarcado/não atendido, o sistema bloqueia o botão de finalizar entrega.
    - Alerta educado tanto logo abaixo do campo de Bairro quanto no resumo total do pedido: _"Bairro fora da rota do motoboy. Que tal retirar no balcão?"_.
    - Botão de 1 toque: `[ 🛍️ Mudar para Retirada no Balcão ]` que converte o pedido na hora, zera a taxa de entrega e libera a finalização sem atrito.

- [x] 📱 **Responsividade do Banner do Cardápio no Mobile (Exibição 100% Completa - Concluído)**:
  - [x] **Enquadramento & Altura Fixada em 170px**: O banner mobile agora mantém sua altura original elegante de `170px` (`h-[170px] sm:h-[195px] md:h-[230px]`) ocupando toda a largura, com enquadramento centralizado (`object-cover object-center`), preservando os cantos superiores arredondados e sem cobrir informações vitais da arte.
  - [x] **Layout Preservado**: Nenhuma outra parte do cardápio foi modificada.

- [x] 🍽️ **Salão & Mesas: Pagamento Parcial & Fechamento de Comanda Fracionado (100% Concluído & Integrado)**:
  - [x] **Pagamento Parcial & Amortização**: Permite registrar recebimentos fracionados na mesa (ex: conta de R$ 80,00 $\rightarrow$ recebe R$ 50,00 no Pix, o modal fecha automaticamente e a mesa **permanece aberta** com saldo devedor de R$ 30,00 até a quitação total).
  - [x] **Fechamento Automático de Modal com Retorno Imediato**: Ao clicar em "Abater R$ X,XX", o modal de recebimento fecha instantaneamente, retornando à comanda e ao salão com o saldo devedor atualizado em tempo real.
  - [x] **Atualização em Tempo Real na Comanda & Salão**:
    - O cabeçalho da comanda substitui o total estático por `Resta a Pagar: R$ X,XX` com subtítulo informativo de consumo total e valores já pagos.
    - O rodapé da comanda discrimina o subtotal de consumo, parcelas pagas e o saldo devedor restante em aberto.
    - No mapa de mesas do salão, o card exibe badge soberbo com `Pago: R$ X,XX • Resta a Pagar: R$ Y,YY`.
  - [x] **Link Visível para Concessão de Desconto**: O botão `+ Conceder desconto / cortesia do restaurante` estilizado em azul clássico (`text-blue-600 underline cursor-pointer`), com destaque visual claro de elemento clicável.
  - [x] **Trava Rigorosa de Liberação de Mesa**: A mesa só pode ser finalizada/desocupada se a conta estiver 100% quitada. O botão rápido de liberação bloqueia o fechamento acidental caso haja saldo devedor pendente, redirecionando o operador para o recebimento.
  - [x] **Múltiplos Meios de Pagamento Combinados**: Suporte nativo a pagamentos mistos na mesma conta (Dinheiro, Pix, Cartão Débito, Cartão Crédito e Vale Refeição) com atalhos de 1 toque para consumo individual por pessoa (`ordersByCustomer`) e cálculo dinâmico de troco.
  - [x] **Histórico Auditável da Sessão**: Tabela auditável em [[Tables]] com registro de cada parcela (horário, método de pagamento, pagador opcional, valor amortizado e botão de estorno/cancelamento de recebimento).
  - [x] **Pré-Conta & WhatsApp Auditados**: A impressão térmica não fiscal (80mm/58mm) e o resumo copiado para WhatsApp discriminam todos os pagamentos parciais recebidos, total amortizado e o saldo restante pendente.
  - [x] **Abertura Ultra Rápida da Mesa (Apenas Nome)**: Removido o campo de telefone/WhatsApp do modal de abertura no salão, deixando exclusivamente o Nome/Identificador opcional (com preenchimento automático de `Mesa X` caso em branco) para abertura instantânea em 1 clique sem atrito.
  - [x] **Máscara Monetária BRL (`CurrencyInput`)**: Aplicada máscara de moeda brasileira em tempo real nos campos do modal (Valor a Receber Agora, Valor em Dinheiro para Troco e Desconto Cortesia), formatando centavos e separadores de milhar automaticamente com foco ágil.
  - [x] **Reconciliação Contábil & Fechamento de Caixa**: Motor `shiftClosingCalculator.js` atualizado para desmembrar pagamentos combinados (`payment_details.payments`), atribuindo receita com exatidão a cada método no fechamento de turno e relatórios financeiros.

- [x] 📊 **Relatórios: Painel Consolidado de Métodos de Pagamento (100% Concluído & Integrado)**:
  - [x] **Painel Financeiro por Meio de Pagamento**: Adicionado em [[Reports]] o componente `PaymentMethodsReport.jsx` integrando gráficos e tabelas analíticas com a distribuição total de faturamento por método (Pix, Cartão de Crédito, Cartão de Débito, Dinheiro, Vale Refeição/Vouchers) por período (Hoje, 7 dias, 30 dias, Mês, Ano e Personalizado).
  - [x] **Indicadores Comparativos**: Cálculo em tempo real da quantidade de transações, ticket médio por método, % de representatividade no faturamento e % do volume de pedidos com totalizador consolidado no rodapé.
  - [x] **Cards de Destaque Executivo**: Indicadores de Canal Líder em Faturamento, Canal Líder em Frequência (volume) e Ticket Médio Geral.
  - [x] **Visualização Dupla (Donut + Barras de Participação)**: Gráfico de rosca Recharts interativo com tooltip executivo e barras horizontais de representatividade relativa.
  - [x] **Desmembramento Fracionado Automático**: Suporte nativo tanto para pedidos de balcão/delivery em método único quanto para comandas/mesas com pagamentos parciais fracionados (`payment_details.payments`).

- [x] 📄 **Central de Emissão de Relatórios Oficiais (PDF A4 & Planilha Excel CSV - 100% Concluído & Integrado)**:
  - [x] **Aba Dedicada em [[Reports]]**: Adicionada a 3ª aba principal "Central de Relatórios (PDF / Excel)", separando completamente o dashboard gráfico da emissão de relatórios formais para contabilidade e auditoria.
  - [x] **3 Modelos Especializados**:
    - _Balanço Financeiro & Contábil_: Faturamento líquido, canais de recebimento, taxas, cancelamentos e conciliação bancária vs dinheiro físico.
    - _Extrato Operacional de Pedidos_: Relação pedido a pedido com código, data/hora, cliente, canal (Mesa/Delivery/Balcão), forma de pagamento e total líquido.
    - _Curva ABC & Ranking de Produtos_: Relação de mix de vendas com ranking de itens mais pedidos, preço médio e representatividade por categoria.
  - [x] **Seleção de Período & Filtros de Precisão**: Atalhos para Hoje, Ontem, Últimos 7 dias, Últimos 30 dias, Este Mês, Mês Anterior, Este Ano e Intervalo Customizado, com checkboxes para incluir/excluir métodos, canais e perdas.
  - [x] **Modal de Prévia em Folha A4 Realista**: Prévia da folha timbrada oficial (proporção 210mm x 297mm) com cabeçalho (CNPJ, endereço, data de emissão), dados tabulados, tipografia monetária `font-mono`, rodapé de autenticidade e espaço para assinatura do responsável.
  - [x] **Motor de Impressão Vetorial A4 (`triggerA4Print`)**: Impressão nativa sem bibliotecas pesadas de rasterização, gerando PDF cristalino com texto selecionável e quebra de página automática.
  - [x] **Exportação para Microsoft Excel (`exportReportToCSV`)**: Geração instantânea de planilha `.csv` em padrão brasileiro (ponto e vírgula e BOM UTF-8 `\uFEFF`) para contadores e conciliação em planilhas.

- [x] 🍳 **KDS (Kitchen Display System): Revamp Visual & Fila Operacional (100% Concluído & Integrado)**:
  - [x] **Background Claro Executivo (`#F7F9F8`)**: Eliminado o dark mode escuro e gradientes pesados, padronizando a tela de cozinha no mesmo padrão visual corporativo e sóbrio do ERP PedeMuleke com cards brancos de alta legibilidade.
  - [x] **Priorização Visual por Urgência (Cronômetro FIFO)**: Fila ordenada cronologicamente (o mais antigo primeiro). Cronômetro inteligente em 3 faixas de tempo com alertas visuais: Normal (< 15 min), Atenção (15 a 25 min) e Urgente (> 25 min com badge pulsante).
  - [x] **Pedidos Prontos Mantidos na Cozinha**: Atendendo à regra operacional, ao marcar um pedido como "Pronto", ele **permanece visível** na coluna de preparo da cozinha com uma faixa verde destacada `✅ PRONTO NA COZINHA • Aguardando Retirada`, além de constar na coluna de expedição, evitando que a cozinha perca a visibilidade dos pratos no balcão de saída.
  - [x] **Leitura Instantânea de Itens & Observações**: Quantidades com tipografia `font-mono` em caixas de alto contraste, adicionais destacados com marcadores verdes e observações do cliente (gerais ou por item) em caixas de atenção âmbar/vermelhas com ícone de alerta para eliminar erros de montagem na chapa.
  - [x] **Ações Rápidas de 1 Toque**: Botões de transição rápida (Iniciar Preparo, Marcar Pronto, Despachar/Concluir e Voltar ao Preparo) e re-impressão manual na fila FIFO.
  - [x] **Modo Kiosk / TV Dedicada para Cozinha (`?kiosk=true`)**: Rota e layout sem barra lateral ou cabeçalho do ERP, preenchendo 100% da tela para Smart TVs e tablets de parede. Inclui relógio digital em tempo real no topo, atalho "📺 Modo TV Cozinha" no painel, botão de tela cheia (F11) e detecção automática para usuários com papel exclusivo de cozinha.

- [x] 🖼️ **Gerenciador de Banners: Ordenação Dinâmica & Gestão Visual (100% Concluído & Integrado)**:
  - [x] **Controle de Posição sem Digitação Manual**: Eliminado o antigo campo confuso de 'ordem: 0'. Cada card agora conta com botões intuitivos de 1 toque `[◀️ Antes]` e `[Depois ▶️]` com troca de posições fluida e persistência imediata no Supabase.
  - [x] **Identificação Clara de Capa Principal**: O 1º banner do carrossel recebe a badge destacada `⭐ 1º Capa Principal` com borda âmbar, além do atalho `[⭐ Virar Capa]` para promover qualquer promoção à primeira posição em 1 clique.
  - [x] **Toggle Rápido de Campanha (No Ar vs. Pausado)**: Switch nos cards com feedback visual em tempo real (badge `🟢 No Ar` vs `⏸️ Pausado` com efeito grayscale/opacidade) e mensagens toast informativas.

- [x] 💳 **Gateway de Cobrança Asaas: Mensalidade Customizável & Trava Ativa de Vencimento (100% Concluído & Integrado)**:
  - [x] **Suporte a Mensalidade R$ 0,00 (Plano Isento / Cortesia)**: Corrigido fallback JavaScript (`0 || 149`) em `SubscriptionTab.jsx` e `SuperAdmin.jsx` para suportar legitimamente o valor zero (`0.00`), exibindo badge de isenção e dispensando cobranças no Asaas.
  - [x] **Valor de Mensalidade 100% Livre no SuperAdmin**: Campo numérico aberto `Valor da Mensalidade (R$)` nos modais de criação e edição de empresa, permitindo definir qualquer valor negociado por cliente (independente do plano técnico).
  - [x] **Emissão Automatizada no Asaas**: O valor customizado digitado pelo SuperAdmin é enviado diretamente à API do Asaas para gerar a assinatura recorrente e faturas no Pix/Boleto.
  - [x] **Trava Ativa por Data de Vencimento (`next_due_date`)**: Sistema agora verifica ativamente se a fatura está vencida (com 2 dias de tolerância de cortesia). Se a data expirar sem pagamento confirmado, o painel e o cardápio são bloqueados automaticamente com tela de pagamento do Asaas, sem depender exclusivamente da chegada de webhooks.

- [x] 🧹 **Higienização de Código & Resolução de Problemas no Terminal (Zero Erros no Linter & Typecheck - Concluído)**:
  - [x] **Regra de Hooks do React corrigida**: Eliminado retorno antecipado condicional que violava a ordem de execução de hooks em [`PizzaBuilderModal.jsx`](file:///c:/Users/Davi/Projetos/delivery/src/components/menu/PizzaBuilderModal.jsx).
  - [x] **Limpeza de Imports e Variáveis Não Utilizadas**: Executado `eslint --fix` e higienizadas todas as variáveis obsoletas em componentes e páginas do sistema.
  - [x] **Auditoria Completa do Projeto**: `npm run lint`, `npm run typecheck` e `npm run build` rodando com 0 erros e código 100% limpo na aba Problems do terminal.

- [x] 🎨 **Padronização Visual Executiva & Design Sério (ERP Padrão PedeMuleke - 100% Concluído)**:
  - [x] **SuperAdmin em Fundo Claro Executivo (`#F7F9F8`)**: O Painel Master e seus modais de criação/edição foram padronizados para o mesmo design corporativo limpo do restante do ERP (cards brancos, bordas sutis `stone-200`, tipografia escura e acentos verdes).
- [x] **Logo Oficial do Painel (`logo-painel.png`)**: Substituído o ícone e texto "PedeMuleke" da barra superior da sidebar pelo logotipo oficial em alta resolução (`/imgs/logo-painel.png`), com margens enquadradas e alinhamento visual proporcional.
  - [x] **Gestão de Caixa & PDV (`CashManagement.jsx`)**: Nomenclatura contábil padronizada (Suprimento, Sangria, Despesa), gaveta física sem espaços vazios, 4 KPIs sóbrios em tipografia `font-mono`, faturamento detalhado por método e modais limpos em `rounded-xl`.
  - [x] **Dashboard (`Dashboard.jsx`)**: Cards de KPIs executivos com tipografia monetária limpa `font-mono`, ranking de produtos mais vendidos sem emojis, badges sóbrias de status e eliminação de sombras e gradientes artificiais.
  - [x] **Salão & Mesas (`Tables.jsx`)**: Mapa de mesas corporativo, eliminação total de emojis, status com pontos sólidos de alta legibilidade, comanda limpa e carregador padronizado em `#047857`.
  - [x] **Clientes (`Clients.jsx`)**: Tabela corporativa com histórico de compras, métricas de LTV, ticket médio do cliente, saldo de cashback e busca rápida em `#F7F9F8`.
  - [x] **Relatórios (`Reports.jsx`)**: Painel financeiro analítico de faturamento, vendas dia a dia, evolução de faturamento, horários de pico, histórico de fechamento de turnos e detalhamento de categorias em `font-mono` sem emojis.
  - [x] **Configurações (`Settings.jsx`)**: Abas corporativas limpas em estilo segmented pills, formulários consistentes com `rounded-xl`, cards `border border-stone-200 shadow-2xs bg-white`, substituição de emojis por ícones Lucide vetoriais e feedback executivo.
  - [x] **Feedback de Carregamento Unificado**: Spinner circular padrão em `#047857` com fundo `#F7F9F8` padronizado em todas as telas centrais do sistema.

- [x] 💼 **Revamp da Gestão de Caixa (Design Sério Padrão ERP & Operação Descomplicada - Concluído)**:
  - [x] **Desmistificação & Didática**: Interface pensada para operadores sem experiência contábil prévia, com terminologia amigável (Troco Inicial, Adicionar Troco, Retirar Dinheiro, Pagar Despesa).
  - [x] **Remoção de Elementos 'Cara de IA'**:
    - Eliminados emojis infantis e excesso de cartões com cores saturadas.
    - Removidos gradientes escuros artificiais e efeitos de blur/glow.
    - Padronizados raios de borda (`rounded-xl` e `rounded-lg` discretos em vez de `rounded-3xl`) e tipografia corporativa de alta legibilidade.
  - [x] **Visão Executiva dos Meios de Pagamento**:
    - Tabela/grid consolidado e profissional com faturamento detalhado por canal: Pix, Cartão de Crédito, Cartão de Débito, Dinheiro e Vales, com quantidade de pedidos e % de representatividade das vendas.
  - [x] **Gaveta Física em Destaque**:
    - Separação clara entre dinheiro físico na gaveta da loja vs. dinheiro bancário/adquirente (Pix/Cartões).
    - Botão direto de 1 clique para exportação e envio do fechamento auditado para o WhatsApp do proprietário.
  - [x] **Histórico & Auditoria**: Consulta rápida de fechamentos passados sem poluição visual.

- [x] 🎁 **Módulo de Cashback & Fidelidade Multi-Tenant da Loja (100% Concluído & Integrado)**:
  - [x] **Store Credit Mercantil**: 100% bancado pela margem do restaurante, zero custo financeiro para o dono do SaaS.
  - [x] **Isolamento Multi-Tenant**: Saldo amarrado a `(tenant_id, phone)`. O saldo acumulado na Hamburgueria A só pode ser resgatado na Hamburgueria A.
  - [x] **Experiência 100% Nativa na Web**: Sem custos ou dependência de envio de mensagens pagas por WhatsApp API.
  - [x] **Exclusivo para Clientes Cadastrados**: Apenas clientes com conta verificada acumulam e abatem cashback.
  - [x] **Isca & Propaganda para Clientes Não Cadastrados**: Exibição de tag com valor de cashback nos produtos e banner chamativo de conversão no checkout incentivando o cadastro em 10 segundos.
  - [x] **Travas de Segurança Anti-Prejuízo**: Validade configurável em dias com expiração automática (`cashback_validity_days`), teto máximo de desconto por pedido (`cashback_max_discount_percentage`), e incidência restrita a produtos (nunca sobre taxa de entrega).
    - [x] **Suporte a Cashback Vitalício (Sem Expiração)**: Lojista pode definir `0` dias em `cashback_validity_days` para crédito sem validade (`expires_at = NULL`). Banco e checkout (`get_customer_cashback_balance`, `create_public_order`, `process_order_cashback`) adaptados para permitir saldo vitalício sem expirar.
  - [x] **Painel de Configurações do Lojista**: Aba Geral em `Settings.jsx` com switch liga/desliga, % de retorno (1% a 30%), dias de validade e % máx de abatimento.
  - [x] **Checkout & Resumo Financeiro**: Abatimento com switch 1-clique em `OrderModal.jsx`, recálculo dinâmico do total e registro automático de transações.
  - [x] **Liberação de Saldo no Status "Entregue" & Regra Segura de Abatimento**:
    - O novo cashback acumulado em um pedido é creditado no saldo disponível da carteira no instante em que o pedido é marcado como **"Entregue"** (concluído).
    - Durante a preparação/entrega, o bônus novo é uma previsão e não pode ser gasto prematuramente.
    - O cliente pode abater livremente o saldo pré-existente legítimo (ex: os R$ 4,00 conquistados em compras anteriores já entregues) mesmo enquanto aguarda um novo pedido.
    - Se a loja cancelar o pedido antes da entrega, o bônus pendente é anulado e o saldo utilizado no pagamento é devolvido via `revert_order_cashback`.
    - **Estorno Obrigatório e Automático de PIX no Cancelamento**: Em pedidos pagos via Pix online, o estorno de 100% é mandatório (sem chave opcional), executado em tempo real com comprovante e modal com barra de rolagem visível e responsiva.
  - [x] **Painel de Pedidos & Impressão Térmica**: `OrderCard.jsx` e `PrintOrder.jsx` detalham desconto de cashback e cashback gerado na comanda da cozinha e entregador.
  - [x] **Banner de Topo no Cardápio (UX Persuasiva & Isca de Cadastro)**: Banner verde exatamente no modelo solicitado exibido entre o topo da loja e os banners carrossel. Mostra 'Cashback de X% ativado' para clientes cadastrados e 'Cashback de X% disponível: Crie sua conta para ganhar...' para visitantes, abrindo com 1 toque o modal de perfil e autenticação.
  - [x] **Saldo de Cashback no Modal 'Meu Perfil' & Botão na Navbar**: Card de saldo de cashback adicionado em `UserProfileSheet.jsx` (mostrando o valor mesmo zerado em R$ 0,00, a taxa % e a validade), acompanhado de botão de acesso rápido a perfil na Navbar do cliente.
  - [x] **Abertura e Fechamento 100% Manual (Sem Relógio Automático)**:
    - Removido qualquer mecanismo de abertura ou fechamento automático por relógio/horários pré-programados (`isStoreOpen`).
    - Excluída a aba obsoleta de "Horários de Funcionamento" em `Settings.jsx`, eliminando configurações desnecessárias de dias da semana e relógios que geravam confusão.
    - Atualizados todos os pontos visuais do cardápio do cliente ([`StoreInfoSheet.jsx`](file:///c:/Users/Davi/Projetos/delivery/src/components/menu/StoreInfoSheet.jsx) e [`Menu.jsx`](file:///c:/Users/Davi/Projetos/delivery/src/pages/Menu.jsx)): o card "Funcionamento Das 01:00 às 00:00" foi substituído pelo indicador ao vivo **Status da Loja: Aberto no momento / Fechado no momento**.
    - O controle de abertura e fechamento fica 100% nas mãos do lojista via botão mestre no painel administrativo (`manual_store_open`).
    - A loja só abre quando o lojista clica em "Abrir Loja", e só fecha quando ele clica em "Fechar Loja", eliminando pedidos surpresa em dias que a loja não abrir e evitando fechamento indesejado no meio de turnos estendidos.
    - O cardápio respeita o estado manual em tempo real exibindo "Aberto agora" ou "Fechado no momento".
  - [x] **Auto-Finalização por Tempo (Fallback Inteligente de 2 Horas)**:
    - Se um pedido for despachado (`status = 'enviado'`) e passar mais de 2 horas sem que o atendente clique em 'Entregue', o sistema o marca automaticamente como `entregue` via RPC `auto_deliver_stale_orders`.
    - O cashback do cliente é liberado de forma 100% segura e automática, garantindo que o cliente nunca perca o benefício caso o restaurante esqueça de atualizar o status.
    - Sincronização executada tanto no painel administrativo (`Orders.jsx`) quanto no cardápio do cliente (`Menu.jsx`).
  - [x] **Consistência de Preços nos "Últimos Pedidos" (RecentOrdersRow)**:
    - O carrossel de repetição rápida de pedidos agora exibe sempre o subtotal real e atualizado dos produtos (itens + complementos), desvinculado de taxas de entrega passadas.
    - O frete é sempre calculado e cobrado em tempo real no checkout com base nas regras ativas da loja (bairro, taxa fixa ou frete grátis), eliminando discrepâncias de preço no cardápio.
  - [x] **Banco de Dados**: Migração SQL executada e validada em Homologação (`staging`) e Produção (`jqwtnzdsaivbjudvjhld`). ([[02 - 💡 Ideias & Brainstorm]])

- [x] 🛡️ **Governança Estrita de Planos & Isolamento de Funcionalidades no Painel (Concluído)**:
  - [x] Separação nítida dos 3 perfis de contratação: **Plano Visual** (`showcase`), **Plano Autoatendimento** (`table`) e **Plano Completo** (`basic`/`custom`).
  - [x] Sincronização automática no Supabase via RPCs `create_new_tenant` e `update_tenant_info`: define `salon_mode`, `accepts_delivery` e `accepts_takeaway` no momento da criação ou edição.
  - [x] No **Plano Visual** (Vitrine / Cardápio Digital sem Pedidos):
    - O painel exibe estritamente **Produtos**, **Categorias**, **Complementos**, **Banners** e **Configurações**.
    - Oculta e barra rotas de Pedidos, KDS, PDV, Caixa, Salão, Entregadores, Clientes, Cupons e Relatórios.
    - Desativação completa do alarme sonoro de campainha e do polling de rede de novos pedidos.
    - Login administrativo e Impersonate do SuperAdmin redirecionam diretamente para a tela de Produtos.
    - Ocultação de abas de frete, bairros e formas de pagamento nas configurações.
  - [x] No **Plano Autoatendimento** (QR Code de Mesas, KDS & Salão):
    - Painel habilitado para Salão & Mesas, KDS Cozinha, Pedidos de Mesa, PDV Balcão e Caixa.
    - Oculta o módulo de Entregadores/motoboys e configurações de frete/raio de entrega.
  - [x] No **Plano Completo**: Todas as funcionalidades liberadas (Delivery, Balcão e Salão).
  - [x] Proteção dura de rotas em `Layout.jsx`: interceptação imediata de tentativas de acesso via URL direta fora do plano contratado com toast informativo. ([[02 - 💡 Ideias & Brainstorm]])

- [x] 🚨 **Ambiente de Homologação & Pipeline Staging ➔ Produção (Concluído & 100% Isolado)**:
  - [x] Branch local e remota `staging` criada e isolada da `main` no GitHub.
  - [x] Documentação e template de variáveis `.env.example` versionado com separação de ambientes (`production` | `staging` | `development`).
  - [x] Badge visual inteligente `StagingBanner.jsx` integrado no frontend (ativo apenas quando o ambiente for staging/preview).
  - [x] Tag de ambiente configurada no Sentry (`environment: staging/production`) para evitar poluição de erros entre ambientes.
  - [x] Deploy Preview automático no Cloudflare Pages (`https://staging.delivery-sass.pages.dev`).
  - [x] Banco de Homologação definido no projeto `delivery` (`zecuwijuiqsaoeafonsv`).
  - [x] Novo banco de Produção `PedeMuleke` (`jqwtnzdsaivbjudvjhld`) provisionado com sucesso: 100% das 23 tabelas, 31 RPCs, triggers, 60 RLS policies e SuperAdmin vinculados. ([[02 - 💡 Ideias & Brainstorm]])
- [x] ☁️ **Armazenamento de Mídia no Cloudflare R2 (Concluído & Ativo)**: Bucket `pedemuleke-media` configurado, Edge Function `r2-upload` criada e deployada no Supabase, credenciais S3 integradas com segurança, pipeline WebP conectado em `Core.js` com CDN global (`r2.dev`) e tráfego ilimitado (zero egress).
- [x] 🛡️ **Backup Diário Automatizado no Cloudflare R2 (Zero Custo no Supabase Free)**: GitHub Actions diário (`.github/workflows/daily-backup.yml`) às 04:00 BRT com dump master PostgreSQL (`pg_dump` compactado em `.sql.gz`), exportação estruturada em JSON por empresa (`scripts/export-data.js` em `backups/por_empresa/<slug>/`) e sincronização direta no Cloudflare R2 com retenção automática de 30 dias.
- [x] 📦 **Hospedagem de Binários Pesados no Cloudflare R2 CDN**: `pedemuleke-spooler.zip` (31 MB) transferido do bundle estático para o Cloudflare R2 CDN (`downloads/pedemuleke-spooler.zip`), resolvendo em definitivo o limite de 25 MiB por arquivo do Cloudflare Pages e acelerando deploys da aplicação.
- [x] 🔥 **Webhook do Asaas (Deploy Ativo & Automatizado)**: Edge Function deployed (`functions/v1/asaas`) recebendo notificações de pagamento (`PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_RESTORED`, `SUBSCRIPTION_DELETED`) pausando e despausando automaticamente a loja no Supabase (`tenants.is_active` e `subscription_status`).
- [x] **Torre de Controle SuperAdmin de Alto Nível**: Tabela minimalista (Restaurante, Link, Plano, Status, Ações) + Drawer 360° com Raio-X Financeiro Asaas, Métricas de Vendas e Botão de Cobrança 1-Clique no WhatsApp.
- [x] **Mecanismo Real de Pausa / Bloqueio**: Se a loja for pausada, o cardápio público sai do ar imediatamente e o painel do restaurante bloqueia exigindo regularização com botão de reativar na hora.
- [x] **Configuração de Pagamentos (Asaas Sandbox)**: Conta conectada, API key validada e emissão de assinaturas testada.
- [x] **Decisão de Hospedagem**: Definido uso de **Cloudflare Pages** (gratuito, comercial e tráfego ilimitado).

---

## 📋 Backlog Priorizado (Fase 1: Supabase First)

### 🔐 Multi-Tenant & Segurança

- [x] Implementar isolamento completo com `tenant_id` em todas as consultas e mutations.
- [x] Configurar Row Level Security (RLS) definitivo para o schema de dados.
- [x] **Código Numérico da Loja (1, 2, 3...)**: Cada restaurante possui um número simples sequencial para login ultra rápido e sem atrito. Apenas o Davi utiliza o identificador textual 'superadmin'.
- [x] **Criação de Usuários com Supabase Auth Real**: RPCs (`create_store_admin_user`, `update_store_admin_user`, `delete_store_admin_user`) integrando `auth.users`, `auth.identities` e `tenant_admins`.
- [x] **Banner com ID da Loja em Configurações**: Lojista visualiza e copia facilmente o identificador da loja para repassar à equipe.
- [x] **Acesso SuperAdmin Invisível e Seguro**: Removida flag pública de SuperAdmin. O Davi acessa informando 'superadmin' como identificador da loja, mantendo o formulário unificado, limpo e sigiloso.
- [x] **Blindagem e Isolamento Absoluto no Login**: Resolução do email de autenticação estritamente restrita ao slug da loja especificado, impedindo vazamento ou colisão com contas de SuperAdmin.
- [x] **Criptografia Blowfish (bcrypt) & Eliminação de Senhas em Aberto**: Coluna `initial_password` excluída do banco de dados. Todas as senhas na tabela `admin_users` e `auth.users` criptografadas com hash irreversível Blowfish/bcrypt, com exibição de senha estritamente mascarada (`••••••••`) no painel.
- [x] **Isolamento Absoluto de Cache Multi-Tenant & Lojas Zeradas**: Resolução síncrona de tenant pela rota URL (`getRouteTenantSlug`), limpeza imediata de cache em memória (`memoryCache.clear()`) em trocas de loja, pré-inicialização zerada (`[]`) ao cadastrar empresas no SuperAdmin, blindagem do `useTenant()` contra vazamento de `tenant_id` da loja anterior e chaveamento de ciclo de vida (`key={slug}`) garantindo que uma nova empresa nunca mostre produtos ou categorias de outra loja nem por 1 milissegundo.
- [x] **Separação Definitiva de Repositórios Git**: O projeto SaaS da Plataforma de Delivery foi desconectado do repositório da Vruum Burguer e publicado com sucesso no novo repositório oficial (`https://github.com/DaviAleixo/delivery-sass`). O repositório original `DaviAleixo/vruumburguer` foi restaurado para o commit original (`2323ccb`), voltando o site `vruumburguer.vercel.app` para a versão individual da loja.
- [x] **Otimização de Log Ingestion & Polling Invisível (Redução de 80% no Supabase)**: Ajuste dos intervalos de polling global no `Layout.jsx` (de 5s para 25s) e no `Tables.jsx` (de 3s para 15s), implementação de detecção de aba inativa via `document.visibilityState` (pausando consultas com aba em segundo plano e reativando no foco com `visibilitychange`), eliminação de recargas redundantes de dados estáticos (produtos/categorias) e resolução definitiva dos erros de SQL que geravam linhas de log no PostgreSQL. ([[02 - 💡 Ideias & Brainstorm]])
- [ ] 🛡️ **Trilha de Auditoria ("Quem Fez o Quê" — Log Imutável de Ações Críticas)**: Tabela `audit_logs` (sem `UPDATE`/`DELETE` para operadores) registrando cancelamentos de pedidos, remoção de itens em mesas, descontos, sangrias e alterações de preço/usuários, com tela de consulta filtrável para o dono da loja e retenção leve ([[02 - 💡 Ideias & Brainstorm]]).

### 🛎️ Experiência de Pedidos & KDS

- [x] **Import de getPaymentBrandInfo em OrderCard**: Adicionada a importação de `getPaymentBrandInfo` de `@/constants/paymentBrands` em [[src/components/admin/orders/OrderCard.jsx]], sanando o erro `ReferenceError: getPaymentBrandInfo is not defined` ao exibir pedidos com bandeira de cartão salva.
- [x] **Correção no Checkout do Cliente (isCardOrMeal ReferenceError & isDineIn Temporal Dead Zone)**: Adicionada a declaração prévia de `isDineIn` no topo dos cálculos financeiros e a definição das bandeiras de cartão/vale em [[src/components/menu/OrderModal.jsx]], eliminando completamente os erros de `ReferenceError: Cannot access 'isDineIn' before initialization` e `isCardOrMeal is not defined`.
- [x] **Sincronização em Tempo Real do Badge Lateral de Pedidos**: O badge numérico da barra lateral em [[src/Layout.jsx]] agora reflete fielmente a quantidade de pedidos pendentes mesmo quando o atendente está visualizando a tela de Pedidos, ouvindo o evento global emitido pelo [[src/utils/soundAlert.js]].
- [x] **Diferenciação Visual de Pagamento no Rastreamento (`MyOrders`)**: Corrigido o banner comemorativo em [[src/pages/MyOrders.jsx]] para só exibir "Pagamento PIX" quando o método for de fato PIX; para cartões (crédito/débito) e dinheiro, exibe "🎉 Pedido Confirmado pela Cozinha!" com o badge correspondente da forma de pagamento.
- [x] **Recarga Ativa do Saldo de Cashback no Perfil (`UserProfileSheet`)**: A aba "Meu Perfil" agora reconsulta o saldo no banco a cada abertura do sheet (`[open]`), garantindo exibição em tempo real do cashback creditado.
- [x] **Ciclo de Vida de Pedidos & KDS**: Botões de "Confirmar", "Avançar Status" e "Cancelar" com persistência no Supabase, RLS ajustado e toasts instantâneos.
- [x] **Sanitização Inteligente em Updates Parciais**: Atualizações de status não zeram campos nem mutam dados de itens/cliente.
- [x] **Alerta Sonoro Inteligente & Repetição Contínua (KDS & Pedidos)**: Campainha ativa por padrão. Detecção instantânea de qualquer pedido pendente existente ao carregar ou ao religar o som (mesmo pedidos antigos), liberação de áudio para inspeção de lojas em Modo SuperAdmin, e centralização exclusiva do controle no topo da tela de Pedidos (removido botão duplicado da barra lateral).

- [x] **Canais de Atendimento Flexíveis (Delivery vs Retirada)**: Configuração na aba Geral e no SuperAdmin com persistência no Supabase (`accepts_delivery` e `accepts_takeaway`), permitindo ao lojista desativar entrega ou retirada. No checkout, se for apenas retirada, abre direto sem abas, com taxa zero e ocultando campos de endereço.
- [x] **Redesign Completo da Tela de Pedidos (Identidade Visual Fiel à Referência)**: Barra horizontal de status segmentada e conectada (Pendentes com borda e badge verdes, Confirmados, Preparando, Enviados, Entregues e Cancelados), cabeçalho com cards rápidos de Entrega Média (editável inline), Fechamento de Caixa e QR Code das Mesas, barra de filtros com dropdowns interativos para período (Turno Aberto, Hoje, Ontem, Semana, Histórico), indicador de Turno Ao Vivo, seletor de Canais e busca instantânea, além de Empty State premium com ilustração vetorial 3D isométrica da caixa de papelão aberta e cartões de pedido flutuantes.
- [x] Filtro por tipo de pedido no painel de pedidos (Delivery vs Retirada no Balcão vs Mesa/Salão via seletor de canais).
- [x] **Impressão rápida do comprovante do pedido (layout otimizado para cupom não fiscal de 80mm/58mm)**: Integrada via `PrintOrder.jsx` e Desktop Spooler silencioso.
- [x] **Fila Inteligente de Impressão & Tolerância a Quedas de Internet (FIFO)**: Migration aplicada no Supabase (`print_status`, `printed_at`, `print_count`), hook `useFifoPrintQueue` com sincronização automática na reconexão (`catch-up sync`), fila sequencial ordenada por `created_at ASC`, controle anti-duplicação, botão Auto-Imprimir no KDS e tarja de comanda para pedidos represados ("⚠️ PEDIDO RETIDO PELA REDE").
- [x] **Idempotência & Reconciliação no KDS e Checkout**: Trava síncrona contra duplicação de pedidos no checkout (`useRef` + UUID determinístico por tentativa), chave de idempotência determinística na Edge Function do Mercado Pago (`ord_pix_${orderId}`) prevenindo duplicidade de QR Codes Pix, e reconciliação automática de pedidos no KDS ao reconectar WebSocket, restaurar conexão de rede (`online`) ou voltar o foco à aba (`visibilitychange`).
- [x] Atualização em tempo real do status do pedido na tela do cliente (`Meus Pedidos`).
- [x] **Rastreamento de Pedido & Pós-Pagamento Resiliente (`MyOrders`)**: Corrigida quebra de renderização (`.toFixed` em string numérica e permissão de notificação), adicionado `ErrorBoundary` global em `App.jsx` contra telas em branco, banner comemorativo de PIX Aprovado, stepper ao vivo (Recebido ➔ Confirmado ➔ A Caminho ➔ Entregue), cronômetro regressivo estimado e botão direto para o WhatsApp do restaurante.
- [x] **Módulo de Entregadores na Barra Lateral & Despacho com Remuneração Flexível**: Tela independente "Entregadores" acessível diretamente pelo menu lateral principal (após PDV Balcão) com cadastro completo da equipe (Nome, WhatsApp, Veículo, Chave Pix) e 3 modelos de remuneração opcionais (Por Comanda, Por Viagem ou Fixo/Diária/Nenhum). Modal rápido de despacho no painel de Pedidos acionado apenas quando há entregadores cadastrados (se não houver, avança direto com 1 clique para não travar a operação), com aviso explícito no cadastro orientando que a vinculação do motoboy e bag é exigida no despacho de saídas.
- [x] **Fechamento de Caixa do Turno & Relatório do Dia em 1-Clique**: Botão fixo no topo da tela de Pedidos e em Relatórios, com cálculo em tempo real de faturamento bruto/líquido, divisão por forma de pagamento (Dinheiro, Pix, Cartão Crédito/Débito, Vale), conferência da gaveta física, modo adaptativo com/sem entregadores (acerto individual de taxas, viagens, comandas e dinheiro em mãos a recolher do motoboy), sugestão inteligente ao fechar a loja (automático ou manual), suporte flexível a turno único (padrão 'Hoje - Dia Todo' cobrindo 100% dos pedidos do dia para lojas só almoço ou só janta), detecção dinâmica de expediente em `open_days` (`☀️ Turno Diurno` vs `🌙 Turno Noturno` com tolerância à madrugada), cópia formatada em 1 clique para WhatsApp e impressão térmica não fiscal de 80mm/58mm via `PrintShiftClosing`.
- [x] **Evolução de Vendas Diárias, Horários de Pico & Histórico de Fechamentos**:
  - Gráfico de barras cronológico com faturamento/lucro diário (eliminando excesso de gráficos de categoria).
  - Gráfico Donut de categorias blindado: preserva o nome original da categoria mesmo se ela for excluída do cardápio futuramente (via snapshot de categoria no pedido).
  - Mapa de Horários de Pico com volume de clientes por hora do dia (00h às 23h BRT) e identificação do pico de movimento.
  - Histórico persistido de Fechamentos de Caixa por Dia/Turno (salvar, consultar dias anteriores, reimprimir e reenviar no WhatsApp).
- [x] **Abertura/Fechamento Manual da Loja Blindada (Dropdown na Navbar)**: Corrigido erro PGRST205 (tabela `public.settings` inexistente no Supabase) mapeando transparentemente para a tabela `public.tenants` e atualizando a RPC `update_tenant_settings` para suportar `manual_store_open`, `manual_override_date` e `delivery_time`. Pílula na Top Navbar com Dropdown interativo: permite ao lojista abrir ou fechar a loja manualmente em 1-clique a partir de qualquer tela, restaurar para o horário automático e sincronizar instantaneamente o status com o cardápio dos clientes. ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Impressão & KDS Dinâmico por Setor de Produção (Cozinha, Bar, Pizzaria, Caixa)**: Tabelas `production_sectors` (`allowed_channels`, `print_on_delivery`) e `print_jobs` no Supabase (`categories.sector_id` + override opcional em `products.sector_id`), triggers `fn_orders_auto_accept_delivery` e `fn_orders_sync_print_jobs`, aba **Setores & Impressão** em `Settings.jsx` (`ProductionSectorsTab.jsx`), chavinha **Aceitar Delivery Sozinho** em `GeneralSettingsTab.jsx`, abas dinâmicas e **links diretos copiáveis por seção** no KDS (`?sector=<slug>&kiosk=true`), impressão fracionada por setor/canal e modo **Senha Curta** (`short_receipt`) via `useFifoPrintQueue.js` + `PrintOrder.jsx`, **Etiqueta / Via do Motoboy** no despacho (`DispatchOrderModal.jsx`), **Etapa 2 do Spooler Autônomo (navegador fechado)** com RPCs `spooler_pair`/`spooler_poll`/`spooler_ack` e pareamento em nuvem em `SpoolerManagerModal.jsx`, autoatendimento/mesa entrando direto em `confirmado`, atalho de despacho direto em `OrderCard.jsx`, e hardening CORS + `pedemuleke-spooler.exe` & `pedemuleke-spooler.zip` recompilados ([[02 - 💡 Ideias & Brainstorm]]).

### 🛍️ Cardápio & Vendas

- [x] **Formas de Pagamento Modulares (Dinheiro, Crédito, Débito, Alimentação e PIX Online)**: Painel em Configurações para ativar Dinheiro (com troco), Cartão de Crédito, Débito e Vale Refeição na Maquininha, e PIX Online Mercado Pago com sincronização em tempo real no checkout.
- [x] **Persistência Blindada de Formas de Pagamento**: Resolução dos problemas de RLS com RPC `update_tenant_payment_methods` e `update_tenant_settings`, unificação do alias `vruum-burguer`/`vrumm` e isolamento dos formulários de configurações para nunca perder o estado ao navegar entre abas ou telas.
- [x] **PIX Online Automático Mercado Pago**: Edge Function `mercadopago` no Supabase com geração de QR Code Copia e Cola, polling de 3s e confirmação automática do pedido em tempo real. Sanitização rigorosa de `payer.email` com TLDs públicos válidos e mensagens amigáveis de instrução para cadastro de chave Pix.
- [x] **Proteção de Fila para PIX Online (Sem Pedidos Fantasmas)**: Pedidos com PIX Online entram como `aguardando_pagamento` (invisíveis para a cozinha). Quando o PIX é aprovado, o pedido é atualizado para `status: "pendente"` e `payment_status: "paid"`, caindo diretamente na aba **Pendentes** do painel do restaurante com badge verde `✓ PAGO VIA PIX` e tocando o alarme sonoro para a equipe aceitar. Se o cliente fechar sem pagar, o rascunho é descartado.
- [x] **Blindagem Zero-Trust de Pagamentos (Anti-Tampering no Servidor)**: Desenvolvido via Spec Workflow (`.specs/payment-security`). A Edge Function `mercadopago` (v5) recalcula o valor oficial consultando o catálogo do Supabase (`products`, `product_additionals`, `tenants.delivery_fee` e `coupons`). Qualquer tentativa de forjar `amount` menor via DevTools/Postman é ignorada e corrigida, e o webhook valida o valor pago no Mercado Pago antes de aprovar o pedido.
- [x] **Resiliência de Checkout PIX (Máquina de Estados: Recusa, Expiração & Recuperação)**: Tratamento visual explícito no modal quando o PIX for recusado pelo banco ou quando o tempo expirar (15 min). Ocultar QR Code vencido, parar polling e dar botões de 1-clique para 'Gerar Novo PIX' ou 'Pagar na Entrega (Cartão/Dinheiro)' sem perder o carrinho ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Seleção de Bandeiras de Cartão & Vales na Maquininha (Físico / Entrega / Balcão / PDV)**: Catálogo oficial modular de bandeiras (`src/constants/paymentBrands.js`), configuração pelo lojista das bandeiras aceitas em Cartão (Visa, Mastercard, Elo, Hipercard, Amex) e Vales-Refeição/Alimentação (Alelo, Sodexo/Pluxee, Ticket, VR, Caju, Flash, Eva, Swile) em Configurações > Formas de Pagamento com persistência no Supabase (`tenants.payment_methods`), seleção intuitiva no checkout do cliente (`OrderModal.jsx`) para o motoboy levar a maquininha credenciada correta, badge visual no painel de pedidos (`Orders.jsx` / `OrderCard.jsx`), destaque na via de impressão térmica (`PrintOrder.jsx`) e no formatador do Spooler Desktop Local (`ticketFormatter.js`), além de seleção ágil no PDV (`PDVPaymentModal.jsx`). ([[02 - 💡 Ideias & Brainstorm]])
- [x] **Card de Frete Dinâmico no Cardápio (Conforme Referência Visual & Sem Conta)**:
  - [x] **Card Visual Fiel à Referência**: Card verde suave (`#F0FDF4` com borda `#D1E9DF` e tipografia `#046c4e`), posicionado estrategicamente logo abaixo da barra de busca e imediatamente acima de 'Mais Pedidos'.
  - [x] **Comportamento Dinâmico para Visitantes (Sem Conta)**: Em lojas com cobrança por bairros (`delivery_fee_type === 'neighborhood'`), calcula dinamicamente a taxa mínima dos bairros ativos e exibe `Entrega a partir de R$ X,XX` com subtítulo `Valor calculado conforme seu endereço`. Para taxas fixas, exibe `Entrega: R$ X,XX` (ou `Entrega Grátis`).
  - [x] **Comportamento Dinâmico para Clientes com Endereço Salvo**: Reconhece o endereço padrão do cliente (via `currentUser` ou cache local) e cruza o bairro com `delivery_neighborhoods` usando `matchNeighborhood()`. Exibe o valor exato: `Entrega: R$ X,XX • [Bairro]` e `Valor calculado para seu endereço cadastrado`.
  - [x] **Alerta Suave para Bairros Fora do Raio**: Caso o bairro cadastrado não seja atendido e a política da loja seja bloquear, orienta: `Entrega indisponível para seu bairro`.
  - [x] **1-Toque para Gerenciar Endereço**: Ao clicar no card, abre o modal `UserProfileSheet` para o cliente cadastrar ou alterar seu endereço e conectar conta via WhatsApp OTP.
  - [x] **Condições de Exibição Inteligentes**: Oculta automaticamente se o cardápio for acessado por QR Code de mesa (`urlMesa`), se a loja não fizer entregas (`accepts_delivery === false`) ou for plano apenas salão (`table_only`), ou enquanto o usuário digita na busca. ([[02 - 💡 Ideias & Brainstorm]])
- [ ] **Validação Estrita de Bairros por CEP & Frete no Checkout (Estilo iFood/Aiqfome)**: Bloqueio automático e imediato de compra no checkout caso o bairro do CEP não seja atendido pela loja (tanto para novos clientes quanto para clientes com endereço salvo), com orientação para retirada no balcão. ([[02 - 💡 Ideias & Brainstorm]])
- [x] **Cancelamento Profissional de Pedidos com Estorno Automático PIX Mercado Pago & Reversão de Cashback (Concluído)**:
  - [x] **Exclusividade no Painel Administrativo de Pedidos**: O KDS (Cozinha) permanece estritamente para o preparo e despacho pela cozinheira (sem botão de cancelamento). Apenas o operador no painel de Pedidos pode cancelar.
  - [x] **Modal Profissional de Cancelamento (`CancelOrderModal.jsx`)**: Seleção de motivos padronizados (Falta de ingrediente, Cliente solicitou, Endereço fora da rota, etc.) e campo de justificativa para histórico.
  - [x] **Estorno Automático via Pix Mercado Pago (`refund_payment`)**: Endpoint oficial do Mercado Pago integrado na Edge Function. Devolve o dinheiro instantaneamente na conta bancária de origem do cliente com switch e controle de valor.
  - [x] **Reversão Atômica de Cashback (`revert_order_cashback`)**: Devolve o saldo de cashback utilizado pelo cliente de volta à sua carteira (`refund`) e anula/estorna o bônus de cashback que a compra cancelada havia gerado (`reversal`), com proteção contra duplicidade.
  - [x] **Liberação de Cupons de Uso Único**: Desvincula e reativa automaticamente cupons aplicados no pedido cancelado.
  - [x] **Banco de Dados (Staging & Produção)**: Migração `20261029_cancel_order_refund_system.sql` aplicada em ambos os ambientes com colunas de auditoria (`cancel_reason`, `cancelled_at`, `pix_refund_status`, `pix_refund_id`, `pix_refund_amount`). ([[02 - 💡 Ideias & Brainstorm]])
- [ ] **Pagamento Online com Cartão de Crédito (Tokenização PCI-DSS, 3DS 2.0 & Bandeiras Visa/Master/Elo)**: Checkout transparente via SDK seguro do gateway (Mercado Pago ou Pagar.me), validação matemática instantânea com Algoritmo de Luhn e detecção de bandeira por BIN, tokenização client-side sem nunca salvar dados sensíveis de cartão no banco, e proteção anti-chargeback com 3DS 2.0. ([[02 - 💡 Ideias & Brainstorm]])
- [x] **Padronização de Timezone Oficial (Brasília America/Sao_Paulo)**: Garantir que o cálculo de loja aberta/fechada (`isStoreOpen`) e a impressão térmica não dependam do fuso/relógio do dispositivo do cliente, e blindar o turno noturno que ultrapassa a meia-noite ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Correção de Edição & Atualização de Produtos**: Corrigido mapeamento de coluna (`updated_date` em vez de `updated_at`) no sanitizador de produtos e propagação de erros no Supabase, garantindo que alterações de preço (ex: R$ 0,01) e dados persistam imediatamente no banco.
- [x] **Plano Vitrine & Autoatendimento de Salão / Mesas (Sem Delivery & Sem Motoboys)**:
  - **Plano Vitrine QR Code (R$ 49/mês)**: Cardápio digital informativo (sem carrinho/pedidos). Oculta carrinho, botões de adicionar e abas operacionais de entrega no painel (Pedidos, KDS, Entregadores, PDV, Relatórios, Clientes, Cupons). Permite cadastrar produtos, categorias e grupos de complementos/adicionais normalmente.
  - **Isolamento de Cache de Complementos**: Blindagem rigorosa de `ComplementGroup` e `ProductComplementGroup` no `storage.js`, garantindo que uma nova empresa comece 100% zerada (`[]`) e que grupos como "EXTRA" criados em outra empresa nunca vazem nem temporariamente.
  - **Plano Salão & Mesas (R$ 79/mês)**: Autoatendimento exclusivo via QR Code na mesa (`?mesa=X`), dispensando entregadores, taxas de entrega e endereços de clientes. O pedido cai direto no caixa/KDS com campainha e impressão térmica `PARA MESA (Mesa X)`.
  - **Checkout de Mesa 100% Responsivo no Celular & Zero Atrito (Concluído)**: Eliminação completa da exigência de telefone/WhatsApp, endereço e métodos de pagamento no autoatendimento na mesa. Formulário simplificado e nativo com identificador visual da mesa (ícone `UtensilsCrossed` sem emojis), ocultação automática de abas/seletores de canal (mesa é a única opção), nome/apelido opcional para o garçom, observações para a cozinha, aviso transparente de "Pagamento no Caixa ao finalizar" e envio instantâneo com botão limpo ("Enviar Pedido para a Cozinha", sem emojis).
  - **Experiência Limpa do Cardápio por QR Code da Mesa**: Ocultação da barra superior de horários/aberto-fechado ao entrar pelo QR Code da mesa (`urlMesa`), ocultação de botão de WhatsApp e de banners de rastreamento de entrega (`activeGuestOrder`), e substituição do fluxo de pós-pedido por um modal elegante de "Pedido Confirmado na Mesa" direto na tela com lista de itens, total e lembrete de acerto no caixa, com botão de continuar no cardápio sem transições indesejadas.
  - **Governança de Planos (Removido Seletor Manual do Lojista)**: O seletor manual de modo foi removido de Configurações > Geral da loja; o escopo do cardápio e funcionalidades é governado estritamente pelo plano contratado (`tenant.plan`) gerenciado no SuperAdmin/Asaas, impedindo alterações inconsistentes pelo lojista. ([[02 - 💡 Ideias & Brainstorm]])
- [x] **🍽️ Gestão de Salão & Mesas / Comandas Digitais (Dine-in POS & QR Code)**:
  - **Grid Visual do Salão**: Dashboard em tempo real com cartões inteligentes de status: Livres 🟢, Ocupadas 🟡 e Pré-Conta Solicitada 🔵, com contadores e consumo aberto total em R$.
  - **Sincronização Automática PDV ➔ Salão & Mesas**: Ao selecionar "Mesa / Salão" no PDV e lançar os itens com cliente, a mesa física muda automaticamente para "Ocupada" no banco e em todas as telas abertas em tempo real.
  - **Visualização Detalhada do que Cada Mesa Consumiu**: Ao clicar sobre a mesa ocupada, a Comanda abre com aba dedicada "O que a Mesa Consumiu", consolidando todas as quantidades acumuladas por produto (ex: 2x Burguer, 1x Suco), preços unitários e subtotais, além da aba de histórico cronológico por rodadas.
  - **Prévia de Consumo no Card do Salão**: Os cards de mesas ocupadas no grid exibem instantaneamente os primeiros itens consumidos e o total de produtos sem precisar abrir o modal.
  - **Liberação Rápida & Liquidação de Conta (Desocupação Instantânea 0ms)**: Ao clicar em "Liquidar e Liberar Mesa" ou "Liberar Mesa", a mesa volta imediatamente para Livre 🟢 sem delay (transição de estado otimista), fecha a comanda, invalida os caches de memória (`invalidateCache`), desvincula e marca pedidos como pagos/entregues no Supabase e impede que pedidos já quitados continuem somando como consumo aberto.
  - **Pré-Conta com Detalhamento por Pessoa & Impressão Térmica (80mm/58mm)**: Emissão e conferência de mesa com extrato individual por pessoa (o que cada um pediu com subtotal e 10%), aba de itens consolidados, resumo de pagamento individualizado, botão de cópia formatada para WhatsApp e integração direta com o Spooler Desktop Local ou navegador (sem divisão forçada por número fixo de pessoas).
  - **Displays de Mesa com QR Code em 1 Clique**: Gerador de placas/displays de mesa para impressão com recorte, contendo logotipo, número da mesa e QR Code direto (`?mesa=X`) para autoatendimento.
  - **Geração de Mesas em Lote**: Criação sequencial automática (5, 10, 20 ou 30 mesas) para configuração rápida do restaurante.
  - **Comanda Clean & Separação de Pedidos da Mesa por Pessoa**: Redesign completo do modal de comanda em estética clean (fundo suave, cabeçalho claro e sem blocos escuros pesados), introdução da aba principal **Por Pessoa** discriminando exatamente o que cada cliente individualmente consumiu na mesa, com subtotal individual em R$, avatar estilizado com iniciais, porcentagem do consumo total e valor individual sugerido com 10%, além de campo dedicado no modal de Lançar Itens com pílulas de atalho em 1 toque para pessoas já presentes na mesa.
  - **Cronômetro ao Vivo & Giro de Mesa (Tempo Aberta + Último Pedido)**: Cards das mesas e cabeçalho da comanda com telemetria em tempo real atualizada a cada 30s. Exibe há quanto tempo a mesa está aberta (`⏱️ Aberta há Xm`) e badge inteligente do último pedido com 3 estágios de cor: Verde (`🍽️ Pedido há < 25m`), Âmbar (`⏳ Sem pedir há 25-45m` - oportunidade de novas rodadas/sobremesa) e Vermelho (`⚠️ Parada há > 45m` - pronta para fechar/liberar), além de aviso suave para mesas recém-abertas sem pedidos (`⚡ Aguardando 1º pedido`).
  - **Abertura de Mesa sem Atrito (Sem Trava de Lotação/Pessoas)**: Removida a exigência/seletor de quantidade de pessoas na abertura da mesa. O garçom abre a mesa instantaneamente apenas informando o cliente/identificador opcional, e divisões de conta acontecem organicamente pelas pessoas que de fato pediram itens.
  - **Taxa de Serviço de Mesa Configurável (Ativar/Desativar e % Customizada)**: Na aba Configurações Gerais, o lojista ativa ou desativa com 1 clique a cobrança de taxa de serviço no Salão (`table_service_fee_enabled`) e define o percentual desejado (`table_service_fee_rate`, padrão 10%). Quando desativado, o total da comanda, o cupom térmico impresso, o resumo no WhatsApp e o modal de recebimento liquidam a mesa 100% livre de taxa de serviço.
  - [x] **Gráfico de Valor Acumulado das % de Serviço nos Relatórios (Condicional se Ativo)**: Na tela de Relatórios (`Reports.jsx`), inclusão de card analítico dedicado (`ServiceFeeAccumulatedChart.jsx`) com Recharts (`ComposedChart`) exibindo a curva acumulada (Running Total em R$) e barras diárias/horárias das taxas de serviço retidas. Apresenta 3 mini-KPIs (Total Acumulado de Serviço, Comandas c/ Serviço e Média por Mesa) e badge dinâmico da taxa vigente. Renderizado de forma inteligente: visível quando a taxa de serviço estiver ativa nas configurações ou quando houver receita de serviço registrada no período selecionado.
  - _Nota: App do Garçom (PWA de bolso) e Módulo de Lotação com estatísticas avançadas de permanência média reservados para etapa futura conforme alinhamento do Davi._ ([[02 - 💡 Ideias & Brainstorm]]).

### 💳 Cobrança & Monetização SaaS (Asaas)

- [x] Criar conta/ambiente Sandbox no Asaas e validar chave de API.
- [x] Testar criação programática de Cliente e Assinatura Recorrente via API.
- [x] Adicionar coluna de Mensalidade (Asaas), status e botão de copiar fatura no Painel **SuperAdmin** do Davi.
- [x] **Auto-Onboarding no Asaas**: Criar cliente, assinatura e link da 1ª fatura automaticamente ao cadastrar nova empresa no SuperAdmin.
- [x] **Autoatendimento Fiscal na Loja**: Permitir que o lojista atualize seu e-mail de faturamento, WhatsApp e CPF/CNPJ em Configurações > Minha Assinatura com sincronização direta no Asaas.
- [x] **Webhook do Asaas Ativo**: Altera automaticamente o status `is_active` e `subscription_status` da loja no Supabase em tempo real.
- [ ] 🚀 **Virada de Chave para Produção Oficial do Asaas (Esta Semana)**:
  - [x] **Configuração da Conta Real Asaas**: Conta PJ/PF oficial criada no Asaas (`Davi Aleixo Nogueira`), documentos enviados e chave de API de Produção validada via API (`Status: 200`).
  - [x] **Token e Parâmetros de Webhook Definidos**: Token `whsec_tGbaw4UuaJlgwokc_aSFDyM2450` gerado e testado com sucesso contra a Edge Function (`Status: 200` com autenticação segura).
  - [x] **Deploy de 100% das 5 Edge Functions no Banco de Produção (`jqwtnzdsaivbjudvjhld`)**: Todas as 5 Edge Functions (`asaas`, `mercadopago`, `whatsapp-otp`, `admin-login` e `r2-upload`) compiladas e deployadas oficialmente no projeto de produção PedeMuleke.
  - [x] **Webhook Oficial de Produção Validado**: Endpoint `https://jqwtnzdsaivbjudvjhld.supabase.co/functions/v1/asaas` testado e respondendo `200 OK`.
  - [x] **Criação & Vínculo do Primeiro Cliente Real no Asaas**: Cliente `PedeMuleke - Davi Aleixo Nogueira` (`cus_000219844975`) criado e vinculado com sucesso na conta Asaas de produção.
  - [x] **Botão de Emissão Sob Demanda no SuperAdmin (`SuperAdmin.jsx`)**: Adicionado botão executivo "Gerar Assinatura & Fatura no Asaas" e auto-emissão ao preencher CPF/CNPJ na edição de qualquer loja.
  - [ ] **Emissão da 1ª Assinatura Real**: Cadastrar CPF/CNPJ na loja PedeMuleke para gerar a primeira assinatura recorrente e fatura Pix/Boleto oficial no Asaas.
  - [ ] **Régua de Notificações Ativa no Asaas**: Ativar disparos automáticos de WhatsApp, E-mail e SMS nativos do Asaas para cobrança prévia (3 dias antes), no dia do vencimento e aviso de atraso.
- [ ] Definir régua de cobrança automática (Lembrete via WhatsApp e E-mail 3 dias antes do vencimento).
- [ ] **Módulo Financeiro SaaS no SuperAdmin**: Dashboard executivo com MRR, ARR, inadimplência Asaas e lucro líquido em tempo real ([[02 - 💡 Ideias & Brainstorm]]).

### 💵 Frente de Caixa & Gestão de Caixa (PDV)

- [x] **Layout & Arquitetura da Nova Página 'Gestão de Caixa' (`CashManagement.jsx`)**:
  - **Aba 1: Caixa Atual**: Status em tempo real (Aberto/Fechado), operador, horário, fundo de troco inicial, vendas do turno, sangrias, suprimentos, saídas operacionais e cálculo de dinheiro esperado na gaveta física com extrato do turno.
  - **Aba 2: Fechamento de Caixa Migrado**: Incorporação do fechamento em página inteira com KPIs de faturamento bruto/líquido, pedidos por canal, acerto individual de motoboys, impressão térmica (80mm/58mm), WhatsApp e **Conferência Obrigatória de Gaveta (Contagem Cega & Quebra de Caixa)** com apuração de sobra/falta e justificativa.
  - **Aba 3: Histórico e Auditoria**: Consulta de turnos anteriores encerrados, valores apurados, divergências justificadas e reimpressão de comprovantes.
  - **Modais Operacionais Prontos**: Abertura de Caixa (`OpenCashModal`), Sangria (`CashBleedModal`), Suprimento (`CashSupplyModal`), Saída Operacional de Despesa (`CashExpenseModal`) e Confirmação Irreversível de Fechamento (`CashClosingConfirmModal`).
  - **Navegação Integrada**: Rota registrada em `pages.config.js`, link fixo na barra lateral do `Layout.jsx` e atalhos rápidos em `Orders.jsx` e `Reports.jsx` direcionando para `?tab=closing`. ([[02 - 💡 Ideias & Brainstorm]])
- [ ] **Auditoria Técnica & Modelagem Supabase do Caixa**: Criação das tabelas `cash_shifts` e `cash_movements` com RLS, isolamento por tenant e trava de concorrência contra múltiplos turnos abertos para a mesma gaveta.
- [ ] **Persistência Completa de Sangrias, Suprimentos e Saídas Operacionais no Supabase**: Conectar os modais já aprovados visualmente às RPCs e mutations auditáveis.
- [ ] **Controle de Troco nas Vendas do PDV**: Registro do valor recebido e troco entregue sem duplicar movimentações e sem somar troco no faturamento.
- [ ] **Cancelamentos & Estornos Auditáveis**: Separação de reembolso físico em dinheiro (reduz gaveta) vs estorno eletrônico (Pix/cartão) sem duplicidade.

### 🤖 Automação com IA, Marketing & Recuperação de Vendas

- [ ] **Robô com IA para WhatsApp, Instagram e Facebook**: Atendimento inteligente integrado com IA (transcrição de áudios via Whisper e LLM para tirar pedidos em linguagem natural e esclarecer dúvidas do cardápio 24/7).
- [ ] **Recuperador de Vendas (Carrinho Abandonado no WhatsApp)**: Detecção de desistência no checkout e envio automático de mensagem amigável no WhatsApp após 15 a 30 minutos com cupom de incentivo exclusivo para finalizar a compra.
- [x] **Programa de Cashback do Cliente**: Retenção de % do valor gasto em carteira virtual do cliente para abater nos próximos pedidos (100% concluído e integrado no Checkout, Perfil, Cardápio, KDS e Impressão Térmica).
- [ ] **Agendamento de Pedidos (Entrega & Retirada Programadas)**: Seleção de data e horário futuro no checkout com fila e lembrete automático na cozinha quando chegar o horário de preparo.
- [ ] **Integração com Plataformas de Anúncios (Meta Pixel, Google Tag & TikTok Pixel)**: Campo em Configurações para rastreamento de conversões com eventos nativos (`PageView`, `ViewContent`, `AddToCart`, `InitiateCheckout`, `Purchase` com valor).

### 📑 Emissão Fiscal para Restaurantes (NFC-e / NF-e)

- [ ] **Emissão de NFC-e (Cupom Fiscal Eletrônico do Consumidor)**: Integração com API fiscal homologada (Focus NFe, PlugNotas/TecnoSpeed ou Nuvem Fiscal) com upload de Certificado Digital A1 (.pfx), CSC da SEFAZ estadual e geração de chave de acesso/QR Code impresso na bobina térmica.
- [ ] **Tributação Automatizada com IA**: Assistente inteligente que identifica o produto (hambúrguer, refrigerante, pizza, cerveja) e preenche automaticamente NCM, CFOP, CEST e regras de tributação (Simples Nacional / ICMS ST).

### 📱 Módulos Operacionais Mobile (Garçom & Entregador)

- [ ] **App do Garçom (Comanda Digital Mobile / PWA)**:
  - Interface mobile ágil e adaptada para tela vertical de celular para atendimento no salão.
  - Seleção visual de mesas (livres, ocupadas, aguardando conta).
  - Lançamento rápido de pedidos e adicionais direto na mesa com disparo instantâneo para a cozinha/KDS e impressora.
  - Gestão da comanda da mesa: adicionar novas rodadas, transferir itens de mesa e solicitar pré-conta/conferência.
- [ ] **App do Entregador (Logística & Roteirização Mobile / PWA)**:
  - Área exclusiva do motoboy acessível pelo celular via código ou WhatsApp.
  - Visualização dos pedidos despachados para a sua bag em tempo real.
  - Abertura de rota em 1-clique no **Google Maps** ou **Waze** com o endereço do cliente.
  - Confirmação de entrega em campo com botão "Marcar como Entregue" e trava de segurança (ex: 4 últimos dígitos do telefone do cliente).
  - Painel de acerto de corridas: extrato ao vivo do turno com total de taxas ganhas, viagens realizadas e valor em dinheiro físico recolhido a repassar ao caixa.
- [ ] **Rastreamento GPS do Motoboy em Tempo Real**: Telemetria geográfica ao vivo do entregador plotada no mapa da tela `Meus Pedidos` do cliente.

---

## 🔮 Fase 2: Backend Dedicado & Integrações

- [ ] **Disparador WhatsApp Automático**: Notificar o cliente quando o pedido sair para entrega ou for aprovado.
- [ ] **Configuração e Homologação da Meta Cloud API Oficial**: Criação do App no Meta for Developers, configuração do Phone Number ID, Token Permanente (System User) e aprovação de templates para OTP e status de pedidos.
- [x] **Autenticação por WhatsApp API Oficial (OTP) & Separação de Visitante (Lógica Pronta & Fallback Simulado)**:
  - **Fim do Auto-Cadastro Silencioso**: Pedidos avulsos de visitantes não realizam mais login automático nem criam registros em `customers`/`users` sem consentimento.
  - **Restrição de Benefícios**: Endereços salvos para reuso e cupons de desconto são exclusivos para clientes autenticados. Visitantes recebem aviso amigável e convite para autenticar via WhatsApp no próprio checkout ou gaveta de perfil.
  - **Arquitetura WhatsApp OTP Pronta para Produção**: Tabela `whatsapp_otp_codes` com RLS e RPCs PostgreSQL `request_whatsapp_otp` e `verify_whatsapp_otp` com `SECURITY DEFINER` e expiração de 10 minutos.
  - **Edge Function Meta Cloud API & Modo Simulação**: Edge Function `whatsapp-otp` no Supabase com suporte a `META_WA_PHONE_NUMBER_ID` e `META_WA_ACCESS_TOKEN` da API Oficial da Meta, além de fallback com simulação em tela para desenvolvimento enquanto as credenciais da Meta não forem cadastradas.
  - **Componente WhatsAppAuthModal**: Modal moderno com inserção de telefone com máscara, nome, código OTP de 6 dígitos, reenvio com timer e auto-aplicação de cupom retido pós-autenticação. ([[02 - 💡 Ideias & Brainstorm]]).
- [ ] **Validação de Telefone / WhatsApp & Trava Anti-Trote**: Verificação de DDD + nono dígito e envio de código OTP via WhatsApp para primeiros pedidos em dinheiro, evitando pedidos falsos sem gerar custo de SMS.
- [x] **PIX Dinâmico Automático**: Geração de QR Code PIX com confirmação automática de pagamento (Mercado Pago).
- [x] **Ferramental de IA Avançado (MCPs)**: Configuração do **Sentry MCP** e **Spec Workflow MCP** no `mcp_config.json` para observabilidade de produção e metodologia Spec-Driven Development.
- [x] **Central de Pendências & Observabilidade com Sentry no SuperAdmin**: Painel de alertas consolidado com pedidos com falha, webhooks com erro e exceções capturadas pelo Sentry, cadastro manual de pendências (com status de urgente, título, descrição, rota opcional e seleção de loja) e captura automática via Sentry beforeSend ([[02 - 💡 Ideias & Brainstorm]]).
- [ ] **Módulo Fiscal para Restaurantes (NFC-e / SAT)**: Integração com API especializada (Focus NFe / PlugNotas / Nuvem Fiscal) para emissão de cupom fiscal com certificado A1 (.pfx) ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Customização Visual & Temas do Cardápio**:
  - [x] Encapsular o layout atual Dark & Red 100% idêntico em `src/custom-menus/vrumm/VrummMenu.jsx` como Template VIP da Vrumm (sem alterar nada).
  - [x] Redesenhar o cardápio padrão (`Menu.jsx`) na estética **Clean Retail SaaS** com a paleta oficial calibrada (`#047857` verde esmeralda nos botões e ações principais, `#D1E9DF` acentos e badges, `#FFFFFF` superfícies e cards, `#F7F9F8` fundo clean e `#171717` tipografia de alto contraste) ([[02 - 💡 Ideias & Brainstorm]]).
  - [x] **Redesign Completo do Cardápio Genérico & Modal de Produto (Fiel à Referência Mobile)**:
    - **Header & Navbar**: Barra verde superior preservada (`#044e3a`), navbar branca sticky com base reta (sem bordas ou sombras na base), logo circular, nome do estabelecimento centralizado verticalmente ao lado da logo (subtítulo removido), sacola com badge verde e botão de informações (`Info`).
    - **Banner Dinâmico & Transições Naturais**: Banner full-width (`w-full`) encostado perfeitamente na base da navbar (sem linhas ou gaps), com curvatura suave nos cantos superiores (`rounded-t-[18px] sm:rounded-t-[20px]`), wrapper com fundo branco puro contínuo com a navbar, e transição inferior sobreposta pela seção de categorias (`rounded-t-[24px] sm:rounded-t-[28px]` com `-mt-6`), preservando a proporção da imagem dinâmica.
    - **Busca & Filtros**: Campo de busca clean com lupa e botão de filtros com ícone de sliders (`SlidersHorizontal`), sem duplicação de lupa na navbar.
    - **Seções 'Mais pedidos' e 'Últimos pedidos'**: Linhas em carrossel horizontal com badges em pílula mint (`Top 4`, `Últimos 5`), remoção do link 'Ver todos' conforme solicitado, cards brancos limpos com foto em 4:3, título do produto, preço e botão circular verde com ícone `+` para adição rápida ao carrinho.
    - **Modal de Detalhes do Produto (Sheet Sobreposto)**: Foto hero no topo com botões flutuantes circulares (voltar e opções) ocupando toda a largura, transição perfeita com a fotografia contínua atrás dos cantos arredondados superiores da seção branca (`rounded-t-[24px]` com sobreposição `-mt-6` / `z-[2]`, eliminando quaisquer gaps ou cantos brancos nas laterais e com container do modal em `flex flex-col gap-0`), título e preço com stepper inline `[-] 1 [+]` ao lado direito, descrição suave, grupo expansível de adicionais com contador em pílula, checkboxes quadradas e seletores de quantidade `[-] 0 [+]`, campo de observações para o preparo e botão inferior fixo em verde escuro ("Adicionar ao Pedido" com valor total dinâmico).
    - **Preservação de Mídia e Dados**: Mantidas as fotos cadastradas dos produtos e banners do banco de dados e compatibilidade total com o sistema multi-tenant e templates VIP.
  - [x] **Unificação da Identidade Visual do Painel Administrativo do Cliente**: Realinhamento completo da paleta de cores de todas as telas administrativas e de gestão do lojista (`Layout.jsx`, `Orders.jsx`, `Products.jsx`, `Categories.jsx`, `Complements.jsx`, `Dashboard.jsx`, `Banners.jsx`, `Coupons.jsx`, `Reports.jsx`, `PDV.jsx`, `PDVOrders.jsx`, `TableQRCodeModal.jsx`, `AdminLogin.jsx`, `MyOrders.jsx`), substituindo o vermelho herdado pelo verde esmeralda (`#047857`), menta suave (`#D1E9DF`), superfícies brancas (`#FFFFFF`), fundo neutro clean (`#F7F9F8`) e preto de alto contraste (`#171717`), preservando botões destrutivos de cancelamento/exclusão em vermelho para segurança de UX.
  - [x] **Redesign Completo da Gaveta "Meu Perfil" (`UserProfileSheet.jsx`)**: Substituído o layout escuro e contrastes quebrados por uma estética **Clean Retail** de alto padrão (card do usuário em gradiente suave com avatar verde esmeralda e anel branco, pílula de WhatsApp conectado, títulos legíveis em cinza elegante, cards de endereços brancos com ícones verde menta e botões de ação discretos, cards de cupom com visual de bilhete pontilhado e botão de copiar verde, e botão de fechar circular minimalista sem anéis vermelhos indesejados).
  - [x] **Barra Superior Dinâmica & Abas de Categoria com Efeito Pincel**: Barra no topo verde (`#064e3b`) com tempo de entrega ou aviso de retirada local, endereço da loja sempre visível com ícone (`| 📍 {endereço}`) no desktop, horário e status de abertura (fica vermelha quando a loja estiver fechada). Responsividade inteligente: endereço exibido somente no desktop (`hidden md:flex`), e no mobile exibição centralizada e limpa contendo apenas o modo/tempo de entrega e as horas separados por pipe (`|`). Efeito de pincelada orgânica autêntica (Brush Stroke SVG) com cerdas secas na categoria selecionada (com opção "Todos" por padrão) e traço sublinhado com divisores verticais (`|`) nos itens inativos, idêntico à referência visual. Horário e status removidos de baixo do nome da loja no cabeçalho.
  - [x] **Redesign Clean Retail da Tela de Pedidos & Navbars (Inspirado na Referência)**: Layout visual Clean Retail idêntico à foto: nova marca oficial **PedeMuleke** no topo da sidebar com sacola verde, navegação lateral com pílulas arredondadas e badges mint sem alterar as rotas atuais, top navbar com pílula de status '● Loja Aberta' e avatar sem ícone de notificação, cabeçalho de Pedidos com cards de ação rápida (Entrega média 60–80 min, Fechamento de Caixa e QR Code das Mesas), abas de status em pílulas horizontais com contadores, barra de filtros com período/turno ao vivo/canais e ilustrador isométrico da caixa de papelão aberta no empty state.
- [x] **Spooler & App Desktop (.exe) para Impressão Automática Silenciosa (Concluído & Integrado)**:
  - **Módulo `desktop-spooler` Standalone**: Servidor HTTP local leve em `http://127.0.0.1:9100` com suporte nativo a Windows PowerShell (`Out-Printer`), listagem dinâmica de impressoras (`Get-CimInstance Win32_Printer`) e formatação térmica avançada de comandas em texto puro (`ticketFormatter.js`) para bobinas de 80mm e 58mm (suportando Delivery, Balcão e Mesas com itens, adicionais, observações e dados de pagamento).
  - **Executável Windows `.exe` Portátil (Node.js SEA)**: Compilado com tecnologia Single Executable Application nativa do Node 22 + esbuild em `pedemuleke-spooler.exe` (executável único e autônomo de 85MB sem necessidade de Node ou npm na máquina do lojista), com scripts de compilação 1-clique (`build-exe.bat`) e inicializador rápido (`iniciar-spooler.bat`).
  - **Integração Inteligente no Frontend (`useFifoPrintQueue.js`)**: Envio automático e silencioso via `POST http://127.0.0.1:9100/print` em menos de 200ms com zero popups. Fallback instantâneo e transparente para impressão via iframe do navegador se o .exe estiver fechado ou se o lojista estiver operando por tablet/celular.
  - **Interface de Gestão & Telemetria Exclusiva na Navbar (`Layout.jsx`)**: Indicador discreto e exclusivo na Top Navbar (ao lado de 'Loja Aberta'), exibido **estritamente quando o spooler está ativo** (`🟢 Impressora Pronta`), mantendo o restante da interface de Pedidos e KDS 100% limpa e sem poluição visual. Quando o executável está fechado, o botão não é exibido. ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Armazenamento de Mídia no Cloudflare R2**: Upload de fotos de produtos e banners com tráfego ilimitado (zero egress), compressão cliente WebP, Edge Function no Supabase e CDN global ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Rotina de Backup Diário Automático & Snapshots (GitHub Actions + Cloudflare R2 + Local)**:
  - **GitHub Actions Workflow (`.github/workflows/daily-backup.yml`)**: Execução agendada diária às 04h da manhã BRT (`07:00 UTC`) ou sob demanda (`workflow_dispatch`), gerando dump integral do PostgreSQL (`pg_dump`), compactando em `.sql.gz` e enviando diretamente para o bucket Cloudflare R2 (`/backups/`) com política de retenção de 30 dias (R$ 0,00 de custo e zero egress).
  - **Snapshot Local Sob Demanda (`npm run backup:export`)**: Script Node.js nativo (`scripts/export-data.js`) para exportar instantaneamente todas as tabelas (tenants, produtos, categorias, pedidos, mesas, fechamentos) em formato JSON limpo na pasta `backups/` com `.gitignore` protegido.
- [x] **Hospedagem & Deploy no Cloudflare Pages**: Deploy contínuo (CI/CD) do frontend em produção via Cloudflare Pages com tráfego comercial ilimitado, roteamento SPA (`_redirects`) e CDN global ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Identificação Obrigatória do Cliente no PDV**: Proibido finalizar pedidos no balcão/PDV sem informar o nome e o WhatsApp/telefone ou puxar um cliente salvo. Validação visual com alerta nos campos, destaque em vermelho ao tentar avançar sem preencher, e validação no modal de pagamento e criação do pedido ([[02 - 💡 Ideias & Brainstorm]]).
  - [x] ⚡ **PDV Balcão Rápido sem Cadastro Obrigatório (`PDV.jsx`, `PDVCart.jsx`, `orderSchema.js`)**: Flexibilizada a identificação no Balcão para 100% opcional (venda rápida em 2 cliques salvando `"Cliente Balcão"` com `customer_phone: ""`, ou apenas o primeiro nome para chamada no balcão/KDS, mantendo busca automática/cashback quando telefone válido é informado e trava apenas se o telefone for digitado incompleto `< 10` dígitos; Mesa/Salão também mantida opcional e Delivery mantido obrigatório) ([[02 - 💡 Ideias & Brainstorm]]).
- [x] 🛡️ **Gestão de Caixa Padrão Ouro (`CashManagement.jsx`, `Settings.jsx`, `cash_sessions` & `cash_movements`)**:
  - **Persistência Multi-Dispositivo no Supabase**: Tabelas `cash_sessions` e `cash_movements` com RLS isolada por loja (`tenant_isolation`), índice único contra abertura duplicada (`uq_cash_sessions_open_tenant`), RPCs atômicas (`open_cash_session`, `add_cash_movement`, `close_cash_session`) e limpeza automática em `delete_tenant`.
  - **Recorte Exato por Sessão & Bugfixes**: Janela do turno via `opened_at -> now/closed_at` (suportando madrugada e 2+ turnos/dia), bloqueio de encerramento sem contagem preenchida, reset limpo de modais ao reabrir e sincronização correta da justificativa obrigatória em `CashClosingConfirmModal.jsx`.
  - **Fechamento Cego Configurável + Contador de Cédulas (`Settings.jsx`, `GeneralSettingsTab.jsx`, `BillCoinCalculatorModal.jsx`)**: Toggle _"Fechamento Cego de Caixa (Padrão Antifraude)"_ por estabelecimento (`tenants.blind_cash_closing`); oculta saldos esperados durante o turno e trava a contagem declarada antes de revelar Sobra/Falta no encerramento, acompanhado de calculadora visual de cédulas (`R$ 200` a `R$ 2`) e moedas (`R$ 1` a `R$ 0,05`).
  - **Visibilidade Total para o Dono ("Raio-X do Turno")**: KPIs executivos de Faltas, Sobras e Divergências na Aba 3 de `CashManagement.jsx`, modal auditável completo (`CashClosingAuditModal.jsx`) com quem abriu/fechou, memória de cálculo, justificativa sem corte e extrato cronológico, além de integração completa no `ShiftClosingHistoryTable.jsx` ([[Reports]]), cupom térmico (`ShiftClosingThermalSlip.jsx`) e resumo WhatsApp (`shiftClosingWhatsAppFormatter.js`) ([[02 - 💡 Ideias & Brainstorm]]).
  - **Vínculo Real de Pedidos x Sessão de Caixa & Resgate de Órfãos (`20261112_cash_session_orders_integrity.sql`)**:
    - Coluna `orders.cash_session_id` com trigger automática `trg_orders_attach_cash_session` carimbando pedidos novos enquanto houver caixa aberto e auto-vinculando ao aceitar/pagar pedidos órfãos, **sem nunca bloquear vendas no cardápio online** quando o caixa estiver fechado.
    - Abertura rápida em **1 clique sem perder contexto** no [[PDV]] (ao finalizar venda no balcão com caixa fechado) e em [[Tables]] (ao receber/liberar comanda com caixa fechado), com banner operacional `CashSessionBanner.jsx` em [[PDV]], [[Tables]], [[Orders]] e [[CashManagement]].
    - Resgate de pedidos órfãos (criados antes da abertura do caixa) diretamente no `OpenCashModal.jsx` ou em 1 clique via `attach_orphan_orders_to_session` / `get_orphan_orders_for_tenant`, com recorte exato por `activeCashSessionId` em `shiftClosingCalculator.js` e `14/14` testes aprovados em `tests/cash_management_test.mjs`.
- [ ] **Landing Page (LP) de Vendas de Alta Conversão**: Página comercial com calculadora de economia vs iFood e tabela de planos ([[02 - 💡 Ideias & Brainstorm]]).
- [ ] 🔀 **Roteamento de Pedidos por Canal no Kanban ([[Settings]] > Operação & Salão / `OperationsTab.jsx` & [[Orders]])**: Opção configurável para definir se pedidos de Salão/Mesas, PDV Balcão e Auto-atendimento entram ou não na esteira Kanban de pedidos (para bares e restaurantes onde o que importa é imprimir no setor Bar/Cozinha ou exibir no KDS, sem poluir a tela de despacho de entregas do caixa) ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Branding, Naming & Identidade Visual do SaaS**: Definido o nome comercial oficial e definitivo: **PedeMuleke** ("Pede Muleke / Pé de moleque"). Atualizada a nomenclatura em toda a base do projeto, metadados, títulos e documentações ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Base Arquitetural de Cardápios VIP Personalizados (Modo A - Multi-Template Engine)**: Coluna `custom_template` no banco Supabase (`tenants`), RPCs `get_master_tenants` e `update_tenant_info`, registro central de templates (`src/custom-menus/registry.js`), despacho dinâmico no `Menu.jsx` com fallback transparente para o cardápio padrão genérico e seleção em 1-clique no SuperAdmin com plano VIP Personalizado ([[02 - 💡 Ideias & Brainstorm]]).
  - [x] **Correção no Despacho de Template VIP (`handleAddToCart`)**: Corrigida a passagem de props em [Menu.jsx](file:///c:/Users/Davi/Projetos/delivery/src/pages/Menu.jsx) para templates customizados (`VrummMenu`), repassando `addToCart` corretamente e eliminando o erro de execução `ReferenceError: handleAddToCart is not defined`.
- [x] **Ajuste de Tipografia & Contraste do Cupom Térmico (`PrintOrder.jsx`)**: Substituído tons de cinza por preto puro (#000), aplicada fonte encorpada de alta legibilidade (`font-black`/`font-bold`), margem 0mm, `@media print` calibrado para bobinas térmicas de 80mm e 58mm e corte de 2 vias.
- [ ] **Domínio Próprio para Restaurantes (Cloudflare for SaaS)**: Suporte a domínio/subdomínio personalizado do cliente (ex: `cardapio.pizzaria.com.br`) com SSL HTTPS automático (Cloudflare Custom Hostnames) e resolução direta por hostname no `TenantContext.jsx` ([[02 - 💡 Ideias & Brainstorm]]).
- [ ] ⏸️ **Integração Oficial Aiqfome & Magalu Delivery (API V2 + ID Magalu - Em Standby)**:
  - _Status_: Pausado temporariamente pelo Davi. O cadastro de parceiro de integração no portal do Magalu exige CNPJ ativo. Reservado para a etapa pós-validação comercial quando o CNPJ/MEI for formalizado. ([[02 - 💡 Ideias & Brainstorm]]).
- [x] **Montador de Pizza Fracionada (Abordagem por Tipo de Categoria - Concluído & Integrado)**:
  - **Modelagem no Supabase**: Colunas `type` e `pizza_sizes` em `categories`, `pizza_prices` em `products` e `pizza_pricing_rule` em `tenants`.
  - **Projeção de Colunas & Cache (`storage.js`)**: Incluídas as colunas `type` e `pizza_sizes` em `TABLE_COLUMNS.categories` e `pizza_prices` em `TABLE_COLUMNS.products`, com bump de versão de cache (`delivery_menu_v1_2`) garantindo limpeza instantânea de dados antigos nos navegadores.
  - **Gestão de Categorias em Lista Zebrada com Reordenação Interativa (`Categories.jsx`)**: Substituído o grid de cards por uma lista com linhas em cores alternadas (efeito zebrado: branco e neutro suave), exibição da posição sequencial (`#1`, `#2`, `#3`...) e botões interativos de **Subir** e **Descer** em tempo real com animação fluida (`framer-motion` layout), normalização automática de `order_index` e persistência imediata no Supabase/storage refletindo diretamente na ordem do cardápio dos clientes. Inclusão de seletor visual de Tipo de Categoria ("Produtos Padrão" 🍔 vs "Pizzas & Fracionados" 🍕) com editor dinâmico de tamanhos.
  - **Precificação por Tamanho Exclusiva (`Products.jsx`)**: Produtos de categorias de pizza têm o campo geral "Preço (R$)" ocultado automaticamente no cadastro/edição, exigindo apenas os valores específicos por tamanho (Broto, Média, Grande, Família). O menor valor configurado é salvo como preço de referência ("A partir de R$ XX,XX") no catálogo do cardápio (`ProductCard.jsx`, `PopularProductsRow.jsx` e listagem admin). Categorias convencionais permanecem com o campo de preço único padrão.
  - **Redesign Clean Retail do Montador de Pizza (`PizzaBuilderModal.jsx`)**: Interface refinada e minimalista inspirada em referências de alto padrão: cabeçalho limpo sobre fundo branco com tag superior `MONTADOR DE PIZZA` e navegação rápida (voltar e fechar circulares), cards de tamanho com seleção por rádio e exibição de fatias/sabores/preço de referência, pílulas de divisão de sabores em verde esmeralda (`#047857`), cards de sabores com fotos circulares e ação "Limpar", campo de observações gerais com contador de 200 caracteres, gaveta de busca rápida de sabores e barra inferior fixa com stepper e botão "Adicionar ao Pedido | R$ XX,XX".
  - **Seletor de Precificação de Metades em Configurações (`Settings.jsx` & `GeneralSettingsTab.jsx`)**: Chave seletora com cards explicativos no painel da loja permitindo escolher entre **Cobrar pelo Maior Valor** (`highest_price`, padrão) ou **Cobrar pela Média Proporcional** (`average`), com persistência no Supabase (`tenants.pizza_pricing_rule`), schema Zod validado e badge informativo exibido para o cliente no passo de escolha de sabores do [PizzaBuilderModal.jsx](file:///c:/Users/Davi/Projetos/delivery/src/components/menu/PizzaBuilderModal.jsx).
  - **Arquitetura de Complementos da Pizza (Padrão iFood / Opção A)**: Separação inteligente entre complementos globais da pizza (Passo 5: Bordas Recheadas, Tipos de Massa aplicados à pizza inteira com flag explícita `is_pizza_crust` no painel de Complementos) e adicionais modulares por metade/sabor (Passo 3: sanfona expansível por fração permitindo ao cliente selecionar extras específicos como Bacon Extra ou Queijo Extra para aquela metade), com cálculo integrado no preço unitário, discriminação no carrinho (`Cart.jsx`), no comprovante térmico (`PrintOrder.jsx`) e no spooler de impressão desktop (`ticketFormatter.js`). ([[02 - 💡 Ideias & Brainstorm]]).
  - **Exibição no Carrinho & Spooler de Impressão (`Cart.jsx`, `PrintOrder.jsx`, `ticketFormatter.js`)**: Comanda e carrinho formatados com frações claras `[1/2]` e notas individuais de preparo para o pizzaiolo. ([[02 - 💡 Ideias & Brainstorm]]).

---

## ✅ Concluído (Entregas Realizadas)

- [x] **Cardápio Público**: Visualização de produtos, categorias com rolagem suave e banners rotativos dinâmicos.
- [x] **Carrinho Drawer**: Adição, remoção, cálculo de adicionais e totais em tempo real.
- [x] **Checkout Flexível**: Modais separados para Entrega (com endereço completo) e Retirada.
- [x] **Painel Administrativo Básico**: Dashboard de faturamento, listagem de pedidos e gestão de produtos/categorias.
- [x] **Configurações da Loja**: Horários de funcionamento semanal, taxa de entrega padrão e valor mínimo de pedido.

---

## 🔗 Links Relacionados

- [[00 - 🏠 Inicio]] — Voltar ao painel inicial
- [[02 - 💡 Ideias & Brainstorm]] — Ideias não estruturadas e discussões
- [[03 - 🚀 Especificacao SaaS]] — Visão estratégica e planos de monetização
- [[04 - 🗄️ Modelagem & Supabase]] — Estrutura de tabelas e RLS
