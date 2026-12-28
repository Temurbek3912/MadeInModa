import type { Product, Category, Locale } from '@/core/domain'
import {
  resolveProductTranslation,
  resolveImageAlt,
  getTotalStock,
  getAvailableSizes,
  getAvailableColors,
  DEFAULT_LOCALE,
} from '@/core/domain'
import type { ProductDTO, ProductSummaryDTO, ProductImageDTO, ProductVariantDTO } from '../ProductDTO'

function mapImage(img: Product['images'][number], locale: Locale): ProductImageDTO {
  return { id: img.id, url: img.url, alt: resolveImageAlt(img, locale), order: img.order, isPrimary: img.isPrimary, srcset: img.srcset ?? [] }
}

function mapVariant(v: Product['variants'][number], locale: Locale): ProductVariantDTO {
  const discountPercent = v.compareAtPrice
    ? Math.round((1 - v.price / v.compareAtPrice) * 100)
    : undefined
  return {
    id: v.id,
    size: v.size,
    colorName: v.colorName,
    colorHex: v.colorHex,
    sku: v.sku,
    price: v.price,
    compareAtPrice: v.compareAtPrice,
    discountPercent,
    stock: v.stock,
    availability: v.availability,
    images: v.images.map(img => mapImage(img, locale)),
    isActive: v.isActive,
  }
}

export function toProductDTO(product: Product, category: Category, locale: Locale): ProductDTO {
  const translation = resolveProductTranslation(product, locale, DEFAULT_LOCALE)
  const categoryTranslation = category.translations.find(t => t.locale === locale)?.fields
    ?? category.translations.find(t => t.locale === DEFAULT_LOCALE)?.fields
    ?? { name: '' }

  const activeVariants = product.variants.filter(v => v.isActive)
  const prices = activeVariants.map(v => v.price)
  const compareAtPrices = activeVariants.map(v => v.compareAtPrice).filter((p): p is number => !!p)
  const discountPercents = activeVariants
    .map(v => v.compareAtPrice ? Math.round((1 - v.price / v.compareAtPrice) * 100) : undefined)
    .filter((p): p is number => p !== undefined)

  return {
    id: product.id,
    slug: product.slug,
    name: translation.name,
    description: translation.description,
    composition: translation.composition,
    careInstructions: translation.careInstructions,
    brand: product.brand,
    categoryId: product.categoryId,
    categoryName: categoryTranslation.name,
    categorySlug: category.slug,
    basePrice: product.basePrice,
    status: product.status,
    isNew: product.isNew,
    isTrending: product.isTrending,
    isFeatured: product.isFeatured,
    season: product.season,
    images: product.images.map(img => mapImage(img, locale)),
    variants: product.variants.map(v => mapVariant(v, locale)),
    totalStock: getTotalStock(product),
    availableSizes: getAvailableSizes(product),
    availableColors: getAvailableColors(product),
    minPrice: prices.length > 0 ? Math.min(...prices) : product.basePrice,
    maxCompareAtPrice: compareAtPrices.length > 0 ? Math.max(...compareAtPrices) : undefined,
    maxDiscountPercent: discountPercents.length > 0 ? Math.max(...discountPercents) : undefined,
    createdAt: product.createdAt,
    locale,
  }
}

export function toProductSummaryDTO(product: Product, locale: Locale): ProductSummaryDTO {
  const translation = resolveProductTranslation(product, locale, DEFAULT_LOCALE)
  const activeVariants = product.variants.filter(v => v.isActive)
  const prices = activeVariants.map(v => v.price)
  const compareAtPrices = activeVariants.map(v => v.compareAtPrice).filter((p): p is number => !!p)
  const discountPercents = activeVariants
    .map(v => v.compareAtPrice ? Math.round((1 - v.price / v.compareAtPrice) * 100) : undefined)
    .filter((p): p is number => p !== undefined)

  const allImages = product.images.length > 0 ? product.images : activeVariants.flatMap(v => v.images)
  const sorted = [...allImages].sort((a, b) => a.order - b.order)

  return {
    id: product.id,
    slug: product.slug,
    name: translation.name,
    brand: product.brand,
    primaryImageUrl: sorted[0]?.url ?? '',
    secondaryImageUrl: sorted[1]?.url,
    minPrice: prices.length > 0 ? Math.min(...prices) : product.basePrice,
    maxCompareAtPrice: compareAtPrices.length > 0 ? Math.max(...compareAtPrices) : undefined,
    maxDiscountPercent: discountPercents.length > 0 ? Math.max(...discountPercents) : undefined,
    isNew: product.isNew,
    isTrending: product.isTrending,
    colorSwatches: [...new Set(activeVariants.map(v => v.colorHex))].slice(0, 5),
  }
}
