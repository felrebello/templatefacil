// ============================================
// SERVIÇO DE AUTENTICAÇÃO
// ============================================

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  User as FirebaseUser,
  UserCredential,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebaseAuth, getFirebaseDb, COLLECTIONS } from './config';
import { User, UserSettings, SubscriptionTier } from '@/types';

// Provider do Google
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Configurações padrão do usuário
const DEFAULT_USER_SETTINGS: UserSettings = {
  theme: 'system',
  defaultTool: 'select',
  measurementUnit: 'mm',
  showRulers: true,
  autoSave: true,
  autoSaveInterval: 30,
};

// ============================================
// FUNÇÕES DE AUTENTICAÇÃO
// ============================================

/**
 * Registra um novo usuário com email e senha
 */
export async function registerWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();

  // Cria o usuário no Firebase Auth
  const credential: UserCredential = await createUserWithEmailAndPassword(
    auth,
    email,
    password
  );

  // Atualiza o perfil com o nome
  await updateProfile(credential.user, { displayName });

  // Cria o documento do usuário no Firestore
  const userData = await createUserDocument(credential.user, displayName);

  return userData;
}

/**
 * Faz login com email e senha
 */
export async function loginWithEmail(
  email: string,
  password: string
): Promise<User> {
  const auth = getFirebaseAuth();
  const db = getFirebaseDb();

  const credential = await signInWithEmailAndPassword(auth, email, password);
  
  // Busca ou cria o documento do usuário
  const userData = await getOrCreateUserDocument(credential.user);

  return userData;
}

/**
 * Faz login com Google
 */
export async function loginWithGoogle(): Promise<User> {
  const auth = getFirebaseAuth();

  const credential = await signInWithPopup(auth, googleProvider);
  
  // Busca ou cria o documento do usuário
  const userData = await getOrCreateUserDocument(credential.user);

  return userData;
}

/**
 * Faz logout
 */
export async function logout(): Promise<void> {
  const auth = getFirebaseAuth();
  await signOut(auth);
}

/**
 * Envia email de recuperação de senha
 */
export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  await sendPasswordResetEmail(auth, email);
}

/**
 * Observa mudanças no estado de autenticação
 */
export function onAuthChange(callback: (user: User | null) => void): () => void {
  const auth = getFirebaseAuth();

  return onAuthStateChanged(auth, async (firebaseUser) => {
    if (firebaseUser) {
      const userData = await getOrCreateUserDocument(firebaseUser);
      callback(userData);
    } else {
      callback(null);
    }
  });
}

/**
 * Obtém o usuário atual
 */
export async function getCurrentUser(): Promise<User | null> {
  const auth = getFirebaseAuth();
  const firebaseUser = auth.currentUser;

  if (!firebaseUser) return null;

  return getOrCreateUserDocument(firebaseUser);
}

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

/**
 * Cria o documento do usuário no Firestore
 */
async function createUserDocument(
  firebaseUser: FirebaseUser,
  displayName?: string
): Promise<User> {
  const db = getFirebaseDb();
  const userRef = doc(db, COLLECTIONS.USERS, firebaseUser.uid);

  const userData: Omit<User, 'createdAt' | 'updatedAt'> & { 
    createdAt: ReturnType<typeof serverTimestamp>;
    updatedAt: ReturnType<typeof serverTimestamp>;
  } = {
    uid: firebaseUser.uid,
    email: firebaseUser.email!,
    displayName: displayName || firebaseUser.displayName || null,
    photoURL: firebaseUser.photoURL || null,
    subscription: 'free' as SubscriptionTier,
    storageUsed: 0,
    settings: DEFAULT_USER_SETTINGS,
    onboardingCompleted: false,
    language: 'pt-BR',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(userRef, userData);

  return {
    ...userData,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as User;
}

/**
 * Busca ou cria o documento do usuário
 */
async function getOrCreateUserDocument(firebaseUser: FirebaseUser): Promise<User> {
  const db = getFirebaseDb();
  const userRef = doc(db, COLLECTIONS.USERS, firebaseUser.uid);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) {
    const data = userSnap.data();
    return {
      ...data,
      uid: firebaseUser.uid,
      createdAt: data.createdAt?.toDate() || new Date(),
      updatedAt: data.updatedAt?.toDate() || new Date(),
    } as User;
  }

  // Se não existe, cria
  return createUserDocument(firebaseUser);
}

/**
 * Atualiza as configurações do usuário
 */
export async function updateUserSettings(
  userId: string,
  settings: Partial<UserSettings>
): Promise<void> {
  const db = getFirebaseDb();
  const userRef = doc(db, COLLECTIONS.USERS, userId);

  await setDoc(
    userRef,
    {
      settings,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Atualiza o idioma do usuário
 */
export async function updateUserLanguage(
  userId: string,
  language: 'pt-BR' | 'en'
): Promise<void> {
  const db = getFirebaseDb();
  const userRef = doc(db, COLLECTIONS.USERS, userId);

  await setDoc(
    userRef,
    {
      language,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Marca o onboarding como completo
 */
export async function completeOnboarding(userId: string): Promise<void> {
  const db = getFirebaseDb();
  const userRef = doc(db, COLLECTIONS.USERS, userId);

  await setDoc(
    userRef,
    {
      onboardingCompleted: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}
