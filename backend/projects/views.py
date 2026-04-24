from django.contrib import messages
from django.db.models import Count, Q
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from .forms import ProjectForm, TagForm, TaskForm
from .models import Project, Tag, Task


def _user_projects(request, **filters):
    return Project.objects.filter(user=request.user, **filters)


def dashboard(request):
    projects = (
        _user_projects(request)
        .prefetch_related('tags', 'tasks')
        .exclude(status='archived')
    )
    stats = _user_projects(request).aggregate(
        total=Count('id'),
        ideas=Count('id', filter=Q(status='idea')),
        planned=Count('id', filter=Q(status='planned')),
        in_progress=Count('id', filter=Q(status='in_progress')),
        done=Count('id', filter=Q(status='done')),
        archived=Count('id', filter=Q(status='archived')),
    )

    groups = {'idea': [], 'planned': [], 'in_progress': [], 'done': []}
    for p in projects:
        if p.status in groups:
            groups[p.status].append(p)

    kanban_columns = [
        ('idea',        'Idées',     'secondary', groups['idea']),
        ('planned',     'Planifiés', 'info',      groups['planned']),
        ('in_progress', 'En cours',  'primary',   groups['in_progress']),
        ('done',        'Terminés',  'success',   groups['done']),
    ]

    return render(request, 'projects/dashboard.html', {
        'kanban_columns': kanban_columns,
        'stats': stats,
    })


def project_list(request):
    qs = _user_projects(request).prefetch_related('tags', 'tasks')

    status_f = request.GET.get('status', '')
    priority_f = request.GET.get('priority', '')
    q_f = request.GET.get('q', '').strip()
    tag_f = request.GET.get('tag', '')

    if status_f:
        qs = qs.filter(status=status_f)
    if priority_f:
        qs = qs.filter(priority=priority_f)
    if q_f:
        qs = qs.filter(Q(title__icontains=q_f) | Q(description__icontains=q_f))
    if tag_f:
        qs = qs.filter(tags__id=tag_f)

    user_tags = Tag.objects.filter(user=request.user)

    return render(request, 'projects/list.html', {
        'projects': qs,
        'status_f': status_f,
        'priority_f': priority_f,
        'q_f': q_f,
        'tag_f': tag_f,
        'user_tags': user_tags,
        'status_choices': Project.STATUS_CHOICES,
        'priority_choices': Project.PRIORITY_CHOICES,
    })


def project_detail(request, pk):
    project = get_object_or_404(Project.objects.prefetch_related('tags', 'tasks'), pk=pk, user=request.user)
    task_form = TaskForm()
    return render(request, 'projects/detail.html', {
        'project': project,
        'task_form': task_form,
    })


def project_create(request):
    if request.method == 'POST':
        form = ProjectForm(request.POST, user=request.user)
        if form.is_valid():
            p = form.save(commit=False)
            p.user = request.user
            p.save()
            form.save_m2m()
            messages.success(request, f'Projet "{p.title}" créé avec succès.')
            return redirect('projects:detail', pk=p.pk)
    else:
        form = ProjectForm(user=request.user)

    return render(request, 'projects/form.html', {
        'form': form,
        'action': 'Créer',
        'page_title': 'Nouveau projet / idée',
    })


def project_update(request, pk):
    project = get_object_or_404(Project, pk=pk, user=request.user)
    if request.method == 'POST':
        form = ProjectForm(request.POST, instance=project, user=request.user)
        if form.is_valid():
            form.save()
            messages.success(request, 'Projet mis à jour.')
            return redirect('projects:detail', pk=project.pk)
    else:
        form = ProjectForm(instance=project, user=request.user)

    return render(request, 'projects/form.html', {
        'form': form,
        'project': project,
        'action': 'Modifier',
        'page_title': f'Modifier — {project.title}',
    })


def project_delete(request, pk):
    project = get_object_or_404(Project, pk=pk, user=request.user)
    if request.method == 'POST':
        label = project.title
        project.delete()
        messages.success(request, f'Projet "{label}" supprimé.')
        return redirect('projects:list')
    return render(request, 'projects/confirm_delete.html', {'project': project})


@require_POST
def project_status_change(request, pk):
    project = get_object_or_404(Project, pk=pk, user=request.user)
    new_status = request.POST.get('status')
    valid = [s[0] for s in Project.STATUS_CHOICES]
    if new_status in valid:
        project.status = new_status
        project.save(update_fields=['status', 'updated_at'])
        messages.success(request, f'Statut mis à jour : {project.get_status_display()}')
    return redirect('projects:detail', pk=pk)


# ── Tasks ──────────────────────────────────────────────────────────────────────

@require_POST
def task_add(request, project_pk):
    project = get_object_or_404(Project, pk=project_pk, user=request.user)
    form = TaskForm(request.POST)
    if form.is_valid():
        task = form.save(commit=False)
        task.project = project
        task.order = project.tasks.count()
        task.save()
    return redirect('projects:detail', pk=project_pk)


@require_POST
def task_toggle(request, pk):
    task = get_object_or_404(Task, pk=pk, project__user=request.user)
    task.done = not task.done
    task.save(update_fields=['done'])
    if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return JsonResponse({'done': task.done})
    return redirect('projects:detail', pk=task.project_id)


@require_POST
def task_delete(request, pk):
    task = get_object_or_404(Task, pk=pk, project__user=request.user)
    project_pk = task.project_id
    task.delete()
    return redirect('projects:detail', pk=project_pk)


# ── Tags ───────────────────────────────────────────────────────────────────────

def tag_list(request):
    tags = Tag.objects.filter(user=request.user).annotate(project_count=Count('projects'))
    form = TagForm()
    return render(request, 'projects/tags.html', {'tags': tags, 'form': form})


@require_POST
def tag_create(request):
    form = TagForm(request.POST)
    if form.is_valid():
        tag = form.save(commit=False)
        tag.user = request.user
        tag.save()
        messages.success(request, f'Tag "{tag.name}" créé.')
    return redirect('projects:tags')


@require_POST
def tag_delete(request, pk):
    tag = get_object_or_404(Tag, pk=pk, user=request.user)
    tag.delete()
    messages.success(request, 'Tag supprimé.')
    return redirect('projects:tags')
