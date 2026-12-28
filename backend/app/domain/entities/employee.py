"""
Зеркало `Employee.ts`.

КРИТИЧНО: эта сущность НЕ содержит поле password / password_hash — точно как
на фронте (`Employee` без пароля). Хеш пароля живёт в отдельной ORM-таблице
`employee_credentials` (app/db/models/employee.py), не связанной ORM-связью
с этой сущностью, и недосягаем отсюда даже случайно.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import datetime

from app.domain.entities.shared import BaseEntity
from app.domain.enums import Permission, RoleName


@dataclass(kw_only=True)
class Role:
    name: RoleName
    permissions: list[Permission]


# Owner намеренно НЕ имеет записи здесь (как и в TS-типе
# `Record<Exclude<RoleName, 'owner'>, Permission[]>`) — у владельца неявный
# полный доступ ко всем Permission, проверка реализуется в Service/RBAC-слое
# (Фаза D), а не перечислением всех 11 прав вручную.
ROLE_DEFAULT_PERMISSIONS: dict[RoleName, list[Permission]] = {
    RoleName.ADMINISTRATOR: [
        Permission.PRODUCTS_VIEW,
        Permission.PRODUCTS_MANAGE,
        Permission.CATEGORIES_MANAGE,
        Permission.STORES_MANAGE,  # 23.09.2026
        Permission.ORDERS_VIEW,
        Permission.ORDERS_MANAGE,
        Permission.SALES_RECORD,
        Permission.EMPLOYEES_VIEW,
        Permission.NEWS_MANAGE,
        Permission.ANALYTICS_VIEW,
    ],
    RoleName.MANAGER: [
        Permission.PRODUCTS_VIEW,
        Permission.PRODUCTS_MANAGE,
        Permission.ORDERS_VIEW,
        Permission.SALES_RECORD,
        Permission.ANALYTICS_VIEW,
    ],
    RoleName.SELLER: [
        Permission.PRODUCTS_VIEW,
        Permission.SALES_RECORD,
    ],
}

ROLE_LABELS: dict[RoleName, str] = {
    RoleName.OWNER: "Владелец",
    RoleName.ADMINISTRATOR: "Администратор",
    RoleName.MANAGER: "Менеджер",
    RoleName.SELLER: "Продавец",
}

ROLE_DESCRIPTIONS: dict[RoleName, str] = {
    RoleName.OWNER: "Полный доступ ко всем функциям системы",
    RoleName.ADMINISTRATOR: "Управление товарами, заказами и сотрудниками",
    RoleName.MANAGER: "Управление товарами и продажами своего магазина",
    RoleName.SELLER: "Запись офлайн-продаж",
}

ALL_PERMISSIONS: list[dict[str, str]] = [
    {"key": Permission.PRODUCTS_VIEW, "label": "Просмотр товаров", "group": "Каталог"},
    {
        "key": Permission.PRODUCTS_MANAGE,
        "label": "Создание и редактирование товаров",
        "group": "Каталог",
    },
    {"key": Permission.CATEGORIES_MANAGE, "label": "Управление категориями", "group": "Каталог"},
    {"key": Permission.ORDERS_VIEW, "label": "Просмотр заказов", "group": "Продажи"},
    {"key": Permission.ORDERS_MANAGE, "label": "Изменение статусов заказов", "group": "Продажи"},
    {"key": Permission.SALES_RECORD, "label": "Запись офлайн-продаж", "group": "Продажи"},
    {"key": Permission.ANALYTICS_VIEW, "label": "Просмотр аналитики", "group": "Продажи"},
    {
        "key": Permission.EMPLOYEES_VIEW,
        "label": "Просмотр списка сотрудников",
        "group": "Управление",
    },
    {
        "key": Permission.EMPLOYEES_MANAGE,
        "label": "Создание и управление сотрудниками",
        "group": "Управление",
    },
    {"key": Permission.NEWS_MANAGE, "label": "Управление новостями", "group": "Контент"},
    {
        "key": Permission.SETTINGS_MANAGE,
        "label": "Изменение настроек системы",
        "group": "Управление",
    },
    {
        "key": Permission.STORES_MANAGE,
        "label": "Управление магазинами (адреса, часы, добавление/удаление)",
        "group": "Управление",
    },  # 23.09.2026
]


@dataclass(kw_only=True)
class Employee(BaseEntity):
    full_name: str
    login: str
    role: RoleName
    store_id: uuid.UUID | None  # None = доступ ко всем магазинам
    phone: str | None = None
    permissions: list[Permission] = field(default_factory=list)
    is_active: bool = True
    last_login_at: datetime | None = None


def has_permission(employee: Employee, permission: Permission) -> bool:
    if employee.role == RoleName.OWNER:
        return True
    return permission in employee.permissions
