"""
Хранилище refresh-токенов в Redis.

Зачем Redis, а не "просто JWT": чистый stateless JWT нельзя отозвать до
истечения срока действия — если сотрудника уволили/заблокировали, его
refresh-токен (живущий до 30 дней) продолжит работать. Redis — это
единственное состояние, которое держит refresh-сессии, и оно НЕ привязано
к конкретному инстансу `api`-контейнера (важно для требования 8 —
горизонтальное масштабирование): любая реплика может обслужить
/refresh или /logout, обратившись к общему Redis.

Структура ключей:
- `refresh:jti:{jti}`         -> employee_id (строка), TTL = время жизни токена
- `refresh:user:{employee_id}` -> Set[jti] всех активных refresh-токенов сотрудника
  (нужен для "выйти со всех устройств" — без этого набора пришлось бы сканировать
  весь Redis по шаблону `KEYS refresh:jti:*`, что в проде небезопасно/медленно)
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from functools import lru_cache

import redis.asyncio as redis

from app.core.config import settings

_JTI_KEY = "refresh:jti:{jti}"
_USER_SET_KEY = "refresh:user:{employee_id}"


@lru_cache
def get_redis_client() -> redis.Redis:
    """
    Ленивый singleton: redis-py асинхронный клиент сам управляет пулом
    соединений и не открывает сокет до первого реального вызова — создавать
    его при каждом запросе не нужно.

    `type: ignore` на следующей строке — `redis.asyncio.from_url` не имеет
    полных type stubs в установленной версии библиотеки (известное
    ограничение redis-py), а не ошибка в нашем коде.
    """
    return redis.from_url(settings.REDIS_URL, decode_responses=True)  # type: ignore[no-untyped-call,no-any-return]


class RefreshTokenStore:
    def __init__(self, client: redis.Redis | None = None) -> None:
        self._client = client or get_redis_client()

    async def store(self, *, employee_id: uuid.UUID, jti: str, expires_at: datetime) -> None:
        ttl_seconds = max(1, int((expires_at - datetime.now(UTC)).total_seconds()))
        async with self._client.pipeline(transaction=True) as pipe:
            pipe.set(_JTI_KEY.format(jti=jti), str(employee_id), ex=ttl_seconds)
            pipe.sadd(_USER_SET_KEY.format(employee_id=employee_id), jti)
            pipe.expire(_USER_SET_KEY.format(employee_id=employee_id), ttl_seconds)
            await pipe.execute()

    async def is_valid(self, *, jti: str, employee_id: uuid.UUID) -> bool:
        stored_employee_id = await self._client.get(_JTI_KEY.format(jti=jti))
        return bool(stored_employee_id == str(employee_id))

    async def revoke(self, *, jti: str, employee_id: uuid.UUID) -> None:
        """Отзывает один конкретный refresh-токен (logout с текущего устройства)."""
        async with self._client.pipeline(transaction=True) as pipe:
            pipe.delete(_JTI_KEY.format(jti=jti))
            pipe.srem(_USER_SET_KEY.format(employee_id=employee_id), jti)
            await pipe.execute()

    async def revoke_all(self, *, employee_id: uuid.UUID) -> None:
        """Отзывает ВСЕ refresh-токены сотрудника (logout со всех устройств)."""
        user_set_key = _USER_SET_KEY.format(employee_id=employee_id)
        jtis = await self._client.smembers(user_set_key)  # type: ignore[misc]
        if jtis:
            jti_keys = [_JTI_KEY.format(jti=jti) for jti in jtis]
            async with self._client.pipeline(transaction=True) as pipe:
                pipe.delete(*jti_keys)
                pipe.delete(user_set_key)
                await pipe.execute()
        else:
            await self._client.delete(user_set_key)


def get_refresh_token_store() -> RefreshTokenStore:
    """FastAPI dependency factory — дешёвая обёртка над общим Redis-клиентом."""
    return RefreshTokenStore()


_CUSTOMER_JTI_KEY = "refresh:customer:jti:{jti}"
_CUSTOMER_USER_SET_KEY = "refresh:customer:user:{customer_id}"


class CustomerRefreshTokenStore:
    """
    2026-07: 1:1 та же логика, что и у RefreshTokenStore выше, но с
    ОТДЕЛЬНЫМИ ключами Redis (`refresh:customer:*`, не `refresh:*`) — не
    потому что было бы реальное столкновение (jti — независимый случайный
    UUID, коллизия между customer_id и employee_id астрономически
    маловероятна), а ради ясности: тот, кто читает Redis напрямую (например,
    при инциденте), не должен гадать, кому принадлежит конкретный ключ.
    Не наследуется от RefreshTokenStore и не параметризует её — код
    сотрудников (уже протестированный, security-критичный) остаётся
    нетронутым при любых будущих изменениях в этом классе.
    """

    def __init__(self, client: redis.Redis | None = None) -> None:
        self._client = client or get_redis_client()

    async def store(self, *, customer_id: uuid.UUID, jti: str, expires_at: datetime) -> None:
        ttl_seconds = max(1, int((expires_at - datetime.now(UTC)).total_seconds()))
        async with self._client.pipeline(transaction=True) as pipe:
            pipe.set(_CUSTOMER_JTI_KEY.format(jti=jti), str(customer_id), ex=ttl_seconds)
            pipe.sadd(_CUSTOMER_USER_SET_KEY.format(customer_id=customer_id), jti)
            pipe.expire(_CUSTOMER_USER_SET_KEY.format(customer_id=customer_id), ttl_seconds)
            await pipe.execute()

    async def is_valid(self, *, jti: str, customer_id: uuid.UUID) -> bool:
        stored_customer_id = await self._client.get(_CUSTOMER_JTI_KEY.format(jti=jti))
        return bool(stored_customer_id == str(customer_id))

    async def revoke(self, *, jti: str, customer_id: uuid.UUID) -> None:
        async with self._client.pipeline(transaction=True) as pipe:
            pipe.delete(_CUSTOMER_JTI_KEY.format(jti=jti))
            pipe.srem(_CUSTOMER_USER_SET_KEY.format(customer_id=customer_id), jti)
            await pipe.execute()

    async def revoke_all(self, *, customer_id: uuid.UUID) -> None:
        user_set_key = _CUSTOMER_USER_SET_KEY.format(customer_id=customer_id)
        jtis = await self._client.smembers(user_set_key)  # type: ignore[misc]
        if jtis:
            jti_keys = [_CUSTOMER_JTI_KEY.format(jti=jti) for jti in jtis]
            async with self._client.pipeline(transaction=True) as pipe:
                pipe.delete(*jti_keys)
                pipe.delete(user_set_key)
                await pipe.execute()
        else:
            await self._client.delete(user_set_key)


def get_customer_refresh_token_store() -> CustomerRefreshTokenStore:
    return CustomerRefreshTokenStore()
