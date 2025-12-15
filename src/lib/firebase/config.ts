// ============================================
// CONFIGURAÇÃO DO FIREBASE
// ============================================

import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, Firestore, connectFirestoreEmulator } from 'firebase/firestore';
import { getStorage, FirebaseStorage, connectStorageEmulator } from 'firebase/storage';
import { getAnalytics, Analytics, isSupported } from 'firebase/analytics';

// Configuração do Firebase (substitua pelos valores reais)
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

// Singleton para o app Firebase
let firebaseApp: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let storage: FirebaseStorage | undefined;
let analytics: Analytics | undefined;

// Inicializa o Firebase
function initializeFirebase(): FirebaseApp {
  if (firebaseApp) return firebaseApp;
  
  if (getApps().length === 0) {
    firebaseApp = initializeApp(firebaseConfig);
  } else {
    firebaseApp = getApps()[0];
  }
  
  return firebaseApp;
}

// Obtém a instância do Auth
export function getFirebaseAuth(): Auth {
  if (auth) return auth;
  
  const app = initializeFirebase();
  auth = getAuth(app);
  
  // Conecta ao emulador em desenvolvimento
  if (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_USE_EMULATORS === 'true') {
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  }
  
  return auth;
}

// Obtém a instância do Firestore
export function getFirebaseDb(): Firestore {
  if (db) return db;
  
  const app = initializeFirebase();
  db = getFirestore(app);
  
  // Conecta ao emulador em desenvolvimento
  if (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_USE_EMULATORS === 'true') {
    connectFirestoreEmulator(db, 'localhost', 8080);
  }
  
  return db;
}

// Obtém a instância do Storage
export function getFirebaseStorage(): FirebaseStorage {
  if (storage) return storage;
  
  const app = initializeFirebase();
  storage = getStorage(app);
  
  // Conecta ao emulador em desenvolvimento
  if (process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_USE_EMULATORS === 'true') {
    connectStorageEmulator(storage, 'localhost', 9199);
  }
  
  return storage;
}

// Obtém a instância do Analytics (somente client-side)
export async function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return null;
  if (analytics) return analytics;
  
  const supported = await isSupported();
  if (!supported) return null;
  
  const app = initializeFirebase();
  analytics = getAnalytics(app);
  
  return analytics;
}

// Exporta o app Firebase
export { firebaseApp };

// ============================================
// COLEÇÕES DO FIRESTORE
// ============================================

export const COLLECTIONS = {
  USERS: 'users',
  PROJECTS: 'projects',
  STAMPS: 'stamps',
  CALIBRATION_PRESETS: 'calibration_presets',
  USAGE_LOGS: 'usage_logs',
  ORGANIZATIONS: 'organizations',
  ORGANIZATION_MEMBERS: 'organization_members',
} as const;

// ============================================
// PATHS DO STORAGE
// ============================================

export const STORAGE_PATHS = {
  // PDFs originais: pdfs/{userId}/{projectId}/original.pdf
  getOriginalPdfPath: (userId: string, projectId: string) => 
    `pdfs/${userId}/${projectId}/original.pdf`,
  
  // PDFs exportados: pdfs/{userId}/{projectId}/exported.pdf
  getExportedPdfPath: (userId: string, projectId: string) => 
    `pdfs/${userId}/${projectId}/exported.pdf`,
  
  // Thumbnails: thumbnails/{userId}/{projectId}/thumb.png
  getThumbnailPath: (userId: string, projectId: string) => 
    `thumbnails/${userId}/${projectId}/thumb.png`,
  
  // Imagens de carimbos: stamps/{userId}/{stampId}/image.png
  getStampImagePath: (userId: string, stampId: string) => 
    `stamps/${userId}/${stampId}/image.png`,
  
  // Avatar do usuário: avatars/{userId}/avatar.png
  getAvatarPath: (userId: string) => 
    `avatars/${userId}/avatar.png`,
} as const;
