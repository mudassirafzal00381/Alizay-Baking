import { createContext, useContext } from 'react';

// Who may use the admin panel. The role is stored in `users/{uid}.role`.
// - owner (the older value "admin" means the same): everything
// - staff: daily work (orders, custom orders, messages, inventory, reviews)
// Anything else has no access. firestore.rules enforces the same rules on the server.
export const getRole = (profile) => {
  if (!profile || profile.isBlocked) return null;
  const role = String(profile.role || '').trim().toLowerCase();
  if (role === 'owner' || role === 'admin') return 'owner';
  return role === 'staff' ? 'staff' : null;
};

export const OWNER_PATHS = [
  '/products', '/categories', '/quick-actions', '/users', '/notifications', '/builder-options', '/settings', '/payments', '/our-work',
];

export const AccessContext = createContext({ user: null, person: null, profile: null, role: null, isOwner: false });
export const useAccess = () => useContext(AccessContext);
