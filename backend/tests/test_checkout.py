import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from fastapi import HTTPException
from pydantic import ValidationError

from app.api.routes_users import extend_test_premium, test_checkout
from app.schemas.schemas import TestCheckoutRequest


class CheckoutTests(unittest.IsolatedAsyncioTestCase):
    def test_plan_duration_and_extension(self):
        now = datetime(2026, 12, 8, tzinfo=timezone.utc)
        user = SimpleNamespace(is_premium=False, premium_until=None)
        extend_test_premium(user, "daily", now)
        self.assertTrue(user.is_premium)
        self.assertEqual(user.premium_until, now + timedelta(days=1))
        user.premium_until = user.premium_until.replace(tzinfo=None)
        extend_test_premium(user, "monthly", now)
        self.assertEqual(user.premium_until, now + timedelta(days=31))
        user.premium_until = now - timedelta(days=1)
        extend_test_premium(user, "biweekly", now)
        self.assertEqual(user.premium_until, now + timedelta(days=15))
        user.premium_until = None
        extend_test_premium(user, "daily", now)
        self.assertIsNone(user.premium_until)

    def test_invalid_payload(self):
        for payload in (
            {"plan_type": "unknown", "outcome": "approved"},
            {"plan_type": "daily", "outcome": "unknown"},
            {"plan_type": "daily", "outcome": "approved", "card_number": "0000"},
        ):
            with self.assertRaises(ValidationError):
                TestCheckoutRequest(**payload)

    async def test_checkout_outcomes(self):
        user = SimpleNamespace(is_premium=False, premium_until=None)
        db = AsyncMock()
        with patch("app.api.routes_users.settings.ENVIRONMENT", "development"):
            with self.assertRaises(HTTPException) as error:
                await test_checkout(TestCheckoutRequest(plan_type="daily", outcome="declined"), user, db)
            self.assertEqual(error.exception.status_code, 402)
            self.assertFalse(user.is_premium)
            db.commit.assert_not_awaited()
            await test_checkout(TestCheckoutRequest(plan_type="daily", outcome="approved"), user, db)
            self.assertTrue(user.is_premium)
            db.commit.assert_awaited_once()
        with patch("app.api.routes_users.settings.ENVIRONMENT", "production"):
            with self.assertRaises(HTTPException) as error:
                await test_checkout(TestCheckoutRequest(plan_type="daily", outcome="approved"), user, db)
            self.assertEqual(error.exception.status_code, 403)
            db.commit.assert_awaited_once()

        with patch("app.api.routes_users.settings.ENVIRONMENT", "production"), patch("app.api.routes_users.settings.DEMO_CHECKOUT_ENABLED", True):
            await test_checkout(TestCheckoutRequest(plan_type="daily", outcome="approved"), user, db)
            self.assertEqual(db.commit.await_count, 2)
