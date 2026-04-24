from django.urls import path
from . import views

app_name = 'projects'

urlpatterns = [
    path('', views.dashboard, name='dashboard'),
    path('liste/', views.project_list, name='list'),
    path('nouveau/', views.project_create, name='create'),
    path('<int:pk>/', views.project_detail, name='detail'),
    path('<int:pk>/modifier/', views.project_update, name='update'),
    path('<int:pk>/supprimer/', views.project_delete, name='delete'),
    path('<int:pk>/statut/', views.project_status_change, name='status_change'),
    # Tasks
    path('<int:project_pk>/taches/ajouter/', views.task_add, name='task_add'),
    path('taches/<int:pk>/toggle/', views.task_toggle, name='task_toggle'),
    path('taches/<int:pk>/supprimer/', views.task_delete, name='task_delete'),
    # Tags
    path('tags/', views.tag_list, name='tags'),
    path('tags/creer/', views.tag_create, name='tag_create'),
    path('tags/<int:pk>/supprimer/', views.tag_delete, name='tag_delete'),
]
