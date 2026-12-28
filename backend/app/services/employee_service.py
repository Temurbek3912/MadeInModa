"""
Зеркало `EmployeeService.ts`.

КЛЮЧЕВОЕ АРХИТЕКТУРНОЕ РЕШЕНИЕ (обнаружено при чтении `EmployeesView.tsx`):
на фронте владелец **никогда** не проходит через этот раздел админки — форма
создания/редактирования сотрудника предлагает только роли `administrator`,
`manager`, `seller` (роли `owner` в `<select>` физически нет), и в самом
компоненте есть прямой текст: "Владелец входит отдельно через
/admin/owner-login и не отображается в этом списке. Здесь управляются
только сотрудники." В исходной localStorage-архитектуре это было
естественно — owner вообще хранился в отдельном хранилище
(`LocalAuthRepository.OWNER_CREDENTIALS`), не в коллекции `employees`.

На backend мы приняли другое, уже подтверждённое решение: owner — обычная
строка в таблице `employees` с `role='owner'` (не отдельная таблица). Из-за
этого репозиторий (`SQLAlchemyEmployeeRepository.find_all/find_by_id`)
технически МОЖЕТ вернуть owner-строку. Чтобы поведение этого сервиса точно
соответствовало фронту (а не архитектуре хранения), здесь везде явно
исключается role=owner:
- `list_employees()` отфильтровывает owner-строки из результата;
- create/update запрещают role=owner как входное значение;
- update/remove/toggle_active/reset_password обращаются к
  `_get_manageable_or_404()`, которая возвращает `NotFoundError` (а не
  `ForbiddenError`), если целевая запись — owner. 404, а не 403, —
  намеренно: этот роутер вообще не "знает" о существовании owner-записей,
  поэтому с его точки зрения id владельца не существует, а не "запрещён".
  Это же не даёт злоумышленнику через код ответа отличить "нет такого id"
  от "это id владельца".

Управление сессиями/паролем самого владельца по-прежнему возможно — но
только через `/auth/change-password` (self-service) и
`/auth/revoke-sessions/{id}` (Фаза D/F, с отдельной owner-защитой) —
это Auth-функциональность, не Employee-management.
"""

from __future__ import annotations

import uuid

from app.core.exceptions import ConflictError, NotFoundError, ValidationAppError
from app.domain.entities.employee import Employee
from app.domain.enums import ActivityAction, ActivityEntityType, RoleName
from app.repositories.interfaces.employee_repository import IEmployeeRepository
from app.schemas.employee import EmployeeCreateInput, EmployeeUpdateInput
from app.services.activity_log_service import ActivityLogService


class EmployeeService:
    def __init__(
        self,
        employee_repository: IEmployeeRepository,
        activity_log: ActivityLogService,
    ) -> None:
        self._employees = employee_repository
        self._activity_log = activity_log

    async def list_employees(self) -> list[Employee]:
        all_employees = await self._employees.find_all()
        return [e for e in all_employees if e.role != RoleName.OWNER]

    async def get_by_id(self, id: uuid.UUID) -> Employee | None:
        """Интеграция frontend+backend: findById() ожидает null, не 404-исключение."""
        employee = await self._employees.find_by_id(id)
        if employee is None or employee.role == RoleName.OWNER:
            return None
        return employee

    async def is_login_taken(self, login: str, exclude_id: uuid.UUID | None = None) -> bool:
        return await self._employees.is_login_taken(login, exclude_id)

    async def create(
        self, input: EmployeeCreateInput, *, actor_id: uuid.UUID, actor_name: str
    ) -> Employee:
        if input.role == RoleName.OWNER:
            raise ValidationAppError("Через этот API нельзя создать сотрудника с ролью владельца")

        result = await self._employees.create(input)
        if not result.ok or result.employee is None:
            raise ConflictError(result.reason or "Не удалось создать сотрудника")

        created = await self._employees.find_by_id(result.employee.id)
        assert created is not None  # noqa: S101 — только что создали

        await self._activity_log.record_change(
            entity_type=ActivityEntityType.EMPLOYEE,
            entity_id=created.id,
            entity_label=created.full_name,
            action=ActivityAction.CREATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        return created

    async def update(
        self,
        id: uuid.UUID,
        input: EmployeeUpdateInput,
        *,
        actor_id: uuid.UUID,
        actor_name: str,
    ) -> Employee:
        await self._get_manageable_or_404(id)

        if input.role == RoleName.OWNER:
            raise ValidationAppError("Через этот API нельзя назначить роль владельца")

        result = await self._employees.update(id, input)
        if not result.ok or result.employee is None:
            raise ConflictError(result.reason or "Не удалось обновить сотрудника")

        updated = await self._employees.find_by_id(id)
        assert updated is not None  # noqa: S101

        await self._activity_log.record_change(
            entity_type=ActivityEntityType.EMPLOYEE,
            entity_id=id,
            entity_label=updated.full_name,
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
        )
        return updated

    async def remove(self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str) -> None:
        target = await self._get_manageable_or_404(id)
        await self._employees.delete(id)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.EMPLOYEE,
            entity_id=id,
            entity_label=target.full_name,
            action=ActivityAction.DELETE,
            employee_id=actor_id,
            employee_name=actor_name,
        )

    async def toggle_active(
        self, id: uuid.UUID, *, actor_id: uuid.UUID, actor_name: str
    ) -> Employee:
        target = await self._get_manageable_or_404(id)
        updated = await self._employees.toggle_active(id)
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.EMPLOYEE,
            entity_id=id,
            entity_label=target.full_name,
            action=ActivityAction.STATUS_CHANGE,
            employee_id=actor_id,
            employee_name=actor_name,
            field="is_active",
            old_value=str(target.is_active),
            new_value=str(not target.is_active),
        )
        return updated

    async def reset_password(
        self,
        id: uuid.UUID,
        new_password: str,
        *,
        actor_id: uuid.UUID,
        actor_name: str,
    ) -> None:
        """Админский сброс пароля — БЕЗ проверки старого (см. AdminPasswordResetInput)."""
        target = await self._get_manageable_or_404(id)
        await self._employees.change_password(id, new_password)
        # Значение пароля никогда не попадает в лог — только факт действия.
        await self._activity_log.record_change(
            entity_type=ActivityEntityType.EMPLOYEE,
            entity_id=id,
            entity_label=target.full_name,
            action=ActivityAction.UPDATE,
            employee_id=actor_id,
            employee_name=actor_name,
            field="password",
        )

    async def _get_manageable_or_404(self, id: uuid.UUID) -> Employee:
        target = await self._employees.find_by_id(id)
        if target is None or target.role == RoleName.OWNER:
            raise NotFoundError(f"Сотрудник {id} не найден")
        return target
