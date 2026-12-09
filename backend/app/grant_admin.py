import argparse
import asyncio
from sqlalchemy import select
from app.core.database import async_session, engine
from app.models.models import User


async def grant_admin(email):
    async with async_session() as db:
        user = await db.scalar(select(User).where(User.email == email.strip().lower()))
        if user is None:
            raise SystemExit("Register the account before granting admin access.")
        user.is_admin = True
        await db.commit()
        print(f"Administrator access granted to {user.email}")


async def main(email):
    try:
        await grant_admin(email)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Grant admin access to an existing account.")
    parser.add_argument("email")
    args = parser.parse_args()
    asyncio.run(main(args.email))
