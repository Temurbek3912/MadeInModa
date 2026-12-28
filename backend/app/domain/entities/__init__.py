"""
Domain-сущности — чистый Python, зеркало `core/domain/*.ts`.

Намеренно НЕ перенесён `CartItem.ts`: это чисто UI-состояние корзины на
фронте (Zustand, без персистентности) — `CartService.resolve()` на лету
подтягивает живые Product/ProductVariant по id. Backend не хранит корзину;
она становится персистентной только в момент превращения в Order (Фаза E/F).
"""
