from datetime import date, timedelta

from django.db.models import Count, Q
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.viewsets import ModelViewSet

from .models import Notification, Postulation
from .serializers import NotificationSerializer, PostulationDetailSerializer, PostulationSerializer


class PostulationViewSet(ModelViewSet):
    serializer_class = PostulationSerializer

    def get_queryset(self):
        qs = Postulation.objects.filter(user=self.request.user)

        statut = self.request.query_params.get('statut')
        if statut:
            qs = qs.filter(statut=statut)

        url_statut = self.request.query_params.get('url_statut')
        if url_statut:
            qs = qs.filter(url_statut=url_statut)

        q = self.request.query_params.get('q')
        if q:
            qs = qs.filter(Q(entreprise__icontains=q) | Q(poste__icontains=q) | Q(notes__icontains=q))

        sort = self.request.query_params.get('sort', '-date_postulation')
        allowed = ['date_postulation', '-date_postulation', 'entreprise', '-entreprise', 'statut', '-statut']
        if sort in allowed:
            qs = qs.order_by(sort)

        return qs

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return PostulationDetailSerializer
        return PostulationSerializer

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['post'], url_path='check-url')
    def check_url(self, request, pk=None):
        postulation = self.get_object()
        if not postulation.has_url:
            return Response({'detail': 'Pas d\'URL à vérifier.'}, status=400)
        from .url_checker import verifier_url_single
        url_statut, code = verifier_url_single(postulation.url_offre)
        from django.utils import timezone
        postulation.url_statut = url_statut
        postulation.url_code_http = code
        postulation.url_derniere_verif = timezone.now()
        postulation.save(update_fields=['url_statut', 'url_code_http', 'url_derniere_verif'])
        return Response({'url_statut': url_statut, 'url_code_http': code})

    @action(detail=False, methods=['post'], url_path='check-all-urls')
    def check_all_urls(self, request):
        import threading
        from .scheduler import check_all_urls
        t = threading.Thread(target=check_all_urls, kwargs={'user_id': request.user.id}, daemon=True)
        t.start()
        return Response({'detail': 'Vérification lancée en arrière-plan.'})

    @action(detail=False, methods=['get'], url_path='stats')
    def stats(self, request):
        qs = Postulation.objects.filter(user=request.user)
        today = date.today()

        total = qs.count()
        by_statut = dict(qs.values_list('statut').annotate(c=Count('id')))
        url_ok = qs.filter(url_statut='en_ligne').count()
        url_hors_ligne = qs.filter(url_statut='hors_ligne').count()
        relances_overdue = qs.filter(date_relance__lt=today, statut__in=['envoyee', 'en_attente', 'relancee']).count()
        relances_soon = qs.filter(
            date_relance__gte=today,
            date_relance__lte=today + timedelta(days=7),
            statut__in=['envoyee', 'en_attente', 'relancee']
        ).count()

        # Tendance 6 mois
        months = []
        for i in range(5, -1, -1):
            ref = today.replace(day=1) - timedelta(days=i * 28)
            label = ref.strftime('%b')
            count = qs.filter(date_postulation__year=ref.year, date_postulation__month=ref.month).count()
            months.append({'month': label, 'count': count})

        recentes = PostulationSerializer(qs.order_by('-date_postulation')[:5], many=True).data
        notifs = Notification.objects.filter(
            postulation__user=request.user, lue=False
        ).order_by('-created_at')[:6]

        return Response({
            'total': total,
            'by_statut': by_statut,
            'url_ok': url_ok,
            'url_hors_ligne': url_hors_ligne,
            'relances_overdue': relances_overdue,
            'relances_soon': relances_soon,
            'trend': months,
            'recentes': recentes,
            'notifications': NotificationSerializer(notifs, many=True).data,
        })


class NotificationViewSet(ModelViewSet):
    serializer_class = NotificationSerializer
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        qs = Notification.objects.filter(postulation__user=self.request.user)
        type_notif = self.request.query_params.get('type')
        if type_notif:
            qs = qs.filter(type_notif=type_notif)
        lue = self.request.query_params.get('lue')
        if lue == 'false':
            qs = qs.filter(lue=False)
        elif lue == 'true':
            qs = qs.filter(lue=True)
        return qs.order_by('-created_at')

    @action(detail=True, methods=['post'], url_path='read')
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.lue = True
        notif.save(update_fields=['lue'])
        return Response({'lue': True})

    @action(detail=False, methods=['post'], url_path='read-all')
    def read_all(self, request):
        Notification.objects.filter(postulation__user=request.user, lue=False).update(lue=True)
        return Response({'detail': 'Toutes les notifications marquées comme lues.'})

    @action(detail=False, methods=['get'], url_path='unread-count')
    def unread_count(self, request):
        count = Notification.objects.filter(postulation__user=request.user, lue=False).count()
        return Response({'count': count})
