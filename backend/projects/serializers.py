from rest_framework import serializers
from .models import Project, Tag, Task


class TagSerializer(serializers.ModelSerializer):
    project_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Tag
        fields = ['id', 'name', 'color', 'project_count']
        read_only_fields = ['id']


class TaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = ['id', 'title', 'done', 'order', 'created_at']
        read_only_fields = ['id', 'created_at', 'order']


class ProjectSerializer(serializers.ModelSerializer):
    tags = TagSerializer(many=True, read_only=True)
    tag_ids = serializers.PrimaryKeyRelatedField(
        many=True, write_only=True, queryset=Tag.objects.all(), source='tags', required=False
    )
    status_color = serializers.ReadOnlyField()
    priority_color = serializers.ReadOnlyField()
    tasks_count = serializers.ReadOnlyField()
    tasks_done_count = serializers.ReadOnlyField()
    progress = serializers.ReadOnlyField()

    class Meta:
        model = Project
        fields = [
            'id', 'title', 'description', 'status', 'priority',
            'tags', 'tag_ids', 'due_date', 'created_at', 'updated_at',
            'status_color', 'priority_color', 'tasks_count', 'tasks_done_count', 'progress',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def validate_tag_ids(self, tags):
        user = self.context['request'].user
        for tag in tags:
            if tag.user != user:
                raise serializers.ValidationError('Tag invalide.')
        return tags


class ProjectDetailSerializer(ProjectSerializer):
    tasks = TaskSerializer(many=True, read_only=True)

    class Meta(ProjectSerializer.Meta):
        fields = ProjectSerializer.Meta.fields + ['tasks']
