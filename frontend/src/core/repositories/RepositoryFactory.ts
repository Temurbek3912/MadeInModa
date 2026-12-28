import type {
  IProductRepository, ICategoryRepository, IEmployeeRepository, IAuthRepository,
  IOrderRepository, IReviewRepository, IFavoriteRepository, ICouponRepository, IActivityLogRepository,
  IStoreRepository,
  ISalesRecordRepository,
  ISiteThemeRepository,
  IDiscountCampaignRepository,
  IHolidayRepository,
} from './interfaces'

import { LocalProductRepository } from './local/LocalProductRepository'
import { LocalCategoryRepository } from './local/LocalCategoryRepository'
import { LocalEmployeeRepository } from './local/LocalEmployeeRepository'
import { LocalAuthRepository } from './local/LocalAuthRepository'
import { LocalOrderRepository } from './local/LocalOrderRepository'
import { LocalReviewRepository } from './local/LocalReviewRepository'
import { LocalFavoriteRepository } from './local/LocalFavoriteRepository'
import { LocalCouponRepository } from './local/LocalCouponRepository'
import { LocalActivityLogRepository } from './local/LocalActivityLogRepository'
import { LocalStoreRepository } from './local/LocalStoreRepository'
import { LocalSalesRecordRepository } from './local/LocalSalesRecordRepository'
import { LocalSiteThemeRepository } from './local/LocalSiteThemeRepository'
import { LocalDiscountCampaignRepository } from './local/LocalDiscountCampaignRepository'
import { LocalHolidayRepository } from './local/LocalHolidayRepository'

import { ApiProductRepository } from './api/ApiProductRepository'
import { ApiCategoryRepository } from './api/ApiCategoryRepository'
import { ApiEmployeeRepository } from './api/ApiEmployeeRepository'
import { ApiAuthRepository } from './api/ApiAuthRepository'
import { ApiOrderRepository } from './api/ApiOrderRepository'
import { ApiReviewRepository } from './api/ApiReviewRepository'
import { ApiFavoriteRepository } from './api/ApiFavoriteRepository'
import { ApiCouponRepository } from './api/ApiCouponRepository'
import { ApiActivityLogRepository } from './api/ApiActivityLogRepository'
import { ApiStoreRepository } from './api/ApiStoreRepository'
import { ApiSalesRecordRepository } from './api/ApiSalesRecordRepository'
import { ApiSiteThemeRepository } from './api/ApiSiteThemeRepository'
import { ApiDiscountCampaignRepository } from './api/ApiDiscountCampaignRepository'
import { ApiHolidayRepository } from './api/ApiHolidayRepository'

/**
 * ──────────────────────────────────────────────────────────────────
 *  ЕДИНСТВЕННОЕ МЕСТО, ГДЕ ВЫБИРАЕТСЯ РЕАЛИЗАЦИЯ РЕПОЗИТОРИЯ.
 * ──────────────────────────────────────────────────────────────────
 *
 * Сервисы (core/services/*) и хуки (hooks/*) запрашивают репозиторий
 * ТОЛЬКО через эту фабрику и работают исключительно с интерфейсом
 * (IProductRepository), никогда — с конкретным классом.
 *
 * Интеграция с FastAPI backend (2026-07): по умолчанию — 'api' (реальный
 * backend, см. `src/core/repositories/api/*`). `NEXT_PUBLIC_REPO_MODE=local`
 * возвращает прежний автономный режим на localStorage (демо/офлайн, без
 * backend вообще) — ни один компонент, хук или сервис не меняется при
 * переключении между режимами, ради этого и существует эта фабрика.
 */

type RepositoryMode = 'local' | 'api'

const MODE: RepositoryMode = (process.env.NEXT_PUBLIC_REPO_MODE as RepositoryMode) || 'api'

/**
 * 2026-07: вход через Google не имеет осмысленного офлайн-эквивалента —
 * в отличие от товаров/заказов, реальную проверку личности нельзя честно
 * подделать в localStorage-режиме. CustomerAuthService использует это,
 * чтобы явно показать "недоступно в демо-режиме", а не притворяться.
 */
export function isLocalMode(): boolean {
  return MODE === 'local'
}

let productRepository: IProductRepository | null = null
let categoryRepository: ICategoryRepository | null = null
let employeeRepository: IEmployeeRepository | null = null
let authRepository: IAuthRepository | null = null
let orderRepository: IOrderRepository | null = null
let reviewRepository: IReviewRepository | null = null
let favoriteRepository: IFavoriteRepository | null = null
let couponRepository: ICouponRepository | null = null
let activityLogRepository: IActivityLogRepository | null = null
let storeRepository: IStoreRepository | null = null
let salesRecordRepository: ISalesRecordRepository | null = null
let siteThemeRepository: ISiteThemeRepository | null = null
let discountCampaignRepository: IDiscountCampaignRepository | null = null
let holidayRepository: IHolidayRepository | null = null

export function getProductRepository(): IProductRepository {
  if (!productRepository) {
    productRepository = MODE === 'local' ? new LocalProductRepository() : new ApiProductRepository()
  }
  return productRepository
}

export function getCategoryRepository(): ICategoryRepository {
  if (!categoryRepository) {
    categoryRepository = MODE === 'local' ? new LocalCategoryRepository() : new ApiCategoryRepository()
  }
  return categoryRepository
}

export function getEmployeeRepository(): IEmployeeRepository {
  if (!employeeRepository) {
    employeeRepository = MODE === 'local' ? new LocalEmployeeRepository() : new ApiEmployeeRepository()
  }
  return employeeRepository
}

export function getAuthRepository(): IAuthRepository {
  if (!authRepository) {
    authRepository = MODE === 'local' ? new LocalAuthRepository() : new ApiAuthRepository()
  }
  return authRepository
}

export function getOrderRepository(): IOrderRepository {
  if (!orderRepository) {
    orderRepository = MODE === 'local' ? new LocalOrderRepository() : new ApiOrderRepository()
  }
  return orderRepository
}

export function getReviewRepository(): IReviewRepository {
  if (!reviewRepository) {
    reviewRepository = MODE === 'local' ? new LocalReviewRepository() : new ApiReviewRepository()
  }
  return reviewRepository
}

export function getFavoriteRepository(): IFavoriteRepository {
  if (!favoriteRepository) {
    favoriteRepository = MODE === 'local' ? new LocalFavoriteRepository() : new ApiFavoriteRepository()
  }
  return favoriteRepository
}

export function getCouponRepository(): ICouponRepository {
  if (!couponRepository) {
    couponRepository = MODE === 'local' ? new LocalCouponRepository() : new ApiCouponRepository()
  }
  return couponRepository
}

export function getActivityLogRepository(): IActivityLogRepository {
  if (!activityLogRepository) {
    activityLogRepository =
      MODE === 'local' ? new LocalActivityLogRepository() : new ApiActivityLogRepository()
  }
  return activityLogRepository
}

export function getStoreRepository(): IStoreRepository {
  if (!storeRepository) {
    storeRepository = MODE === 'local' ? new LocalStoreRepository() : new ApiStoreRepository()
  }
  return storeRepository
}

export function getSalesRecordRepository(): ISalesRecordRepository {
  if (!salesRecordRepository) {
    salesRecordRepository =
      MODE === 'local' ? new LocalSalesRecordRepository() : new ApiSalesRecordRepository()
  }
  return salesRecordRepository
}

export function getSiteThemeRepository(): ISiteThemeRepository {
  if (!siteThemeRepository) {
    siteThemeRepository = MODE === 'local' ? new LocalSiteThemeRepository() : new ApiSiteThemeRepository()
  }
  return siteThemeRepository
}

export function getDiscountCampaignRepository(): IDiscountCampaignRepository {
  if (!discountCampaignRepository) {
    discountCampaignRepository =
      MODE === 'local' ? new LocalDiscountCampaignRepository() : new ApiDiscountCampaignRepository()
  }
  return discountCampaignRepository
}

export function getHolidayRepository(): IHolidayRepository {
  if (!holidayRepository) {
    holidayRepository = MODE === 'local' ? new LocalHolidayRepository() : new ApiHolidayRepository()
  }
  return holidayRepository
}

/** Используется только в тестах — сбрасывает singletons между тест-кейсами. */
export function __resetRepositoriesForTesting(): void {
  productRepository = null
  categoryRepository = null
  employeeRepository = null
  authRepository = null
  orderRepository = null
  reviewRepository = null
  favoriteRepository = null
  couponRepository = null
  activityLogRepository = null
  storeRepository = null
  salesRecordRepository = null
  siteThemeRepository = null
  discountCampaignRepository = null
  holidayRepository = null
}
