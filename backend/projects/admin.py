from django.contrib import admin
from .models import Project, Tag, Task


class TaskInline(admin.TabularInline):
    model = Task
    extra = 0
    fields = ('title', 'done', 'order')


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ('title', 'user', 'status', 'priority', 'due_date', 'updated_at')
    list_filter = ('status', 'priority', 'user')
    search_fields = ('title', 'description', 'user__username')
    inlines = [TaskInline]


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    list_display = ('name', 'user', 'color')
    list_filter = ('user',)


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ('title', 'project', 'done', 'order')
    list_filter = ('done', 'project__user')
