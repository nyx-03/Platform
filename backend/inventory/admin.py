from django.contrib import admin
from .models import Category, Movement, Product, Stock, StockBatch, ShoppingListOverride


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'icon', 'color')
    search_fields = ('name',)


class StockInline(admin.StackedInline):
    model = Stock
    extra = 0


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'unit', 'barcode')
    list_filter = ('category',)
    search_fields = ('name', 'barcode')
    inlines = [StockInline]


@admin.register(Stock)
class StockAdmin(admin.ModelAdmin):
    list_display = ('product', 'quantity', 'min_quantity', 'location', 'updated_at')
    list_filter = ('location',)
    search_fields = ('product__name',)


@admin.register(StockBatch)
class StockBatchAdmin(admin.ModelAdmin):
    list_display = ('stock', 'quantity', 'expiry_date', 'created_at')
    list_filter = ('expiry_date',)


@admin.register(Movement)
class MovementAdmin(admin.ModelAdmin):
    list_display = ('product', 'type', 'quantity', 'user', 'created_at')
    list_filter = ('type', 'created_at')
    search_fields = ('product__name', 'note')
