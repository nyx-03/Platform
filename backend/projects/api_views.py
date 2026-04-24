from django.db.models import Count, Q
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ModelViewSet

from .models import Project, Tag, Task
from .serializers import ProjectDetailSerializer, ProjectSerializer, TagSerializer, TaskSerializer

STATUS_ORDER = ['idea', 'planned', 'in_progress', 'done', 'archived']
STATUS_LABELS = {
    'idea': 'Idées',
    'planned': 'Planifié',
    'in_progress': 'En cours',
    'done': 'Terminé',
    'archived': 'Archivé',
}
STATUS_COLORS = {
    'idea': 'purple',
    'planned': 'blue',
    'in_progress': 'orange',
    'done': 'green',
    'archived': 'gray',
}


class ProjectViewSet(ModelViewSet):
    serializer_class = ProjectSerializer

    def get_queryset(self):
        qs = Project.objects.filter(user=self.request.user).prefetch_related('tags', 'tasks')

        stat = self.request.query_params.get('status')
        if stat:
            qs = qs.filter(status=stat)

        priority = self.request.query_params.get('priority')
        if priority:
            qs = qs.filter(priority=priority)

        tag = self.request.query_params.get('tag')
        if tag:
            qs = qs.filter(tags__id=tag)

        q = self.request.query_params.get('q')
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(description__icontains=q))

        return qs.order_by('-updated_at')

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return ProjectDetailSerializer
        return ProjectSerializer

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=False, methods=['get'], url_path='kanban')
    def kanban(self, request):
        qs = Project.objects.filter(
            user=request.user, status__in=['idea', 'planned', 'in_progress', 'done']
        ).prefetch_related('tags', 'tasks').order_by('-updated_at')

        columns = []
        for key in ['idea', 'planned', 'in_progress', 'done']:
            projects = [p for p in qs if p.status == key]
            columns.append({
                'key': key,
                'label': STATUS_LABELS[key],
                'color': STATUS_COLORS[key],
                'projects': ProjectSerializer(projects, many=True, context={'request': request}).data,
            })

        total = Project.objects.filter(user=request.user)
        stats = {s: total.filter(status=s).count() for s in STATUS_ORDER}
        return Response({'columns': columns, 'stats': stats})

    @action(detail=True, methods=['patch'], url_path='status')
    def change_status(self, request, pk=None):
        project = self.get_object()
        new_status = request.data.get('status')
        choices = [c[0] for c in Project.STATUS_CHOICES]
        if new_status not in choices:
            return Response({'detail': 'Statut invalide.'}, status=400)
        project.status = new_status
        project.save(update_fields=['status', 'updated_at'])
        return Response(ProjectSerializer(project, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='tasks')
    def add_task(self, request, pk=None):
        project = self.get_object()
        title = request.data.get('title', '').strip()
        if not title:
            return Response({'detail': 'Titre requis.'}, status=400)
        order = project.tasks.count()
        task = Task.objects.create(project=project, title=title, order=order)
        return Response(TaskSerializer(task).data, status=201)


class TaskViewSet(ModelViewSet):
    serializer_class = TaskSerializer
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        return Task.objects.filter(project__user=self.request.user)

    @action(detail=True, methods=['post'], url_path='toggle')
    def toggle(self, request, pk=None):
        task = self.get_object()
        task.done = not task.done
        task.save(update_fields=['done'])
        return Response({'done': task.done})


class TagViewSet(ModelViewSet):
    serializer_class = TagSerializer

    def get_queryset(self):
        return Tag.objects.filter(user=self.request.user).annotate(
            project_count=Count('projects')
        ).order_by('name')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
