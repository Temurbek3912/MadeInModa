"""Зеркало `Store.ts`."""

from __future__ import annotations

from dataclasses import dataclass, field

from app.domain.entities.shared import BaseEntity, Translation


@dataclass(kw_only=True)
class StoreTranslationFields:
    name: str
    address: str
    city: str
    hours: str


@dataclass(kw_only=True)
class Store(BaseEntity):
    lat: float
    lng: float
    phone: str
    contact_person: str | None = None
    is_active: bool = True
    translations: list[Translation[StoreTranslationFields]] = field(default_factory=list)
