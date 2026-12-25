export const STATUS_LIFETIME_MS = 24 * 60 * 60 * 1000;

export function statusExpiresAt(createdAt) {
  return createdAt + STATUS_LIFETIME_MS;
}

export function canViewStatus(status, viewer, { connected, blocked }) {
  if (blocked) return false;
  if (status.owner === viewer) return true;
  if (!connected) return false;
  if (status.audience === 'connections') return true;
  if (status.audience === 'selected') return status.people.includes(viewer);
  if (status.audience === 'exclude') return !status.people.includes(viewer);
  return false;
}
