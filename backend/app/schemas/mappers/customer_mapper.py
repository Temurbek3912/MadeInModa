from app.domain.entities.customer import Customer
from app.schemas.customer import CustomerDTO


def customer_to_dto(customer: Customer) -> CustomerDTO:
    return CustomerDTO(
        id=customer.id,
        full_name=customer.full_name,
        email=customer.email,
        phone=customer.phone,
        preferred_locale=customer.preferred_locale,
        avatar_url=customer.avatar_url,
        telegram_connected=bool(customer.telegram_chat_id),
    )
