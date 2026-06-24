"""Context variables for propagating tenant/role info through async call stack."""

from __future__ import annotations

from contextvars import ContextVar

# Set by the RLS middleware after extracting claims from the JWT.
# The checkout event listener on the connection pool reads these and
# issues SET LOCAL commands so PostgreSQL RLS sees the right tenant.
tenant_id_ctx: ContextVar[str | None] = ContextVar("tenant_id_ctx", default=None)
user_role_ctx: ContextVar[str | None] = ContextVar("user_role_ctx", default=None)
user_id_ctx: ContextVar[str | None] = ContextVar("user_id_ctx", default=None)
