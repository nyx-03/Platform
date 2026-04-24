from datetime import datetime, date

from django.utils import timezone as dj_tz
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Event
from .serializers import EventSerializer


class EventViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = EventSerializer
    pagination_class = None  # On filtre par plage de dates, pas besoin de pagination

    def get_queryset(self):
        qs = Event.objects.select_related('created_by')
        start = self.request.query_params.get('start')
        end = self.request.query_params.get('end')
        if start:
            qs = qs.filter(end__gte=start)
        if end:
            qs = qs.filter(start__lte=end)
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=False, methods=['post'], url_path='import')
    def import_ical(self, request):
        file = request.FILES.get('file')
        if not file:
            return Response({'detail': 'Fichier requis.'}, status=status.HTTP_400_BAD_REQUEST)
        if not file.name.lower().endswith('.ics'):
            return Response(
                {'detail': 'Format non supporté. Utilisez un fichier .ics (Google, Apple, Outlook).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            from icalendar import Calendar
        except ImportError:
            return Response(
                {'detail': 'Module icalendar non disponible.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        try:
            cal = Calendar.from_ical(file.read())
        except Exception as e:
            return Response(
                {'detail': f'Fichier iCal invalide : {e}'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        imported, skipped = 0, 0

        for component in cal.walk():
            if component.name != 'VEVENT':
                continue
            try:
                title = str(component.get('SUMMARY') or 'Sans titre')[:200]
                description = str(component.get('DESCRIPTION') or '')[:2000]
                location = str(component.get('LOCATION') or '')[:200]

                dtstart = component.get('DTSTART').dt
                dtend_prop = component.get('DTEND') or component.get('DTSTART')
                dtend = dtend_prop.dt

                if isinstance(dtstart, date) and not isinstance(dtstart, datetime):
                    # Journée entière
                    all_day = True
                    start_dt = dj_tz.make_aware(
                        datetime(dtstart.year, dtstart.month, dtstart.day, 12, 0)
                    )
                    end_dt = dj_tz.make_aware(
                        datetime(dtend.year, dtend.month, dtend.day, 12, 0)
                    )
                else:
                    all_day = False
                    start_dt = dtstart if dj_tz.is_aware(dtstart) else dj_tz.make_aware(dtstart)
                    end_dt = dtend if dj_tz.is_aware(dtend) else dj_tz.make_aware(dtend)

                Event.objects.create(
                    title=title,
                    description=description,
                    location=location,
                    start=start_dt,
                    end=end_dt,
                    all_day=all_day,
                    color='#6366f1',
                    created_by=request.user,
                )
                imported += 1

            except Exception:
                skipped += 1

        return Response({'imported': imported, 'skipped': skipped})
