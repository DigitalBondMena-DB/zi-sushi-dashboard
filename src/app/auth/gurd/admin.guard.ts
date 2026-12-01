import { isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const adminGuard: CanActivateFn = () => {
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  try {
    const rawUser = localStorage.getItem('user');
    if (!rawUser) {
      router.navigate(['/login']);
      return false;
    }

    const user = JSON.parse(rawUser);
    const role = String(user?.role || '').toLowerCase();
    if (role === 'super-admin' || role === 'admin') {
      return true;
    }
  } catch {
    router.navigate(['/dashboard']);
    return false;
  }

  router.navigate(['/dashboard']);
  return false;
};
