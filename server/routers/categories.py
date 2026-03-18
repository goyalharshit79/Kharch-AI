from fastapi import APIRouter, Depends

from core.database import supabase
from core.schemas import CategoryOut
from core.auth import get_current_user

router = APIRouter(prefix="/api/categories", tags=["categories"])


@router.get("", response_model=list[CategoryOut])
async def list_categories(user_id: str = Depends(get_current_user)):
    response = supabase.table("categories").select("*").order("name").execute()
    rows = response.data or []
    return [
        CategoryOut(
            id=r["id"],
            name=r["name"],
            color=r.get("color"),
            icon=r.get("icon"),
        )
        for r in rows
    ]
