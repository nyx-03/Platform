from django.contrib import admin
from django.utils.html import format_html
from .models import Notification, Postulation


@admin.register(Postulation)
class PostulationAdmin(admin.ModelAdmin):
    list_display = ('poste', 'entreprise', 'user', 'date_postulation', 'statut_badge', 'url_statut_badge')
    list_filter = ('statut', 'url_statut', 'date_postulation', 'user')
    search_fields = ('entreprise', 'poste', 'notes', 'user__username')
    readonly_fields = ('url_statut', 'url_code_http', 'url_derniere_verif', 'created_at', 'updated_at')
    date_hierarchy = 'date_postulation'

    COLORS = {
        'envoyee': '#0ea5e9', 'en_attente': '#f59e0b', 'relancee': '#8b5cf6',
        'entretien': '#3b82f6', 'acceptee': '#22c55e', 'refusee': '#ef4444',
        'abandonnee': '#94a3b8',
    }

    def statut_badge(self, obj):
        color = self.COLORS.get(obj.statut, '#94a3b8')
        return format_html(
            '<span style="background:{};color:white;padding:2px 8px;border-radius:4px;font-size:12px">{}</span>',
            color, obj.get_statut_display()
        )
    statut_badge.short_description = 'Statut'

    def url_statut_badge(self, obj):
        colors = {'en_ligne': '#22c55e', 'hors_ligne': '#ef4444', 'non_verifiee': '#94a3b8', 'erreur': '#f59e0b'}
        color = colors.get(obj.url_statut, '#94a3b8')
        return format_html(
            '<span style="background:{};color:white;padding:2px 8px;border-radius:4px;font-size:12px">{}</span>',
            color, obj.get_url_statut_display()
        )
    url_statut_badge.short_description = 'URL'


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('type_notif', 'postulation', 'lue', 'created_at')
    list_filter = ('type_notif', 'lue')
    search_fields = ('message', 'postulation__entreprise')
    actions = ['mark_as_read']

    def mark_as_read(self, request, queryset):
        queryset.update(lue=True)
    mark_as_read.short_description = 'Marquer comme lues'
