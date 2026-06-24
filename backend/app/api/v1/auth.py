"""Authentication endpoints: register, login, refresh, logout."""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, get_admin_db, create_audit_log
from app.config import settings
from app.core.rate_limit import limiter
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_refresh_token,
    hash_password,
    verify_password,
)
from app.core.tenant import tenant_id_ctx, user_role_ctx
from app.models.organization import Organization
from app.models.refresh_token import RefreshToken
from app.models.user import User
from app.models.user_role import RoleEnum, UserRole
from app.schemas.auth import (
    LoginRequest,
    LogoutRequest,
    MessageResponse,
    RefreshRequest,
    RegisterRequest,
    RegisterResponse,
    TokenResponse,
)

router = APIRouter()


# ── Register ─────────────────────────────────────────────────────────────

@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.RATE_LIMIT_AUTH)
async def register(
    request: Request,
    body: RegisterRequest,
    db: AsyncSession = Depends(get_admin_db),
):
    # Check for existing email
    existing = await db.execute(select(User).where(User.email == body.email))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered",
        )

    # Check for existing org slug
    existing_org = await db.execute(
        select(Organization).where(Organization.slug == body.organization_slug)
    )
    if existing_org.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Organization slug already taken",
        )

    # Create organization
    org = Organization(
        name=body.organization_name,
        slug=body.organization_slug,
    )
    db.add(org)
    await db.flush()

    # Create user
    user = User(
        organization_id=org.id,
        email=body.email,
        hashed_password=hash_password(body.password),
        full_name=body.full_name,
    )
    db.add(user)
    await db.flush()

    # Assign org_admin role to the registering user
    role = UserRole(
        user_id=user.id,
        organization_id=org.id,
        role=RoleEnum.org_admin,
    )
    db.add(role)
    await db.flush()

    return RegisterResponse(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        organization_id=org.id,
    )


# ── Login ────────────────────────────────────────────────────────────────

@router.post("/login", response_model=TokenResponse)
@limiter.limit(settings.RATE_LIMIT_AUTH)
async def login(
    request: Request,
    body: LoginRequest,
    db: AsyncSession = Depends(get_admin_db),
):
    result = await db.execute(select(User).where(User.email == body.email))
    user = result.scalar_one_or_none()
    if user is None or not verify_password(body.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is disabled",
        )

    # Determine role
    if user.is_superadmin:
        role = "super_admin"
    else:
        role_result = await db.execute(
            select(UserRole).where(
                UserRole.user_id == user.id,
                UserRole.organization_id == user.organization_id,
            )
        )
        user_role = role_result.scalar_one_or_none()
        role = user_role.role.value if user_role else "viewer"

    access_token = create_access_token(
        user_id=str(user.id),
        organization_id=str(user.organization_id),
        role=role,
        email=user.email,
        is_superadmin=user.is_superadmin,
    )
    refresh_token_str, jti, expires_at = create_refresh_token(str(user.id))

    # Persist refresh token
    rt = RefreshToken(
        user_id=user.id,
        jti=jti,
        expires_at=expires_at,
    )
    db.add(rt)
    await db.flush()

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token_str,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


# ── Refresh ──────────────────────────────────────────────────────────────

@router.post("/refresh", response_model=TokenResponse)
@limiter.limit(settings.RATE_LIMIT_AUTH)
async def refresh(
    request: Request,
    body: RefreshRequest,
    db: AsyncSession = Depends(get_admin_db),
):
    import jwt as pyjwt

    try:
        payload = decode_refresh_token(body.refresh_token)
    except pyjwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    jti = payload.get("jti")
    user_id = payload.get("sub")

    # Find the stored token
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.jti == jti)
    )
    stored = result.scalar_one_or_none()
    if stored is None or stored.revoked:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token revoked or not found",
        )

    # Revoke old token (rotation)
    stored.revoked = True
    await db.flush()

    # Fetch user
    user_result = await db.execute(select(User).where(User.id == uuid.UUID(user_id)))
    user = user_result.scalar_one_or_none()
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
        )

    # Determine role
    if user.is_superadmin:
        role = "super_admin"
    else:
        role_result = await db.execute(
            select(UserRole).where(
                UserRole.user_id == user.id,
                UserRole.organization_id == user.organization_id,
            )
        )
        user_role = role_result.scalar_one_or_none()
        role = user_role.role.value if user_role else "viewer"

    # Issue new tokens
    access_token = create_access_token(
        user_id=str(user.id),
        organization_id=str(user.organization_id),
        role=role,
        email=user.email,
        is_superadmin=user.is_superadmin,
    )
    new_refresh, new_jti, new_expires = create_refresh_token(str(user.id))

    rt = RefreshToken(
        user_id=user.id,
        jti=new_jti,
        expires_at=new_expires,
    )
    db.add(rt)
    await db.flush()

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )


# ── Logout ───────────────────────────────────────────────────────────────

@router.post("/logout", response_model=MessageResponse)
async def logout(
    body: LogoutRequest,
    db: AsyncSession = Depends(get_admin_db),
):
    import jwt as pyjwt

    try:
        payload = decode_refresh_token(body.refresh_token)
    except pyjwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token",
        )

    jti = payload.get("jti")
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.jti == jti)
    )
    stored = result.scalar_one_or_none()
    if stored and not stored.revoked:
        stored.revoked = True
        await db.flush()

    return MessageResponse(message="Logged out successfully")
