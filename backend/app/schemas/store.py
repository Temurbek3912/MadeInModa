"""Зеркало `StoreDTO` из `StoreService.ts`."""

import uuid
from datetime import datetime

from pydantic import Field

from app.schemas.base import CamelModel
from app.schemas.translations import StoreTranslationInput


class StoreDTO(CamelModel):
    id: uuid.UUID
    name: str
    address: str
    city: str
    hours: str
    phone: str
    contact_person: str | None = None
    lat: float
    lng: float
    is_active: bool


class StoreFullDTO(CamelModel):
    """Мультиязычная форма (интеграция frontend+backend, 2026-07) — все переводы сразу."""

    id: uuid.UUID
    lat: float
    lng: float
    phone: str
    contact_person: str | None = None
    is_active: bool
    translations: list[StoreTranslationInput]
    created_at: datetime
    updated_at: datetime


class StoreCreateInput(CamelModel):
    """23.09.2026: до этой правки у stores не было мутирующих эндпоинтов
    вообще (см. докстринг routers/stores.py) — магазины существовали
    только через seed. По прямому запросу владельца — управление магазинами
    из админки, по образцу CategoryCreateInput."""

    translations: list[StoreTranslationInput]
    lat: float
    lng: float
    phone: str = Field(max_length=32)  # stores.phone: String(32)
    contact_person: str | None = Field(default=None, max_length=255)
    is_active: bool = True


class StoreUpdateInput(CamelModel):
    """Partial<StoreCreateInput>."""

    translations: list[StoreTranslationInput] | None = None
    lat: float | None = None
    lng: float | None = None
    phone: str | None = Field(default=None, max_length=32)
    contact_person: str | None = Field(default=None, max_length=255)
    is_active: bool | None = None
