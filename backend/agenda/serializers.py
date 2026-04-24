from rest_framework import serializers

from .models import Event


class EventSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = Event
        fields = [
            'id', 'title', 'description', 'location',
            'start', 'end', 'all_day', 'color',
            'created_by_name', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'created_by_name', 'created_at', 'updated_at']
