# Platform

Une plateforme personnelle multi-modules, containerisée et prête pour la production. Elle regroupe quatre outils du quotidien dans une interface unifiée : gestion de stock, suivi de candidatures, gestion de projets et agenda.

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Architecture](#architecture)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Configuration](#configuration)
- [Utilisation](#utilisation)
- [API](#api)
- [Sécurité](#sécurité)
- [Structure du projet](#structure-du-projet)

---

## Fonctionnalités

### Inventaire
- Gestion des produits par catégories avec icônes et couleurs
- Suivi du stock en temps réel par emplacement, avec seuils minimums
- Gestion des lots (batches) avec dates d'expiration
- Historique complet des mouvements de stock (entrée / sortie) avec traçabilité utilisateur
- Alertes automatiques sur les articles en rupture
- Génération et export CSV d'une liste de courses intelligente

### PostulTrack — Suivi de candidatures
- Suivi des candidatures avec 8 états (envoyée, en attente, relancée, entretien, acceptée, refusée, expirée, abandonnée)
- Vérification automatique de la disponibilité des offres d'emploi toutes les 6 heures
  - Détection d'expiration via JSON-LD JobPosting
  - Analyse HTML avec plus de 30 patterns regex pour les soft-404
  - Protection SSRF (blocage des plages IP RFC1918)
  - Stratégies spécifiques par site (HTTP 410, analyse de contenu)
- Rappels de relance programmés avec notifications quotidiennes à 8h
- Tableau de bord avec statistiques par statut

### Projets & Tâches
- Gestion de projets avec statuts : idée → planifié → en cours → terminé → archivé
- Vue Kanban par colonnes de statut
- Listes de tâches ordonnées avec suivi de progression automatique (%)
- Tags personnalisés avec couleurs
- Dates d'échéance

### Agenda
- Gestion d'événements (titre, description, lieu, couleur)
- Support des événements sur toute la journée
- Conscience du fuseau horaire
- Export au format iCalendar (.ics)

### Authentification & Administration
- Authentification JWT (access token 8h, refresh 7j avec rotation)
- Inscription et connexion par e-mail / mot de passe
- Routes protégées avec contrôle des droits (admin / utilisateur standard)
- Panneau d'administration Django

---

## Stack technique

| Couche | Technologies |
|---|---|
| **Backend** | Django 4.2, Django REST Framework 3.15, SimpleJWT |
| **Frontend** | React 18, Vite 5, React Router 6, Zustand, Axios |
| **Styling** | Tailwind CSS 3, Heroicons |
| **Base de données** | SQLite3 |
| **Serveur** | Gunicorn (2 workers), Nginx (reverse proxy + rate limiting) |
| **Tâches de fond** | APScheduler 3.10 |
| **Containerisation** | Docker, Docker Compose |
| **Autres libs** | fpdf2, icalendar, WhiteNoise + Brotli, python-decouple |

---

## Architecture

```
                        ┌───────────────────────────────┐
                        │           Nginx :80            │
                        │  Rate limiting · Security hdr  │
                        └───────┬──────────────┬─────────┘
                                │              │
                    /api, /admin│              │/  (SPA)
                                ▼              ▼
                   ┌────────────────┐  ┌──────────────────┐
                   │    Django :8000 │  │  React (Nginx)   │
                   │    Gunicorn     │  │  Static build    │
                   └───────┬────────┘  └──────────────────┘
                           │
              ┌────────────┴────────────┐
              │        APScheduler      │
              │  URL checks · Relances  │
              └────────────┬────────────┘
                           │
                   ┌───────▼───────┐
                   │    SQLite3    │
                   └───────────────┘
```

Trois services Docker orchestrés via Compose :
- **backend** — Django/Gunicorn, migrations au démarrage, utilisateur non-root
- **frontend** — build Vite multi-stage, servi par Nginx Alpine
- **nginx** — reverse proxy, rate limiting, headers de sécurité

---

## Prérequis

- [Docker](https://docs.docker.com/get-docker/) >= 24
- [Docker Compose](https://docs.docker.com/compose/) >= 2.20
- (Optionnel, pour le développement local) Python 3.11+, Node.js 20+

---

## Installation

### Avec Docker (recommandé)

```bash
# 1. Cloner le dépôt
git clone https://github.com/Nyx03/Platform.git
cd Platform

# 2. Créer le fichier d'environnement
cp .env.example .env
# Éditez .env et renseignez au minimum SECRET_KEY

# 3. Démarrer la stack
docker compose up -d

# 4. Créer un superutilisateur (première installation)
docker compose exec backend python manage.py createsuperuser
```

L'application est disponible sur **http://localhost**.

### Développement local

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp ../.env.example ../.env
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver

# Frontend (dans un autre terminal)
cd frontend
npm install
npm run dev
```

- API : http://localhost:8000
- Frontend : http://localhost:5173

---

## Configuration

Copiez `.env.example` en `.env` et adaptez les valeurs :

```env
# Obligatoire
SECRET_KEY=changez-cette-valeur-en-production
DEBUG=False
ALLOWED_HOSTS=localhost,127.0.0.1,votre-domaine.com

# Base de données
DATABASE_PATH=/app/data/db.sqlite3

# Timezone
TIME_ZONE=Europe/Paris

# CORS (frontend dev)
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173

# Intervalle de vérification des URLs (heures)
URL_CHECK_INTERVAL_HOURS=6

# Port Nginx
PORT=80

# Email (optionnel, défaut : console)
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_HOST_USER=
EMAIL_HOST_PASSWORD=
```

> **En production**, définissez impérativement `DEBUG=False` et une `SECRET_KEY` robuste (50+ caractères aléatoires).

---

## Utilisation

| URL | Description |
|---|---|
| `http://localhost/` | Application React (login) |
| `http://localhost/admin/` | Panneau d'administration Django |
| `http://localhost/api/` | API REST (racine DRF browsable) |

### Premiers pas

1. Connectez-vous avec le superutilisateur créé lors de l'installation.
2. Créez des catégories depuis **Inventaire > Catégories** (admin requis).
3. Ajoutez des produits et gérez votre stock.
4. Explorez les autres modules via la barre de navigation : PostulTrack, Projets, Agenda.

---

## API

L'API REST est disponible sous `/api/`. Toutes les routes (sauf `/api/auth/`) nécessitent un JWT Bearer token.

### Authentification

```http
POST /api/auth/login/
Content-Type: application/json

{ "username": "user", "password": "pass" }
```

Réponse :
```json
{ "access": "<token>", "refresh": "<token>" }
```

### Principaux endpoints

| Ressource | Endpoint |
|---|---|
| Auth | `/api/auth/login/` · `/api/auth/register/` · `/api/auth/token/refresh/` |
| Santé | `/api/health/` |
| Catégories | `/api/categories/` |
| Produits | `/api/products/` |
| Stock | `/api/stock/` |
| Mouvements | `/api/movements/` |
| Liste de courses | `/api/shopping-list/` |
| Candidatures | `/api/postulations/` |
| Notifications | `/api/notifications/` |
| Projets | `/api/projects/` |
| Tâches | `/api/tasks/` |
| Tags | `/api/tags/` |
| Agenda | `/api/agenda/` |

---

## Sécurité

- **JWT** avec rotation des refresh tokens (SimpleJWT)
- **CSRF** — middleware Django + cookies sécurisés en production
- **Rate limiting** Nginx — 20 req/s global, 5 req/min sur les routes d'auth
- **CORS** — origines explicitement autorisées
- **Protection SSRF** — le vérificateur d'URLs bloque les plages IP privées (RFC1918)
- **Headers HTTP** — `X-Frame-Options`, `X-XSS-Protection`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`
- **Conteneur non-root** — `appuser` dans le Dockerfile backend
- **Mots de passe** — validation Django (8 caractères minimum, liste noire)
- **Fichiers statiques** — servis par WhiteNoise avec compression Brotli

---

## Structure du projet

```
Platform/
├── backend/                  # Application Django
│   ├── config/               # Settings, URLs, WSGI
│   ├── inventory/            # Module inventaire
│   ├── postulations/         # Module PostulTrack
│   │   └── url_checker.py    # Moteur de vérification d'URLs (370 lignes)
│   ├── projects/             # Module projets & tâches
│   ├── agenda/               # Module agenda
│   ├── requirements.txt
│   ├── Dockerfile
│   └── entrypoint.sh         # Migrations + démarrage Gunicorn
├── frontend/                 # Application React
│   ├── src/
│   │   ├── pages/            # Pages par module
│   │   ├── components/       # Layout, ProtectedRoute
│   │   ├── api/              # Client Axios avec intercepteurs
│   │   └── store/            # État global Zustand
│   ├── Dockerfile            # Build multi-stage Node → Nginx
│   └── nginx.frontend.conf
├── nginx/
│   └── nginx.conf            # Reverse proxy, rate limiting, headers
├── docker-compose.yml
└── .env.example
```

---

## Licence

Ce projet est distribué sous licence MIT. Voir le fichier [LICENSE](LICENSE) pour plus de détails.
