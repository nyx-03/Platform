from django.core.cache import cache
from .models import Notification


def global_context(request):
    if not request.user.is_authenticated:
        return {'notif_count': 0}
    cache_key = f'notif_unread_{request.user.id}'
    notif_count = cache.get(cache_key)
    if notif_count is None:
        notif_count = Notification.objects.filter(
            postulation__user=request.user, lue=False
        ).count()
        cache.set(cache_key, notif_count, 30)
    return {'notif_count': notif_count}
