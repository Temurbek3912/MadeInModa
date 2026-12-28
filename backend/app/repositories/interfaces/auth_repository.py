"""
Зеркало `IAuthRepository.ts`.

Отдельный интерфейс для входа владельца — он не сотрудник в смысле UI-сценария
логина (отдельная форма, отдельный эндпоинт), хотя физически его строка лежит
в той же таблице `employees` с `role=owner` (подтверждённое решение). Backend-
реализация (Фаза D) должна дополнительно ограничивать `owner_login` только
строками с `role == owner`, не пуская туда обычных сотрудников.
"""

from typing import Protocol

from app.schemas.auth import OwnerAuthResult


class IAuthRepository(Protocol):
    async def owner_login(self, login: str, password: str) -> OwnerAuthResult: ...
