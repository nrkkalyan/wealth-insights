// Signing in and out. With the login page (auth.mode login) Spring Boot keeps the signed-in user in the server session:
//   GET    /api/session  -> who is signed in; 401 when nobody is
//   POST   /api/session  -> sign in with { userId }; 401 for an unknown user id
//   DELETE /api/session  -> sign out
// With the single sign-on (auth.mode token) every request carries its token; GET /api/session says who that is, 401
// without a valid token and 403 when the token gives no access to the application.
import { useQuery } from '@tanstack/react-query';
import { ApiError, apiFetch } from './client';
import type { AppUser } from './userApi';

export const SESSION_KEY = ['session'] as const;

/** The signed-in user, or null when nobody is signed in. */
export const useSession = () =>
  useQuery({
    queryKey: SESSION_KEY,
    queryFn: async () => {
      try {
        return await apiFetch<AppUser>('/session');
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) return null;
        throw e;
      }
    },
    staleTime: Infinity,
    retry: false,
  });

export const signIn = (userId: string) =>
  apiFetch<AppUser>('/session', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });

export const signOut = () => apiFetch<void>('/session', { method: 'DELETE' });
