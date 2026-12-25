export type PrimaryDestination = 'chat' | 'tickets' | 'play';

export const primaryDestinations: readonly PrimaryDestination[] = ['chat', 'tickets', 'play'];

export function primaryDestinationForPath(pathname: string): PrimaryDestination {
  const path = pathname.split('?')[0].replace(/\/+$/, '') || '/';
  if (path === '/wallet/play') return 'play';
  if (path === '/chat' || path === '/circles') return 'chat';
  return 'tickets';
}
