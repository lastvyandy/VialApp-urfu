import unittest
from unittest.mock import patch

from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.database import Base
from app.core.local_admin import ensure_local_admin
from app.core.security import verify_password, get_password_hash
from app.models.models import User


class LocalAdminTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        self.sessions = async_sessionmaker(self.engine, expire_on_commit=False)
        async with self.engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    async def asyncTearDown(self):
        await self.engine.dispose()

    async def test_create_once_without_resetting_password(self):
        async with self.sessions() as db:
            with patch("app.core.local_admin.settings.ENVIRONMENT", "development"), \
                 patch("app.core.local_admin.settings.LOCAL_ADMIN_ENABLED", True), \
                 patch("app.core.local_admin.settings.LOCAL_ADMIN_PASSWORD", "123456"):
                await ensure_local_admin(db)
                await db.commit()
                admin = (await db.scalars(select(User))).one()
                self.assertEqual(admin.username, "admin")
                self.assertTrue(admin.is_admin)
                self.assertTrue(verify_password("123456", admin.password_hash))
                old_id = admin.id
                admin.password_hash = get_password_hash("changed-password")
                await db.commit()
                await ensure_local_admin(db)
                await db.commit()
                saved = (await db.scalars(select(User))).one()
                self.assertEqual(saved.id, old_id)
                self.assertTrue(verify_password("changed-password", saved.password_hash))

    async def test_no_creation_outside_local_development(self):
        async with self.sessions() as db:
            with patch("app.core.local_admin.settings.ENVIRONMENT", "production"), \
                 patch("app.core.local_admin.settings.LOCAL_ADMIN_ENABLED", True):
                await ensure_local_admin(db)
            with patch("app.core.local_admin.settings.ENVIRONMENT", "development"), \
                 patch("app.core.local_admin.settings.LOCAL_ADMIN_ENABLED", False):
                await ensure_local_admin(db)
            self.assertEqual((await db.scalars(select(User))).all(), [])

    async def test_existing_username_is_not_promoted(self):
        async with self.sessions() as db:
            db.add(User(id="existing", username="admin", email="student@example.com",
                        password_hash="existing-hash", is_admin=False))
            await db.commit()
            with patch("app.core.local_admin.settings.ENVIRONMENT", "development"), \
                 patch("app.core.local_admin.settings.LOCAL_ADMIN_ENABLED", True), \
                 patch("app.core.local_admin.settings.LOCAL_ADMIN_PASSWORD", "123456"):
                await ensure_local_admin(db)
            user = (await db.scalars(select(User))).one()
            self.assertFalse(user.is_admin)
            self.assertEqual(user.password_hash, "existing-hash")
