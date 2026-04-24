from django.conf import settings
from django.shortcuts import redirect


class LoginRequiredMiddleware:
    EXEMPT_PREFIXES = ('/login/', '/admin/', '/static/', '/api/')

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not request.user.is_authenticated:
            path = request.path_info
            if not any(path.startswith(p) for p in self.EXEMPT_PREFIXES):
                login_url = getattr(settings, 'LOGIN_URL', '/login/')
                return redirect(f'{login_url}?next={path}')
        return self.get_response(request)
