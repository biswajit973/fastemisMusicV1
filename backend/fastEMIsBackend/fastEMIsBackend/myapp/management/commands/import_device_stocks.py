import json
import re
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from myapp.models import DeviceStock

DEVICE_CODE_PATTERN = re.compile(r'^[A-Z0-9]{6}$')
DISCOUNT_PERCENT = 18


def compute_discounted_price(price: int, discount_percent: int = DISCOUNT_PERCENT) -> int:
    safe_price = max(0, int(price or 0))
    safe_percent = max(0, min(95, int(discount_percent or DISCOUNT_PERCENT)))
    multiplier = (Decimal(100) - Decimal(safe_percent)) / Decimal(100)
    discounted = (Decimal(safe_price) * multiplier).quantize(Decimal('1'), rounding=ROUND_HALF_UP)
    return max(0, int(discounted))


class Command(BaseCommand):
    help = 'Import device stock inventory from JSON and upsert into DeviceStock table.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--file',
            type=str,
            default=str((Path(settings.MEDIA_ROOT) / 'mobile' / 'list.json').resolve()),
            help='Path to JSON file (default: MEDIA_ROOT/mobile/list.json)'
        )

    def handle(self, *args, **options):
        file_path = Path(str(options.get('file') or '')).expanduser().resolve()
        if not file_path.exists():
            raise CommandError(f'JSON file not found: {file_path}')

        try:
            payload = json.loads(file_path.read_text(encoding='utf-8'))
        except Exception as exc:
            raise CommandError(f'Failed to parse JSON file: {exc}') from exc

        rows: list[tuple[str, dict]] = []
        if isinstance(payload, dict):
            for category, section_items in payload.items():
                if isinstance(section_items, list):
                    for item in section_items:
                        if isinstance(item, dict):
                            rows.append((str(category or '').strip(), item))
        elif isinstance(payload, list):
            for item in payload:
                if isinstance(item, dict):
                    rows.append(('uncategorized', item))
        else:
            raise CommandError('JSON root must be an object or an array.')

        created = 0
        updated = 0
        skipped = 0

        with transaction.atomic():
            for category, item in rows:
                device_code = str(item.get('device_code') or '').strip().upper()
                if not DEVICE_CODE_PATTERN.match(device_code):
                    skipped += 1
                    self.stdout.write(self.style.WARNING(f'Skipped invalid device_code: {device_code or "<empty>"}'))
                    continue

                try:
                    price = int(float(item.get('price') or 0))
                except (TypeError, ValueError):
                    skipped += 1
                    self.stdout.write(self.style.WARNING(f'Skipped invalid price for device_code: {device_code}'))
                    continue

                if price <= 0:
                    skipped += 1
                    self.stdout.write(self.style.WARNING(f'Skipped non-positive price for device_code: {device_code}'))
                    continue

                in_stock_raw = str(item.get('in_stock') or '').strip().lower()
                in_stock = in_stock_raw in {'yes', 'y', 'true', '1', 'in_stock', 'available'}

                defaults = {
                    'category': str(category or '').strip().lower().replace(' ', '_'),
                    'brand': str(item.get('brand') or '').strip(),
                    'model': str(item.get('model') or '').strip(),
                    'variant': str(item.get('variant') or '').strip(),
                    'color': str(item.get('color') or '').strip(),
                    'device_type': str(item.get('device_type') or '').strip(),
                    'price': price,
                    'discount_percent': DISCOUNT_PERCENT,
                    'discounted_price': compute_discounted_price(price, DISCOUNT_PERCENT),
                    'in_stock': in_stock,
                    'is_active': True
                }

                stock, is_created = DeviceStock.objects.update_or_create(
                    device_code=device_code,
                    defaults=defaults
                )

                if is_created:
                    created += 1
                else:
                    updated += 1

        total = created + updated
        self.stdout.write(self.style.SUCCESS(
            f'Device stock import complete. total={total}, created={created}, updated={updated}, skipped={skipped}'
        ))
