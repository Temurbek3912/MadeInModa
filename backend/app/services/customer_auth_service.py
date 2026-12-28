"""
Вход покупателей через Google — единая точка входа, оркестрирует
верификацию ID-токена (app/core/google_auth.py) + репозиторий +
выдачу токенов. Зеркалит структуру issue_tokens/refresh/logout в
AuthService (для сотрудников), но не переиспользует её код напрямую —
у покупателя нет role/permissions/is_owner, поэтому это отдельный,
более простой набор методов (см. докстринг CustomerAccessTokenPayload
в app/core/security.py).
"""

import asyncio
import secrets
import uuid

from app.core.config import settings
from app.core.exceptions import UnauthorizedError
from app.core.google_auth import GoogleTokenError, verify_google_id_token
from app.core.redis_client import CustomerRefreshTokenStore
from app.core.security import (
    create_customer_access_token,
    create_customer_refresh_token,
    decode_customer_refresh_token,
)
from app.repositories.interfaces.customer_repository import ICustomerRepository
from app.schemas.customer import CustomerDTO, CustomerTokenPair
from app.schemas.mappers.customer_mapper import customer_to_dto


class CustomerAuthService:
    def __init__(
        self,
        customer_repository: ICustomerRepository,
        refresh_tokens: CustomerRefreshTokenStore,
    ) -> None:
        self._customers = customer_repository
        self._refresh_tokens = refresh_tokens

    async def sign_in_with_google(self, id_token: str) -> tuple[CustomerDTO, CustomerTokenPair]:
        # verify_google_id_token — синхронная (сеть за ключами Google) —
        # не блокируем event loop (тот же паттерн, что и RQ enqueue в
        # order_service.py).
        try:
            profile = await asyncio.to_thread(
                verify_google_id_token,
                id_token,
                client_id=settings.GOOGLE_OAUTH_CLIENT_ID,
            )
        except GoogleTokenError as exc:
            raise UnauthorizedError(str(exc)) from exc

        customer = await self._customers.find_by_google_sub(profile.sub)
        if customer is None:
            existing_by_email = await self._customers.find_by_email(profile.email)
            customer = (
                await self._customers.link_google_account(existing_by_email.id, profile)
                if existing_by_email is not None
                else await self._customers.create_from_google(profile)
            )
        else:
            await self._customers.touch_last_login(customer.id)

        tokens = await self.issue_tokens(customer.id, customer.full_name, customer.email)
        return customer_to_dto(customer), tokens

    async def issue_tokens(
        self, customer_id: uuid.UUID, full_name: str, email: str
    ) -> CustomerTokenPair:
        access_token = create_customer_access_token(
            customer_id=customer_id, full_name=full_name, email=email
        )
        refresh_token, jti, expires_at = create_customer_refresh_token(customer_id=customer_id)
        await self._refresh_tokens.store(customer_id=customer_id, jti=jti, expires_at=expires_at)

        return CustomerTokenPair(
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        )

    async def refresh(self, refresh_token: str) -> tuple[CustomerDTO, CustomerTokenPair]:
        payload = decode_customer_refresh_token(refresh_token)

        if not await self._refresh_tokens.is_valid(
            jti=payload.jti, customer_id=payload.customer_id
        ):
            raise UnauthorizedError("Refresh-токен отозван или недействителен")

        customer = await self._customers.find_by_id(payload.customer_id)
        if customer is None:
            await self._refresh_tokens.revoke_all(customer_id=payload.customer_id)
            raise UnauthorizedError("Покупатель не найден")

        # Ротация — тот же принцип, что и у сотрудников: старый refresh
        # немедленно недействителен, даже если JWT формально не истёк.
        await self._refresh_tokens.revoke(jti=payload.jti, customer_id=payload.customer_id)

        tokens = await self.issue_tokens(customer.id, customer.full_name, customer.email)
        return customer_to_dto(customer), tokens

    async def logout(self, refresh_token: str, *, all_devices: bool = False) -> None:
        payload = decode_customer_refresh_token(refresh_token)
        if all_devices:
            await self._refresh_tokens.revoke_all(customer_id=payload.customer_id)
        else:
            await self._refresh_tokens.revoke(jti=payload.jti, customer_id=payload.customer_id)

    async def generate_telegram_link(self, customer_id: uuid.UUID) -> str:
        """
        2026-08-11, Telegram-интеграция (клиентский бот). Токен —
        URL-safe случайная строка (не UUID и не что-то предсказуемое —
        это фактически предъявительский код, дающий привязать чужой
        Telegram к аккаунту, если бы его смог угадать посторонний).
        Перезаписывает предыдущий незавершённый запрос, если клиент
        обновил страницу и запросил ссылку повторно.
        """
        token = secrets.token_urlsafe(24)
        await self._customers.set_telegram_link_token(customer_id, token)
        bot_username = settings.CUSTOMER_TELEGRAM_BOT_USERNAME
        return f"https://t.me/{bot_username}?start={token}"

    async def link_telegram_chat(self, token: str, chat_id: str) -> CustomerDTO | None:
        """
        Вызывается ИЗ ВЕБХУКА (app/api/v1/routers/telegram_webhook.py) на
        каждый /start — `None`, если токен не найден (уже использован,
        никогда не выдавался, или клиент долго тянул и запросил новую
        ссылку, инвалидировав старую) — вебхук в этом случае просто не
        подтверждает привязку клиенту, не 500-ит.
        """
        customer = await self._customers.find_by_telegram_link_token(token)
        if customer is None:
            return None
        linked = await self._customers.link_telegram_chat(customer.id, chat_id)
        return customer_to_dto(linked)
