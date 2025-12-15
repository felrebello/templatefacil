// ============================================
// SERVIÇO DE PROJETOS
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
  limit,
  startAfter,
  serverTimestamp,
  DocumentSnapshot,
  Timestamp,
} from 'firebase/firestore';
import {
  ref,
  uploadBytes,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  getBytes,
} from 'firebase/storage';
import { getFirebaseDb, getFirebaseStorage, COLLECTIONS, STORAGE_PATHS } from './config';
import { Project, PageAnnotations, Calibration, Annotation, SUBSCRIPTION_LIMITS, SubscriptionTier } from '@/types';
import { generateId } from '@/lib/utils/helpers';

// ============================================
// CRUD DE PROJETOS
// ============================================

/**
 * Cria um novo projeto com upload do PDF
 */
export async function createProject(
  userId: string,
  pdfFile: File,
  name: string,
  description?: string,
  options?: { onProgress?: (progress: number) => void }
): Promise<Project> {
  const db = getFirebaseDb();
  const storage = getFirebaseStorage();

  // Gera ID único
  const projectId = generateId();

  // Faz upload do PDF
  const pdfPath = STORAGE_PATHS.getOriginalPdfPath(userId, projectId);
  const pdfRef = ref(storage, pdfPath);

  const uploadTask = uploadBytesResumable(pdfRef, pdfFile, {
    contentType: 'application/pdf',
    customMetadata: {
      originalName: pdfFile.name,
    },
  });

  await new Promise<void>((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (!options?.onProgress) return;
        const progress = snapshot.totalBytes
          ? (snapshot.bytesTransferred / snapshot.totalBytes) * 100
          : 0;
        options.onProgress(progress);
      },
      (error) => reject(error),
      () => resolve()
    );
  });

  const pdfUrl = await getDownloadURL(pdfRef);

  // Cria o documento do projeto
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);
  
  const projectData: Omit<Project, 'createdAt' | 'updatedAt' | 'deletedAt'> & {
    deletedAt: null;
    createdAt: ReturnType<typeof serverTimestamp>;
    updatedAt: ReturnType<typeof serverTimestamp>;
  } = {
    id: projectId,
    userId,
    name: name || pdfFile.name.replace('.pdf', ''),
    description: description || '',
    deletedAt: null,
    originalPdfUrl: pdfUrl,
    originalPdfName: pdfFile.name,
    originalPdfSize: pdfFile.size,
    pageCount: 0, // Será atualizado pelo cliente após carregar o PDF
    calibration: null,
    pages: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(projectRef, projectData);

  return {
    ...projectData,
    deletedAt: undefined,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Project;
}

/**
 * Duplica um projeto existente (faz uma nova cópia do PDF)
 */
export async function duplicateProject(userId: string, projectId: string): Promise<Project> {
  const original = await getProject(projectId);
  if (!original) throw new Error('Projeto não encontrado');
  if (original.userId !== userId) throw new Error('Sem permissão para duplicar este projeto');

  const pdfBytes = await getPdfBytes(userId, projectId);
  const fileName = original.originalPdfName || `${original.name}.pdf`;
  const pdfFile = new File([pdfBytes], fileName, { type: 'application/pdf' });

  return createProject(userId, pdfFile, `${original.name} (cópia)`, original.description || '');
}

/**
 * Busca um projeto por ID
 */
export async function getProject(projectId: string): Promise<Project | null> {
  const db = getFirebaseDb();
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);
  const projectSnap = await getDoc(projectRef);

  if (!projectSnap.exists()) return null;

  return docToProject(projectSnap);
}

/**
 * Lista projetos do usuário
 */
export async function listProjects(
  userId: string,
  pageSize: number = 20,
  lastDoc?: DocumentSnapshot
): Promise<{ projects: Project[]; lastDoc: DocumentSnapshot | null }> {
  const db = getFirebaseDb();
  const projectsRef = collection(db, COLLECTIONS.PROJECTS);

  let q = query(
    projectsRef,
    where('userId', '==', userId),
    where('deletedAt', '==', null),
    orderBy('updatedAt', 'desc'),
    limit(pageSize)
  );

  if (lastDoc) {
    q = query(q, startAfter(lastDoc));
  }

  const snapshot = await getDocs(q);
  const projects = snapshot.docs.map(docToProject);
  const newLastDoc = snapshot.docs[snapshot.docs.length - 1] || null;

  return { projects, lastDoc: newLastDoc };
}

/**
 * Atualiza um projeto
 */
export async function updateProject(
  projectId: string,
  updates: Partial<Pick<Project, 'name' | 'description' | 'pageCount' | 'calibration' | 'pages' | 'thumbnailUrl'>>
): Promise<void> {
  const db = getFirebaseDb();
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);

  await updateDoc(projectRef, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Salva as anotações de uma página
 */
export async function savePageAnnotations(
  projectId: string,
  pageNumber: number,
  annotations: Annotation[],
  pageWidth: number,
  pageHeight: number
): Promise<void> {
  const db = getFirebaseDb();
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);

  // Busca o projeto atual
  const projectSnap = await getDoc(projectRef);
  if (!projectSnap.exists()) throw new Error('Projeto não encontrado');

  const project = docToProject(projectSnap);
  
  // Atualiza ou adiciona as anotações da página
  const pageIndex = project.pages.findIndex(p => p.pageNumber === pageNumber);
  const pageData: PageAnnotations = {
    pageNumber,
    width: pageWidth,
    height: pageHeight,
    coordinateSystem: 'pdf',
    annotations,
  };

  let newPages: PageAnnotations[];
  if (pageIndex >= 0) {
    newPages = [...project.pages];
    newPages[pageIndex] = pageData;
  } else {
    newPages = [...project.pages, pageData];
  }

  await updateDoc(projectRef, {
    pages: newPages,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Salva a calibração do projeto
 */
export async function saveCalibration(
  projectId: string,
  calibration: Calibration
): Promise<void> {
  const db = getFirebaseDb();
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);

  await updateDoc(projectRef, {
    calibration,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Soft delete do projeto (move para lixeira)
 */
export async function softDeleteProject(projectId: string): Promise<void> {
  const db = getFirebaseDb();
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);

  await updateDoc(projectRef, {
    deletedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Restaura projeto da lixeira
 */
export async function restoreProject(projectId: string): Promise<void> {
  const db = getFirebaseDb();
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);

  await updateDoc(projectRef, {
    deletedAt: null,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Delete permanente do projeto (incluindo arquivos)
 */
export async function permanentDeleteProject(
  userId: string,
  projectId: string
): Promise<void> {
  const db = getFirebaseDb();
  const storage = getFirebaseStorage();

  // Deleta os arquivos do Storage
  const paths = [
    STORAGE_PATHS.getOriginalPdfPath(userId, projectId),
    STORAGE_PATHS.getExportedPdfPath(userId, projectId),
    STORAGE_PATHS.getThumbnailPath(userId, projectId),
  ];

  for (const path of paths) {
    try {
      const fileRef = ref(storage, path);
      await deleteObject(fileRef);
    } catch (error) {
      // Ignora erro se arquivo não existe
      console.log(`Arquivo não encontrado: ${path}`);
    }
  }

  // Deleta o documento
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);
  await deleteDoc(projectRef);
}

/**
 * Upload do PDF exportado
 */
export async function uploadExportedPdf(
  userId: string,
  projectId: string,
  pdfBlob: Blob
): Promise<string> {
  const storage = getFirebaseStorage();
  
  const pdfPath = STORAGE_PATHS.getExportedPdfPath(userId, projectId);
  const pdfRef = ref(storage, pdfPath);
  
  await uploadBytes(pdfRef, pdfBlob, {
    contentType: 'application/pdf',
  });

  const url = await getDownloadURL(pdfRef);

  // Atualiza o projeto com a URL
  const db = getFirebaseDb();
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);
  
  await updateDoc(projectRef, {
    exportedPdfUrl: url,
    lastExportedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return url;
}

/**
 * Upload do thumbnail
 */
export async function uploadThumbnail(
  userId: string,
  projectId: string,
  thumbnailBlob: Blob
): Promise<string> {
  const storage = getFirebaseStorage();
  
  const thumbPath = STORAGE_PATHS.getThumbnailPath(userId, projectId);
  const thumbRef = ref(storage, thumbPath);
  
  await uploadBytes(thumbRef, thumbnailBlob, {
    contentType: 'image/png',
  });

  const url = await getDownloadURL(thumbRef);

  // Atualiza o projeto com a URL
  const db = getFirebaseDb();
  const projectRef = doc(db, COLLECTIONS.PROJECTS, projectId);
  
  await updateDoc(projectRef, {
    thumbnailUrl: url,
    updatedAt: serverTimestamp(),
  });

  return url;
}

/**
 * Baixa o PDF original como ArrayBuffer (para evitar CORS)
 */
export async function getPdfBytes(
  userId: string,
  projectId: string
): Promise<ArrayBuffer> {
  const storage = getFirebaseStorage();
  const pdfPath = STORAGE_PATHS.getOriginalPdfPath(userId, projectId);
  const pdfRef = ref(storage, pdfPath);

  return await getBytes(pdfRef);
}

// ============================================
// VERIFICAÇÕES DE LIMITES
// ============================================

/**
 * Verifica se o usuário pode criar mais projetos
 */
export async function canCreateProject(
  userId: string,
  subscription: SubscriptionTier
): Promise<{ allowed: boolean; reason?: string }> {
  const limits = SUBSCRIPTION_LIMITS[subscription];
  
  if (limits.maxProjects === -1) {
    return { allowed: true };
  }

  const db = getFirebaseDb();
  const projectsRef = collection(db, COLLECTIONS.PROJECTS);
  
  const q = query(
    projectsRef,
    where('userId', '==', userId),
    where('deletedAt', '==', null)
  );
  
  const snapshot = await getDocs(q);
  
  if (snapshot.size >= limits.maxProjects) {
    return {
      allowed: false,
      reason: `Você atingiu o limite de ${limits.maxProjects} projetos do plano gratuito.`,
    };
  }

  return { allowed: true };
}

/**
 * Verifica se o upload não excede o limite de storage
 */
export async function canUploadFile(
  currentStorageUsed: number,
  fileSize: number,
  subscription: SubscriptionTier
): Promise<{ allowed: boolean; reason?: string }> {
  const limits = SUBSCRIPTION_LIMITS[subscription];
  
  if (currentStorageUsed + fileSize > limits.maxStorageBytes) {
    const limitMB = limits.maxStorageBytes / (1024 * 1024);
    return {
      allowed: false,
      reason: `Este arquivo excederia seu limite de armazenamento de ${limitMB}MB.`,
    };
  }

  return { allowed: true };
}

/**
 * Calcula o uso total de storage do usuário
 */
export async function calculateStorageUsage(userId: string): Promise<number> {
  const db = getFirebaseDb();
  const projectsRef = collection(db, COLLECTIONS.PROJECTS);
  
  const q = query(
    projectsRef,
    where('userId', '==', userId),
    where('deletedAt', '==', null)
  );
  
  const snapshot = await getDocs(q);
  
  let totalSize = 0;
  snapshot.docs.forEach(doc => {
    const data = doc.data();
    totalSize += data.originalPdfSize || 0;
  });

  return totalSize;
}

// ============================================
// HELPERS
// ============================================

function docToProject(doc: DocumentSnapshot): Project {
  const data = doc.data()!;
  
  return {
    ...data,
    id: doc.id,
    createdAt: (data.createdAt as Timestamp)?.toDate() || new Date(),
    updatedAt: (data.updatedAt as Timestamp)?.toDate() || new Date(),
    deletedAt: data.deletedAt ? (data.deletedAt as Timestamp).toDate() : undefined,
    lastExportedAt: data.lastExportedAt ? (data.lastExportedAt as Timestamp).toDate() : undefined,
    calibration: data.calibration ? {
      ...data.calibration,
      calibratedAt: (data.calibration.calibratedAt as Timestamp)?.toDate() || new Date(),
    } : null,
  } as Project;
}
