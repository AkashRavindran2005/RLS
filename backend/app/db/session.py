"""Async engine, session factory, and pool event listeners for RLS context."""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy import event, text

from app.config import settings
from app.core.tenant import tenant_id_ctx, user_role_ctx

# ── Engines ──────────────────────────────────────────────────────────────

engine = create_async_engine(
    settings.DATABASE_URL,
    pool_size=settings.DB_POOL_SIZE,
    max_overflow=settings.DB_MAX_OVERFLOW,
    pool_timeout=settings.DB_POOL_TIMEOUT,
    pool_recycle=settings.DB_POOL_RECYCLE,
    pool_pre_ping=True,
    echo=settings.DEBUG,
)

admin_engine = create_async_engine(
    settings.ADMIN_DATABASE_URL,
    pool_size=5,
    max_overflow=2,
    pool_pre_ping=True,
    echo=settings.DEBUG,
)

# ── Session factories ────────────────────────────────────────────────────

async_session_factory = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

admin_session_factory = async_sessionmaker(
    bind=admin_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


# ── Pool event listeners (set / reset RLS session variables) ─────────────

@event.listens_for(engine.sync_engine, "checkout")
def _set_rls_context(dbapi_connection, connection_record, connection_proxy):
    """Called when a connection is checked out from the pool.

    Sets PostgreSQL session-level variables that RLS policies reference
    via ``current_setting('app.current_tenant_id', true)``.
    Uses ``SET LOCAL`` so the setting is automatically reset at the end
    of the current transaction.
    """
    tid = tenant_id_ctx.get()
    role = user_role_ctx.get()

    cursor = dbapi_connection.cursor()
    try:
        if tid:
            cursor.execute(f"SET LOCAL app.current_tenant_id = '{tid}';")
        else:
            cursor.execute("SET LOCAL app.current_tenant_id = '';")

        if role:
            cursor.execute(f"SET LOCAL app.current_user_role = '{role}';")
        else:
            cursor.execute("SET LOCAL app.current_user_role = '';")
    finally:
        cursor.close()


@event.listens_for(engine.sync_engine, "checkin")
def _reset_rls_context(dbapi_connection, connection_record):
    """Called when a connection is returned to the pool.

    Resets session variables to prevent cross-tenant data leakage
    if the connection is re-used by a different request.
    """
    cursor = dbapi_connection.cursor()
    try:
        cursor.execute("RESET app.current_tenant_id;")
        cursor.execute("RESET app.current_user_role;")
    finally:
        cursor.close()
