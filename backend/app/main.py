from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.v1.router import api_router
from app.core.rate_limit import limiter
from app.config import settings
from app.middleware.rls_middleware import RLSMiddleware
from app.middleware.security_headers import SecurityHeadersMiddleware

app = FastAPI(
    title="SecureTenant VMS API",
    openapi_url="/api/v1/openapi.json"
)

# Rate limiter setup
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

# Set up CORS
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.cors_origins_list],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Security Headers
app.add_middleware(SecurityHeadersMiddleware)

# RLS Middleware
app.add_middleware(RLSMiddleware)

# Add API router
app.include_router(api_router, prefix="/api/v1")

@app.get("/health")
def health_check():
    return {"status": "ok"}
