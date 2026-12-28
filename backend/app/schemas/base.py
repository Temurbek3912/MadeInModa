"""
Базовая модель для ВСЕХ Pydantic-схем backend'а.

КРИТИЧНО для требования 1 ("Backend должен полностью повторять бизнес-логику
frontend. Frontend не должен переписываться"): Python-код везде использует
идиоматичный snake_case (`category_id`), но JSON на проводе должен быть
camelCase (`categoryId`) — именно такую форму ожидают существующие
TS-интерфейсы `ProductDTO`/`CategoryDTO`/`OrderDTO`/`UserDTO`. Если бы мы
отдавали snake_case, пришлось бы либо переписывать фронт, либо вручную
мапить каждое поле в будущих `Api*Repository` — это и есть скрытая
переработка, которую требование 1 запрещает.

`alias_generator=to_camel` генерирует camelCase-алиас из имени поля
автоматически — дублировать имена руками не нужно, и нет риска опечатки
разойтись с фронтом.

`populate_by_name=True` — модель можно создавать и из Python-кода именами
полей (snake_case), и из входящего JSON (camelCase) — оба пути работают.

`from_attributes=True` — `Model.model_validate(orm_or_dataclass_instance)`
работает "из коробки" для маппинга domain-сущность → DTO (Фаза C/E).
"""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )
