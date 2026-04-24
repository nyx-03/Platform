"""
Commande de migration : importe les données de l'ancienne base FastAPI/SQLAlchemy
vers la nouvelle base Django.

Usage :
    python manage.py migrate_from_fastapi --source /chemin/vers/sqlite3.db
    python manage.py migrate_from_fastapi --source /chemin/vers/sqlite3.db --clear
"""

import secrets
import sqlite3
import string
from datetime import datetime, timezone

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone as dj_timezone

from inventory.models import (
    Category, Movement, Product, ShoppingListOverride, Stock, StockBatch
)


def gen_password(length=12):
    alphabet = string.ascii_letters + string.digits
    return ''.join(secrets.choice(alphabet) for _ in range(length))


class Command(BaseCommand):
    help = 'Migre les données depuis une ancienne base FastAPI vers Django'

    def add_arguments(self, parser):
        parser.add_argument(
            '--source', required=True,
            help='Chemin vers l\'ancien fichier sqlite3.db (FastAPI)',
        )
        parser.add_argument(
            '--clear', action='store_true',
            help='Vide les tables Django avant d\'importer (hors utilisateurs)',
        )

    def handle(self, *args, **options):
        source = options['source']

        try:
            old = sqlite3.connect(source)
            old.row_factory = sqlite3.Row
        except Exception as e:
            raise CommandError(f'Impossible d\'ouvrir la base source : {e}')

        self.stdout.write(self.style.MIGRATE_HEADING('\n=== Migration FastAPI → Django ===\n'))

        if options['clear']:
            self.stdout.write('  Nettoyage des tables existantes…')
            ShoppingListOverride.objects.all().delete()
            Movement.objects.all().delete()
            StockBatch.objects.all().delete()
            Stock.objects.all().delete()
            Product.objects.all().delete()
            Category.objects.all().delete()
            self.stdout.write(self.style.SUCCESS('  ✓ Tables vidées\n'))

        passwords_issued = []

        # ── 1. Utilisateurs ────────────────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING('→ Utilisateurs'))
        users_map = {}  # old_id → django User

        for row in old.execute('SELECT * FROM users ORDER BY id'):
            # username = nom sans espaces, en minuscules
            username_base = row['name'].strip().lower().replace(' ', '_')
            username = username_base
            suffix = 1
            while User.objects.filter(username=username).exists():
                username = f'{username_base}_{suffix}'
                suffix += 1

            existing = User.objects.filter(email=row['email']).first()
            if existing:
                users_map[row['id']] = existing
                self.stdout.write(f'  ~ {row["name"]} ({row["email"]}) — déjà existant, ignoré')
                continue

            pwd = gen_password()
            user = User.objects.create_user(
                username=username,
                email=row['email'],
                password=pwd,
                is_staff=bool(row['is_admin']),
                is_superuser=bool(row['is_admin']),
                is_active=bool(row['is_active']),
            )
            # Stocker le prénom depuis "name"
            parts = row['name'].strip().split(' ', 1)
            user.first_name = parts[0]
            if len(parts) > 1:
                user.last_name = parts[1]
            user.save()

            users_map[row['id']] = user
            passwords_issued.append((row['name'], username, row['email'], pwd))
            self.stdout.write(
                f'  ✓ {row["name"]} ({row["email"]}) → username="{username}"'
                + (' [admin]' if row['is_admin'] else '')
            )

        # ── 2. Catégories ──────────────────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING('\n→ Catégories'))
        cat_map = {}  # old_id → django Category

        for row in old.execute('SELECT * FROM categories ORDER BY id'):
            cat, created = Category.objects.get_or_create(
                name=row['name'],
                defaults={
                    'icon': row['icon'] or '📦',
                    'color': row['color'] or '#6366f1',
                }
            )
            cat_map[row['id']] = cat
            status = '✓' if created else '~'
            self.stdout.write(f'  {status} {row["name"]}')

        # ── 3. Produits ────────────────────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING('\n→ Produits'))
        prod_map = {}  # old_id → django Product

        for row in old.execute('SELECT * FROM products ORDER BY id'):
            category = cat_map.get(row['category_id']) if row['category_id'] else None

            # Gérer les barcodes dupliqués
            barcode = row['barcode'] or None

            prod, created = Product.objects.get_or_create(
                name=row['name'],
                defaults={
                    'barcode': barcode,
                    'description': row['description'] or '',
                    'unit': row['unit'] or 'unité',
                    'category': category,
                }
            )
            if not created:
                # Mettre à jour les champs si le produit existait déjà
                prod.description = row['description'] or prod.description
                prod.unit = row['unit'] or prod.unit
                prod.category = category or prod.category
                prod.save()

            prod_map[row['id']] = prod
            status = '✓' if created else '~'
            self.stdout.write(f'  {status} {row["name"]}')

        # ── 4. Stocks ──────────────────────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING('\n→ Stocks'))
        stock_map = {}  # old_id → django Stock

        for row in old.execute('SELECT * FROM stocks ORDER BY id'):
            product = prod_map.get(row['product_id'])
            if not product:
                self.stdout.write(self.style.WARNING(f'  ⚠ stock orphelin (product_id={row["product_id"]}), ignoré'))
                continue

            stock, created = Stock.objects.get_or_create(
                product=product,
                defaults={
                    'quantity': row['quantity'] or 0,
                    'min_quantity': row['min_quantity'] or 1,
                    'location': row['location'] or '',
                }
            )
            if not created:
                stock.quantity = row['quantity'] or 0
                stock.min_quantity = row['min_quantity'] or 1
                stock.location = row['location'] or ''
                stock.save()

            stock_map[row['id']] = stock
            status = '✓' if created else '~'
            self.stdout.write(f'  {status} {product.name} : {stock.quantity} {product.unit}')

        # ── 5. Lots (StockBatch) ───────────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING('\n→ Lots (dates de péremption)'))
        nb_batches = 0

        for row in old.execute('SELECT * FROM stock_batches ORDER BY id'):
            stock = stock_map.get(row['stock_id'])
            if not stock:
                continue

            # Éviter les doublons
            if not StockBatch.objects.filter(stock=stock, expiry_date=row['expiry_date'], quantity=row['quantity']).exists():
                StockBatch.objects.create(
                    stock=stock,
                    quantity=row['quantity'],
                    expiry_date=row['expiry_date'],
                )
                nb_batches += 1

        self.stdout.write(f'  ✓ {nb_batches} lots importés')

        # ── 6. Mouvements ──────────────────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING('\n→ Mouvements'))
        nb_movements = 0

        for row in old.execute('SELECT * FROM movements ORDER BY id'):
            product = prod_map.get(row['product_id'])
            if not product:
                continue

            django_user = users_map.get(row['user_id']) if row['user_id'] else None

            Movement.objects.create(
                product=product,
                user=django_user,
                type=row['type'],
                quantity=row['quantity'],
                note=row['note'] or '',
            )
            nb_movements += 1

        self.stdout.write(f'  ✓ {nb_movements} mouvements importés')

        # ── 7. Shopping list overrides ─────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING('\n→ Liste de courses (overrides)'))
        nb_overrides = 0

        for row in old.execute('SELECT * FROM shopping_list_overrides ORDER BY id'):
            product = prod_map.get(row['product_id'])
            if not product:
                continue

            ShoppingListOverride.objects.get_or_create(
                product=product,
                defaults={
                    'action': row['action'],
                    'quantity': row['quantity'] or 1,
                    'note': row['note'] or '',
                }
            )
            nb_overrides += 1

        self.stdout.write(f'  ✓ {nb_overrides} overrides importés')

        old.close()

        # ── Récap ──────────────────────────────────────────────────────────────
        self.stdout.write(self.style.MIGRATE_HEADING('\n=== Migration terminée ===\n'))
        self.stdout.write(self.style.SUCCESS(f'  Catégories : {Category.objects.count()}'))
        self.stdout.write(self.style.SUCCESS(f'  Produits   : {Product.objects.count()}'))
        self.stdout.write(self.style.SUCCESS(f'  Stocks     : {Stock.objects.count()}'))
        self.stdout.write(self.style.SUCCESS(f'  Lots       : {StockBatch.objects.count()}'))
        self.stdout.write(self.style.SUCCESS(f'  Mouvements : {Movement.objects.count()}'))
        self.stdout.write(self.style.SUCCESS(f'  Users      : {User.objects.count()}'))

        if passwords_issued:
            self.stdout.write(self.style.WARNING(
                '\n⚠️  Mots de passe temporaires générés (à changer dès la première connexion) :\n'
            ))
            self.stdout.write(f'  {"Nom":<20} {"Username":<20} {"Email":<35} {"Mot de passe"}')
            self.stdout.write('  ' + '-' * 90)
            for name, username, email, pwd in passwords_issued:
                self.stdout.write(f'  {name:<20} {username:<20} {email:<35} {pwd}')
            self.stdout.write('')
