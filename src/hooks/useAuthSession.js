import { useEffect, useState } from 'react';
import { getStoredUser, getToken } from '../api/config';

// The app's session is the token + user kept by api/config (the same pair ProtectedRoute checks).
const read = () => (getToken() && getStoredUser()) || null;

/** The signed-in user (or null) for UI that must reflect the session, e.g. the public header. Stays in sync on login, logout and other tabs. */
export default function useAuthSession() {
  const [user, setUser] = useState(read);
  useEffect(() => {
    const sync = () => setUser(read());
    window.addEventListener('hireai:user-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('hireai:user-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return user;
}
