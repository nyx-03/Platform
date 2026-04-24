import json
from datetime import date, timedelta

from django.contrib import messages
from django.core.paginator import Paginator
from django.db.models import Count, Q
from django.db.models.functions import TruncMonth
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST

from .forms import PostulationForm
from .models import Notification, Postulation
from .url_checker import verifier_url_single

MOIS_FR = {
    1: 'Jan', 2: 'Fév', 3: 'Mar', 4: 'Avr', 5: 'Mai', 6: 'Juin',
    7: 'Juil', 8: 'Août', 9: 'Sep', 10: 'Oct', 11: 'Nov', 12: 'Déc',
}

STATUT_COLORS = {
    'envoyee': '#0ea5e9',
    'en_attente': '#f59e0b',
    'relancee': '#8b5cf6',
    'entretien': '#3b82f6',
    'acceptee': '#22c55e',
    'refusee': '#ef4444',
    'expiree': '#f97316',
    'abandonnee': '#94a3b8',
}


def dashboard(request):
    today = date.today()
    qs_user = Postulation.objects.filter(user=request.user)

    stats = qs_user.aggregate(
        total=Count('id'),
        envoyee=Count('id', filter=Q(statut='envoyee')),
        en_attente=Count('id', filter=Q(statut='en_attente')),
        relancee=Count('id', filter=Q(statut='relancee')),
        entretien=Count('id', filter=Q(statut='entretien')),
        acceptee=Count('id', filter=Q(statut='acceptee')),
        refusee=Count('id', filter=Q(statut='refusee')),
        expiree=Count('id', filter=Q(statut='expiree')),
        abandonnee=Count('id', filter=Q(statut='abandonnee')),
        url_en_ligne=Count('id', filter=Q(url_statut='en_ligne')),
        url_hors_ligne=Count('id', filter=Q(url_statut='hors_ligne')),
        url_non_verifiee=Count('id', filter=Q(url_statut='non_verifiee')),
        relances_imminentes=Count('id', filter=Q(
            date_relance__gte=today,
            date_relance__lte=today + timedelta(days=7),
            statut__in=['envoyee', 'en_attente', 'relancee'],
        )),
        relances_retard=Count('id', filter=Q(
            date_relance__lt=today,
            statut__in=['envoyee', 'en_attente', 'relancee'],
        )),
    )

    total = stats['total']
    avec_reponse = stats['acceptee'] + stats['refusee']
    taux_reponse = round(avec_reponse / total * 100) if total else 0
    taux_acceptation = round(stats['acceptee'] / avec_reponse * 100) if avec_reponse else 0

    m_debut = today.month - 5
    y_debut = today.year
    if m_debut <= 0:
        m_debut += 12
        y_debut -= 1
    six_mois_ago = date(y_debut, m_debut, 1)

    monthly_qs = (
        qs_user
        .filter(date_postulation__gte=six_mois_ago)
        .annotate(mois=TruncMonth('date_postulation'))
        .values('mois')
        .annotate(count=Count('id'))
        .order_by('mois')
    )
    monthly_dict = {(r['mois'].year, r['mois'].month): r['count'] for r in monthly_qs}

    month_labels, month_data = [], []
    for i in range(5, -1, -1):
        m = today.month - i
        y = today.year
        while m <= 0:
            m += 12
            y -= 1
        month_labels.append(f'{MOIS_FR[m]} {y}')
        month_data.append(monthly_dict.get((y, m), 0))

    statut_order = [
        ('envoyee', 'Envoyée'), ('en_attente', 'En attente'), ('relancee', 'Relancée'),
        ('entretien', 'Entretien'), ('acceptee', 'Acceptée'), ('refusee', 'Refusée'),
        ('expiree', 'Expirée'), ('abandonnee', 'Abandonnée'),
    ]
    chart_statut_labels = [s[1] for s in statut_order]
    chart_statut_data = [stats.get(s[0], 0) for s in statut_order]
    chart_statut_colors = [STATUT_COLORS[s[0]] for s in statut_order]

    recent_notifications = (
        Notification.objects
        .filter(lue=False, postulation__user=request.user)
        .select_related('postulation')[:6]
    )
    recent_postulations = qs_user.only(
        'id', 'poste', 'entreprise', 'date_postulation', 'statut', 'url_statut',
    )[:5]

    context = {
        **stats,
        'taux_reponse': taux_reponse,
        'taux_acceptation': taux_acceptation,
        'chart_month_labels': json.dumps(month_labels),
        'chart_month_data': json.dumps(month_data),
        'chart_statut_labels': json.dumps(chart_statut_labels),
        'chart_statut_data': json.dumps(chart_statut_data),
        'chart_statut_colors': json.dumps(chart_statut_colors),
        'recent_notifications': recent_notifications,
        'recent_postulations': recent_postulations,
    }
    return render(request, 'postulations/dashboard.html', context)


def postulation_list(request):
    qs = Postulation.objects.filter(user=request.user)

    statut_f = request.GET.get('statut', '')
    url_statut_f = request.GET.get('url_statut', '')
    q_f = request.GET.get('q', '').strip()
    from_date_f = request.GET.get('from_date', '')
    to_date_f = request.GET.get('to_date', '')
    sort_f = request.GET.get('sort', '-date_postulation')

    VALID_SORTS = {
        '-date_postulation', 'date_postulation',
        'entreprise', '-entreprise',
        'statut', '-statut',
    }
    if sort_f not in VALID_SORTS:
        sort_f = '-date_postulation'

    if statut_f:
        qs = qs.filter(statut=statut_f)
    if url_statut_f:
        qs = qs.filter(url_statut=url_statut_f)
    if q_f:
        qs = qs.filter(Q(entreprise__icontains=q_f) | Q(poste__icontains=q_f))
    if from_date_f:
        try:
            qs = qs.filter(date_postulation__gte=from_date_f)
        except Exception:
            pass
    if to_date_f:
        try:
            qs = qs.filter(date_postulation__lte=to_date_f)
        except Exception:
            pass

    qs = qs.order_by(sort_f)
    total_filtered = qs.count()

    paginator = Paginator(qs, 20)
    page = request.GET.get('page', 1)
    postulations = paginator.get_page(page)

    return render(request, 'postulations/list.html', {
        'postulations': postulations,
        'total_filtered': total_filtered,
        'statut_f': statut_f,
        'url_statut_f': url_statut_f,
        'q_f': q_f,
        'from_date_f': from_date_f,
        'to_date_f': to_date_f,
        'sort_f': sort_f,
        'statut_choices': Postulation.STATUT_CHOICES,
        'url_statut_choices': Postulation.URL_STATUS_CHOICES,
    })


def postulation_detail(request, pk):
    postulation = get_object_or_404(Postulation, pk=pk, user=request.user)
    notifs = postulation.notifications.all()[:10]
    return render(request, 'postulations/detail.html', {
        'postulation': postulation,
        'notifs': notifs,
    })


def postulation_create(request):
    if request.method == 'POST':
        form = PostulationForm(request.POST)
        if form.is_valid():
            p = form.save(commit=False)
            p.user = request.user
            p.save()
            messages.success(
                request,
                f'Postulation pour "{p.poste}" chez {p.entreprise} créée avec succès.'
            )
            return redirect('postulations:detail', pk=p.pk)
    else:
        form = PostulationForm(initial={'date_postulation': date.today()})

    return render(request, 'postulations/form.html', {
        'form': form,
        'action': 'Créer',
        'page_title': 'Nouvelle postulation',
    })


def postulation_update(request, pk):
    postulation = get_object_or_404(Postulation, pk=pk, user=request.user)
    if request.method == 'POST':
        form = PostulationForm(request.POST, instance=postulation)
        if form.is_valid():
            form.save()
            messages.success(request, 'Postulation mise à jour avec succès.')
            return redirect('postulations:detail', pk=postulation.pk)
    else:
        form = PostulationForm(instance=postulation)

    return render(request, 'postulations/form.html', {
        'form': form,
        'postulation': postulation,
        'action': 'Modifier',
        'page_title': f'Modifier — {postulation.poste}',
    })


def postulation_delete(request, pk):
    postulation = get_object_or_404(Postulation, pk=pk, user=request.user)
    if request.method == 'POST':
        label = str(postulation)
        postulation.delete()
        messages.success(request, f'Postulation "{label}" supprimée.')
        return redirect('postulations:list')

    return render(request, 'postulations/confirm_delete.html', {
        'postulation': postulation,
    })


def check_url_single(request, pk):
    postulation = get_object_or_404(Postulation, pk=pk, user=request.user)
    if postulation.has_url:
        verifier_url_single(postulation)
        code = postulation.url_code_http or 'N/A'
        statut_label = postulation.get_url_statut_display()
        messages.success(request, f'URL vérifiée : {statut_label} (HTTP {code})')
    else:
        messages.warning(request, 'Aucune URL associée à cette postulation.')
    return redirect('postulations:detail', pk=pk)


@require_POST
def check_all_urls(request):
    import threading
    from .scheduler import check_all_urls as _check_all

    def run():
        try:
            _check_all(user_id=request.user.id)
        finally:
            try:
                from django.db import connection
                connection.close()
            except Exception:
                pass

    threading.Thread(target=run, daemon=True).start()
    messages.success(
        request,
        'Vérification des URLs lancée en arrière-plan. '
        'Revenez dans quelques instants pour voir les résultats.'
    )
    return redirect('postulations:dashboard')


def notifications_list(request):
    type_f = request.GET.get('type', '')
    show_read = request.GET.get('show_read', '')

    qs = Notification.objects.filter(postulation__user=request.user).select_related('postulation')

    if type_f:
        qs = qs.filter(type_notif=type_f)
    if not show_read:
        qs = qs.filter(lue=False)

    paginator = Paginator(qs, 20)
    page = request.GET.get('page', 1)
    notifs = paginator.get_page(page)

    return render(request, 'postulations/notifications.html', {
        'notifs': notifs,
        'type_f': type_f,
        'show_read': show_read,
        'type_choices': Notification.TYPE_CHOICES,
        'unread_count': Notification.objects.filter(postulation__user=request.user, lue=False).count(),
    })


@require_POST
def mark_notification_read(request, pk):
    notif = get_object_or_404(Notification, pk=pk, postulation__user=request.user)
    notif.lue = True
    notif.save(update_fields=['lue'])
    referer = request.META.get('HTTP_REFERER', '')
    if referer:
        from urllib.parse import urlparse
        parsed = urlparse(referer)
        if not parsed.netloc or parsed.netloc == request.get_host():
            return redirect(referer)
    return redirect('postulations:notifications')


@require_POST
def mark_all_read(request):
    count = Notification.objects.filter(postulation__user=request.user, lue=False).update(lue=True)
    messages.success(request, f'{count} notification(s) marquée(s) comme lues.')
    return redirect('postulations:notifications')
