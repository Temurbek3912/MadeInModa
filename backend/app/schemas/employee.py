"""
Зеркало `IEmployeeRepository.ts`.

`EmployeeRead` — Pydantic-зеркало domain `Employee` для камелкейс-сериализации
внутри `EmployeeOperationResult`/`EmployeeAuthResult` (см. app/schemas/auth.py).
Поля password/password_hash здесь нет и не будет — повторяет то, что уже
гарантирует domain-сущность Employee (app/domain/entities/employee.py).
"""

import uuid
from datetime import datetime

from pydantic import Field

from app.domain.enums import Permission, RoleName
from app.schemas.base import CamelModel
from app.schemas.validators import OptionalPhoneStr


class EmployeeRead(CamelModel):
    id: uuid.UUID
    full_name: str
    login: str
    role: RoleName
    store_id: uuid.UUID | None = None
    phone: str | None = None
    permissions: list[Permission]
    is_active: bool
    last_login_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class EmployeeCreateInput(CamelModel):
    """`password` принимается на вход, но НИКОГДА не возвращается ни в каком ответе."""

    # 2026-08-28, раздел 12 ТЗ: было без min_length — пустая строка технически
    # проходила как валидное значение для формально обязательных полей
    # (сотрудник с пустым логином не смог бы даже войти).
    full_name: str = Field(min_length=1, max_length=255)  # employees.full_name: String(255)
    login: str = Field(min_length=1, max_length=100)  # employees.login: String(100)
    password: str = Field(min_length=8)  # волна 3, п.B.8: согласовано с ChangePasswordRequest
    role: RoleName
    store_id: uuid.UUID | None = None
    phone: OptionalPhoneStr = Field(default=None, max_length=32)  # employees.phone: String(32)
    permissions: list[Permission]


class EmployeeUpdateInput(CamelModel):
    """Partial<Omit<EmployeeCreateInput, 'password'>> — смена пароля — отдельный метод."""

    full_name: str | None = Field(default=None, min_length=1, max_length=255)
    login: str | None = Field(default=None, min_length=1, max_length=100)
    role: RoleName | None = None
    store_id: uuid.UUID | None = None
    phone: OptionalPhoneStr = Field(default=None, max_length=32)
    permissions: list[Permission] | None = None


class EmployeeOperationResult(CamelModel):
    """Результат create/update — `{ ok, employee?, reason? }` из IEmployeeRepository.ts."""

    ok: bool
    employee: EmployeeRead | None = None
    reason: str | None = None


class AdminPasswordResetInput(CamelModel):
    """
    Зеркало `EmployeeService.changePassword(id, newPassword)` — админский
    сброс пароля ДРУГОГО сотрудника, без проверки старого пароля (в отличие
    от self-service `/auth/change-password`, добавленного в Фазе D/F).
    Минимальная длина ужесточена до 8 символов (на фронте была проверка
    `length < 4` только на уровне UI) — усиление, а не изменение бизнес-правила:
    исходная проверка была лишь UX-подсказкой, реальной защиты не несла.
    """

    new_password: str = Field(min_length=8)
