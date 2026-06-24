"""Middleware that extracts tenant/role from JWT and sets context vars for RLS."""

from __future__ import annotations

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

import jwt as pyjwt

from app.config import settings
from app.core.tenant import tenant_id_ctx, user_role_ctx, user_id_ctx


class RLSMiddleware(BaseHTTPMiddleware):
    """Extract tenant_id and user_role from the Authorization header and
    propagate them via context-vars so the DB pool checkout listener can
    issue ``SET LOCAL`` commands.
    """

    # Paths that don't carry a JWT
    _PUBLIC_PREFIXES = (
        "/api/v1/auth/login",
        "/api/v1/auth/register",
        "/api/v1/auth/refresh",
        "/docs",
        "/redoc",
        "/openapi.json",
        "/health",
    )

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        # Reset context vars at the start of every request
        t_token = tenant_id_ctx.set(None)
        r_token = user_role_ctx.set(None)
        u_token = user_id_ctx.set(None)

        try:
            path = request.url.path
            if not any(path.startswith(p) for p in self._PUBLIC_PREFIXES):
                auth_header = request.headers.get("Authorization", "")
                if auth_header.startswith("Bearer "):
                    raw_token = auth_header[7:]
                    try:
                        payload = pyjwt.decode(
                            raw_token,
                            settings.JWT_SECRET_KEY,
                            algorithms=[settings.JWT_ALGORITHM],
                        )
                        tenant_id_ctx.set(payload.get("org", ""))
                        role = payload.get("role", "")
                        if payload.get("is_superadmin"):
                            role = "super_admin"
                        user_role_ctx.set(role)
                        user_id_ctx.set(payload.get("sub", ""))
                    except pyjwt.PyJWTError:
                        # Invalid token — context vars stay None, the auth
                        # dependency will reject the request properly.
                        pass

            response = await call_next(request)
            return response
        finally:
            tenant_id_ctx.reset(t_token)
            user_role_ctx.reset(r_token)
            user_id_ctx.reset(u_token)
