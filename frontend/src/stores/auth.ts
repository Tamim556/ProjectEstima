import { create } from 'zustand';
import type { User } from '@/types';

interface AuthState {
  /** Held in memory only; the httpOnly refresh cookie restores it after a reload. */
  token: string | null;
  user: User | null;
  set: (state: Partial<Pick<AuthState, 'token' | 'user'>>) => void;
}

export const useAuth = create<AuthState>((set) => ({ token: null, user: null, set }));

export const useCan = () => {
  const permissions = useAuth((s) => s.user?.permissions);
  return (key: string) => !!permissions?.includes(key);
};
