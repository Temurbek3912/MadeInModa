'use client'
import CatalogView from '@/components/catalog/CatalogView'

interface Props {
  categorySlug: string
  categoryName: string
}

export default function CategoryPageClient({ categorySlug, categoryName }: Props) {
  return (
    <CatalogView
      presetFilters={{ categorySlug }}
      pageTitle={categoryName}
    />
  )
}
