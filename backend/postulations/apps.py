from django.apps import AppConfig


class PostulationsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'postulations'
    verbose_name = 'PostulTrack'

    def ready(self):
        from . import scheduler
        scheduler.start()
