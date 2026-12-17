export type AppRoute =
  | 'landing'
  | 'signin'
  | 'signup'
  | 'forgot-password'
  | 'wallet'
  | 'profile'
  | 'admin'
  | 'privacy'
  | 'terms';

interface RouteSeoMeta {
  title: string;
  description: string;
  canonicalPath: string;
  robots: string;
}

const ROUTE_META: Record<AppRoute, RouteSeoMeta> = {
  landing: {
    title: 'tocket — Every ticket. One pocket.',
    description:
      'Your personal space for tickets, passes and event memories. Upload ticket screenshots, images and PDFs, organize your events and access your tickets anytime.',
    canonicalPath: '/',
    robots: 'index, follow',
  },
  signin: {
    title: 'Sign In — tocket',
    description: 'Sign in to access your tocket digital ticket wallet.',
    canonicalPath: '/signin',
    robots: 'index, follow',
  },
  signup: {
    title: 'Create Account — tocket',
    description:
      'Create your personal tocket account and keep every ticket in one pocket.',
    canonicalPath: '/signup',
    robots: 'index, follow',
  },
  'forgot-password': {
    title: 'Forgot Password — tocket',
    description: 'Reset your tocket account password.',
    canonicalPath: '/forgot-password',
    robots: 'noindex, follow',
  },
  wallet: {
    title: 'Your Pocket — tocket',
    description:
      'Manage your saved event tickets, upcoming passes, and event memories in your personal tocket wallet.',
    canonicalPath: '/wallet',
    robots: 'noindex, nofollow',
  },
  profile: {
    title: 'Profile & Settings — tocket',
    description: 'Manage your tocket profile, appearance, and account settings.',
    canonicalPath: '/profile',
    robots: 'noindex, nofollow',
  },
  admin: {
    title: 'Admin Console — tocket Admin',
    description: 'tocket platform administration and monitoring console.',
    canonicalPath: '/admin',
    robots: 'noindex, nofollow',
  },
  privacy: {
    title: 'Privacy Policy (Draft) — tocket',
    description:
      'Draft privacy policy placeholder for tocket, your personal digital ticket wallet.',
    canonicalPath: '/privacy',
    robots: 'index, follow',
  },
  terms: {
    title: 'Terms of Service (Draft) — tocket',
    description:
      'Draft terms of service placeholder for tocket, your personal digital ticket wallet.',
    canonicalPath: '/terms',
    robots: 'index, follow',
  },
};

export function resolveRouteFromPathname(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/signin') return 'signin';
  if (clean === '/signup') return 'signup';
  if (clean === '/forgot-password') return 'forgot-password';
  if (clean === '/wallet' || clean === '/app') return 'wallet';
  if (clean === '/profile') return 'profile';
  if (clean === '/admin' || clean.startsWith('/admin/')) return 'admin';
  if (clean === '/privacy') return 'privacy';
  if (clean === '/terms') return 'terms';
  return 'landing';
}

export function applyRouteSeo(route: AppRoute): void {
  const meta = ROUTE_META[route];
  document.title = meta.title;

  const descEl = document.querySelector('meta[name="description"]');
  if (descEl) descEl.setAttribute('content', meta.description);

  const robotsEl = document.querySelector('meta[name="robots"]');
  if (robotsEl) robotsEl.setAttribute('content', meta.robots);

  const ogTitleEl = document.querySelector('meta[property="og:title"]');
  if (ogTitleEl) ogTitleEl.setAttribute('content', meta.title);

  const ogDescEl = document.querySelector('meta[property="og:description"]');
  if (ogDescEl) ogDescEl.setAttribute('content', meta.description);

  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl) {
    const base =
      window.location.hostname === 'localhost' || window.location.hostname.includes('run.app')
        ? 'https://tocket.example'
        : window.location.origin;
    canonicalEl.setAttribute('href', `${base}${meta.canonicalPath}`);
  }
}
