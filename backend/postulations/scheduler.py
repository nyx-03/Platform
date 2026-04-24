import logging
import time
from datetime import date, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger
from django.conf import settings

logger = logging.getLogger(__name__)
_scheduler = None


def check_all_urls(user_id=None):
    from .models import Postulation
    from .url_checker import verifier_url_single

    statuts_actifs = ['envoyee', 'en_attente', 'relancee', 'entretien']
    qs = Postulation.objects.filter(
        url_offre__isnull=False,
        statut__in=statuts_actifs,
    ).exclude(url_offre='')
    if user_id:
        qs = qs.filter(user_id=user_id)

    total = qs.count()
    logger.info('Vérification URLs: %d postulations', total)

    for i, p in enumerate(qs, 1):
        try:
            verifier_url_single(p)
        except Exception as e:
            logger.error('Erreur vérification URL pour %s: %s', p, e)
        if i < total:
            time.sleep(1.5)

    logger.info('Vérification URLs terminée: %d traitées', total)
    try:
        from django.db import connection
        connection.close()
    except Exception:
        pass


def check_relances():
    from .models import Notification, Postulation

    aujourd_hui = date.today()
    demain = aujourd_hui + timedelta(days=1)

    candidatures = Postulation.objects.filter(
        date_relance__in=[aujourd_hui, demain],
        statut__in=['envoyee', 'en_attente', 'relancee'],
    )

    for p in candidatures:
        existe = Notification.objects.filter(
            postulation=p,
            type_notif='relance',
            created_at__date=aujourd_hui,
        ).exists()
        if not existe:
            quand = "aujourd'hui" if p.date_relance == aujourd_hui else 'demain'
            Notification.objects.create(
                postulation=p,
                type_notif='relance',
                message=(
                    f'Rappel : pensez à relancer {p.entreprise} '
                    f'pour le poste "{p.poste}" {quand}.'
                ),
            )
    try:
        from django.db import connection
        connection.close()
    except Exception:
        pass


def start():
    global _scheduler
    if _scheduler is not None:
        return

    interval_hours = getattr(settings, 'URL_CHECK_INTERVAL_HOURS', 6)

    _scheduler = BackgroundScheduler(
        timezone=getattr(settings, 'TIME_ZONE', 'Europe/Paris'),
        job_defaults={'misfire_grace_time': 600},
    )
    _scheduler.add_job(
        check_all_urls,
        trigger=IntervalTrigger(hours=interval_hours),
        id='check_all_urls',
        replace_existing=True,
    )
    _scheduler.add_job(
        check_relances,
        trigger=CronTrigger(hour=8, minute=0),
        id='check_relances',
        replace_existing=True,
    )
    try:
        _scheduler.start()
        logger.info('Scheduler démarré — URLs vérifiées toutes les %dh', interval_hours)
    except Exception as e:
        logger.error('Impossible de démarrer le scheduler: %s', e)
        _scheduler = None


def stop():
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
