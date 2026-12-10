/**
 * Script de Restauração Segura por Empresa (Multi-Tenant) a partir do Backup JSON
 * Uso:
 *   node scripts/restore-company.js --file="caminho/backup_loja.json"                (Dry-run / Simulação)
 *   node scripts/restore-company.js --file="caminho/backup_loja.json" --apply        (Restaura Cardápio, Mesas, Setores e Cupons)
 *   node scripts/restore-company.js --file="caminho/backup_loja.json" --apply --include-orders  (Restaura também Pedidos, Sessões e Cashback)
 */

import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

function loadEnvFile(envPath) {
  try {
    if (!fs.existsSync(envPath)) return;
    const envContent = fs.readFileSync(envPath, "utf-8");
    envContent.split("\n").forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#")) {
        const [k, ...v] = trimmed.split("=");
        if (k && v.length && !process.env[k.trim()]) {
          process.env[k.trim()] = v.join("=").trim().replace(/^["']|["']$/g, "");
        }
      }
    });
  } catch {}
}

loadEnvFile(path.resolve(process.cwd(), ".env"));
loadEnvFile(path.resolve(process.cwd(), ".env.local"));

function parseArgs(argv) {
  const args = { file: "", apply: false, includeOrders: false };
  for (const arg of argv) {
    if (arg.startsWith("--file=")) args.file = arg.slice(7).replace(/^["']|["']$/g, "");
    else if (arg === "--apply") args.apply = true;
    else if (arg === "--include-orders") args.includeOrders = true;
  }
  return args;
}

async function upsertInBatches(supabase, table, rows, tenantId, apply) {
  const safeRows = (rows || []).filter((r) => r && r.tenant_id === tenantId);
  if (safeRows.length === 0) {
    console.log(`   • ${table}: 0 registros (pulado)`);
    return 0;
  }

  if (!apply) {
    console.log(`   • [DRY-RUN] ${table}: ${safeRows.length} registros prontos para upsert`);
    return safeRows.length;
  }

  const batchSize = 200;
  for (let i = 0; i < safeRows.length; i += batchSize) {
    const chunk = safeRows.slice(i, i + batchSize);
    const { error } = await supabase.from(table).upsert(chunk, { onConflict: "id" });
    if (error) {
      throw new Error(`Falha ao restaurar '${table}': ${error.message}`);
    }
  }
  console.log(`   ✓ ${table}: ${safeRows.length} registros restaurados`);
  return safeRows.length;
}

async function runRestore() {
  const { file, apply, includeOrders } = parseArgs(process.argv.slice(2));
  if (!file) {
    console.error('❌ Informe o arquivo de backup: --file="caminho/backup_loja.json"');
    process.exit(1);
  }

  const resolvedFile = path.resolve(file);
  if (!fs.existsSync(resolvedFile)) {
    console.error(`❌ Arquivo não encontrado: ${resolvedFile}`);
    process.exit(1);
  }

  const backup = JSON.parse(fs.readFileSync(resolvedFile, "utf-8"));
  const tenant = backup.tenant_info;
  if (!tenant?.id) {
    console.error("❌ Arquivo inválido: 'tenant_info.id' ausente.");
    process.exit(1);
  }

  console.log("\n========================================================");
  console.log(`🛟 RESTAURAÇÃO POR EMPRESA — ${tenant.name || tenant.slug} (${tenant.id})`);
  console.log(`📄 Backup de: ${backup.exported_at || backup.date_key}`);
  console.log(`⚙️  Modo: ${apply ? "APLICAR NO BANCO (--apply)" : "SIMULAÇÃO (--dry-run)"}`);
  console.log("========================================================\n");

  const supabaseUrl = process.env.VITE_SUPABASE_URL || "https://jqwtnzdsaivbjudvjhld.supabase.co";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  let supabase = null;
  if (apply) {
    if (!serviceKey) {
      console.error("❌ SUPABASE_SERVICE_ROLE_KEY é obrigatória para rodar com --apply.");
      process.exit(1);
    }
    supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  const cardapio = backup.cardapio || {};
  const operacao = backup.operacao || {};

  // Ordem respeitando dependências de chaves estrangeiras
  const catalogSteps = [
    ["production_sectors", operacao.setores_producao],
    ["categories", cardapio.categorias],
    ["products", cardapio.produtos],
    ["complement_groups", cardapio.grupos_complementos],
    ["complement_items", cardapio.itens_complementos],
    ["product_complement_groups", cardapio.vinculos_complementos],
    ["product_additionals", cardapio.adicionais],
    ["coupons", cardapio.cupons],
    ["restaurant_tables", operacao.mesas],
  ];

  console.log("📦 Cardápio & Estrutura:");
  for (const [table, rows] of catalogSteps) {
    await upsertInBatches(supabase, table, rows, tenant.id, apply);
  }

  if (includeOrders) {
    const orderSteps = [
      ["table_sessions", operacao.sessoes_mesa],
      ["orders", operacao.pedidos],
      ["order_items", operacao.itens_pedido],
      ["shift_closings", operacao.fechamentos_caixa],
      ["customer_cashback_wallets", operacao.carteiras_cashback],
      ["customer_cashback_transactions", operacao.transacoes_cashback],
    ];
    console.log("\n🧾 Operação, Pedidos & Cashback:");
    for (const [table, rows] of orderSteps) {
      await upsertInBatches(supabase, table, rows, tenant.id, apply);
    }
  } else {
    console.log("\nℹ️  Pedidos, sessões e cashback foram ignorados (passe --include-orders para restaurá-los também).");
  }

  console.log("\n✅ Processo finalizado!");
}

runRestore().catch((err) => {
  console.error("❌ Erro na restauração:", err.message);
  process.exit(1);
});
