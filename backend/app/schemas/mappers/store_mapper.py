"""Зеркало `toStoreDTO` из `StoreService.ts`."""

from app.domain.entities.shared import resolve_translation
from app.domain.entities.store import Store, StoreTranslationFields
from app.domain.enums import DEFAULT_LOCALE, Locale
from app.schemas.store import StoreDTO, StoreFullDTO
from app.schemas.translations import StoreTranslationFieldsInput, StoreTranslationInput


def to_store_dto(store: Store, locale: Locale) -> StoreDTO:
    fields = resolve_translation(
        store.translations, locale, DEFAULT_LOCALE
    ) or StoreTranslationFields(name="", address="", city="", hours="")
    return StoreDTO(
        id=store.id,
        name=fields.name,
        address=fields.address,
        city=fields.city,
        hours=fields.hours,
        phone=store.phone,
        contact_person=store.contact_person,
        lat=store.lat,
        lng=store.lng,
        is_active=store.is_active,
    )


def to_store_full_dto(store: Store) -> StoreFullDTO:
    """Интеграция frontend+backend: все переводы сразу — для клиентской смены локали."""
    return StoreFullDTO(
        id=store.id,
        lat=store.lat,
        lng=store.lng,
        phone=store.phone,
        contact_person=store.contact_person,
        is_active=store.is_active,
        translations=[
            StoreTranslationInput(
                locale=t.locale,
                fields=StoreTranslationFieldsInput(
                    name=t.fields.name,
                    address=t.fields.address,
                    city=t.fields.city,
                    hours=t.fields.hours,
                ),
            )
            for t in store.translations
        ],
        created_at=store.created_at,
        updated_at=store.updated_at,
    )
