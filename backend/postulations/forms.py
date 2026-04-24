from django import forms
from .models import Postulation


class PostulationForm(forms.ModelForm):
    class Meta:
        model = Postulation
        fields = [
            'entreprise', 'poste', 'url_offre', 'date_postulation',
            'statut', 'localisation', 'salaire', 'date_relance', 'notes',
        ]
        widgets = {
            'entreprise': forms.TextInput(attrs={
                'class': 'form-control', 'placeholder': 'Ex: Google, EPFL, Nestlé...', 'autofocus': True,
            }),
            'poste': forms.TextInput(attrs={
                'class': 'form-control', 'placeholder': 'Ex: Développeur Python...',
            }),
            'url_offre': forms.URLInput(attrs={'class': 'form-control', 'placeholder': 'https://...'}),
            'date_postulation': forms.DateInput(
                attrs={'class': 'form-control', 'type': 'date'}, format='%Y-%m-%d',
            ),
            'statut': forms.Select(attrs={'class': 'form-select'}),
            'localisation': forms.TextInput(attrs={
                'class': 'form-control', 'placeholder': 'Ex: Lausanne, Télétravail...',
            }),
            'salaire': forms.TextInput(attrs={
                'class': 'form-control', 'placeholder': 'Ex: 80 000 CHF, négociable...',
            }),
            'date_relance': forms.DateInput(
                attrs={'class': 'form-control', 'type': 'date'}, format='%Y-%m-%d',
            ),
            'notes': forms.Textarea(attrs={
                'class': 'form-control', 'rows': 5,
                'placeholder': 'Informations utiles, contacts, prochaines étapes...',
            }),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance.pk:
            if self.instance.date_postulation:
                self.initial['date_postulation'] = self.instance.date_postulation.strftime('%Y-%m-%d')
            if self.instance.date_relance:
                self.initial['date_relance'] = self.instance.date_relance.strftime('%Y-%m-%d')
