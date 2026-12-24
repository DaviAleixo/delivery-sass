import { Product } from "@/entities/Product";
import { Category } from "@/entities/Category";
import { ComplementGroup } from "@/entities/ComplementGroup";
import { ComplementItem } from "@/entities/ComplementItem";
import { ProductComplementGroup } from "@/entities/ProductComplementGroup";
import { ProductAdditional } from "@/entities/ProductAdditional";
import { ProductionSector } from "@/entities/ProductionSector";
import { RestaurantTable, TableSession } from "@/entities/RestaurantTable";

const preloadedTenantIds = new Set();

/**
 * Pré-carrega em segundo plano os chunks JS/CSS das telas operacionais (PDV, Mesas,
 * Pedidos, KDS, Caixa, Produtos) e espelha o catálogo da loja no IndexedDB + SQLite local.
 * Assim, se a internet cair antes do operador abrir uma dessas abas, ela já estará em cache.
 */
export function scheduleOfflinePreload(tenantId) {
  if (typeof window === "undefined" || !tenantId) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  if (preloadedTenantIds.has(tenantId)) return;

  preloadedTenantIds.add(tenantId);

  const runPreload = async () => {
    try {
      // 1. Pré-carrega chunks das páginas operacionais críticas para o sw.js cachear
      await Promise.allSettled([
        import("@/pages/PDV"),
        import("@/pages/Tables"),
        import("@/pages/Orders"),
        import("@/pages/KDS"),
        import("@/pages/CashManagement"),
        import("@/pages/Products"),
      ]);

      // 2. Aquece o espelho do catálogo da loja no IndexedDB + SQLite local
      await Promise.allSettled([
        Product.filter({ tenant_id: tenantId }),
        Category.filter({ tenant_id: tenantId }),
        ComplementGroup.filter({ tenant_id: tenantId }),
        ComplementItem.filter({ tenant_id: tenantId }),
        ProductComplementGroup.filter({ tenant_id: tenantId }),
        ProductAdditional.filter({ tenant_id: tenantId }),
        ProductionSector.filter({ tenant_id: tenantId }),
        RestaurantTable.filter({ tenant_id: tenantId }),
        TableSession.filter({ tenant_id: tenantId }),
      ]);
    } catch {
      // Silencioso: nunca interrompe o uso normal do painel
    }
  };

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(() => {
      setTimeout(runPreload, 1200);
    }, { timeout: 4000 });
  } else {
    setTimeout(runPreload, 1800);
  }
}
