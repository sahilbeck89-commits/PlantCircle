from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth,
    care_logs,
    comments,
    groups,
    likes,
    plants,
    posts,
    profiles,
    qr_codes,
    schedules,
    storage,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(profiles.router)
api_router.include_router(plants.router)
api_router.include_router(qr_codes.router)
api_router.include_router(care_logs.router)
api_router.include_router(groups.router)
api_router.include_router(schedules.router)
api_router.include_router(posts.router)
api_router.include_router(comments.router)
api_router.include_router(likes.router)
api_router.include_router(storage.router)
