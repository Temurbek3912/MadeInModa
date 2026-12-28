"""
Employees router — тонкий HTTP-слой над EmployeeService.

Владелец через этот роутер недостижим ни в каком направлении (создание,
чтение, изменение) — см. докстринг `EmployeeService`. Управление сессиями/
паролем владельца — исключительно через `/auth/*` (Фаза D/F).
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.deps import CurrentUser, EmployeeServiceDep, require_permission
from app.core.exceptions import NotFoundError
from app.domain.enums import Permission
from app.schemas.employee import (
    AdminPasswordResetInput,
    EmployeeCreateInput,
    EmployeeRead,
    EmployeeUpdateInput,
)

router = APIRouter(prefix="/employees", tags=["employees"])


@router.get("", response_model=list[EmployeeRead], summary="Список сотрудников")
async def list_employees(
    service: EmployeeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.EMPLOYEES_VIEW))],
) -> list[EmployeeRead]:
    employees = await service.list_employees()
    return [EmployeeRead.model_validate(e) for e in employees]


@router.get("/check-login", response_model=dict[str, bool], summary="Проверить занятость логина")
async def check_login(
    service: EmployeeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.EMPLOYEES_MANAGE))],
    login: str = Query(...),
    exclude_id: UUID | None = Query(None),
) -> dict[str, bool]:
    taken = await service.is_login_taken(login, exclude_id)
    return {"taken": taken}


@router.get("/{id}", response_model=EmployeeRead, summary="Сотрудник по id")
async def get_employee(
    id: UUID,
    service: EmployeeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.EMPLOYEES_VIEW))],
) -> EmployeeRead:
    """Интеграция frontend+backend: IEmployeeRepository.findById()."""
    employee = await service.get_by_id(id)
    if employee is None:
        raise NotFoundError(f"Сотрудник {id} не найден")
    return EmployeeRead.model_validate(employee)


@router.post(
    "",
    response_model=EmployeeRead,
    status_code=status.HTTP_201_CREATED,
    summary="Создать сотрудника",
)
async def create_employee(
    body: EmployeeCreateInput,
    service: EmployeeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.EMPLOYEES_MANAGE))],
) -> EmployeeRead:
    employee = await service.create(
        body, actor_id=current_user.id, actor_name=current_user.full_name
    )
    return EmployeeRead.model_validate(employee)


@router.patch("/{id}", response_model=EmployeeRead, summary="Обновить сотрудника")
async def update_employee(
    id: UUID,
    body: EmployeeUpdateInput,
    service: EmployeeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.EMPLOYEES_MANAGE))],
) -> EmployeeRead:
    employee = await service.update(
        id, body, actor_id=current_user.id, actor_name=current_user.full_name
    )
    return EmployeeRead.model_validate(employee)


@router.delete(
    "/{id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Удалить сотрудника (soft-delete, отзывает все его сессии)",
)
async def delete_employee(
    id: UUID,
    service: EmployeeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.EMPLOYEES_MANAGE))],
) -> None:
    await service.remove(id, actor_id=current_user.id, actor_name=current_user.full_name)


@router.post(
    "/{id}/toggle-active",
    response_model=EmployeeRead,
    summary="Заблокировать/разблокировать доступ сотрудника",
)
async def toggle_employee_active(
    id: UUID,
    service: EmployeeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.EMPLOYEES_MANAGE))],
) -> EmployeeRead:
    employee = await service.toggle_active(
        id, actor_id=current_user.id, actor_name=current_user.full_name
    )
    return EmployeeRead.model_validate(employee)


@router.post(
    "/{id}/reset-password",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Сбросить пароль сотрудника (администратор, без проверки старого пароля)",
)
async def reset_employee_password(
    id: UUID,
    body: AdminPasswordResetInput,
    service: EmployeeServiceDep,
    current_user: Annotated[CurrentUser, Depends(require_permission(Permission.EMPLOYEES_MANAGE))],
) -> None:
    await service.reset_password(
        id,
        body.new_password,
        actor_id=current_user.id,
        actor_name=current_user.full_name,
    )
