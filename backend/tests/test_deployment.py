import unittest
from unittest.mock import patch

from pydantic import ValidationError
from app.core.config import Settings


class ProductionSettingsTests(unittest.TestCase):
    def test_secret_required_and_local_admin_disabled(self):
        for key in ("", "123456", "short"):
            with self.assertRaises(ValidationError):
                Settings(ENVIRONMENT="production", SECRET_KEY=key)
        with self.assertRaises(ValidationError):
            Settings(ENVIRONMENT="production", SECRET_KEY="x" * 48, LOCAL_ADMIN_ENABLED=True)

    def test_production_demo_is_opt_in(self):
        with patch.dict("os.environ", {}, clear=True):
            production = Settings(ENVIRONMENT="production", SECRET_KEY="x" * 48)
            self.assertFalse(production.demo_checkout_available)
            self.assertEqual(production.cors_origins_list, [])
            demo = Settings(ENVIRONMENT="production", SECRET_KEY="x" * 48, DEMO_CHECKOUT_ENABLED=True)
            self.assertTrue(demo.demo_checkout_available)
            development = Settings(ENVIRONMENT="development", SECRET_KEY="local")
            self.assertTrue(development.demo_checkout_available)
