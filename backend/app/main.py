from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import OperationalError, SQLAlchemyError

from app.api import analytics, auth, budgets, categories, dashboard, imports, profile, reports, transactions
from app.core.config import get_settings
from app.db.seed import seed_default_categories
from app.db.session import SessionLocal

logger = logging.getLogger("spendwise")
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Ensure default categories exist if database tables have already been migrated
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
            created = seed_default_categories(db)
            if created:
                logger.info("Seeded %d default categories.", created)
    except Exception as exc:
        logger.warning(
            "Startup database check skipped or failed (run Alembic migrations after starting PostgreSQL): %s",
            exc,
        )
    yield


app = FastAPI(
    title="SpendWise API",
    description="Take Control of Your Money. REST API for the SpendWise Personal Expense Tracker.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-CSRF-Token"],
    expose_headers=["Content-Disposition"],
)


@app.exception_handler(OperationalError)
async def handle_db_connection_error(_request: Request, exc: OperationalError):
    logger.error("Database operational error: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "detail": "Database connection unavailable. Please ensure PostgreSQL is running and migrations are applied."
        },
    )


@app.exception_handler(SQLAlchemyError)
async def handle_sqlalchemy_error(_request: Request, exc: SQLAlchemyError):
    logger.error("Database error: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "A database error occurred while processing your request."},
    )


@app.get("/api/health", tags=["Health"])
def health_check():
    db_status = "connected"
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception:
        db_status = "disconnected"
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "database": db_status,
        "default_currency": settings.DEFAULT_CURRENCY,
        "default_timezone": settings.DEFAULT_TIMEZONE,
    }


app.include_router(auth.router, prefix="/api")
app.include_router(profile.router, prefix="/api")
app.include_router(categories.router, prefix="/api")
app.include_router(transactions.router, prefix="/api")
app.include_router(budgets.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(analytics.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(imports.router, prefix="/api")
