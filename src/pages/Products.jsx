import React, { useState, useEffect } from "react";
import { Product } from "@/entities/Product";
import { ProductAdditional } from "@/entities/ProductAdditional";
import { Category } from "@/entities/Category";
import { ProductionSector } from "@/entities/ProductionSector";
import { ComplementGroup } from "@/entities/ComplementGroup";
import { ComplementItem } from "@/entities/ComplementItem";
import { ProductComplementGroup } from "@/entities/ProductComplementGroup";
import { UploadFile } from "@/integrations/Core";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { parseBRLToNumber, formatToBRL } from "@/utils/moneyMask";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { appConfirm } from "@/components/ui/ConfirmDialogHost";
import { Switch } from "@/components/ui/switch";
import { validateSchema, productSchema } from "@/schemas";
import { 
  Plus, 
  Trash2, 
  Search, 
  Layers, 
  ExternalLink, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  Package, 
  X,
  LayoutGrid,
  List,
  ChevronDown,
  ChevronUp,
  Receipt
} from "lucide-react";
import ProductCardGrid from "@/components/admin/ProductCardGrid";
import ProductListTable from "@/components/admin/ProductListTable";
import {
  buildDefaultPizzaPrices,
  getCategoryMatrixSizes,
  hasCategorySizeMatrix,
  isPizzaCategory,
  isVariationGridCategory,
  parsePizzaPrices,
  findMatchingCategory,
} from "@/utils/pizzaPricing";
import { Link, useParams, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";
import { useTenant } from "@/lib/TenantContext";
import QuickComplementModal from "@/components/admin/QuickComplementModal";

// New AdditionalsManager component
function AdditionalsManager({ productId, initialAdditionals = [] }) {
  const [additionals, setAdditionals] = useState(initialAdditionals);
  const [newAdditional, setNewAdditional] = useState({ name: '', price: '' });

  const handleAdd = async () => {
    if (!newAdditional.name || !newAdditional.price) return;
    try {
      const created = await ProductAdditional.create({
        ...newAdditional,
        price: parseBRLToNumber(newAdditional.price),
        product_id: productId,
      });
      setAdditionals([...additionals, created]);
      setNewAdditional({ name: '', price: '' });
    } catch (error) {
      alert("Erro ao adicionar adicional.");
      console.error("Error adding additional:", error);
    }
  };

  const handleDelete = async (additionalId) => {
    try {
      await ProductAdditional.delete(additionalId);
      setAdditionals(additionals.filter(a => a.id !== additionalId));
    } catch (error) {
      alert("Erro ao excluir adicional.");
      console.error("Error deleting additional:", error);
    }
  };

  useEffect(() => {
    setAdditionals(initialAdditionals);
  }, [initialAdditionals]);

  return (
    <div className="space-y-4 pt-4 mt-4 border-t">
      <h4 className="font-semibold">Adicionais</h4>
      <div className="space-y-2">
        {additionals.length === 0 && <p className="text-sm text-gray-500">Nenhum adicional adicionado.</p>}
        {additionals.map(ad => (
          <div key={ad.id} className="flex items-center justify-between bg-gray-50 p-2 rounded">
            <span>{ad.name} - R$ {ad.price.toFixed(2).replace('.', ',')}</span>
            <Button variant="ghost" size="icon" onClick={() => handleDelete(ad.id)}>
              <Trash2 className="w-4 h-4 text-red-500" />
            </Button>
          </div>
        ))}
      </div>
      <div className="flex gap-2 items-end">
        <div className="flex-1">
          <Label htmlFor="additional-name">Nome do Adicional</Label>
          <Input 
            id="additional-name"
            value={newAdditional.name}
            onChange={e => setNewAdditional({...newAdditional, name: e.target.value})}
            placeholder="Ex: Queijo Extra, Gelo e Limão..."
          />
        </div>
        <div className="w-32">
          <Label htmlFor="additional-price">Preço (R$)</Label>
          <CurrencyInput 
            id="additional-price"
            value={newAdditional.price}
            onChange={e => setNewAdditional({...newAdditional, price: e.target.value})}
            placeholder="R$ 2,50"
          />
        </div>
        <Button type="button" onClick={handleAdd}>Adicionar</Button>
      </div>
    </div>
  );
}


export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem("pedemuleke_products_view_mode") === "cards"
        ? "cards"
        : "list";
    } catch {
      return "list";
    }
  });
  const handleViewModeChange = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem("pedemuleke_products_view_mode", mode);
    } catch {
      // ignore storage errors
    }
  };
  const [allAdditionals, setAllAdditionals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [productionSectors, setProductionSectors] = useState([]);
  const [complementGroups, setComplementGroups] = useState([]);
  const [complementItems, setComplementItems] = useState([]);
  const [productComplementGroups, setProductComplementGroups] = useState([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showQuickComplementModal, setShowQuickComplementModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all"); // "all" | "visible" | "hidden"
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingVisibilityId, setUpdatingVisibilityId] = useState(null);
  const [showStockFiscalSection, setShowStockFiscalSection] = useState(false);
  const [productForm, setProductForm] = useState({
    name: "",
    description: "",
    price: "",
    category: "",
    sector_id: null,
    image_url: "",
    available: true,
    track_stock: false,
    unit: "UN",
    stock_qty: "0",
    min_stock_qty: "0",
    cost_price: "",
    barcode: "",
    ncm: "",
    cest: "",
    cfop: "",
    csosn: "",
    origin: "0",
    cst_pis: "",
    aliq_pis: "",
    cst_cofins: "",
    aliq_cofins: "",
    cst_ibs_cbs: "",
    c_class_trib: "",
  });

  const handleQuickComplementSuccess = async (newGroup, newItems) => {
    if (!newGroup?.id) return;
    setComplementGroups((prev) => [...prev, newGroup]);
    if (Array.isArray(newItems) && newItems.length > 0) {
      setComplementItems((prev) => [...prev, ...newItems]);
    }
    // Vincula automaticamente o novo grupo a este produto sendo cadastrado/editado
    setSelectedGroupIds((prev) => (prev.includes(newGroup.id) ? prev : [...prev, newGroup.id]));
  };

  const handleAddCustomProductSize = () => {
    const customId = `custom_${Date.now()}`;
    setProductForm((prev) => {
      const currentPrices = { ...(prev.pizza_prices || {}) };
      const currentCustomNames = { ...(currentPrices.__custom_names__ || {}) };
      currentCustomNames[customId] = "";
      return {
        ...prev,
        pizza_prices: {
          ...currentPrices,
          __custom_names__: currentCustomNames,
          [customId]: "",
        },
      };
    });
  };

  const handleUpdateCustomProductSizeName = (customId, newName) => {
    setProductForm((prev) => {
      const currentPrices = { ...(prev.pizza_prices || {}) };
      const currentCustomNames = { ...(currentPrices.__custom_names__ || {}) };
      currentCustomNames[customId] = newName;
      return {
        ...prev,
        pizza_prices: {
          ...currentPrices,
          __custom_names__: currentCustomNames,
        },
      };
    });
  };

  const handleRemoveCustomProductSize = (customId) => {
    setProductForm((prev) => {
      const currentPrices = { ...(prev.pizza_prices || {}) };
      delete currentPrices[customId];
      const currentCustomNames = { ...(currentPrices.__custom_names__ || {}) };
      delete currentCustomNames[customId];
      if (Object.keys(currentCustomNames).length > 0) {
        currentPrices.__custom_names__ = currentCustomNames;
      } else {
        delete currentPrices.__custom_names__;
      }
      return {
        ...prev,
        pizza_prices: currentPrices,
      };
    });
  };

  const { slug } = useParams();
  const location = useLocation();
  const { tenant } = useTenant();

  useEffect(() => {
    setProducts([]);
    setAllAdditionals([]);
    setCategories([]);
    setComplementGroups([]);
    setComplementItems([]);
    setProductComplementGroups([]);
    loadProducts();
  }, [slug, location.pathname, tenant?.id, tenant?.salon_mode, tenant?.plan]);

  const loadProducts = async () => {
    setIsLoading(true);
    try {
      const [productsData, additionalsData, categoriesData, groupsData, pcgData, sectorsData, itemsData] = await Promise.all([
        Product.list("-created_date"),
        ProductAdditional.list(),
        Category.list("order_index"),
        ComplementGroup.list("order_index"),
        ProductComplementGroup.list("-created_date"),
        ProductionSector.list("order_index").catch(() => []),
        ComplementItem.list("order_index").catch(() => []),
      ]);
      setProducts((productsData || []).filter((p) => !p.is_ingredient));
      setAllAdditionals(additionalsData || []);
      setCategories(categoriesData || []);
      setComplementGroups(groupsData || []);
      setComplementItems(itemsData || []);
      setProductComplementGroups(pcgData || []);
      setProductionSectors(Array.isArray(sectorsData) ? sectorsData : []);
    } catch (err) {
      console.error("Erro ao carregar produtos:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleVisibility = async (product, e) => {
    if (e) {
      e.stopPropagation();
    }
    const newStatus = !(product.available !== false);
    setUpdatingVisibilityId(product.id);

    // Atualização otimista local
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, available: newStatus } : p));

    try {
      await Product.update(product.id, { available: newStatus });
      if (newStatus) {
        toast.success(`"${product.name}" agora está visível no cardápio!`);
      } else {
        toast.info(`"${product.name}" foi ocultado do cardápio.`);
      }
    } catch (error) {
      console.error("Erro ao alterar visibilidade:", error);
      toast.error("Erro ao atualizar visibilidade do produto");
      // Reverter em caso de erro
      setProducts(prev => prev.map(p => p.id === product.id ? { ...p, available: !newStatus } : p));
    } finally {
      setUpdatingVisibilityId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const selectedCatObj = findMatchingCategory({ category: productForm.category, category_id: productForm.category }, categories);
      const isPizzaCat = isPizzaCategory(selectedCatObj);
      const usesSizeMatrix = hasCategorySizeMatrix(selectedCatObj);

      const cleanPizzaPrices = {};
      if (productForm.pizza_prices && typeof productForm.pizza_prices === "object") {
        Object.entries(productForm.pizza_prices).forEach(([sizeId, val]) => {
          if (sizeId.startsWith("__")) return;
          if (val !== undefined && val !== null && val !== "") {
            const parsed = typeof val === "number" ? val : parseBRLToNumber(String(val));
            if (!isNaN(parsed) && parsed > 0) {
              cleanPizzaPrices[sizeId] = parsed;
            }
          }
        });

        // Preservar nomes de medidas personalizadas exclusivas deste item
        const rawCustomNames = productForm.pizza_prices.__custom_names__;
        if (rawCustomNames && typeof rawCustomNames === "object") {
          const validCustomNames = {};
          Object.entries(rawCustomNames).forEach(([cId, cName]) => {
            if (cName && String(cName).trim() !== "") {
              validCustomNames[cId] = String(cName).trim();
            }
          });
          if (Object.keys(validCustomNames).length > 0) {
            cleanPizzaPrices.__custom_names__ = validCustomNames;
          }
        }
      }

      let finalPrice = 0;
      const hasPriceDefiningGroupSelected = selectedGroupIds.some((gid) => {
        const grp = complementGroups.find((g) => g.id === gid);
        if (!grp?.is_size_selector) return false;
        const itemsForGrp = complementItems.filter((i) => i.group_id === gid);
        return itemsForGrp.some((i) => Number(i.price) > 0);
      });

      if (usesSizeMatrix) {
        const sizePricesList = Object.entries(cleanPizzaPrices)
          .filter(([k]) => !k.startsWith("__"))
          .map(([, v]) => Number(v))
          .filter((v) => Number.isFinite(v) && v > 0);
        if (sizePricesList.length === 0) {
          toast.error(
            isPizzaCat
              ? "Por favor, preencha o preço de pelo menos um tamanho da pizza."
              : "Por favor, preencha o valor em pelo menos uma variação da grade."
          );
          setIsSubmitting(false);
          return;
        }
        // Preço base de referência para o catálogo (menor preço entre as variações ativas)
        finalPrice = Math.min(...sizePricesList);
      } else if (hasPriceDefiningGroupSelected) {
        // Se tiver grupo de escolha única com valores cadastrados (ex: Lata R$ 6 / Garrafa R$ 12), o preço base é dispensado
        const enteredPrice = parseBRLToNumber(productForm.price);
        const selectedSizeGroup = complementGroups.find((g) => {
          if (!selectedGroupIds.includes(g.id) || !g.is_size_selector) return false;
          return complementItems.some((i) => i.group_id === g.id && Number(i.price) > 0);
        });
        const sizeItems = selectedSizeGroup ? complementItems.filter((i) => i.group_id === selectedSizeGroup.id && Number(i.price) > 0) : [];
        const minSizePrice = sizeItems.length > 0 ? Math.min(...sizeItems.map((i) => Number(i.price))) : 0;

        finalPrice = (!isNaN(enteredPrice) && enteredPrice > 0) ? enteredPrice : minSizePrice;
      } else {
        finalPrice = parseBRLToNumber(productForm.price);
        if (isNaN(finalPrice) || finalPrice <= 0) {
          toast.error("Por favor, informe um preço válido para o produto.");
          setIsSubmitting(false);
          return;
        }
      }

      const productData = {
        ...productForm,
        sector_id: productForm.sector_id || null,
        price: finalPrice,
        available: Boolean(productForm.available),
        pizza_prices: cleanPizzaPrices,
        track_stock: Boolean(productForm.track_stock),
        unit: productForm.unit || "UN",
        stock_qty: Number(String(productForm.stock_qty || "0").replace(",", ".")) || 0,
        min_stock_qty: Number(String(productForm.min_stock_qty || "0").replace(",", ".")) || 0,
        cost_price: productForm.cost_price ? parseBRLToNumber(productForm.cost_price) || 0 : 0,
      };

      const zodValidation = validateSchema(productSchema, productData);
      if (!zodValidation.success) {
        toast.error(zodValidation.errorList[0] || "Dados do produto inválidos");
        setIsSubmitting(false);
        return;
      }

      let savedProduct;
      if (editingProduct) {
        savedProduct = await Product.update(editingProduct.id, productData);
        toast.success("Produto atualizado com sucesso!");
      } else {
        savedProduct = await Product.create(productData);
        toast.success("Produto cadastrado com sucesso!");
      }

      const prodId = savedProduct?.id || editingProduct?.id;
      if (prodId) {
        // Sincronizar vínculos de complementos
        const currentLinks = productComplementGroups.filter(pcg => pcg.product_id === prodId);
        const currentGroupIds = currentLinks.map(pcg => pcg.group_id);

        // Remover desmarcados
        for (const link of currentLinks) {
          if (!selectedGroupIds.includes(link.group_id)) {
            await ProductComplementGroup.delete(link.id);
          }
        }

        // Adicionar novos
        for (const gid of selectedGroupIds) {
          if (!currentGroupIds.includes(gid)) {
            await ProductComplementGroup.create({
              product_id: prodId,
              group_id: gid,
              order_index: 0
            });
          }
        }
      }

      setShowModal(false);
      resetForm();
      await loadProducts();
    } catch (error) {
      toast.error("Erro ao salvar produto");
      console.error("Error saving product:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (productId) => {
    const ok = await appConfirm({
      title: "Excluir produto?",
      description: "Tem certeza que deseja excluir este produto?",
      confirmText: "Excluir Produto",
      variant: "danger",
    });
    if (ok) {
      try {
        await Product.delete(productId);
        toast.success("Produto excluído com sucesso!");
        await loadProducts();
      } catch (error) {
        toast.error("Erro ao excluir produto.");
        console.error("Error deleting product:", error);
      }
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (file) {
      try {
        const activeTenant = slug || localStorage.getItem("current_tenant_id") || "global";
        const { file_url } = await UploadFile({ file, maxDimension: 800, tenantId: activeTenant });
        setProductForm(prev => ({ ...prev, image_url: file_url }));
        toast.success("Imagem enviada com sucesso!");
      } catch (error) {
        toast.error("Erro ao fazer upload da imagem");
        console.error("Error uploading image:", error);
      }
    }
  };

  const resetForm = () => {
    setProductForm({
      name: "",
      description: "",
      price: "",
      category: "",
      sector_id: null,
      image_url: "",
      available: true,
      pizza_prices: {},
      track_stock: false,
      unit: "UN",
      stock_qty: "0",
      min_stock_qty: "0",
      cost_price: "",
      barcode: "",
      ncm: "",
      cest: "",
      cfop: "",
      csosn: "",
      origin: "0",
      cst_pis: "",
      aliq_pis: "",
      cst_cofins: "",
      aliq_cofins: "",
      cst_ibs_cbs: "",
      c_class_trib: "",
    });
    setShowStockFiscalSection(false);
    setSelectedGroupIds([]);
    setEditingProduct(null);
  };

  const openEditModal = (product) => {
    setProductForm({
      name: product.name,
      description: product.description || "",
      price: product.price !== undefined && product.price !== null ? formatToBRL(product.price) : "",
      category: product.category || "",
      sector_id: product.sector_id || null,
      image_url: product.image_url || "",
      available: product.available !== false,
      pizza_prices: parsePizzaPrices(product.pizza_prices),
      track_stock: Boolean(product.track_stock),
      unit: product.unit || "UN",
      stock_qty: product.stock_qty !== undefined && product.stock_qty !== null ? String(product.stock_qty) : "0",
      min_stock_qty: product.min_stock_qty !== undefined && product.min_stock_qty !== null ? String(product.min_stock_qty) : "0",
      cost_price: Number(product.cost_price) > 0 ? formatToBRL(product.cost_price) : "",
      barcode: product.barcode || "",
      ncm: product.ncm || "",
      cest: product.cest || "",
      cfop: product.cfop || "",
      csosn: product.csosn || "",
      origin: product.origin || "0",
      cst_pis: product.cst_pis || "",
      aliq_pis: Number(product.aliq_pis) > 0 ? String(product.aliq_pis) : "",
      cst_cofins: product.cst_cofins || "",
      aliq_cofins: Number(product.aliq_cofins) > 0 ? String(product.aliq_cofins) : "",
      cst_ibs_cbs: product.cst_ibs_cbs || "",
      c_class_trib: product.c_class_trib || "",
    });
    setShowStockFiscalSection(Boolean(product.track_stock || product.ncm || product.barcode || product.cst_pis || product.cst_cofins));
    const linked = productComplementGroups.filter(pcg => pcg.product_id === product.id).map(pcg => pcg.group_id);
    setSelectedGroupIds(linked);
    setEditingProduct(product);
    setShowModal(true);
  };

  const visibleCount = products.filter(p => p.available !== false).length;
  const hiddenCount = products.filter(p => p.available === false).length;

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (product.description && product.description.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCategory = filterCategory === "all" || product.category === filterCategory;
    const matchesStatus = 
      filterStatus === "all" ? true :
      filterStatus === "visible" ? (product.available !== false) :
      filterStatus === "hidden" ? (product.available === false) : true;

    return matchesSearch && matchesCategory && matchesStatus;
  });
  
  const getCategoryNameById = (categoryId) => {
    return categories.find(c => c.id === categoryId)?.name || 'Sem Categoria';
  };

  const getCategorySizesById = (categoryId) => {
    const cat = categories.find(c => c.id === categoryId || c.name === categoryId);
    return Array.isArray(cat?.pizza_sizes) ? cat.pizza_sizes : [];
  };

  return (
    <div className="p-4 sm:p-8 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Superior */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Produtos & Cardápio
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              Gerencie os itens do cardápio, valores, complementos e oculte produtos indisponíveis
            </p>
          </div>
          <Button 
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="bg-[#047857] hover:bg-[#065f46] text-white font-bold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Novo Produto
          </Button>
        </div>

        {/* Métricas Compactas / Atalhos de Filtro de Visibilidade */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setFilterStatus("all")}
            className={`px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
              filterStatus === "all" 
                ? "bg-white border-[#047857] ring-2 ring-[#047857]/15 shadow-xs" 
                : "bg-white border-gray-200 hover:border-gray-300"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Package className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="text-xs font-semibold text-gray-600 truncate">Total</span>
            </div>
            <span className="text-base sm:text-lg font-black font-mono tabular-nums text-gray-900">
              {products.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus("visible")}
            className={`px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
              filterStatus === "visible" 
                ? "bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-500/15 shadow-xs" 
                : "bg-white border-gray-200 hover:border-emerald-200"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Eye className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-xs font-semibold text-emerald-700 truncate">Visíveis</span>
            </div>
            <span className="text-base sm:text-lg font-black font-mono tabular-nums text-emerald-700">
              {visibleCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFilterStatus("hidden")}
            className={`px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
              filterStatus === "hidden" 
                ? "bg-amber-50/70 border-amber-500 ring-2 ring-amber-500/15 shadow-xs" 
                : "bg-white border-gray-200 hover:border-amber-200"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <EyeOff className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-xs font-semibold text-amber-700 truncate">Ocultos</span>
            </div>
            <span className="text-base sm:text-lg font-black font-mono tabular-nums text-amber-700">
              {hiddenCount}
            </span>
          </button>
        </div>

        {/* Barra de Filtros e Busca */}
        <div className="flex flex-col md:flex-row gap-3 bg-white p-3.5 rounded-xl border border-gray-200 shadow-xs">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Buscar por nome ou ingrediente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 bg-gray-50/60 border-gray-200 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2 sm:gap-3">
            {/* Filtro por Categoria */}
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-full sm:w-48 bg-gray-50/60 border-gray-200">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {categories.map(category => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Filtro por Flag de Visibilidade / Ocultos */}
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-full sm:w-48 bg-gray-50/60 border-gray-200">
                <SelectValue placeholder="Visibilidade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os status</SelectItem>
                <SelectItem value="visible">Apenas Visíveis ({visibleCount})</SelectItem>
                <SelectItem value="hidden">Apenas Ocultos ({hiddenCount})</SelectItem>
              </SelectContent>
            </Select>

            {/* Alternador de Visualização (Lista / Cards) */}
            <div
              className="inline-flex items-center bg-gray-100 p-1 rounded-lg border border-gray-200 shrink-0"
              role="group"
              aria-label="Modo de visualização"
            >
              <button
                type="button"
                onClick={() => handleViewModeChange("list")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "list"
                    ? "bg-white text-stone-900 shadow-2xs"
                    : "text-stone-500 hover:text-stone-800"
                }`}
                title="Visualizar em lista"
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lista</span>
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("cards")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "cards"
                    ? "bg-white text-stone-900 shadow-2xs"
                    : "text-stone-500 hover:text-stone-800"
                }`}
                title="Visualizar em cards"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cards</span>
              </button>
            </div>
          </div>
        </div>

        {/* Lista ou Grid de Produtos */}
        {filteredProducts.length > 0 && (
          viewMode === "list" ? (
            <ProductListTable
              products={filteredProducts}
              getCategoryNameById={getCategoryNameById}
              getCategorySizesById={getCategorySizesById}
              updatingVisibilityId={updatingVisibilityId}
              onToggleVisibility={handleToggleVisibility}
              onEdit={openEditModal}
              onDelete={handleDelete}
            />
          ) : (
            <ProductCardGrid
              products={filteredProducts}
              getCategoryNameById={getCategoryNameById}
              getCategorySizesById={getCategorySizesById}
              updatingVisibilityId={updatingVisibilityId}
              onToggleVisibility={handleToggleVisibility}
              onEdit={openEditModal}
              onDelete={handleDelete}
            />
          )
        )}

        {/* Estado Vazio */}
        {filteredProducts.length === 0 && !isLoading && (
          <div className="text-center py-16 bg-white rounded-2xl border border-gray-200">
            <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center mx-auto mb-3">
              <Package className="w-7 h-7 text-stone-400" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-1">
              Nenhum produto encontrado
            </h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto mb-4">
              {searchTerm || filterCategory !== "all" || filterStatus !== "all"
                ? "Nenhum item corresponde aos filtros selecionados. Tente ajustar a busca ou o status de visibilidade." 
                : "Seu cardápio ainda não tem nenhum produto cadastrado."}
            </p>
            {(searchTerm || filterCategory !== "all" || filterStatus !== "all") && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearchTerm("");
                  setFilterCategory("all");
                  setFilterStatus("all");
                }}
                className="text-xs"
              >
                Limpar Filtros
              </Button>
            )}
          </div>
        )}

        {/* Modal de Criação / Edição de Produto */}
        <Dialog open={showModal} onOpenChange={(open) => {
          if (!open) {
            resetForm();
          }
          setShowModal(open);
        }}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] p-0 flex flex-col overflow-hidden bg-[#F7F9F8] border-stone-200">
            <DialogHeader className="px-6 py-4 bg-white border-b border-stone-200 text-left shrink-0">
              <DialogTitle className="text-lg font-bold text-stone-900">
                {editingProduct ? "Editar Produto" : "Novo Produto"}
              </DialogTitle>
              <p className="text-xs text-stone-500 mt-0.5">
                Configure informações, preços, foto e visibilidade no cardápio
              </p>
            </DialogHeader>

            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                {/* Bloco 1: Dados Principais */}
                <div className="bg-white border border-stone-200/90 rounded-xl p-4 space-y-3.5 shadow-2xs">
                  <div>
                    <Label htmlFor="name" className="text-xs font-semibold text-stone-700">
                      Nome do produto *
                    </Label>
                    <Input
                      id="name"
                      value={productForm.name}
                      onChange={(e) => setProductForm({...productForm, name: e.target.value})}
                      placeholder="Ex: Heineken 600ml, X-Salada, Coca-Cola 2L..."
                      className="mt-1 bg-stone-50/50 border-stone-200 focus:bg-white"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="description" className="text-xs font-semibold text-stone-700">
                      Descrição
                    </Label>
                    <Textarea
                      id="description"
                      value={productForm.description}
                      onChange={(e) => setProductForm({...productForm, description: e.target.value})}
                      placeholder="Descreva detalhes, ingredientes ou características do produto..."
                      rows={2}
                      className="mt-1 bg-stone-50/50 border-stone-200 focus:bg-white resize-none"
                    />
                  </div>

                  {/* Preço e Categoria */}
                  {(() => {
                    const selectedCatObj = findMatchingCategory({ category: productForm.category, category_id: productForm.category }, categories);
                    const usesMatrix = hasCategorySizeMatrix(selectedCatObj);

                    const formatCategoryOptionLabel = (cat) => {
                      if (isPizzaCategory(cat)) return `${cat.name} (Pizza)`;
                      if (isVariationGridCategory(cat)) return `${cat.name} (Vários Tamanhos)`;
                      return cat.name;
                    };

                    const handleCategoryChange = (value) => {
                      const cat = findMatchingCategory({ category: value, category_id: value }, categories);
                      const catUsesMatrix = hasCategorySizeMatrix(cat);
                      const hasExisting = productForm.pizza_prices && Object.keys(productForm.pizza_prices).length > 0;
                      if (catUsesMatrix && !editingProduct && !hasExisting) {
                        const defaults = buildDefaultPizzaPrices(cat.pizza_sizes || []);
                        setProductForm({
                          ...productForm,
                          category: value,
                          pizza_prices: defaults,
                        });
                      } else {
                        setProductForm({ ...productForm, category: value });
                      }
                    };

                    if (usesMatrix) {
                      return (
                        <div>
                          <Label htmlFor="category" className="text-xs font-semibold text-stone-700">
                            Categoria *
                          </Label>
                          <Select
                            value={productForm.category}
                            onValueChange={handleCategoryChange}
                          >
                            <SelectTrigger id="category" className="w-full mt-1 bg-stone-50/50 border-stone-200">
                              <SelectValue placeholder="Selecione" />
                            </SelectTrigger>
                            <SelectContent>
                              {categories.map(cat => (
                                <SelectItem key={cat.id} value={cat.id}>
                                  {formatCategoryOptionLabel(cat)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      );
                    }

                    const hasPriceDefiningGroupSelected = selectedGroupIds.some((gid) => {
                      const grp = complementGroups.find((g) => g.id === gid);
                      if (!grp?.is_size_selector) return false;
                      const itemsForGrp = complementItems.filter((i) => i.group_id === gid);
                      return itemsForGrp.some((i) => Number(i.price) > 0);
                    });

                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <Label htmlFor="category" className="text-xs font-semibold text-stone-700">
                            Categoria *
                          </Label>
                          <Select
                            value={productForm.category}
                            onValueChange={handleCategoryChange}
                          >
                            <SelectTrigger id="category" className="mt-1 bg-stone-50/50 border-stone-200">
                              <SelectValue placeholder="Selecione" />
                            </SelectTrigger>
                            <SelectContent>
                              {categories.map(cat => (
                                <SelectItem key={cat.id} value={cat.id}>
                                  {formatCategoryOptionLabel(cat)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <Label htmlFor="price" className="text-xs font-semibold text-stone-700">
                            Preço (R$) {hasPriceDefiningGroupSelected ? (
                              <span className="text-stone-500 font-normal text-[11px]">(Opcional · Definido nas opções)</span>
                            ) : (
                              <span className="text-red-500">*</span>
                            )}
                          </Label>
                          <CurrencyInput
                            id="price"
                            value={productForm.price}
                            onChange={(e) => setProductForm({...productForm, price: e.target.value})}
                            placeholder={hasPriceDefiningGroupSelected ? "R$ 0,00" : "R$ 32,90"}
                            className={`mt-1 border-stone-200 font-mono ${
                              hasPriceDefiningGroupSelected ? "bg-stone-50/70 border-stone-200 focus:bg-white" : "bg-stone-50/50 focus:bg-white"
                            }`}
                            required={!hasPriceDefiningGroupSelected}
                          />
                          {hasPriceDefiningGroupSelected && (
                            <span className="text-[10px] text-stone-500 mt-1 block">
                              ✓ Preço dispensado: o valor de venda será definido pela opção que o cliente escolher.
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Setor de Produção */}
                  {productionSectors.length > 0 && (() => {
                    const selectedCatObj = findMatchingCategory({ category: productForm.category, category_id: productForm.category }, categories);
                    const inheritedSector = selectedCatObj?.sector_id
                      ? productionSectors.find(s => String(s.id) === String(selectedCatObj.sector_id))
                      : null;
                    return (
                      <div>
                        <Label htmlFor="product-sector" className="text-xs font-semibold text-stone-700">
                          Setor de Preparo / Impressão (Opcional)
                        </Label>
                        <Select
                          value={productForm.sector_id || "__inherit__"}
                          onValueChange={(value) =>
                            setProductForm({ ...productForm, sector_id: value === "__inherit__" ? null : value })
                          }
                        >
                          <SelectTrigger id="product-sector" className="mt-1 bg-stone-50/50 border-stone-200">
                            <SelectValue placeholder="Herdar da categoria" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__inherit__">
                              {inheritedSector
                                ? `Herdar da categoria (${inheritedSector.name})`
                                : "Herdar da categoria (sem setor específico)"}
                            </SelectItem>
                            {productionSectors.map((sec) => (
                              <SelectItem key={sec.id} value={String(sec.id)}>
                                {sec.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })()}
                </div>

                {/* Bloco 2: Grade de Preços por Tamanho / Embalagem da Categoria */}
                {(() => {
                  const selectedCatObj = findMatchingCategory({ category: productForm.category, category_id: productForm.category }, categories);
                  if (!hasCategorySizeMatrix(selectedCatObj)) return null;

                  const isPizza = isPizzaCategory(selectedCatObj);
                  const sizes = getCategoryMatrixSizes(selectedCatObj);

                  const customNamesMap =
                    productForm.pizza_prices &&
                    typeof productForm.pizza_prices.__custom_names__ === "object" &&
                    productForm.pizza_prices.__custom_names__
                      ? productForm.pizza_prices.__custom_names__
                      : {};

                  const customSizes = Object.entries(customNamesMap).map(([cId, cName]) => ({
                    id: cId,
                    name: cName,
                    isCustom: true,
                  }));

                  const allProductSizes = [...sizes, ...customSizes];

                  const defaultPricesMap = buildDefaultPizzaPrices(sizes);
                  const hasCategoryDefaults = Object.keys(defaultPricesMap).length > 0;

                  const activeSizesCount = allProductSizes.filter((s) => {
                    const rawVal = productForm.pizza_prices?.[s.id];
                    if (rawVal === undefined || rawVal === null || rawVal === "") return false;
                    const parsed = typeof rawVal === "number" ? rawVal : parseBRLToNumber(String(rawVal));
                    return Number.isFinite(parsed) && parsed > 0;
                  }).length;

                  return (
                    <div className="bg-white border border-stone-200 rounded-xl p-4 space-y-3.5 shadow-2xs">
                      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-stone-100 flex-wrap">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-bold text-stone-900">
                              {isPizza ? "Preços por Tamanho da Pizza" : `Tamanhos & Preços — ${selectedCatObj?.name || "Categoria"}`}
                            </p>
                            <span className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full">
                              {activeSizesCount} de {allProductSizes.length} tamanhos com preço
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            {isPizza
                              ? "Defina o valor deste sabor para cada tamanho disponível."
                              : "Digite o preço nos tamanhos disponíveis. Opções deixadas em branco (---) não aparecerão para o cliente."}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleAddCustomProductSize}
                            className="h-7 px-2.5 text-[11px] font-semibold bg-emerald-50/50 border-emerald-600/30 text-[#047857] hover:bg-emerald-100/60 shrink-0 cursor-pointer shadow-2xs"
                            title="Criar uma medida de tamanho exclusiva apenas para este produto"
                          >
                            <Plus className="w-3.5 h-3.5 mr-1 stroke-[2.5]" />
                            + Medida deste Produto
                          </Button>

                          {hasCategoryDefaults && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setProductForm((prev) => ({
                                  ...prev,
                                  pizza_prices: {
                                    ...(prev.pizza_prices || {}),
                                    ...defaultPricesMap,
                                  },
                                }))
                              }
                              className="h-7 px-2.5 text-[11px] bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100 shrink-0 cursor-pointer"
                            >
                              Usar padrão
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {allProductSizes.map((size) => {
                          const rawVal = productForm.pizza_prices?.[size.id];
                          const numVal =
                            rawVal !== undefined && rawVal !== null && rawVal !== ""
                              ? typeof rawVal === "number"
                                ? rawVal
                                : parseBRLToNumber(String(rawVal))
                              : 0;
                          const isFilled = Number.isFinite(numVal) && numVal > 0;

                          return (
                            <div
                              key={size.id}
                              className={`p-2.5 rounded-xl border transition-all ${
                                isFilled
                                  ? "bg-emerald-50/40 border-emerald-300 ring-1 ring-emerald-300/30"
                                  : size.isCustom
                                  ? "bg-stone-50/80 border-dashed border-stone-300"
                                  : "bg-stone-50/60 border-stone-200"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 mb-1">
                                {size.isCustom ? (
                                  <div className="flex-1 min-w-0 mr-1">
                                    <Input
                                      value={size.name || ""}
                                      onChange={(e) =>
                                        handleUpdateCustomProductSizeName(size.id, e.target.value)
                                      }
                                      placeholder="Ex: 200ml, Caixinha..."
                                      className="h-6 text-[11px] font-bold text-stone-900 bg-white border-stone-200 focus:border-[#047857] px-1.5 py-0"
                                    />
                                  </div>
                                ) : (
                                  <Label className="text-[11px] font-bold text-stone-800 truncate">
                                    {size.name}
                                  </Label>
                                )}

                                <div className="flex items-center gap-1 shrink-0">
                                  <span
                                    className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded ${
                                      isFilled
                                        ? "bg-emerald-100 text-emerald-800"
                                        : "bg-stone-200/70 text-stone-500"
                                    }`}
                                  >
                                    {isFilled ? "Ativo" : "---"}
                                  </span>

                                  {size.isCustom && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveCustomProductSize(size.id)}
                                      className="text-stone-400 hover:text-rose-600 p-0.5 cursor-pointer rounded"
                                      title="Remover esta medida exclusiva"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              <CurrencyInput
                                value={
                                  rawVal !== undefined
                                    ? typeof rawVal === "number"
                                      ? rawVal > 0
                                        ? formatToBRL(rawVal)
                                        : ""
                                      : rawVal
                                    : ""
                                }
                                onChange={(e) => {
                                  setProductForm((prev) => ({
                                    ...prev,
                                    pizza_prices: {
                                      ...(prev.pizza_prices || {}),
                                      [size.id]: e.target.value,
                                    },
                                  }));
                                }}
                                placeholder="--- (Não vende)"
                                className="h-8 text-xs bg-white border-stone-200 focus:border-[#047857] font-mono"
                              />

                              {size.isCustom && (
                                <span className="text-[9px] font-semibold text-emerald-800/80 mt-1 block">
                                  ★ Exclusivo deste produto
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Bloco 3: Imagem & Visibilidade */}
                <div className="bg-white border border-stone-200/90 rounded-xl p-4 space-y-3.5 shadow-2xs">
                  <div>
                    <Label htmlFor="image" className="text-xs font-semibold text-stone-700">
                      Imagem do produto
                    </Label>
                    <Input
                      id="image"
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="mt-1 cursor-pointer bg-stone-50/50 border-stone-200 text-xs"
                    />
                    {productForm.image_url && (
                      <div className="mt-2.5 flex items-center justify-between p-2.5 bg-stone-50 rounded-xl border border-stone-200">
                        <div className="flex items-center gap-3">
                          <div className="relative group w-14 h-14 rounded-lg overflow-hidden border border-stone-200 bg-white flex-shrink-0 shadow-2xs">
                            <img
                              src={productForm.image_url}
                              alt="Preview"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Imagem carregada
                            </span>
                            <p className="text-[11px] text-stone-500 mt-0.5">Pronta para exibição no cardápio</p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setProductForm(prev => ({ ...prev, image_url: "" }));
                            const fileInput = document.getElementById("image");
                            if (fileInput) fileInput.value = "";
                            toast.info("Foto removida.");
                          }}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:text-white hover:bg-rose-600 border border-rose-200 hover:border-rose-600 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Remover
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Flag de Visibilidade */}
                  <div className={`p-3 rounded-xl border transition-all ${
                    productForm.available 
                      ? "bg-emerald-50/60 border-emerald-200" 
                      : "bg-amber-50/80 border-amber-200"
                  }`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          {productForm.available ? (
                            <Eye className="w-4 h-4 text-emerald-700" />
                          ) : (
                            <EyeOff className="w-4 h-4 text-amber-700" />
                          )}
                          <Label htmlFor="form-available" className="font-semibold text-xs text-stone-900 cursor-pointer">
                            {productForm.available ? "Produto visível no cardápio" : "Produto oculto (indisponível)"}
                          </Label>
                        </div>
                        <p className="text-[11px] text-stone-600">
                          {productForm.available 
                            ? "Aparece normalmente para os clientes comprarem."
                            : "Oculto no cardápio online até ser reativado."}
                        </p>
                      </div>

                      <Switch
                        id="form-available"
                        checked={productForm.available}
                        onCheckedChange={(checked) => setProductForm({...productForm, available: checked})}
                        className="data-[state=checked]:bg-emerald-600"
                      />
                    </div>
                  </div>
                </div>

                {/* Bloco 4: Grupos de Complementos */}
                <div className="bg-white border border-stone-200/90 rounded-xl p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h4 className="font-bold text-xs text-stone-900 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#047857]" /> Adicionais & Complementos
                      </h4>
                      <p className="text-[11px] text-stone-500">Selecione os grupos vinculados a este produto</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setShowQuickComplementModal(true)}
                        className="h-7 px-2.5 text-xs font-semibold border-emerald-600/30 text-[#047857] bg-emerald-50/50 hover:bg-emerald-100/60 cursor-pointer shadow-2xs"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1 stroke-[2.5]" />
                        Criar Complemento
                      </Button>

                      <Link 
                        to={createPageUrl("Complements")} 
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-stone-500 hover:text-[#047857] hover:underline font-medium flex items-center gap-1"
                        title="Abrir gerenciador completo em nova aba"
                      >
                        Gerenciar <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>

                  {complementGroups.length === 0 ? (
                    <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-600 flex items-center justify-between gap-2 flex-wrap">
                      <span>Nenhum grupo cadastrado ainda.</span>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setShowQuickComplementModal(true)}
                        className="h-7 px-3 text-xs bg-[#047857] hover:bg-[#065f46] text-white font-bold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Criar Grupo Agora
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                      {complementGroups.map(grp => {
                        const isSelected = selectedGroupIds.includes(grp.id);
                        const grpItems = complementItems.filter(i => i.group_id === grp.id);
                        const itemsPreview = grpItems.map(i => i.name).join(", ");

                        return (
                          <label 
                            key={grp.id} 
                            className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                              isSelected ? 'bg-emerald-50/70 border-[#047857] shadow-2xs ring-1 ring-[#047857]/30' : 'bg-stone-50/60 border-stone-200 hover:border-stone-300'
                            }`}
                          >
                            <Checkbox 
                              checked={isSelected}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setSelectedGroupIds([...selectedGroupIds, grp.id]);
                                } else {
                                  setSelectedGroupIds(selectedGroupIds.filter(id => id !== grp.id));
                                }
                              }}
                              className="mt-1 data-[state=checked]:bg-[#047857] data-[state=checked]:border-[#047857]"
                            />
                            <div className="min-w-0 flex-1 text-xs space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-stone-900 block truncate">{grp.name}</span>
                                {grp.is_size_selector ? (
                                  <span className="text-[9px] font-extrabold uppercase bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded">
                                    🔘 Escolha Única
                                  </span>
                                ) : (
                                  <span className="text-[9px] font-extrabold uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">
                                    ➕ Múltipla Escolha
                                  </span>
                                )}
                              </div>

                              {grp.description && grp.description.trim() !== "" ? (
                                <p className="text-[11px] text-emerald-900 font-medium bg-emerald-100/70 px-2 py-0.5 rounded border border-emerald-300/60 line-clamp-2">
                                  <span className="font-bold text-emerald-950">Anotação:</span> {grp.description}
                                </p>
                              ) : (
                                <p className="text-[10px] text-stone-400 italic">
                                  (Sem anotação interna cadastrada)
                                </p>
                              )}

                              {itemsPreview ? (
                                <p className="text-[10px] text-stone-600 line-clamp-2">
                                  <span className="font-semibold text-stone-700">Opções ({grpItems.length}):</span> {itemsPreview}
                                </p>
                              ) : (
                                <p className="text-[10px] text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 inline-block font-medium">
                                  ⚠️ Nenhuma opção cadastrada
                                </p>
                              )}

                              <div className="text-stone-500 text-[10px] pt-0.5 border-t border-stone-200/60 flex items-center justify-between">
                                <span>{grp.is_size_selector ? 'Tamanho Principal' : grp.required || grp.min_quantity > 0 ? 'Obrigatório' : 'Opcional'} · Máx: {grp.max_quantity}</span>
                                {Number(grp.free_quantity) > 0 && (
                                  <span className="font-bold text-emerald-700">{grp.free_quantity} grátis</span>
                                )}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {editingProduct && allAdditionals.some(a => a.product_id === editingProduct.id) && (
                  <AdditionalsManager 
                    productId={editingProduct.id}
                    initialAdditionals={allAdditionals.filter(a => a.product_id === editingProduct.id)}
                  />
                )}

                {/* Bloco Opcional: Estoque & Dados Fiscais */}
                <div className="rounded-xl border border-stone-200 bg-stone-50/60 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowStockFiscalSection((prev) => !prev)}
                    className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-stone-100/70 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-emerald-700" />
                      <div>
                        <span className="text-xs font-bold text-stone-800 block">
                          Estoque &amp; Alíquotas Fiscais (Opcional)
                        </span>
                        <span className="text-[11px] text-stone-500">
                          Unidade, saldo, custo (CMV), EAN, NCM, CFOP, CSOSN, PIS e COFINS
                        </span>
                      </div>
                    </div>
                    {showStockFiscalSection ? (
                      <ChevronUp className="w-4 h-4 text-stone-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-stone-500 shrink-0" />
                    )}
                  </button>

                  {showStockFiscalSection && (
                    <div className="p-4 border-t border-stone-200 bg-white space-y-5">
                      <div className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-2.5">
                        <div>
                          <span className="text-xs font-bold text-stone-800 block">
                            Controlar Estoque deste Produto
                          </span>
                          <span className="text-[11px] text-stone-500">
                            Ative para controlar saldo, estoque mínimo e custo (CMV)
                          </span>
                        </div>
                        <Switch
                          checked={Boolean(productForm.track_stock)}
                          onCheckedChange={(checked) =>
                            setProductForm({ ...productForm, track_stock: Boolean(checked) })
                          }
                        />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <Label className="text-[11px] font-semibold text-stone-700">Unidade</Label>
                          <Select
                            value={productForm.unit || "UN"}
                            onValueChange={(value) => setProductForm({ ...productForm, unit: value })}
                          >
                            <SelectTrigger className="mt-1 h-9 text-xs bg-stone-50/50 border-stone-200">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="UN">UN (Unidade)</SelectItem>
                              <SelectItem value="KG">KG (Quilo)</SelectItem>
                              <SelectItem value="LT">LT (Litro / Lata)</SelectItem>
                              <SelectItem value="PCT">PCT (Pacote)</SelectItem>
                              <SelectItem value="CX">CX (Caixa)</SelectItem>
                              <SelectItem value="FD">FD (Fardo)</SelectItem>
                              <SelectItem value="GF">GF (Garrafa)</SelectItem>
                              <SelectItem value="DZ">DZ (Dúzia)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-[11px] font-semibold text-stone-700">Estoque Atual</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={productForm.stock_qty}
                            onChange={(e) => setProductForm({ ...productForm, stock_qty: e.target.value })}
                            className="mt-1 h-9 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] font-semibold text-stone-700">Estoque Mínimo</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={productForm.min_stock_qty}
                            onChange={(e) => setProductForm({ ...productForm, min_stock_qty: e.target.value })}
                            className="mt-1 h-9 text-xs"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] font-semibold text-stone-700">Preço de Custo (R$)</Label>
                          <CurrencyInput
                            value={productForm.cost_price}
                            onChange={(val) => setProductForm({ ...productForm, cost_price: val })}
                            placeholder="0,00"
                            className="mt-1 h-9 text-xs"
                          />
                        </div>
                      </div>

                      {/* Bloco Fiscal & Alíquotas */}
                      <div className="pt-3 border-t border-stone-200 space-y-4">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600 block">
                            Tributação &amp; Alíquotas (Padrão Atual — Contabilidade / NFC-e)
                          </span>
                          <span className="text-[11px] text-stone-400">
                            Preencha conforme orientação da contabilidade ou importe via XML de compra
                          </span>
                        </div>

                        {/* Subgrupo 1: Identificação Fiscal */}
                        <div className="rounded-lg border border-stone-200/80 bg-stone-50/40 p-3 space-y-2.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">
                            1. Identificação do Produto
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div className="sm:col-span-2">
                              <Label className="text-[11px] font-semibold text-stone-700">Código de Barras / EAN</Label>
                              <Input
                                value={productForm.barcode}
                                onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })}
                                placeholder="Ex: 7894900011517"
                                className="mt-1 h-9 text-xs bg-white"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-semibold text-stone-700">NCM (8 dígitos)</Label>
                              <Input
                                value={productForm.ncm}
                                maxLength={8}
                                onChange={(e) =>
                                  setProductForm({ ...productForm, ncm: e.target.value.replace(/\D/g, "") })
                                }
                                placeholder="Ex: 22030000"
                                className="mt-1 h-9 text-xs bg-white font-mono"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-semibold text-stone-700">CEST (se ST)</Label>
                              <Input
                                value={productForm.cest}
                                maxLength={7}
                                onChange={(e) =>
                                  setProductForm({ ...productForm, cest: e.target.value.replace(/\D/g, "") })
                                }
                                placeholder="Ex: 0302100"
                                className="mt-1 h-9 text-xs bg-white font-mono"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Subgrupo 2: ICMS / Simples Nacional */}
                        <div className="rounded-lg border border-stone-200/80 bg-stone-50/40 p-3 space-y-2.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">
                            2. ICMS / Simples Nacional
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <Label className="text-[11px] font-semibold text-stone-700">Origem</Label>
                              <Select
                                value={String(productForm.origin ?? "0")}
                                onValueChange={(value) => setProductForm({ ...productForm, origin: value })}
                              >
                                <SelectTrigger className="mt-1 h-9 text-xs bg-white border-stone-200">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="0">0 - Nacional (exceto 3, 4, 5 e 8)</SelectItem>
                                  <SelectItem value="1">1 - Estrangeira (Importação Direta)</SelectItem>
                                  <SelectItem value="2">2 - Estrangeira (Adq. Mercado Interno)</SelectItem>
                                  <SelectItem value="3">3 - Nacional (Conteúdo Import. &gt; 40% e ≤ 70%)</SelectItem>
                                  <SelectItem value="4">4 - Nacional (Processos Produtivos Básicos)</SelectItem>
                                  <SelectItem value="5">5 - Nacional (Conteúdo Import. ≤ 40%)</SelectItem>
                                  <SelectItem value="6">6 - Estrangeira (Imp. Direta sem similar nacional)</SelectItem>
                                  <SelectItem value="7">7 - Estrangeira (Merc. Interno sem similar nacional)</SelectItem>
                                  <SelectItem value="8">8 - Nacional (Conteúdo Import. &gt; 70%)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label className="text-[11px] font-semibold text-stone-700">CFOP Padrão</Label>
                              <Input
                                list="pm-cfop-presets"
                                value={productForm.cfop}
                                onChange={(e) => setProductForm({ ...productForm, cfop: e.target.value })}
                                placeholder="5101, 5102 ou 5405"
                                className="mt-1 h-9 text-xs bg-white font-mono"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-semibold text-stone-700">CSOSN / CST ICMS</Label>
                              <Input
                                list="pm-csosn-presets"
                                value={productForm.csosn}
                                onChange={(e) => setProductForm({ ...productForm, csosn: e.target.value })}
                                placeholder="102 ou 500"
                                className="mt-1 h-9 text-xs bg-white font-mono"
                              />
                              <datalist id="pm-csosn-presets">
                                <option value="101">101 - Tributada Simples Nacional com permissão de crédito</option>
                                <option value="102">102 - Tributada Simples Nacional sem permissão de crédito</option>
                                <option value="103">103 - Isenção do ICMS no Simples Nacional (faixa receita)</option>
                                <option value="201">201 - Tributada SN com permissão de crédito e cobrança por ST</option>
                                <option value="202">202 - Tributada SN sem permissão de crédito e cobrança por ST</option>
                                <option value="203">203 - Isenção do ICMS no SN (faixa) com cobrança por ST</option>
                                <option value="300">300 - Imune (Simples Nacional)</option>
                                <option value="400">400 - Não tributada pelo Simples Nacional</option>
                                <option value="500">500 - ICMS cobrado anteriormente por ST ou antecipação</option>
                                <option value="900">900 - Outros (Simples Nacional)</option>
                                <option value="00">00 - Tributada integralmente (Regime Normal)</option>
                                <option value="10">10 - Tributada e com cobrança do ICMS por ST (Normal)</option>
                                <option value="20">20 - Com redução de base de cálculo (Normal)</option>
                                <option value="30">30 - Isenta ou não tributada e com cobrança por ST (Normal)</option>
                                <option value="40">40 - Isenta (Normal)</option>
                                <option value="41">41 - Não tributada (Normal)</option>
                                <option value="50">50 - Suspensão (Normal)</option>
                                <option value="51">51 - Diferimento (Normal)</option>
                                <option value="60">60 - ICMS cobrado anteriormente por ST (Normal)</option>
                                <option value="70">70 - Com redução de base de cálculo e cobrança por ST (Normal)</option>
                                <option value="90">90 - Outras (Regime Normal)</option>
                              </datalist>
                            </div>
                          </div>
                        </div>

                        {/* Subgrupo 3: PIS & COFINS */}
                        <div className="rounded-lg border border-stone-200/80 bg-stone-50/40 p-3 space-y-2.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block">
                            3. PIS &amp; COFINS
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div>
                              <Label className="text-[11px] font-semibold text-stone-700">CST PIS</Label>
                              <Input
                                list="pm-pis-cofins-presets"
                                value={productForm.cst_pis}
                                onChange={(e) => setProductForm({ ...productForm, cst_pis: e.target.value })}
                                placeholder="49, 04 ou 01"
                                className="mt-1 h-9 text-xs bg-white font-mono"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-semibold text-stone-700">Alíq. PIS (%)</Label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={productForm.aliq_pis}
                                onChange={(e) => setProductForm({ ...productForm, aliq_pis: e.target.value })}
                                placeholder="0,00 ou 0,65"
                                className="mt-1 h-9 text-xs bg-white font-mono"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-semibold text-stone-700">CST COFINS</Label>
                              <Input
                                list="pm-pis-cofins-presets"
                                value={productForm.cst_cofins}
                                onChange={(e) => setProductForm({ ...productForm, cst_cofins: e.target.value })}
                                placeholder="49, 04 ou 01"
                                className="mt-1 h-9 text-xs bg-white font-mono"
                              />
                            </div>
                            <div>
                              <Label className="text-[11px] font-semibold text-stone-700">Alíq. COFINS (%)</Label>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={productForm.aliq_cofins}
                                onChange={(e) => setProductForm({ ...productForm, aliq_cofins: e.target.value })}
                                placeholder="0,00 ou 3,00"
                                className="mt-1 h-9 text-xs bg-white font-mono"
                              />
                            </div>
                          </div>
                          <datalist id="pm-pis-cofins-presets">
                            <option value="01">01 - Operação Tributável com Alíquota Básica</option>
                            <option value="02">02 - Operação Tributável com Alíquota Diferenciada</option>
                            <option value="03">03 - Operação Tributável com Alíquota por Unidade de Medida</option>
                            <option value="04">04 - Operação Tributável Monofásica (Revenda a Alíquota Zero)</option>
                            <option value="05">05 - Operação Tributável por Substituição Tributária</option>
                            <option value="06">06 - Operação Tributável a Alíquota Zero</option>
                            <option value="07">07 - Operação Isenta da Contribuição</option>
                            <option value="08">08 - Operação sem Incidência da Contribuição</option>
                            <option value="09">09 - Operação com Suspensão da Contribuição</option>
                            <option value="49">49 - Outras Operações de Saída (Simples Nacional)</option>
                            <option value="99">99 - Outras Operações</option>
                          </datalist>
                        </div>

                        <datalist id="pm-cfop-presets">
                          <option value="5101">5101 - Venda de produção do estabelecimento</option>
                          <option value="5102">5102 - Venda de mercadoria adquirida ou recebida de terceiros</option>
                          <option value="5103">5103 - Venda de produção do estab., efetuada fora do estab.</option>
                          <option value="5104">5104 - Venda de mercadoria adq. de terceiros, efetuada fora do estab.</option>
                          <option value="5401">5401 - Venda de produção com ST (substituto)</option>
                          <option value="5403">5403 - Venda de mercadoria com ST (substituto)</option>
                          <option value="5405">5405 - Venda de mercadoria com ST (substituído)</option>
                          <option value="5656">5656 - Venda de combustível/lubrificante a consumidor final</option>
                          <option value="5910">5910 - Remessa em bonificação, doação ou brinde</option>
                          <option value="5929">5929 - Lançamento efetuado em decorrência de emissão de cupom/NFC-e</option>
                          <option value="5949">5949 - Outra saída de mercadoria ou prestação de serviço não especificada</option>
                        </datalist>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Rodapé Fixo */}
              <div className="px-6 py-3.5 bg-white border-t border-stone-200 flex items-center justify-end gap-2.5 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {setShowModal(false); resetForm();}}
                  className="h-9 px-4 text-xs border-stone-300 text-stone-700 cursor-pointer"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-9 px-5 text-xs bg-[#047857] hover:bg-[#065f46] text-white font-bold cursor-pointer"
                >
                  {isSubmitting ? "Salvando..." : "Salvar Produto"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        <QuickComplementModal
          open={showQuickComplementModal}
          onOpenChange={setShowQuickComplementModal}
          onSuccess={handleQuickComplementSuccess}
          existingGroupsCount={complementGroups.length}
        />
      </div>
    </div>
  );
}