from django.contrib import admin
from django.contrib.auth import views as auth_views
from django.http import HttpResponseRedirect
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from config.views import auth_page
from agenda.api_views import EventViewSet
from postulations.api_views import NotificationViewSet, PostulationViewSet
from projects.api_views import ProjectViewSet, TagViewSet, TaskViewSet

router = DefaultRouter()
router.register(r'postulations', PostulationViewSet, basename='postulation')
router.register(r'notifications', NotificationViewSet, basename='notification')
router.register(r'projects', ProjectViewSet, basename='project')
router.register(r'tasks', TaskViewSet, basename='task')
router.register(r'tags', TagViewSet, basename='tag')
router.register(r'agenda', EventViewSet, basename='event')


def home(request):
    if not request.user.is_authenticated:
        return HttpResponseRedirect('/login/')
    return HttpResponseRedirect('/inventory/')


urlpatterns = [
    path('admin/', admin.site.urls),
    path('login/', auth_page, name='login'),
    path('logout/', auth_views.LogoutView.as_view(), name='logout'),
    path('', home, name='home'),
    path('api/', include('inventory.urls')),
    path('api/', include(router.urls)),
]
