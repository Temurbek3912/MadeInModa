"""
Вход покупателей через Google (2026-07). Тот же принцип, что и у
app/api/v1/routers/auth.py — router тонкий, вся логика в
CustomerAuthService. Отдельный файл (не внутри auth.py) — это отдельный,
не связанный с RBAC сотрудников поток аутентификации.
"""

from fastapi import APIRouter, Request, status

from app.core.deps import (
    CurrentCustomerDep,
    CustomerAuthServiceDep,
    CustomerRepositoryDep,
)
from app.core.exceptions import NotFoundError
from app.core.rate_limit import limiter, login_limit, refresh_limit
from app.schemas.customer import (
    CustomerAuthResponse,
    CustomerDTO,
    CustomerLogoutRequest,
    CustomerRefreshRequest,
    GoogleSignInRequest,
    TelegramLinkResponse,
)
from app.schemas.mappers.customer_mapper import customer_to_dto

router = APIRouter(prefix="/auth/customer", tags=["customer-auth"])


@router.post(
    "/google",
    response_model=CustomerAuthResponse,
    status_code=status.HTTP_200_OK,
    summary="Вход/регистрация покупателя через Google (публичный)",
)
@limiter.limit(login_limit)
async def google_sign_in(
    request: Request, body: GoogleSignInRequest, service: CustomerAuthServiceDep
) -> CustomerAuthResponse:
    """
    Первый вход этого Google-аккаунта — создаёт нового покупателя,
    последующие — просто выдают новую пару токенов (см. CustomerAuthService).
    `request` нужен только limiter'у (тот же паттерн, что и у /auth/owner-login).
    """
    customer, tokens = await service.sign_in_with_google(body.id_token)
    return CustomerAuthResponse(customer=customer, tokens=tokens)


@router.post(
    "/refresh",
    response_model=CustomerAuthResponse,
    summary="Обновить пару токенов покупателя (публичный, с валидным refresh-токеном)",
)
@limiter.limit(refresh_limit)
async def refresh_customer_tokens(
    request: Request, body: CustomerRefreshRequest, service: CustomerAuthServiceDep
) -> CustomerAuthResponse:
    customer, tokens = await service.refresh(body.refresh_token)
    return CustomerAuthResponse(customer=customer, tokens=tokens)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT, summary="Выйти")
async def logout_customer(body: CustomerLogoutRequest, service: CustomerAuthServiceDep) -> None:
    await service.logout(body.refresh_token, all_devices=body.all_devices)


@router.get("/me", response_model=CustomerDTO, summary="Текущий вошедший покупатель")
async def get_current_customer_info(
    current_customer: CurrentCustomerDep, repository: CustomerRepositoryDep
) -> CustomerDTO:
    """
    В отличие от CurrentCustomer (построен из claims токена, без похода в
    БД — см. докстринг в deps.py), этот эндпоинт намеренно ходит в БД: это
    единственное место, где нужны ВСЕ поля (avatar_url, preferred_locale,
    phone), а не только то, что уместилось в JWT. Вызывается редко (обычно
    один раз при загрузке приложения), не горячий путь, поэтому один
    дополнительный SELECT — уместная цена за то, чтобы не отдавать
    устаревшие/неполные данные.
    """
    customer = await repository.find_by_id(current_customer.id)
    if customer is None:
        raise NotFoundError("Покупатель не найден")
    return customer_to_dto(customer)


@router.post(
    "/telegram-link",
    response_model=TelegramLinkResponse,
    summary="Получить диплинк для подключения Telegram-уведомлений",
)
async def get_telegram_link(
    current_customer: CurrentCustomerDep, service: CustomerAuthServiceDep
) -> TelegramLinkResponse:
    """
    2026-08-11, Telegram-интеграция: клиент переходит по этой ссылке в
    Telegram, бот получает `/start <token>` — см. вебхук в
    app/api/v1/routers/telegram_webhook.py. Ссылка одноразовая и
    привязана к аккаунту через который была запрошена, живёт до первого
    успешного /start (или до следующего запроса новой ссылки).
    """
    deep_link = await service.generate_telegram_link(current_customer.id)
    return TelegramLinkResponse(deep_link=deep_link)
