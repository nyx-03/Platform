from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

urlpatterns = [
    # Health check (public)
    path('health/', views.HealthCheckView.as_view(), name='api-health'),

    # Auth
    path('auth/login/', views.LoginView.as_view(), name='api-login'),
    path('auth/register/', views.RegisterView.as_view(), name='api-register'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='api-token-refresh'),
    path('auth/session-token/', views.SessionTokenView.as_view(), name='api-session-token'),

    # Categories
    path('categories/', views.CategoryListCreate.as_view()),
    path('categories/<int:pk>/', views.CategoryDetail.as_view()),

    # Products
    path('products/', views.ProductListCreate.as_view()),
    path('products/<int:pk>/', views.ProductDetail.as_view()),

    # Stock
    path('stock/', views.StockList.as_view()),
    path('stock/alerts/', views.StockAlerts.as_view()),
    path('stock/<int:pk>/', views.StockDetail.as_view()),
    path('stock/<int:stock_id>/batches/', views.BatchList.as_view()),
    path('stock/batches/<int:pk>/', views.BatchDetail.as_view()),

    # Movements
    path('stock/movement/', views.MovementCreate.as_view()),
    path('stock/movements/<int:product_id>/', views.MovementList.as_view()),

    # Shopping list
    path('shopping-list/', views.ShoppingListView.as_view()),
    path('shopping-list/add/', views.ShoppingListAdd.as_view()),
    path('shopping-list/remove/<int:product_id>/', views.ShoppingListRemove.as_view()),
    path('shopping-list/restore/<int:product_id>/', views.ShoppingListRestore.as_view()),
    path('shopping-list/export/csv/', views.ShoppingListExportCSV.as_view()),
    path('shopping-list/export/pdf/', views.ShoppingListExportPDF.as_view()),

    # Dashboard
    path('dashboard/stats/', views.DashboardStats.as_view()),

    # Users
    path('users/', views.UserList.as_view()),
    path('users/<int:pk>/', views.UserDetail.as_view()),
]
