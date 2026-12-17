"""
Organization API and service tests.

Verifies:
1. CreateOrganizationRequest normalizes and validates name and slug.
2. OrganizationService.create_organization assigns OWNER role and handles duplicate slugs.
3. Organization endpoints create, list, and return 409 on slug conflict.
"""

from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from app.api.v1.organizations import create_organization, list_my_organizations
from app.models.enums.organization_role import OrganizationRole
from app.models.organization import Organization
from app.models.user import User
from app.schemas.organization import CreateOrganizationRequest
from app.services.organization_service import (
    OrganizationAlreadyExistsError,
    OrganizationService,
)
from fastapi import HTTPException
from pydantic import ValidationError


def _make_user(user_id: int = 7) -> User:
    user = MagicMock(spec=User)
    user.id = user_id
    user.username = "alice"
    user.email = "alice@example.com"
    return user


def _make_org(
    org_id: int = 11,
    name: str = "Acme Engineering",
    slug: str = "acme-engineering-123abc",
    owner_id: int = 7,
) -> Organization:
    org = MagicMock(spec=Organization)
    org.id = org_id
    org.name = name
    org.slug = slug
    org.description = None
    org.logo_url = None
    org.owner_id = owner_id
    now = datetime.now(timezone.utc)
    org.created_at = now
    org.updated_at = now
    return org


def test_create_organization_request_rejects_blank_name_and_invalid_slug() -> None:
    with pytest.raises(ValidationError):
        CreateOrganizationRequest(name="   ")

    with pytest.raises(ValidationError):
        CreateOrganizationRequest(name="Acme", slug="bad slug!")

    valid = CreateOrganizationRequest(name="  Acme Engineering  ", slug="  ")
    assert valid.name == "Acme Engineering"
    assert valid.slug is None


@pytest.mark.asyncio
async def test_service_create_organization_assigns_owner_and_generates_safe_slug() -> None:
    org_repo = MagicMock()
    org_repo.get_by_slug = AsyncMock(return_value=None)

    async def _create_org(org: Organization) -> Organization:
        org.id = 42
        return org

    org_repo.create = AsyncMock(side_effect=_create_org)

    member_repo = MagicMock()
    member_repo.create = AsyncMock()

    service = OrganizationService(
        organization_repository=org_repo,
        organization_member_repository=member_repo,
    )

    payload = CreateOrganizationRequest(name="!!!")
    created = await service.create_organization(user_id=7, payload=payload)

    assert created.name == "!!!"
    assert created.slug.startswith("org-")
    assert created.owner_id == 7

    member_repo.create.assert_awaited_once()
    created_membership = member_repo.create.call_args.args[0]
    assert created_membership.organization_id == 42
    assert created_membership.user_id == 7
    assert created_membership.role == OrganizationRole.OWNER


@pytest.mark.asyncio
async def test_service_create_organization_rejects_duplicate_slug() -> None:
    org_repo = MagicMock()
    org_repo.get_by_slug = AsyncMock(return_value=_make_org(slug="acme"))
    member_repo = MagicMock()

    service = OrganizationService(
        organization_repository=org_repo,
        organization_member_repository=member_repo,
    )

    with pytest.raises(OrganizationAlreadyExistsError):
        await service.create_organization(
            user_id=7,
            payload=CreateOrganizationRequest(name="Acme", slug="acme"),
        )


@pytest.mark.asyncio
async def test_create_organization_endpoint_commits_and_handles_conflict() -> None:
    user = _make_user(user_id=7)
    mock_db = MagicMock()
    mock_db.commit = AsyncMock()
    mock_db.rollback = AsyncMock()

    created_org = _make_org(org_id=15, name="Coodara Labs", slug="coodara-labs", owner_id=7)
    mock_service = MagicMock(spec=OrganizationService)
    mock_service.create_organization = AsyncMock(return_value=created_org)

    with patch(
        "app.api.v1.organizations._create_organization_service",
        return_value=mock_service,
    ):
        result = await create_organization(
            payload=CreateOrganizationRequest(name="Coodara Labs", slug="coodara-labs"),
            current_user=user,
            db=mock_db,
        )

    assert result.id == 15
    mock_db.commit.assert_awaited_once()

    mock_service.create_organization = AsyncMock(
        side_effect=OrganizationAlreadyExistsError("Organization slug already exists.")
    )
    with (
        patch(
            "app.api.v1.organizations._create_organization_service",
            return_value=mock_service,
        ),
        pytest.raises(HTTPException) as exc_info,
    ):
        await create_organization(
            payload=CreateOrganizationRequest(name="Coodara Labs", slug="coodara-labs"),
            current_user=user,
            db=mock_db,
        )

    assert exc_info.value.status_code == 409
    mock_db.rollback.assert_awaited_once()


@pytest.mark.asyncio
async def test_list_my_organizations_returns_user_memberships() -> None:
    user = _make_user(user_id=7)
    mock_db = MagicMock()
    orgs = [_make_org(org_id=1, name="Org One", slug="org-one")]

    mock_service = MagicMock(spec=OrganizationService)
    mock_service.get_user_organizations = AsyncMock(return_value=orgs)

    with patch(
        "app.api.v1.organizations._create_organization_service",
        return_value=mock_service,
    ):
        result = await list_my_organizations(current_user=user, db=mock_db)

    assert len(result) == 1
    assert result[0].name == "Org One"
    mock_service.get_user_organizations.assert_awaited_once_with(7)
