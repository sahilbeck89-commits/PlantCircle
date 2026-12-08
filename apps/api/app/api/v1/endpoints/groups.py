from fastapi import APIRouter, Depends, Response, status
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.schemas.common import MessageResponse
from app.schemas.group import (
    GroupCreate,
    GroupMemberResponse,
    GroupMemberRoleUpdate,
    GroupResponse,
    GroupUpdate,
)
from app.services import group_service

router = APIRouter(prefix="/groups", tags=["Groups"])


@router.post("", response_model=GroupResponse, status_code=status.HTTP_201_CREATED)
def create_group(
    payload: GroupCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> GroupResponse:
    return group_service.create_group(current_user, payload, client)


@router.get("", response_model=list[GroupResponse])
def list_groups(
    _current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> list[GroupResponse]:
    return group_service.list_groups(client)


@router.get("/{group_id}", response_model=GroupResponse)
def get_group(
    group_id: str,
    _current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> GroupResponse:
    return group_service.get_group(group_id, client)


@router.patch("/{group_id}", response_model=GroupResponse)
def update_group(
    group_id: str,
    payload: GroupUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> GroupResponse:
    return group_service.update_group(current_user, group_id, payload, client)


@router.delete("/{group_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_group(
    group_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> Response:
    group_service.delete_group(current_user, group_id, client)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{group_id}/join",
    response_model=GroupMemberResponse,
    status_code=status.HTTP_201_CREATED,
)
def join_group(
    group_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> GroupMemberResponse:
    return group_service.join_group(current_user, group_id, client)


@router.post("/{group_id}/leave", response_model=MessageResponse)
def leave_group(
    group_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> MessageResponse:
    group_service.leave_group(current_user, group_id, client)
    return MessageResponse(message="Left group")


@router.get("/{group_id}/members", response_model=list[GroupMemberResponse])
def list_group_members(
    group_id: str,
    _current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> list[GroupMemberResponse]:
    return group_service.list_group_members(group_id, client)


@router.patch("/{group_id}/members/{user_id}", response_model=GroupMemberResponse)
def update_member_role(
    group_id: str,
    user_id: str,
    payload: GroupMemberRoleUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> GroupMemberResponse:
    return group_service.update_member_role(current_user, group_id, user_id, payload, client)

