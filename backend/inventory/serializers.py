from rest_framework import serializers
from .models import Category, Movement, Product, Stock, StockBatch, ShoppingListOverride


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'icon', 'color']


class StockBatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = StockBatch
        fields = ['id', 'stock_id', 'quantity', 'expiry_date', 'created_at']
        read_only_fields = ['id', 'created_at']


class ProductMinimalSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)

    class Meta:
        model = Product
        fields = ['id', 'name', 'unit', 'category']


class StockSerializer(serializers.ModelSerializer):
    product = ProductMinimalSerializer(read_only=True)
    batches = StockBatchSerializer(many=True, read_only=True)

    class Meta:
        model = Stock
        fields = ['id', 'product_id', 'product', 'quantity', 'min_quantity', 'location', 'updated_at', 'batches']
        read_only_fields = ['id', 'updated_at']


class ProductSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(), source='category', allow_null=True, required=False
    )
    stock = StockSerializer(read_only=True)

    # Fields for creation only
    initial_quantity = serializers.FloatField(write_only=True, default=0)
    min_quantity = serializers.FloatField(write_only=True, default=1)
    location = serializers.CharField(write_only=True, allow_blank=True, default='')
    expiry_date = serializers.DateField(write_only=True, allow_null=True, required=False)

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'barcode', 'description', 'unit',
            'category', 'category_id', 'stock',
            'initial_quantity', 'min_quantity', 'location', 'expiry_date',
        ]
        read_only_fields = ['id']

    def create(self, validated_data):
        initial_quantity = validated_data.pop('initial_quantity', 0)
        min_quantity = validated_data.pop('min_quantity', 1)
        location = validated_data.pop('location', '')
        validated_data.pop('expiry_date', None)
        if not validated_data.get('barcode'):
            validated_data['barcode'] = None
        product = Product.objects.create(**validated_data)
        Stock.objects.create(
            product=product,
            quantity=initial_quantity,
            min_quantity=min_quantity,
            location=location,
        )
        return product

    def update(self, instance, validated_data):
        validated_data.pop('initial_quantity', None)
        validated_data.pop('min_quantity', None)
        validated_data.pop('location', None)
        validated_data.pop('expiry_date', None)
        if 'barcode' in validated_data and not validated_data['barcode']:
            validated_data['barcode'] = None
        return super().update(instance, validated_data)


class StockUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Stock
        fields = ['quantity', 'min_quantity', 'location']


class MovementSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    user_name = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = Movement
        fields = ['id', 'product_id', 'product_name', 'user_id', 'user_name',
                  'type', 'quantity', 'note', 'created_at']
        read_only_fields = ['id', 'created_at']


class ShoppingListOverrideSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShoppingListOverride
        fields = ['product_id', 'action', 'quantity', 'note']
