"""
Зеркало построения `UserDTO` внутри `AuthService.ownerLogin`/`employeeLogin`
(AuthService.ts). Сама проверка пароля и оркестрация репозиториев — Service-
слой (Фаза E); здесь — только чистое преобразование формы данных.
"""

from app.domain.entities.employee import Employee
from app.domain.enums import RoleName
from app.schemas.auth import UserDTO
from app.schemas.employee import EmployeeRead


def employee_to_read(employee: Employee) -> EmployeeRead:
    return EmployeeRead.model_validate(employee)


def owner_employee_to_user_dto(owner: Employee) -> UserDTO:
    """
    На фронте у владельца было `id: 'owner'` (строка-заглушка, т.к. отдельной
    таблицы не было) и `permissions: []` (полный доступ через `isOwner: true`).
    Здесь Owner — настоящая строка в `employees` (подтверждённое решение),
    поэтому `id` — реальный UUID, а не строка `'owner'`; `permissions`
    остаётся пустым по той же причине, что и на фронте — `is_owner=True`
    уже даёт полный доступ (см. `has_permission` в domain-слое).
    """
    return UserDTO(
        id=owner.id,
        full_name=owner.full_name,
        login=owner.login,
        role=RoleName.OWNER,
        permissions=[],
        store_id=None,
        is_owner=True,
    )


def employee_to_user_dto(employee: Employee) -> UserDTO:
    """
    16.10.2026: раньше здесь было безусловно `is_owner=False` — неявное
    предположение "эта функция вызывается только для настоящих сотрудников,
    владелец идёт через owner_employee_to_user_dto выше". Предположение
    было ЛОЖНЫМ: `EmployeeRepository.authenticate()` (используется
    `/auth/login`, обычной формой входа сотрудника) ищет по `login` БЕЗ
    фильтра по роли — значит владелец технически может успешно пройти
    обычный вход сотрудника тем же логином/паролем, и тогда получал отсюда
    `is_owner=False` + `permissions=employee.permissions` (у владельца этот
    список обычно пуст — см. owner_employee_to_user_dto выше, права не
    нужны при is_owner=True). Итог — тихо выданная сессия БЕЗ единого
    права: каждый `require_permission(...)` на бэкенде (и `canAccess()` на
    фронте, тот же принцип) отказывал, 403 на заказах/сотрудниках/продажах
    и т.д., без единой подсказки, что было не так. Ровно это и увидел
    владелец на реальных скриншотах (см. CLAUDE.md, 16.10.2026) — отсюда
    и находка. Фикс: какой бы формой владелец ни вошёл, сессия должна быть
    одинаковой — делегируем на единственный источник правды для
    role=OWNER вместо дублирования логики.
    """
    if employee.role == RoleName.OWNER:
        return owner_employee_to_user_dto(employee)
    return UserDTO(
        id=employee.id,
        full_name=employee.full_name,
        login=employee.login,
        role=employee.role,
        permissions=employee.permissions,
        store_id=employee.store_id,
        is_owner=False,
    )
