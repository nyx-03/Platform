from django.urls import path
from . import views

app_name = 'postulations'

urlpatterns = [
    path('', views.dashboard, name='dashboard'),
    path('liste/', views.postulation_list, name='list'),
    path('nouvelle/', views.postulation_create, name='create'),
    path('<int:pk>/', views.postulation_detail, name='detail'),
    path('<int:pk>/modifier/', views.postulation_update, name='update'),
    path('<int:pk>/supprimer/', views.postulation_delete, name='delete'),
    path('<int:pk>/verifier-url/', views.check_url_single, name='check_url_single'),
    path('verifier-toutes-urls/', views.check_all_urls, name='check_all_urls'),
    path('notifications/', views.notifications_list, name='notifications'),
    path('notifications/<int:pk>/lue/', views.mark_notification_read, name='mark_read'),
    path('notifications/tout-lire/', views.mark_all_read, name='mark_all_read'),
]
