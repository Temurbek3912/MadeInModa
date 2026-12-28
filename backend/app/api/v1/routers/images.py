"""
Images router — тонкий HTTP-слой над ImageUploadService.

Требует `PRODUCTS_MANAGE` (форма товара, `ProductFormModal` на фронте) ИЛИ
`CATEGORIES_MANAGE` (с 29.10.2026 — фото категории вместо иконки): тот, кто
управляет категориями, должен мочь загрузить для неё фото, не получая прав на товары.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile

from app.core.deps import CurrentUser, ImageUploadServiceDep, require_any_permission
from app.core.exceptions import ValidationAppError
from app.domain.enums import Permission
from app.schemas.image import UploadedImageDTO

router = APIRouter(prefix="/images", tags=["images"])


@router.post(
    "/upload",
    response_model=UploadedImageDTO,
    summary="Загрузить изображение (товар или категория)",
)
async def upload_image(
    service: ImageUploadServiceDep,
    current_user: Annotated[
        CurrentUser,
        Depends(require_any_permission(Permission.PRODUCTS_MANAGE, Permission.CATEGORIES_MANAGE)),
    ],
    file: Annotated[UploadFile, File()],
) -> UploadedImageDTO:
    if file.filename is None:
        raise ValidationAppError("Файл не содержит имени")
    content = await file.read()
    return await service.upload(filename=file.filename, content=content)
