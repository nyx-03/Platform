from django.contrib.auth.models import User
from django.db import models


class Tag(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='tags')
    name = models.CharField(max_length=50)
    color = models.CharField(max_length=20, default='#6366f1')

    class Meta:
        ordering = ['name']
        unique_together = [('user', 'name')]

    def __str__(self):
        return self.name


class Project(models.Model):
    STATUS_CHOICES = [
        ('idea', 'Idée'),
        ('planned', 'Planifié'),
        ('in_progress', 'En cours'),
        ('done', 'Terminé'),
        ('archived', 'Archivé'),
    ]
    PRIORITY_CHOICES = [
        ('low', 'Faible'),
        ('medium', 'Moyenne'),
        ('high', 'Haute'),
    ]
    STATUS_COLORS = {
        'idea': 'secondary',
        'planned': 'info',
        'in_progress': 'primary',
        'done': 'success',
        'archived': 'dark',
    }
    PRIORITY_COLORS = {
        'low': 'secondary',
        'medium': 'warning',
        'high': 'danger',
    }

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='projects')
    title = models.CharField('Titre', max_length=200)
    description = models.TextField('Description', blank=True)
    status = models.CharField('Statut', max_length=20, choices=STATUS_CHOICES, default='idea', db_index=True)
    priority = models.CharField('Priorité', max_length=10, choices=PRIORITY_CHOICES, default='medium')
    tags = models.ManyToManyField(Tag, blank=True, related_name='projects')
    due_date = models.DateField('Échéance', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']
        verbose_name = 'Projet'
        verbose_name_plural = 'Projets'

    def __str__(self):
        return self.title

    @property
    def status_color(self):
        return self.STATUS_COLORS.get(self.status, 'secondary')

    @property
    def priority_color(self):
        return self.PRIORITY_COLORS.get(self.priority, 'secondary')

    @property
    def tasks_count(self):
        return self.tasks.count()

    @property
    def tasks_done_count(self):
        return self.tasks.filter(done=True).count()

    @property
    def progress(self):
        total = self.tasks_count
        if total == 0:
            return 0
        return round(self.tasks_done_count / total * 100)


class Task(models.Model):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='tasks')
    title = models.CharField('Tâche', max_length=300)
    done = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'created_at']

    def __str__(self):
        return self.title
