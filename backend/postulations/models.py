from datetime import date

from django.contrib.auth.models import User
from django.db import models


class Postulation(models.Model):

    STATUT_CHOICES = [
        ('envoyee', 'Envoyée'),
        ('en_attente', 'En attente de réponse'),
        ('relancee', 'Relancée'),
        ('entretien', 'Entretien obtenu'),
        ('acceptee', 'Acceptée'),
        ('refusee', 'Refusée'),
        ('expiree', 'Expirée'),
        ('abandonnee', 'Abandonnée'),
    ]

    URL_STATUS_CHOICES = [
        ('non_verifiee', 'Non vérifiée'),
        ('en_ligne', 'En ligne'),
        ('expiree', 'Expirée'),
        ('hors_ligne', 'Hors ligne'),
        ('erreur', 'Erreur'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='postulations')

    # Informations principales
    entreprise = models.CharField('Entreprise', max_length=200)
    poste = models.CharField('Poste', max_length=200)
    url_offre = models.URLField("URL de l'offre", max_length=2000, blank=True, null=True)
    date_postulation = models.DateField('Date de postulation', default=date.today)
    localisation = models.CharField('Localisation', max_length=200, blank=True)
    salaire = models.CharField('Salaire', max_length=100, blank=True,
                               help_text='Ex: 50 000 CHF, 45k€, négociable')
    notes = models.TextField('Notes', blank=True)
    date_relance = models.DateField('Date de relance', blank=True, null=True,
                                    help_text='Date à laquelle vous souhaitez relancer')

    statut = models.CharField('Statut', max_length=20, choices=STATUT_CHOICES,
                               default='envoyee', db_index=True)

    url_statut = models.CharField('Statut URL', max_length=20, choices=URL_STATUS_CHOICES,
                                   default='non_verifiee', db_index=True)
    url_derniere_verif = models.DateTimeField('Dernière vérification', blank=True, null=True)
    url_code_http = models.PositiveSmallIntegerField('Code HTTP', blank=True, null=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date_postulation', '-created_at']
        verbose_name = 'Postulation'
        verbose_name_plural = 'Postulations'
        indexes = [
            models.Index(fields=['date_postulation'], name='idx_postulation_date'),
            models.Index(fields=['statut', 'date_relance'], name='idx_statut_relance'),
            models.Index(fields=['user', 'statut'], name='idx_user_statut'),
        ]

    def __str__(self):
        return f'{self.poste} — {self.entreprise}'

    @property
    def has_url(self):
        return bool(self.url_offre and self.url_offre.strip())

    @property
    def relance_overdue(self):
        if self.date_relance and self.statut in ('envoyee', 'en_attente', 'relancee'):
            return self.date_relance < date.today()
        return False

    @property
    def statut_color(self):
        colors = {
            'envoyee': 'info',
            'en_attente': 'warning',
            'relancee': 'purple',
            'entretien': 'primary',
            'acceptee': 'success',
            'refusee': 'danger',
            'abandonnee': 'secondary',
        }
        return colors.get(self.statut, 'secondary')


class Notification(models.Model):

    TYPE_CHOICES = [
        ('url_hors_ligne', 'URL hors ligne'),
        ('url_en_ligne', 'URL revenue en ligne'),
        ('relance', 'Rappel de relance'),
        ('info', 'Information'),
    ]

    postulation = models.ForeignKey(
        Postulation, on_delete=models.CASCADE,
        related_name='notifications', verbose_name='Postulation'
    )
    type_notif = models.CharField('Type', max_length=20, choices=TYPE_CHOICES)
    message = models.TextField('Message')
    lue = models.BooleanField('Lue', default=False)
    created_at = models.DateTimeField('Date', auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'Notification'
        verbose_name_plural = 'Notifications'

    def __str__(self):
        return f'[{self.get_type_notif_display()}] {self.postulation}'

    @property
    def icon(self):
        icons = {
            'url_hors_ligne': 'bi-wifi-off',
            'url_en_ligne': 'bi-wifi',
            'relance': 'bi-alarm',
            'info': 'bi-info-circle',
        }
        return icons.get(self.type_notif, 'bi-bell')

    @property
    def color(self):
        colors = {
            'url_hors_ligne': 'danger',
            'url_en_ligne': 'success',
            'relance': 'warning',
            'info': 'info',
        }
        return colors.get(self.type_notif, 'secondary')
