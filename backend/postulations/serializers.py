from rest_framework import serializers
from .models import Notification, Postulation


class NotificationSerializer(serializers.ModelSerializer):
    icon = serializers.ReadOnlyField()
    color = serializers.ReadOnlyField()
    postulation_entreprise = serializers.CharField(source='postulation.entreprise', read_only=True)
    postulation_poste = serializers.CharField(source='postulation.poste', read_only=True)

    class Meta:
        model = Notification
        fields = [
            'id', 'postulation', 'postulation_entreprise', 'postulation_poste',
            'type_notif', 'message', 'lue', 'created_at', 'icon', 'color',
        ]
        read_only_fields = ['id', 'created_at']


class PostulationSerializer(serializers.ModelSerializer):
    statut_color = serializers.ReadOnlyField()
    has_url = serializers.ReadOnlyField()
    relance_overdue = serializers.ReadOnlyField()

    class Meta:
        model = Postulation
        fields = [
            'id', 'entreprise', 'poste', 'url_offre', 'date_postulation',
            'localisation', 'salaire', 'notes', 'date_relance', 'statut',
            'url_statut', 'url_derniere_verif', 'url_code_http',
            'created_at', 'updated_at',
            'statut_color', 'has_url', 'relance_overdue',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'url_statut', 'url_derniere_verif', 'url_code_http']


class PostulationDetailSerializer(PostulationSerializer):
    notifications = NotificationSerializer(many=True, read_only=True)

    class Meta(PostulationSerializer.Meta):
        fields = PostulationSerializer.Meta.fields + ['notifications']
