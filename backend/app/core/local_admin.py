import logging
from uuid import uuid4

from sqlalchemy import select, or_, func

from app.core.config import settings
from app.core.security import get_password_hash
from app.models.models import User

logger = logging.getLogger(__name__)


async def ensure_local_admin(db):
    if settings.ENVIRONMENT != "development" or not settings.LOCAL_ADMIN_ENABLED:
        return
    if not settings.LOCAL_ADMIN_PASSWORD:
        raise ValueError("LOCAL_ADMIN_PASSWORD is required when local admin is enabled")

    existing = (await db.scalars(select(User).where(or_(
        func.lower(User.username) == "admin",
        func.lower(User.email).in_(["admin@vialapp.test", "admin.vialapp@example.com"]),
    )))).all()
    if existing:
        if not any(user.username == "admin" and user.is_admin for user in existing):
            logger.warning("Local admin not created: the reserved username or email is already in use.")
        return

    db.add(User(
        id=uuid4().hex,
        username="admin",
        email="admin.vialapp@example.com",
        password_hash=get_password_hash(settings.LOCAL_ADMIN_PASSWORD),
        license_class="Clase B",
        is_admin=True,
        is_premium=False,
    ))
    await db.flush()
