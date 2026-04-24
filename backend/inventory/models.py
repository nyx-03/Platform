from django.contrib.auth.models import User
from django.db import models


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    icon = models.CharField(max_length=10, default='📦')
    color = models.CharField(max_length=20, default='#6366f1')

    class Meta:
        verbose_name_plural = 'categories'
        ordering = ['name']

    def __str__(self):
        return self.name


class Product(models.Model):
    name = models.CharField(max_length=200)
    barcode = models.CharField(max_length=100, unique=True, null=True, blank=True)
    description = models.TextField(blank=True)
    unit = models.CharField(max_length=20, default='unité')
    category = models.ForeignKey(
        Category, null=True, blank=True,
        on_delete=models.SET_NULL, related_name='products'
    )

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class Stock(models.Model):
    product = models.OneToOneField(Product, on_delete=models.CASCADE, related_name='stock')
    quantity = models.FloatField(default=0)
    min_quantity = models.FloatField(default=1)
    location = models.CharField(max_length=200, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.product.name}: {self.quantity}'


class StockBatch(models.Model):
    stock = models.ForeignKey(Stock, on_delete=models.CASCADE, related_name='batches')
    quantity = models.FloatField()
    expiry_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['expiry_date']

    def __str__(self):
        return f'{self.stock.product.name} — {self.expiry_date}'


class Movement(models.Model):
    MOVEMENT_TYPES = [('in', 'Entrée'), ('out', 'Sortie')]

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='movements')
    user = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    type = models.CharField(max_length=3, choices=MOVEMENT_TYPES)
    quantity = models.FloatField()
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.get_type_display()} {self.quantity} {self.product.name}'


class ShoppingListOverride(models.Model):
    ACTION_CHOICES = [('add', 'Ajouter'), ('exclude', 'Exclure')]

    product = models.OneToOneField(Product, on_delete=models.CASCADE, related_name='shopping_override')
    action = models.CharField(max_length=10, choices=ACTION_CHOICES)
    quantity = models.FloatField(default=1)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
