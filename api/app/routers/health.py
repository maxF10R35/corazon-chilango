from typing import Annotated

from fastapi import APIRouter, Depends

from ..config import APP_NAME, Settings, get_settings

router = APIRouter(tags=["salud"])


@router.get("/health")
def health(settings: Annotated[Settings, Depends(get_settings)]) -> dict[str, str]:
    return {"status": "ok", "app": APP_NAME, "modo": settings.modo}
