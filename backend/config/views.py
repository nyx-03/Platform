from django.contrib.auth import authenticate, login, get_user_model
from django.contrib import messages
from django.http import HttpResponseRedirect
from django.shortcuts import render

User = get_user_model()


def auth_page(request):
    if request.user.is_authenticated:
        return HttpResponseRedirect('/postulations/')

    active_tab = 'login'

    if request.method == 'POST':
        action = request.POST.get('action', 'login')

        if action == 'login':
            username = request.POST.get('username', '').strip()
            password = request.POST.get('password', '')
            user = authenticate(request, username=username, password=password)
            if user:
                login(request, user)
                next_url = request.POST.get('next') or '/postulations/'
                return HttpResponseRedirect(next_url)
            messages.error(request, 'Identifiants incorrects. Veuillez réessayer.')
            active_tab = 'login'

        elif action == 'register':
            active_tab = 'register'
            username = request.POST.get('reg_username', '').strip()
            email = request.POST.get('reg_email', '').strip()
            password1 = request.POST.get('reg_password1', '')
            password2 = request.POST.get('reg_password2', '')

            if not username:
                messages.error(request, 'L\'identifiant est requis.')
            elif User.objects.filter(username=username).exists():
                messages.error(request, 'Cet identifiant est déjà pris.')
            elif password1 != password2:
                messages.error(request, 'Les mots de passe ne correspondent pas.')
            elif len(password1) < 8:
                messages.error(request, 'Le mot de passe doit contenir au moins 8 caractères.')
            else:
                user = User.objects.create_user(username=username, email=email, password=password1)
                login(request, user)
                return HttpResponseRedirect('/postulations/')

    return render(request, 'registration/login.html', {'active_tab': active_tab})
