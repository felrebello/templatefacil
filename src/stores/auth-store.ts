// ============================================
// STORE DE AUTENTICAÇÃO
// ============================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, UserSettings } from '@/types';
import {
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  logout as firebaseLogout,
  sendPasswordReset,
  onAuthChange,
  updateUserSettings as updateSettingsFirebase,
  updateUserLanguage as updateLanguageFirebase,
  completeOnboarding as completeOnboardingFirebase,
} from '@/lib/firebase/auth';
import { initializeDefaultStamps } from '@/lib/firebase/stamps';

interface AuthState {
  // Estado
  user: User | null;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;

  // Ações
  initialize: () => () => void;
  login: (email: string, password: string) => Promise<void>;
  loginGoogle: () => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateSettings: (settings: Partial<UserSettings>) => Promise<void>;
  updateLanguage: (language: 'pt-BR' | 'en') => Promise<void>;
  completeOnboarding: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // Estado inicial
      user: null,
      isLoading: true,
      isInitialized: false,
      error: null,

      // Inicializa o listener de autenticação
      initialize: () => {
        set({ isLoading: true });

        const unsubscribe = onAuthChange(async (user) => {
          set({ 
            user, 
            isLoading: false, 
            isInitialized: true,
            error: null,
          });
        });

        return unsubscribe;
      },

      // Login com email/senha
      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null });

        try {
          const user = await loginWithEmail(email, password);
          set({ user, isLoading: false });
        } catch (error: any) {
          const message = getErrorMessage(error.code);
          set({ error: message, isLoading: false });
          throw new Error(message);
        }
      },

      // Login com Google
      loginGoogle: async () => {
        set({ isLoading: true, error: null });

        try {
          const user = await loginWithGoogle();
          
          // Se é um novo usuário, inicializa os carimbos padrão
          if (!user.onboardingCompleted) {
            await initializeDefaultStamps(user.uid);
          }
          
          set({ user, isLoading: false });
        } catch (error: any) {
          const message = getErrorMessage(error.code);
          set({ error: message, isLoading: false });
          throw new Error(message);
        }
      },

      // Registro
      register: async (email: string, password: string, name: string) => {
        set({ isLoading: true, error: null });

        try {
          const user = await registerWithEmail(email, password, name);
          
          // Inicializa os carimbos padrão para o novo usuário
          await initializeDefaultStamps(user.uid);
          
          set({ user, isLoading: false });
        } catch (error: any) {
          const message = getErrorMessage(error.code);
          set({ error: message, isLoading: false });
          throw new Error(message);
        }
      },

      // Logout
      logout: async () => {
        set({ isLoading: true, error: null });

        try {
          await firebaseLogout();
          set({ user: null, isLoading: false });
        } catch (error: any) {
          set({ error: 'Erro ao sair. Tente novamente.', isLoading: false });
        }
      },

      // Reset de senha
      resetPassword: async (email: string) => {
        set({ isLoading: true, error: null });

        try {
          await sendPasswordReset(email);
          set({ isLoading: false });
        } catch (error: any) {
          const message = getErrorMessage(error.code);
          set({ error: message, isLoading: false });
          throw new Error(message);
        }
      },

      // Atualizar configurações
      updateSettings: async (settings: Partial<UserSettings>) => {
        const { user } = get();
        if (!user) return;

        try {
          await updateSettingsFirebase(user.uid, settings);
          set({
            user: {
              ...user,
              settings: { ...user.settings, ...settings },
            },
          });
        } catch (error) {
          console.error('Erro ao atualizar configurações:', error);
        }
      },

      // Atualizar idioma
      updateLanguage: async (language: 'pt-BR' | 'en') => {
        const { user } = get();
        if (!user) return;

        try {
          await updateLanguageFirebase(user.uid, language);
          set({
            user: {
              ...user,
              language,
            },
          });
        } catch (error) {
          console.error('Erro ao atualizar idioma:', error);
        }
      },

      // Completar onboarding
      completeOnboarding: async () => {
        const { user } = get();
        if (!user) return;

        try {
          await completeOnboardingFirebase(user.uid);
          set({
            user: {
              ...user,
              onboardingCompleted: true,
            },
          });
        } catch (error) {
          console.error('Erro ao completar onboarding:', error);
        }
      },

      // Limpar erro
      clearError: () => {
        set({ error: null });
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        // Persiste apenas dados não sensíveis
        user: state.user ? {
          uid: state.user.uid,
          email: state.user.email,
          displayName: state.user.displayName,
          settings: state.user.settings,
          language: state.user.language,
        } : null,
      }),
    }
  )
);

// ============================================
// HELPERS
// ============================================

function getErrorMessage(code: string): string {
  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'Este email já está em uso.',
    'auth/invalid-email': 'Email inválido.',
    'auth/operation-not-allowed': 'Operação não permitida.',
    'auth/weak-password': 'A senha deve ter pelo menos 6 caracteres.',
    'auth/user-disabled': 'Esta conta foi desativada.',
    'auth/user-not-found': 'Email ou senha incorretos.',
    'auth/wrong-password': 'Email ou senha incorretos.',
    'auth/invalid-credential': 'Email ou senha incorretos.',
    'auth/too-many-requests': 'Muitas tentativas. Tente novamente mais tarde.',
    'auth/popup-closed-by-user': 'Login cancelado.',
    'auth/network-request-failed': 'Erro de conexão. Verifique sua internet.',
  };

  return messages[code] || 'Ocorreu um erro. Tente novamente.';
}
