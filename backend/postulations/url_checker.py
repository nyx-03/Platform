"""
Logique de vérification des URLs des offres d'emploi.
- Protection SSRF : seules les URLs HTTP/HTTPS vers des IPs publiques sont autorisées.
- Détection expiration : analyse du contenu HTML pour les sites qui retournent 200
  même sur une annonce expirée (soft-404), via JSON-LD validThrough et patterns texte.
"""
import ipaddress
import json
import logging
import re
import socket
from datetime import datetime, timezone
from urllib.parse import urlparse

import requests
from django.utils import timezone as dj_timezone

logger = logging.getLogger(__name__)

HEADERS = {
    'User-Agent': (
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
        '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    ),
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
}
TIMEOUT = 15  # secondes

# Plages d'adresses interdites (RFC1918, loopback, link-local, etc.)
_BLOCKED_NETWORKS = [
    ipaddress.ip_network('10.0.0.0/8'),
    ipaddress.ip_network('172.16.0.0/12'),
    ipaddress.ip_network('192.168.0.0/16'),
    ipaddress.ip_network('127.0.0.0/8'),
    ipaddress.ip_network('169.254.0.0/16'),   # link-local
    ipaddress.ip_network('0.0.0.0/8'),
    ipaddress.ip_network('100.64.0.0/10'),     # shared address space
    ipaddress.ip_network('::1/128'),            # IPv6 loopback
    ipaddress.ip_network('fc00::/7'),           # IPv6 private (ULA)
    ipaddress.ip_network('fe80::/10'),          # IPv6 link-local
]

# Sites qui utilisent HTTP 410 pour les annonces expirées : code HTTP fiable,
# pas besoin d'analyser le contenu (et cela évite les faux positifs).
_HTTP_STATUS_RELIABLE = {
    'jobup.ch', 'www.jobup.ch',
    'hellowork.com', 'www.hellowork.com',
    'jobs.ch', 'www.jobs.ch',
    'linkedin.com', 'www.linkedin.com',
}

# Sites qui font des soft-404 (200 + page expirée) : analyse de contenu nécessaire.
_CONTENT_ANALYSIS_DOMAINS = {
    'indeed.com', 'fr.indeed.com', 'indeed.fr',
    'monster.fr', 'www.monster.fr',
    'welcometothejungle.com', 'www.welcometothejungle.com',
    'apec.fr', 'www.apec.fr',
    'talent.com', 'www.talent.com',
    'glassdoor.fr', 'www.glassdoor.fr',
    'rekrute.com', 'www.rekrute.com',
}

# Patterns texte signalant une annonce expirée/indisponible (insensible à la casse).
# IMPORTANT : ces patterns ne sont utilisés qu'en l'absence de JSON-LD JobPosting.
# Ils doivent être très spécifiques pour éviter les faux positifs — en particulier,
# éviter les formulations qui apparaissent sur des annonces actives comme
# "Cette offre expire le 28/04/2026" (date d'expiration future affichée sur la page).
_EXPIRED_PATTERNS = [
    r"cette offre.{0,40}n.est plus disponible",
    r"cette annonce.{0,40}n.est plus disponible",
    r"l.annonce.{0,40}n.est plus disponible",
    r"l.offre.{0,20}(a|est).{0,5}expir",      # "l'offre a expiré" / "est expirée"
    r"cette offre.{0,20}(a|est).{0,5}expir",   # "cette offre a expiré"
    r"annonce.{0,20}est.{0,5}expir",            # "annonce est expirée"
    r"offre.{0,20}est.{0,5}pourvue",            # "offre est pourvue" (passé)
    r"poste.{0,20}est.{0,5}pourvu",             # "poste est pourvu"
    r"offre.{0,20}est.{0,5}cl[oô]tur",         # "offre est clôturée"
    r"this job.{0,20}(has|is).{0,10}expired",
    r"this job.{0,20}no longer available",
    r"this position.{0,20}has been filled",
    r'class="[^"]*job-expired',                  # classe CSS explicite
    r'class="[^"]*offer-expired',
]
_EXPIRED_RE = re.compile('|'.join(_EXPIRED_PATTERNS), re.IGNORECASE)

# Regex pour extraire les blocs JSON-LD
_JSONLD_RE = re.compile(
    r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
    re.DOTALL | re.IGNORECASE,
)


def _is_safe_url(url: str) -> tuple[bool, str]:
    """
    Vérifie que l'URL est sûre à appeler (protection SSRF).
    Retourne (ok: bool, raison: str).
    """
    try:
        parsed = urlparse(url)

        if parsed.scheme not in ('http', 'https'):
            return False, f'Schéma non autorisé : {parsed.scheme}'

        hostname = parsed.hostname
        if not hostname:
            return False, 'Hostname manquant'

        try:
            ip_str = socket.gethostbyname(hostname)
            ip = ipaddress.ip_address(ip_str)
        except socket.gaierror:
            return False, f'Impossible de résoudre {hostname}'
        except ValueError:
            return False, f'Adresse IP invalide : {hostname}'

        for network in _BLOCKED_NETWORKS:
            if ip in network:
                return False, f'IP interne bloquée : {ip} ({network})'

        return True, ''
    except Exception as e:
        logger.debug('Erreur validation URL %s: %s', url, e)
        return False, str(e)


def _needs_content_analysis(url: str) -> bool:
    """
    Retourne True si l'URL appartient à un site qui fait des soft-404
    (200 + contenu expiré) et nécessite une analyse HTML.
    Les sites avec HTTP 410 fiable n'ont pas besoin d'analyse de contenu.
    """
    try:
        hostname = urlparse(url).hostname or ''
        return hostname in _CONTENT_ANALYSIS_DOMAINS
    except Exception:
        return False


def _is_direct_listing(url: str) -> bool:
    """
    Retourne True si l'URL ressemble à une fiche de poste directe
    (et non à une page de recherche/listing avec de nombreux filtres).

    Une page de résultats de recherche a typiquement plusieurs paramètres
    (region=, term=, sort=, page=...) alors qu'une fiche directe n'en a
    généralement aucun ou seulement un identifiant.
    """
    try:
        parsed = urlparse(url)
        query = parsed.query
        if not query:
            return True  # Pas de query string → URL directe

        # Compter le nombre de paramètres distincts
        params = query.split('&')
        param_keys = {p.split('=')[0] for p in params if '=' in p}
        # Plus de 2 clés distinctes → probablement une page de recherche
        return len(param_keys) <= 2
    except Exception:
        return True


def _check_content_expired(html: str) -> bool:
    """
    Analyse le HTML d'une page 200 pour détecter une annonce expirée.

    Stratégie :
    1. Cherche un bloc JSON-LD de type JobPosting.
       - Si trouvé avec validThrough dépassé → expirée.
       - Si trouvé sans validThrough (ou date future) → active, stop.
       - Si le JSON-LD est malformé mais contient "JobPosting" → assume active, stop.
    2. Seulement en l'absence de tout JobPosting JSON-LD : applique des patterns
       texte très spécifiques pour détecter les messages "n'est plus disponible".

    Retourne True si l'annonce semble expirée.
    """
    now = datetime.now(timezone.utc)
    found_job_posting = False

    for match in _JSONLD_RE.finditer(html):
        raw = match.group(1)
        try:
            data = json.loads(raw)
            if not isinstance(data, dict):
                continue
            if data.get('@type') != 'JobPosting':
                continue
            found_job_posting = True
            logger.info('[url_checker] JobPosting JSON-LD trouvé et parsé correctement')
            valid_through = data.get('validThrough')
            if valid_through:
                vt_str = valid_through.replace('Z', '+00:00')
                try:
                    vt_dt = datetime.fromisoformat(vt_str)
                    if vt_dt.tzinfo is None:
                        vt_dt = vt_dt.replace(tzinfo=timezone.utc)
                    if vt_dt < now:
                        logger.info('[url_checker] EXPIREE — validThrough dépassé : %s', valid_through)
                        return True
                    else:
                        logger.info('[url_checker] EN LIGNE — validThrough futur : %s', valid_through)
                        return False
                except ValueError:
                    logger.info('[url_checker] EN LIGNE — validThrough illisible : %s', valid_through)
                    return False
            else:
                logger.info('[url_checker] EN LIGNE — JobPosting sans validThrough')
                return False
        except json.JSONDecodeError as e:
            logger.info('[url_checker] JSON-LD malformé (%s) — raw[:80]=%r', e, raw[:80])
            if '"JobPosting"' in raw or "'JobPosting'" in raw:
                logger.info('[url_checker] EN LIGNE — JobPosting détecté dans le JSON malformé')
                found_job_posting = True

    if found_job_posting:
        logger.info('[url_checker] EN LIGNE — JobPosting trouvé (JSON malformé mais reconnu)')
        return False

    # Aucun JobPosting JSON-LD : patterns texte
    m = _EXPIRED_RE.search(html)
    if m:
        logger.info('[url_checker] EXPIREE — pattern texte trouvé : %r', m.group(0))
        return True

    logger.info('[url_checker] EN LIGNE — aucun signal d\'expiration détecté')
    return False


def _do_get(url: str) -> tuple:
    """Effectue une requête GET et retourne (code_http, html|None, ok)."""
    try:
        resp = requests.get(
            url, headers=HEADERS, timeout=TIMEOUT,
            allow_redirects=True,
        )
        return resp.status_code, resp.text, True
    except requests.exceptions.ConnectionError:
        return None, None, False
    except requests.exceptions.Timeout:
        return None, None, False
    except requests.exceptions.TooManyRedirects:
        return None, None, False
    except requests.exceptions.RequestException as e:
        logger.debug('Erreur requête GET %s: %s', url, e)
        return None, None, False


def _do_head(url: str) -> tuple:
    """Effectue une requête HEAD et retourne (code_http, ok)."""
    try:
        resp = requests.head(
            url, headers=HEADERS, timeout=TIMEOUT,
            allow_redirects=True,
        )
        return resp.status_code, True
    except requests.exceptions.RequestException as e:
        logger.debug('Erreur requête HEAD %s: %s', url, e)
        return None, False


def verifier_url(url: str) -> tuple:
    """
    Vérifie si une URL est accessible et si l'annonce est toujours active.
    Retourne (statut: str, code_http: int|None).

    Statuts possibles :
      - 'non_verifiee' : URL vide
      - 'en_ligne'     : accessible et annonce active
      - 'expiree'      : accessible (200/410) mais annonce expirée
      - 'hors_ligne'   : serveur injoignable ou 404
      - 'erreur'       : autre code HTTP >= 400 ou URL bloquée
    """
    if not url or not url.strip():
        return 'non_verifiee', None

    safe, raison = _is_safe_url(url)
    if not safe:
        logger.warning('URL bloquée (SSRF) : %s — %s', url, raison)
        return 'erreur', None

    # Analyse de contenu uniquement pour les sites à soft-404, sur URLs directes
    analyze_content = _needs_content_analysis(url) and _is_direct_listing(url)

    if analyze_content:
        code, html, ok = _do_get(url)
    else:
        code, ok = _do_head(url)
        html = None
        if ok and code == 405:
            code, html, ok = _do_get(url)

    if not ok:
        return 'hors_ligne', None

    # 410 Gone = annonce définitivement retirée
    if code == 410:
        return 'expiree', code

    if code == 404:
        return 'hors_ligne', code

    if 200 <= code < 400:
        if analyze_content and html and _check_content_expired(html):
            return 'expiree', code
        return 'en_ligne', code

    if code >= 400:
        return 'erreur', code

    return 'en_ligne', code


def verifier_url_single(postulation) -> None:
    """Vérifie l'URL d'une postulation et met à jour ses champs."""
    if not postulation.has_url:
        return

    ancien_statut = postulation.url_statut
    nouveau_statut, code = verifier_url(postulation.url_offre)

    postulation.url_statut = nouveau_statut
    postulation.url_code_http = code
    postulation.url_derniere_verif = dj_timezone.now()
    postulation.save(update_fields=['url_statut', 'url_code_http', 'url_derniere_verif'])

    _creer_notification_si_changement(postulation, ancien_statut, nouveau_statut, code)

    logger.info(
        'URL vérifiée : %s → %s (HTTP %s) [%s — %s]',
        ancien_statut, nouveau_statut, code,
        postulation.entreprise, postulation.poste,
    )


def _creer_notification_si_changement(postulation, ancien, nouveau, code):
    """Crée une notification uniquement si le statut URL a changé."""
    from .models import Notification

    if ancien == nouveau:
        return

    if nouveau == 'expiree' and ancien not in ('expiree', 'hors_ligne'):
        Notification.objects.create(
            postulation=postulation,
            type_notif='url_hors_ligne',
            message=(
                f'L\'annonce pour "{postulation.poste}" chez {postulation.entreprise} '
                f'est expirée ou n\'est plus disponible.'
            ),
        )
    elif nouveau == 'hors_ligne' and ancien not in ('hors_ligne', 'expiree'):
        Notification.objects.create(
            postulation=postulation,
            type_notif='url_hors_ligne',
            message=(
                f'L\'annonce pour "{postulation.poste}" chez {postulation.entreprise} '
                f'semble hors ligne (code HTTP : {code or "connexion impossible"}).'
            ),
        )
    elif nouveau == 'en_ligne' and ancien in ('hors_ligne', 'expiree', 'erreur'):
        Notification.objects.create(
            postulation=postulation,
            type_notif='url_en_ligne',
            message=(
                f'L\'annonce pour "{postulation.poste}" chez {postulation.entreprise} '
                f'est à nouveau accessible (code HTTP : {code}).'
            ),
        )
