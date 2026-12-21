from contextlib import asynccontextmanager
from fastapi import FastAPI
from sqlalchemy import inspect, text
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import engine, Base
import app.models.models  # noqa: F401
from app.seed import seed_database
from app.api.routes_users import router as users_router
from app.api.routes_tests import router as tests_router
from app.api.routes_admin import router as admin_router

async def initialize_schema(db_engine):
    async with db_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        columns = await conn.run_sync(lambda sync_conn: {c['name'] for c in inspect(sync_conn).get_columns('exams')})
        if 'owner_id' not in columns:
            await conn.execute(text('ALTER TABLE exams ADD COLUMN owner_id VARCHAR(32)'))
        question_columns = await conn.run_sync(lambda sync_conn: {c['name'] for c in inspect(sync_conn).get_columns('questions')})
        for name, column_type in (('texto_en', 'TEXT'), ('alternativas_en', 'JSON'), ('explicacion_en', 'TEXT'), ('is_active', 'BOOLEAN NOT NULL DEFAULT 0')):
            if name not in question_columns:
                await conn.execute(text(f'ALTER TABLE questions ADD COLUMN {name} {column_type}'))

@asynccontextmanager
async def lifespan(app: FastAPI):
    await initialize_schema(engine)
    await seed_database()
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users_router)
app.include_router(tests_router)
app.include_router(admin_router)

@app.get("/")
async def root():
    return {"message": "VialApp API"}

@app.get("/health")
async def health_check():
    return {"status": "ok"}
