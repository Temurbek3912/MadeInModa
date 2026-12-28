"""
Зеркало `IEmployeeRepository.ts`.

ВАЖНО (как и в TS-оригинале): здесь нет метода вроде "getPasswordHash".
Проверка пароля происходит ВНУТРИ реализации `authenticate()`, наружу выходит
только результат — `Employee` без какого-либо секрета. Реализация (Фаза E)
читает хеш из отдельной таблицы `employee_credentials` сама, выше этого
уровня хеш не поднимается никогда.
"""

import uuid
from typing import Protocol

from app.domain.entities.employee import Employee
from app.domain.enums import RoleName
from app.schemas.auth import EmployeeAuthResult
from app.schemas.employee import EmployeeCreateInput, EmployeeOperationResult, EmployeeUpdateInput


class IEmployeeRepository(Protocol):
    async def find_all(self) -> list[Employee]: ...

    async def find_by_id(self, id: uuid.UUID) -> Employee | None: ...

    async def find_by_login_and_role(self, login: str, role: RoleName) -> Employee | None:
        """
        Волна 3, п.B.7 техаудита от 2026-07-06: прямой запрос по
        `login`+`role`, а не `find_all()` + фильтр в Python (было в
        `AuthService._find_owner_by_login`) — тот же анти-паттерн, что и
        `find_all()` в каталоге товаров (волна 1, п.1.1), только на
        маленькой таблице, где производительность не критична, но
        принцип — тот же.
        """
        ...

    async def create(self, input: EmployeeCreateInput) -> EmployeeOperationResult: ...

    async def update(
        self, id: uuid.UUID, input: EmployeeUpdateInput
    ) -> EmployeeOperationResult: ...

    async def change_password(self, id: uuid.UUID, new_password: str) -> None: ...

    async def verify_password(self, id: uuid.UUID, password: str) -> bool:
        """
        Проверка пароля БЕЗ побочных эффектов — в отличие от `authenticate()`,
        не обновляет `last_login_at` (это не событие входа, а промежуточная
        проверка перед сменой собственного пароля) и не ищет по login (id уже
        известен из текущей сессии).
        """
        ...

    async def delete(self, id: uuid.UUID) -> None: ...

    async def toggle_active(self, id: uuid.UUID) -> Employee: ...

    async def authenticate(self, login: str, password: str) -> EmployeeAuthResult: ...

    async def is_login_taken(self, login: str, exclude_id: uuid.UUID | None = None) -> bool: ...

    # --- 2FA / TOTP (волна 3, п.B.4 техаудита от 2026-07-06) ----------------
    # Секрет живёт в `employee_credentials`, та же изоляция от `Employee`,
    # что и у пароля (см. докстринг `app/db/models/employee.py`).

    async def is_totp_enabled(self, id: uuid.UUID) -> bool: ...

    async def begin_totp_enrollment(self, id: uuid.UUID, secret: str) -> None:
        """Сохраняет НЕПОДТВЕРЖДЁННЫЙ секрет (`totp_enabled` остаётся False)."""
        ...

    async def get_totp_secret(self, id: uuid.UUID) -> str | None: ...

    async def confirm_totp_enrollment(self, id: uuid.UUID) -> None:
        """Секрет уже сохранён (`begin_totp_enrollment`) — включает 2FA после верного кода."""
        ...

    async def disable_totp(self, id: uuid.UUID) -> None:
        """Очищает секрет и выключает 2FA."""
        ...
