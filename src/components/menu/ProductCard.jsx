import React, { forwardRef, useState } from "react";
import { motion } from "framer-motion";
import { Plus, Package } from "lucide-react";
import {
  formatBRLValue,
  getMinPizzaPrice,
  getPizzaSizePriceList,
  hasMultipleDistinctVariationPrices,
  hasPizzaPrices,
} from "@/utils/pizzaPricing";

const ProductCard = forwardRef(function ProductCard(
  { product, categorySizes = [], onProductClick, _isStoreOpen = true, _isPopular = false, isVisualOnly = false, cashbackRate = 0 },
  ref
) {
  const [imageError, setImageError] = useState(false);
  const hasValidImage = Boolean(product?.image_url && !imageError);
  const hasSpecificPrices = hasPizzaPrices(product);
  const hasCatSizes = Array.isArray(categorySizes) && categorySizes.length > 0;
  const variationList = (hasSpecificPrices || hasCatSizes) ? getPizzaSizePriceList(product, categorySizes) : [];
  const variationNamesSummary = variationList.map((v) => v.shortName).join(" · ");
  const hasMultipleDistinct = (hasSpecificPrices || hasCatSizes) && hasMultipleDistinctVariationPrices(product, categorySizes);

  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.18, ease: [0.25, 1, 0.5, 1] }}
      className="group cursor-pointer w-full select-none"
      onClick={() => onProductClick(product)}
    >
      <div 
        className="relative flex items-center justify-between gap-3 p-3 bg-white hover:bg-gray-50 transition-colors duration-150 overflow-hidden w-full"
      >
        {/* Lado Esquerdo: Imagem Quadrada */}
        <div className="relative w-14 h-14 min-w-[56px] min-h-[56px] max-w-[56px] max-h-[56px] flex-shrink-0 rounded-[4px] overflow-hidden bg-gray-100 border border-gray-200 flex items-center justify-center">
          {hasValidImage ? (
            <img
              src={product.image_url}
              alt={product.name}
              onError={() => setImageError(true)}
              className="w-full h-full object-cover block"
              loading="lazy"
            />
          ) : (
            <Package className="w-5 h-5 text-gray-300 stroke-[1.5]" />
          )}
        </div>

        {/* Centro: Informações, Descrição e Preço */}
        <div className="flex-1 min-w-0 pr-1 flex flex-col justify-center">
          <h3 
            className="font-bold text-sm text-gray-900 group-hover:text-[#047857] transition-colors line-clamp-1 tracking-tight leading-snug"
          >
            {product.name}
          </h3>

          {product.description && 
           product.description.trim() !== "" && 
           !product.description.toLowerCase().trim().includes("cervejas") ? (
            <p className="text-[11px] text-gray-500 leading-snug line-clamp-1 mt-0.5 font-normal">
              {product.description}
            </p>
          ) : variationNamesSummary ? (
            <p className="text-[11px] text-gray-500 leading-snug line-clamp-1 mt-0.5 font-normal">
              {variationNamesSummary}
            </p>
          ) : null}

          <div className="mt-0.5 flex items-baseline gap-2 flex-wrap">
            <span 
              className="font-black text-sm text-[#047857] tabular-nums tracking-tight"
            >
              {variationList.length > 0 ? (
                <>
                  {hasMultipleDistinct && (
                    <span className="text-[11px] font-normal text-stone-500 mr-1">A partir de</span>
                  )}
                  {formatBRLValue(getMinPizzaPrice(product, categorySizes))}
                </>
              ) : product.min_size_price && Number(product.min_size_price) > 0 ? (
                <>
                  <span className="text-[11px] font-normal text-stone-500 mr-1">A partir de</span>
                  {formatBRLValue(product.min_size_price)}
                </>
              ) : (
                formatBRLValue(product.price)
              )}
            </span>

            {product.promotional_price && Number(product.promotional_price) > 0 && (
              <span className="text-[10px] text-stone-400 line-through">
                R$ {Number(product.promotional_price).toFixed(2).replace('.', ',')}
              </span>
            )}
          </div>

          {cashbackRate > 0 && !isVisualOnly && (() => {
            const cbVal = (Number(product.price || 0) * cashbackRate) / 100;
            return cbVal >= 0.05 ? (
              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200/80 px-1.5 py-0.2 rounded-md mt-1 w-fit">
                🎁 +R$ {cbVal.toFixed(2).replace('.', ',')} de volta
              </span>
            ) : null;
          })()}
        </div>

        {/* Lado Direito: Botão Quadrado Verde + Add */}
        {!isVisualOnly && (
          <div className="h-8 px-3 rounded-[4px] bg-[#047857] hover:bg-[#036348] text-white font-bold text-xs flex items-center gap-1 flex-shrink-0">
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </div>
        )}
      </div>
    </motion.div>
  );
});

ProductCard.displayName = "ProductCard";

export default ProductCard;