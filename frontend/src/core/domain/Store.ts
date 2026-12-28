import type { BaseEntity, Translation } from './shared/primitives'

export interface StoreTranslationFields {
  name: string
  address: string
  city: string
  hours: string
}

export interface Store extends BaseEntity {
  lat: number
  lng: number
  phone: string
  contactPerson?: string
  isActive: boolean
  translations: Translation<StoreTranslationFields>[]
}
