"""
Pydantic-схемы — DTO-слой backend'а, зеркало `core/dto/*.ts`.

В отличие от `core/dto/index.ts` (barrel-экспорт), здесь сознательно НЕТ
wildcard-реэкспорта всех схем через `__init__.py` — явные `from app.schemas.product
import ProductDTO` в каждом файле читаемее для mypy/IDE и не плодят
неоднозначных имён при росте количества схем.
"""
