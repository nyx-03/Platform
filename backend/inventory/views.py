from datetime import date, timedelta

from django.db.models import Count, F
from rest_framework import status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView


class LoginRateThrottle(AnonRateThrottle):
    scope = 'login'

from .models import Category, Movement, Product, Stock, StockBatch, ShoppingListOverride
from .serializers import (
    CategorySerializer, MovementSerializer, ProductSerializer,
    StockBatchSerializer, StockSerializer, StockUpdateSerializer,
)

EXPIRY_WARNING_DAYS = 30


# ── Auth ───────────────────────────────────────────────────────────────────────

class RegisterView(APIView):
    permission_classes = []
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        from django.contrib.auth.models import User
        from rest_framework_simplejwt.tokens import RefreshToken

        username = request.data.get('name', '').strip()
        email = request.data.get('email', '').strip()
        password = request.data.get('password', '')

        if not username or not email or not password:
            return Response({'detail': 'Tous les champs sont requis.'}, status=400)
        if User.objects.filter(email=email).exists():
            return Response({'detail': 'Email déjà utilisé.'}, status=400)
        if User.objects.filter(username=username).exists():
            return Response({'detail': 'Nom déjà utilisé.'}, status=400)

        user = User.objects.create_user(username=username, email=email, password=password)
        refresh = RefreshToken.for_user(user)
        return Response({
            'access_token': str(refresh.access_token),
            'token_type': 'bearer',
            'user': {'id': user.id, 'name': user.username, 'email': user.email, 'is_admin': user.is_staff},
        }, status=201)


class HealthCheckView(APIView):
    permission_classes = []
    throttle_classes = []

    def get(self, request):
        try:
            from django.db import connection
            connection.ensure_connection()
            return Response({'status': 'ok'})
        except Exception as e:
            return Response({'status': 'error', 'detail': str(e)}, status=503)


class SessionTokenView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from rest_framework_simplejwt.tokens import RefreshToken
        user = request.user
        refresh = RefreshToken.for_user(user)
        return Response({
            'access_token': str(refresh.access_token),
            'token_type': 'bearer',
            'user': {'id': user.id, 'name': user.username, 'email': user.email, 'is_admin': user.is_staff},
        })


class LoginView(APIView):
    permission_classes = []
    throttle_classes = [LoginRateThrottle]

    def post(self, request):
        from django.contrib.auth import authenticate
        from rest_framework_simplejwt.tokens import RefreshToken

        email = request.data.get('email', '')
        password = request.data.get('password', '')

        try:
            from django.contrib.auth.models import User
            user_obj = User.objects.get(email=email)
            username = user_obj.username
        except Exception:
            username = email

        user = authenticate(username=username, password=password)
        if not user:
            return Response({'detail': 'Email ou mot de passe incorrect.'}, status=401)
        if not user.is_active:
            return Response({'detail': 'Compte désactivé.'}, status=403)

        refresh = RefreshToken.for_user(user)
        return Response({
            'access_token': str(refresh.access_token),
            'token_type': 'bearer',
            'user': {'id': user.id, 'name': user.username, 'email': user.email, 'is_admin': user.is_staff},
        })


# ── Categories ─────────────────────────────────────────────────────────────────

class CategoryListCreate(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAdminUser()]
        return [IsAuthenticated()]

    def get(self, request):
        return Response(CategorySerializer(Category.objects.all(), many=True).data)

    def post(self, request):
        s = CategorySerializer(data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data, status=201)


class CategoryDetail(APIView):
    permission_classes = [IsAdminUser]

    def _get(self, pk):
        from django.shortcuts import get_object_or_404
        return get_object_or_404(Category, pk=pk)

    def put(self, request, pk):
        obj = self._get(pk)
        s = CategorySerializer(obj, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data)

    def delete(self, request, pk):
        self._get(pk).delete()
        return Response(status=204)


# ── Products ───────────────────────────────────────────────────────────────────

class ProductListCreate(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Product.objects.select_related('category', 'stock').prefetch_related('stock__batches')
        return Response(ProductSerializer(qs, many=True).data)

    def post(self, request):
        s = ProductSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        product = s.instance
        return Response(ProductSerializer(
            Product.objects.select_related('category', 'stock').prefetch_related('stock__batches').get(pk=product.pk)
        ).data, status=201)


class ProductDetail(APIView):
    permission_classes = [IsAuthenticated]

    def _get(self, pk):
        from django.shortcuts import get_object_or_404
        return get_object_or_404(Product.objects.select_related('category', 'stock'), pk=pk)

    def get(self, request, pk):
        return Response(ProductSerializer(self._get(pk)).data)

    def put(self, request, pk):
        obj = self._get(pk)
        s = ProductSerializer(obj, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(ProductSerializer(self._get(pk)).data)

    def delete(self, request, pk):
        if not request.user.is_staff:
            return Response({'detail': 'Admin requis.'}, status=403)
        obj = self._get(pk)
        ShoppingListOverride.objects.filter(product=obj).delete()
        obj.delete()
        return Response(status=204)


# ── Stock ──────────────────────────────────────────────────────────────────────

def _stock_qs():
    return Stock.objects.select_related('product__category').prefetch_related('batches')


class StockList(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(StockSerializer(_stock_qs(), many=True).data)


class StockAlerts(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = _stock_qs().filter(quantity__lt=F('min_quantity'))
        data = StockSerializer(qs, many=True).data
        for item, obj in zip(data, qs):
            item['is_low'] = True
            item['needed_quantity'] = round(float(obj.min_quantity) - float(obj.quantity), 2)
        return Response(data)


class StockDetail(APIView):
    permission_classes = [IsAuthenticated]

    def _get(self, pk):
        from django.shortcuts import get_object_or_404
        return get_object_or_404(_stock_qs(), pk=pk)

    def put(self, request, pk):
        obj = self._get(pk)
        s = StockUpdateSerializer(obj, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(StockSerializer(self._get(pk)).data)


# ── Stock Batches ──────────────────────────────────────────────────────────────

class BatchList(APIView):
    permission_classes = [IsAuthenticated]

    def _stock(self, stock_id):
        from django.shortcuts import get_object_or_404
        return get_object_or_404(Stock, pk=stock_id)

    def get(self, request, stock_id):
        stock = self._stock(stock_id)
        batches = StockBatch.objects.filter(stock=stock)
        return Response(StockBatchSerializer(batches, many=True).data)

    def post(self, request, stock_id):
        stock = self._stock(stock_id)
        data = {**request.data, 'stock_id': stock.pk}
        s = StockBatchSerializer(data=data)
        s.is_valid(raise_exception=True)
        quantity = float(s.validated_data.get('quantity', 0))
        if quantity <= 0:
            return Response({'detail': 'La quantité doit être > 0.'}, status=400)
        batch = s.save(stock=stock)
        return Response(StockBatchSerializer(batch).data, status=201)


class BatchDetail(APIView):
    permission_classes = [IsAuthenticated]

    def _get(self, pk):
        from django.shortcuts import get_object_or_404
        return get_object_or_404(StockBatch, pk=pk)

    def put(self, request, pk):
        obj = self._get(pk)
        s = StockBatchSerializer(obj, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(StockBatchSerializer(obj).data)

    def delete(self, request, pk):
        self._get(pk).delete()
        return Response(status=204)


# ── Movements ──────────────────────────────────────────────────────────────────

class MovementCreate(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        product_id = request.data.get('product_id')
        move_type = request.data.get('type')
        quantity = float(request.data.get('quantity', 0))
        note = request.data.get('note', '')

        if move_type not in ('in', 'out'):
            return Response({'detail': "Type doit être 'in' ou 'out'."}, status=400)
        if quantity <= 0:
            return Response({'detail': 'La quantité doit être > 0.'}, status=400)

        from django.shortcuts import get_object_or_404
        stock = get_object_or_404(Stock, product_id=product_id)

        if move_type == 'out' and stock.quantity < quantity:
            return Response({'detail': 'Quantité insuffisante en stock.'}, status=400)

        if move_type == 'in':
            stock.quantity += quantity
        else:
            stock.quantity -= quantity
        stock.save(update_fields=['quantity', 'updated_at'])

        movement = Movement.objects.create(
            product_id=product_id, user=request.user,
            type=move_type, quantity=quantity, note=note
        )
        return Response(MovementSerializer(movement).data, status=201)


class MovementList(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, product_id):
        qs = Movement.objects.filter(product_id=product_id).select_related('user')[:50]
        return Response(MovementSerializer(qs, many=True).data)


# ── Shopping List ──────────────────────────────────────────────────────────────

def _get_shopping_items():
    excluded = set(
        ShoppingListOverride.objects.filter(action='exclude').values_list('product_id', flat=True)
    )
    items = []
    for s in Stock.objects.select_related('product__category').filter(quantity__lt=F('min_quantity')):
        if s.product_id not in excluded:
            items.append({
                'product_id': s.product_id,
                'product': s.product.name,
                'category': s.product.category.name if s.product.category else 'Sans catégorie',
                'unit': s.product.unit,
                'current': s.quantity,
                'minimum': s.min_quantity,
                'needed': round(float(s.min_quantity) - float(s.quantity), 2),
                'location': s.location or '',
                'source': 'auto',
            })

    auto_ids = {i['product_id'] for i in items}
    for m in ShoppingListOverride.objects.filter(action='add').select_related('product__category'):
        if m.product_id not in auto_ids:
            items.append({
                'product_id': m.product_id,
                'product': m.product.name,
                'category': m.product.category.name if m.product.category else 'Sans catégorie',
                'unit': m.product.unit,
                'current': None,
                'minimum': None,
                'needed': m.quantity,
                'location': '',
                'source': 'manual',
            })

    items.sort(key=lambda x: (x['category'], x['product']))
    return items


class ShoppingListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(_get_shopping_items())


class ShoppingListAdd(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        from django.shortcuts import get_object_or_404
        product_id = request.data.get('product_id')
        quantity = float(request.data.get('quantity', 1))
        note = request.data.get('note', '')
        get_object_or_404(Product, pk=product_id)
        obj, _ = ShoppingListOverride.objects.update_or_create(
            product_id=product_id,
            defaults={'action': 'add', 'quantity': quantity, 'note': note},
        )
        return Response({'ok': True}, status=201)


class ShoppingListRemove(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, product_id):
        existing = ShoppingListOverride.objects.filter(product_id=product_id).first()
        if existing:
            existing.delete()
            return Response(status=204)
        ShoppingListOverride.objects.create(product_id=product_id, action='exclude', quantity=0)
        return Response(status=204)


class ShoppingListRestore(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, product_id):
        ShoppingListOverride.objects.filter(product_id=product_id).delete()
        return Response(status=204)


class ShoppingListExportCSV(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        import csv
        import io
        from django.http import HttpResponse
        items = _get_shopping_items()
        output = io.StringIO()
        writer = csv.DictWriter(
            output,
            fieldnames=['category', 'product', 'needed', 'unit', 'location', 'source'],
            delimiter=';',
            extrasaction='ignore',  # ignore les clés supplémentaires du dict
        )
        writer.writeheader()
        writer.writerows(items)
        response = HttpResponse(output.getvalue().encode('utf-8-sig'), content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename=liste_courses.csv'
        return response


class ShoppingListExportPDF(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from django.http import HttpResponse
        from fpdf import FPDF

        def safe(text):
            """Supprime les caractères non supportés par latin-1 (emojis, tirets longs…)"""
            return text.encode('latin-1', errors='replace').decode('latin-1')

        items = _get_shopping_items()

        pdf = FPDF()
        pdf.add_page()
        pdf.set_auto_page_break(auto=True, margin=15)

        # Titre
        pdf.set_font('Helvetica', 'B', 18)
        pdf.set_text_color(79, 70, 229)
        pdf.cell(0, 12, 'Liste de courses', ln=True, align='C')
        pdf.set_font('Helvetica', '', 9)
        pdf.set_text_color(150, 150, 150)
        pdf.cell(0, 6, f'Generee le {date.today().strftime("%d/%m/%Y")} - {len(items)} article(s)', ln=True, align='C')
        pdf.ln(4)

        # Grouper par catégorie
        from itertools import groupby
        items_sorted = sorted(items, key=lambda x: x['category'])
        for category, group in groupby(items_sorted, key=lambda x: x['category']):
            cat_items = list(group)

            # En-tête catégorie
            pdf.set_fill_color(238, 242, 255)
            pdf.set_text_color(55, 48, 163)
            pdf.set_font('Helvetica', 'B', 10)
            pdf.cell(0, 8, safe(f'  {category}'), ln=True, fill=True)
            pdf.ln(1)

            # Lignes
            for item in cat_items:
                pdf.set_text_color(30, 30, 30)
                pdf.set_font('Helvetica', 'B', 9)
                # Checkbox
                pdf.set_draw_color(180, 180, 180)
                pdf.rect(12, pdf.get_y() + 1.5, 4, 4)
                pdf.set_x(18)
                pdf.cell(80, 7, safe(item['product'][:45]), ln=False)

                pdf.set_font('Helvetica', '', 9)
                pdf.set_text_color(100, 100, 100)
                loc = item['location'] or '-'
                pdf.cell(50, 7, safe(loc[:30]), ln=False)

                # Quantité à acheter
                pdf.set_font('Helvetica', 'B', 9)
                pdf.set_text_color(220, 38, 38)
                pdf.cell(0, 7, f"{item['needed']} {item['unit']}", ln=True, align='R')

                # Badge "manuel"
                if item['source'] == 'manual':
                    x, y = pdf.get_x(), pdf.get_y()
                    pdf.set_font('Helvetica', '', 7)
                    pdf.set_text_color(37, 99, 235)
                    pdf.set_x(18)
                    pdf.cell(0, 4, 'ajout manuel', ln=True)

            pdf.ln(3)

        response = HttpResponse(
            bytes(pdf.output()),
            content_type='application/pdf',
        )
        response['Content-Disposition'] = 'attachment; filename=liste_courses.pdf'
        return response


# ── Dashboard ──────────────────────────────────────────────────────────────────

class DashboardStats(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = date.today()
        limit = today + timedelta(days=EXPIRY_WARNING_DAYS)

        total_products = Product.objects.count()
        total_categories = Category.objects.count()
        low_stock = list(
            Stock.objects.filter(quantity__lt=F('min_quantity'))
            .select_related('product__category')
            .prefetch_related('batches')
        )
        expiring_batches = list(
            StockBatch.objects.filter(expiry_date__lte=limit)
            .select_related('stock__product__category')
            .order_by('expiry_date')
        )

        alerts_data = StockSerializer(low_stock, many=True).data
        for item, obj in zip(alerts_data, low_stock):
            item['is_low'] = True
            item['needed_quantity'] = round(float(obj.min_quantity) - float(obj.quantity), 2)

        expiring_data = [
            {
                'id': b.id,
                'stock_id': b.stock_id,
                'product': {
                    'id': b.stock.product.id,
                    'name': b.stock.product.name,
                    'unit': b.stock.product.unit,
                    'category': {'name': b.stock.product.category.name} if b.stock.product.category else None,
                },
                'location': b.stock.location,
                'quantity': b.quantity,
                'expiry_date': str(b.expiry_date),
                'days_left': (b.expiry_date - today).days,
            }
            for b in expiring_batches
        ]

        return Response({
            'total_products': total_products,
            'total_stock': Stock.objects.count(),
            'total_categories': total_categories,
            'alerts': alerts_data,
            'expiring': expiring_data,
        })


# ── Users ──────────────────────────────────────────────────────────────────────

class UserList(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        from django.contrib.auth.models import User
        users = User.objects.all().values('id', 'username', 'email', 'is_staff', 'is_active', 'date_joined')
        return Response([
            {'id': u['id'], 'name': u['username'], 'email': u['email'],
             'is_admin': u['is_staff'], 'is_active': u['is_active'], 'created_at': u['date_joined']}
            for u in users
        ])


class UserDetail(APIView):
    permission_classes = [IsAdminUser]

    def put(self, request, pk):
        from django.contrib.auth.models import User
        from django.shortcuts import get_object_or_404
        user = get_object_or_404(User, pk=pk)
        if 'name' in request.data:
            user.username = request.data['name']
        if 'is_admin' in request.data:
            user.is_staff = request.data['is_admin']
        if 'is_active' in request.data:
            user.is_active = request.data['is_active']
        if 'password' in request.data and request.data['password']:
            user.set_password(request.data['password'])
        user.save()
        return Response({'id': user.id, 'name': user.username, 'email': user.email,
                         'is_admin': user.is_staff, 'is_active': user.is_active})

    def delete(self, request, pk):
        from django.contrib.auth.models import User
        from django.shortcuts import get_object_or_404
        user = get_object_or_404(User, pk=pk)
        if user == request.user:
            return Response({'detail': 'Impossible de supprimer votre propre compte.'}, status=400)
        user.delete()
        return Response(status=204)
