"""
Organization API schemas.
"""

from __future__ import annotations

from datetime import datetime
import re

from pydantic import BaseModel, ConfigDict, Field, field_validator

_SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class CreateOrganizationRequest(BaseModel):
    """
    Organization creation request.
    """

    name: str = Field(
        min_length=2,
        max_length=255,
    )

    slug: str | None = Field(
        default=None,
        min_length=2,
        max_length=255,
    )

    description: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def _normalize_name(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("slug", mode="before")
    @classmethod
    def _normalize_slug(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip().lower()
            return cleaned or None
        return value

    @field_validator("slug")
    @classmethod
    def _validate_slug(cls, value: str | None) -> str | None:
        if value is not None and not _SLUG_PATTERN.match(value):
            raise ValueError(
                "Slug must contain only lowercase letters, numbers, and single hyphens."
            )
        return value

    @field_validator("description", mode="before")
    @classmethod
    def _normalize_description(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value


class UpdateOrganizationRequest(BaseModel):
    """
    Mutable organization fields.
    """

    name: str | None = Field(
        default=None,
        min_length=2,
        max_length=255,
    )

    description: str | None = None

    logo_url: str | None = Field(
        default=None,
        max_length=500,
    )


class OrganizationResponse(BaseModel):
    """
    Organization API response.
    """

    model_config = ConfigDict(
        from_attributes=True,
    )

    id: int
    name: str
    slug: str
    description: str | None
    logo_url: str | None
    owner_id: int
    created_at: datetime
    updated_at: datetime
