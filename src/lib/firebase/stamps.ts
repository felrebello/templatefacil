// ============================================
// SERVIÇO DE CARIMBOS
// ============================================

import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseDb, COLLECTIONS } from './config';
import { Stamp, StampCategory, StampContent, StampStyle, SUBSCRIPTION_LIMITS, SubscriptionTier } from '@/types';
import { generateId } from '@/lib/utils/helpers';

// ============================================
// CARIMBOS PADRÃO DO SISTEMA
// ============================================

const DEFAULT_STAMP_STYLE: StampStyle = {
  font: {
    family: 'Inter',
    size: 14,
    color: '#1f2937',
    weight: 'bold',
    style: 'normal',
  },
  background: {
    enabled: true,
    color: '#ffffff',
    padding: 8,
    borderRadius: 4,
    opacity: 0.95,
  },
  border: {
    enabled: true,
    color: '#d1d5db',
    width: 1,
  },
  shadow: {
    enabled: true,
    color: 'rgba(0,0,0,0.1)',
    blur: 4,
    offsetX: 0,
    offsetY: 2,
  },
};

// Estilo para achados importantes (vermelho)
const FINDING_STYLE: StampStyle = {
  ...DEFAULT_STAMP_STYLE,
  font: {
    ...DEFAULT_STAMP_STYLE.font,
    color: '#dc2626',
  },
  background: {
    ...DEFAULT_STAMP_STYLE.background,
    color: '#fef2f2',
  },
  border: {
    ...DEFAULT_STAMP_STYLE.border,
    color: '#fca5a5',
  },
};

// Estilo para observações (amarelo)
const OBSERVATION_STYLE: StampStyle = {
  ...DEFAULT_STAMP_STYLE,
  font: {
    ...DEFAULT_STAMP_STYLE.font,
    color: '#d97706',
  },
  background: {
    ...DEFAULT_STAMP_STYLE.background,
    color: '#fffbeb',
  },
  border: {
    ...DEFAULT_STAMP_STYLE.border,
    color: '#fcd34d',
  },
};

// Estilo para anatomia (azul)
const ANATOMY_STYLE: StampStyle = {
  ...DEFAULT_STAMP_STYLE,
  font: {
    ...DEFAULT_STAMP_STYLE.font,
    color: '#2563eb',
  },
  background: {
    ...DEFAULT_STAMP_STYLE.background,
    color: '#eff6ff',
  },
  border: {
    ...DEFAULT_STAMP_STYLE.border,
    color: '#93c5fd',
  },
};

// Estilo para positivo/normal (verde)
const POSITIVE_STYLE: StampStyle = {
  ...DEFAULT_STAMP_STYLE,
  font: {
    ...DEFAULT_STAMP_STYLE.font,
    color: '#16a34a',
  },
  background: {
    ...DEFAULT_STAMP_STYLE.background,
    color: '#f0fdf4',
  },
  border: {
    ...DEFAULT_STAMP_STYLE.border,
    color: '#86efac',
  },
};

export const DEFAULT_STAMPS: Omit<Stamp, 'id' | 'userId' | 'createdAt' | 'updatedAt'>[] = [
  // === ACHADOS (findings) ===
  {
    name: 'Lesão periapical',
    category: 'findings',
    content: { type: 'text', text: 'Lesão periapical' },
    style: FINDING_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 1,
  },
  {
    name: 'Reabsorção óssea',
    category: 'findings',
    content: { type: 'text', text: 'Reabsorção óssea' },
    style: FINDING_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 2,
  },
  {
    name: 'Cisto',
    category: 'findings',
    content: { type: 'text', text: 'Cisto' },
    style: FINDING_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 3,
  },
  {
    name: 'Fratura',
    category: 'findings',
    content: { type: 'text', text: 'Fratura' },
    style: FINDING_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 4,
  },
  {
    name: 'Dente incluso',
    category: 'findings',
    content: { type: 'text', text: 'Dente incluso' },
    style: FINDING_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 5,
  },
  {
    name: 'Supranumerário',
    category: 'findings',
    content: { type: 'text', text: 'Supranumerário' },
    style: FINDING_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 6,
  },
  {
    name: 'Cárie extensa',
    category: 'findings',
    content: { type: 'text', text: 'Cárie extensa' },
    style: FINDING_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 7,
  },
  {
    name: 'Rarefação óssea',
    category: 'findings',
    content: { type: 'text', text: 'Rarefação óssea' },
    style: FINDING_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 8,
  },

  // === ANATOMIA (anatomy) ===
  {
    name: 'Seio maxilar',
    category: 'anatomy',
    content: { type: 'text', text: 'Seio maxilar' },
    style: ANATOMY_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 20,
  },
  {
    name: 'Canal mandibular',
    category: 'anatomy',
    content: { type: 'text', text: 'Canal mandibular' },
    style: ANATOMY_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 21,
  },
  {
    name: 'Forame mentoniano',
    category: 'anatomy',
    content: { type: 'text', text: 'Forame mentoniano' },
    style: ANATOMY_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 22,
  },
  {
    name: 'ATM',
    category: 'anatomy',
    content: { type: 'text', text: 'ATM' },
    style: ANATOMY_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 23,
  },

  // === OBSERVAÇÕES (measurements) ===
  {
    name: 'Implante',
    category: 'measurements',
    content: { type: 'text', text: 'Implante' },
    style: OBSERVATION_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 40,
  },
  {
    name: 'Material restaurador',
    category: 'measurements',
    content: { type: 'text', text: 'Material restaurador' },
    style: OBSERVATION_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 41,
  },
  {
    name: 'Tratamento endodôntico',
    category: 'measurements',
    content: { type: 'text', text: 'Tratamento endodôntico' },
    style: OBSERVATION_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 42,
  },
  {
    name: 'Prótese',
    category: 'measurements',
    content: { type: 'text', text: 'Prótese' },
    style: OBSERVATION_STYLE,
    isEditable: true,
    isShared: false,
    isDefault: true,
    displayOrder: 43,
  },

  // === SÍMBOLOS (symbols) ===
  {
    name: 'Normal',
    category: 'symbols',
    content: { type: 'text', text: '✓ Normal' },
    style: POSITIVE_STYLE,
    isEditable: false,
    isShared: false,
    isDefault: true,
    displayOrder: 60,
  },
  {
    name: 'Atenção',
    category: 'symbols',
    content: { type: 'text', text: '⚠ Atenção' },
    style: OBSERVATION_STYLE,
    isEditable: false,
    isShared: false,
    isDefault: true,
    displayOrder: 61,
  },
  {
    name: 'Importante',
    category: 'symbols',
    content: { type: 'text', text: '❗ Importante' },
    style: FINDING_STYLE,
    isEditable: false,
    isShared: false,
    isDefault: true,
    displayOrder: 62,
  },
];

// ============================================
// CRUD DE CARIMBOS
// ============================================

/**
 * Inicializa os carimbos padrão para um novo usuário
 */
export async function initializeDefaultStamps(userId: string): Promise<void> {
  const db = getFirebaseDb();
  const batch = writeBatch(db);

  for (const stamp of DEFAULT_STAMPS) {
    const stampId = generateId();
    const stampRef = doc(db, COLLECTIONS.STAMPS, stampId);
    
    batch.set(stampRef, {
      ...stamp,
      id: stampId,
      userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
}

/**
 * Cria um novo carimbo personalizado
 */
export async function createStamp(
  userId: string,
  stamp: {
    name: string;
    category: StampCategory;
    content: StampContent;
    style: StampStyle;
    isEditable?: boolean;
  }
): Promise<Stamp> {
  const db = getFirebaseDb();
  const stampId = generateId();
  const stampRef = doc(db, COLLECTIONS.STAMPS, stampId);

  // Busca a maior ordem para colocar no final
  const stamps = await listStamps(userId);
  const maxOrder = stamps.reduce((max, s) => Math.max(max, s.displayOrder), 0);

  const stampData = {
    id: stampId,
    userId,
    name: stamp.name,
    category: stamp.category,
    content: stamp.content,
    style: stamp.style,
    isEditable: stamp.isEditable ?? true,
    isShared: false,
    isDefault: false,
    displayOrder: maxOrder + 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(stampRef, stampData);

  return {
    ...stampData,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Stamp;
}

/**
 * Lista todos os carimbos do usuário (padrão + personalizados)
 */
export async function listStamps(userId: string): Promise<Stamp[]> {
  const db = getFirebaseDb();
  const stampsRef = collection(db, COLLECTIONS.STAMPS);

  const q = query(
    stampsRef,
    where('userId', '==', userId),
    orderBy('displayOrder', 'asc')
  );

  const snapshot = await getDocs(q);
  
  return snapshot.docs.map(doc => {
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
      createdAt: (data.createdAt as Timestamp)?.toDate() || new Date(),
      updatedAt: (data.updatedAt as Timestamp)?.toDate() || new Date(),
    } as Stamp;
  });
}

/**
 * Lista carimbos por categoria
 */
export async function listStampsByCategory(
  userId: string,
  category: StampCategory
): Promise<Stamp[]> {
  const db = getFirebaseDb();
  const stampsRef = collection(db, COLLECTIONS.STAMPS);

  const q = query(
    stampsRef,
    where('userId', '==', userId),
    where('category', '==', category),
    orderBy('displayOrder', 'asc')
  );

  const snapshot = await getDocs(q);
  
  return snapshot.docs.map(doc => {
    const data = doc.data();
    return {
      ...data,
      id: doc.id,
      createdAt: (data.createdAt as Timestamp)?.toDate() || new Date(),
      updatedAt: (data.updatedAt as Timestamp)?.toDate() || new Date(),
    } as Stamp;
  });
}

/**
 * Busca um carimbo por ID
 */
export async function getStamp(stampId: string): Promise<Stamp | null> {
  const db = getFirebaseDb();
  const stampRef = doc(db, COLLECTIONS.STAMPS, stampId);
  const stampSnap = await getDoc(stampRef);

  if (!stampSnap.exists()) return null;

  const data = stampSnap.data();
  return {
    ...data,
    id: stampSnap.id,
    createdAt: (data.createdAt as Timestamp)?.toDate() || new Date(),
    updatedAt: (data.updatedAt as Timestamp)?.toDate() || new Date(),
  } as Stamp;
}

/**
 * Atualiza um carimbo
 */
export async function updateStamp(
  stampId: string,
  updates: Partial<Pick<Stamp, 'name' | 'category' | 'content' | 'style' | 'isEditable' | 'displayOrder'>>
): Promise<void> {
  const db = getFirebaseDb();
  const stampRef = doc(db, COLLECTIONS.STAMPS, stampId);

  await updateDoc(stampRef, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Deleta um carimbo personalizado
 */
export async function deleteStamp(stampId: string): Promise<void> {
  const db = getFirebaseDb();
  const stampRef = doc(db, COLLECTIONS.STAMPS, stampId);
  
  // Verifica se é um carimbo padrão (não pode deletar)
  const stampSnap = await getDoc(stampRef);
  if (stampSnap.exists() && stampSnap.data().isDefault) {
    throw new Error('Não é possível deletar carimbos padrão do sistema.');
  }

  await deleteDoc(stampRef);
}

/**
 * Reordena os carimbos
 */
export async function reorderStamps(
  stampOrders: { stampId: string; displayOrder: number }[]
): Promise<void> {
  const db = getFirebaseDb();
  const batch = writeBatch(db);

  for (const { stampId, displayOrder } of stampOrders) {
    const stampRef = doc(db, COLLECTIONS.STAMPS, stampId);
    batch.update(stampRef, {
      displayOrder,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
}

/**
 * Conta quantos carimbos personalizados o usuário tem
 */
export async function countCustomStamps(userId: string): Promise<number> {
  const db = getFirebaseDb();
  const stampsRef = collection(db, COLLECTIONS.STAMPS);

  const q = query(
    stampsRef,
    where('userId', '==', userId),
    where('isDefault', '==', false)
  );

  const snapshot = await getDocs(q);
  return snapshot.size;
}

/**
 * Verifica se o usuário pode criar mais carimbos
 */
export async function canCreateStamp(
  userId: string,
  subscription: SubscriptionTier
): Promise<{ allowed: boolean; reason?: string }> {
  const limits = SUBSCRIPTION_LIMITS[subscription];
  
  if (limits.maxStamps === -1) {
    return { allowed: true };
  }

  const count = await countCustomStamps(userId);
  
  if (count >= limits.maxStamps) {
    return {
      allowed: false,
      reason: `Você atingiu o limite de ${limits.maxStamps} carimbos personalizados do plano ${subscription}.`,
    };
  }

  return { allowed: true };
}

/**
 * Duplica um carimbo existente
 */
export async function duplicateStamp(
  userId: string,
  stampId: string
): Promise<Stamp> {
  const original = await getStamp(stampId);
  if (!original) throw new Error('Carimbo não encontrado');

  return createStamp(userId, {
    name: `${original.name} (cópia)`,
    category: original.category,
    content: original.content,
    style: original.style,
    isEditable: original.isEditable,
  });
}
