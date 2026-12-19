import { create } from 'zustand';
import { User } from '../types';
import { authApi } from '../services/api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; name: string; currency: string; monthlyIncome: number }) => Promise<void>;
  logout: () => Promise<void>;
  loadUser: () => Promise<void>;
  updateUser: (data: Partial<User>) => void;
}

// Simple state store without zustand (using React context instead)
let storeListeners: Array<() => void> = [];
let storeState: { user: User | null; isAuthenticated: boolean; isLoading: boolean } = {
  user: null,
  isAuthenticated: !!localStorage.getItem('accessToken'),
  isLoading: false,
};

export const authStore = {
  getState: () => storeState,
  setState: (newState: Partial<typeof storeState>) => {
    storeState = { ...storeState, ...newState };
    storeListeners.forEach(l => l());
  },
  subscribe: (listener: () => void) => {
    storeListeners.push(listener);
    return () => { storeListeners = storeListeners.filter(l => l !== listener); };
  },
};

export const authActions = {
  login: async (email: string, password: string) => {
    const { data } = await authApi.login({ email, password });
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    authStore.setState({ user: data.user, isAuthenticated: true });
  },
  register: async (formData: { email: string; password: string; name: string; currency: string; monthlyIncome: number }) => {
    const { data } = await authApi.register(formData);
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    authStore.setState({ user: data.user, isAuthenticated: true });
  },
  logout: async () => {
    await authApi.logout().catch(() => {});
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    authStore.setState({ user: null, isAuthenticated: false });
  },
  loadUser: async () => {
    if (!localStorage.getItem('accessToken')) return;
    try {
      authStore.setState({ isLoading: true });
      const { data } = await authApi.getMe();
      authStore.setState({ user: data, isAuthenticated: true, isLoading: false });
    } catch {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      authStore.setState({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
  updateUser: (data: Partial<User>) => {
    authStore.setState({ user: { ...authStore.getState().user!, ...data } });
  },
};

// Make it work as a React hook
import { useState, useEffect } from 'react';
export const useAuth = (): AuthState => {
  const [, forceUpdate] = useState(0);
  useEffect(() => authStore.subscribe(() => forceUpdate(n => n + 1)), []);
  const state = authStore.getState();
  return {
    ...state,
    login: authActions.login,
    register: authActions.register,
    logout: authActions.logout,
    loadUser: authActions.loadUser,
    updateUser: authActions.updateUser,
  };
};
