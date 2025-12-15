'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/stores/auth-store';
import { Logo } from '@/components/Logo';
import {
  canCreateProject,
  canUploadFile,
  calculateStorageUsage,
  createProject,
  duplicateProject,
  listProjects,
  softDeleteProject,
} from '@/lib/firebase/projects';
import { formatBytes, formatDate } from '@/lib/utils/helpers';
import { Project, SUBSCRIPTION_LIMITS } from '@/types';
import { Bell, Copy, FileText, HelpCircle, Layers, LayoutGrid, List, Menu, Plus, Search, Trash2, Upload, X } from 'lucide-react';

const STYLES = `
  .tf-projects {
    --primary: #0ea5e9;
    --primary-dark: #0284c7;
    --primary-light: #38bdf8;
    --accent: #8b5cf6;
    --success: #22c55e;
    --warning: #f59e0b;
    --danger: #ef4444;
    --bg-primary: #0f172a;
    --bg-secondary: #1e293b;
    --bg-tertiary: #334155;
    --bg-card: rgba(30, 41, 59, 0.8);
    --border: rgba(255, 255, 255, 0.1);
    --border-hover: rgba(255, 255, 255, 0.2);
    --text-primary: #f8fafc;
    --text-secondary: #94a3b8;
    --text-muted: #64748b;
    --header-height: 64px;
    --sidebar-width: 260px;
    font-family: var(--font-inter), Inter, -apple-system, BlinkMacSystemFont, sans-serif;
    background: var(--bg-primary);
    color: var(--text-primary);
    min-height: 100vh;
  }

  .tf-projects * { box-sizing: border-box; }

  .tf-projects .app-container { display: flex; min-height: 100vh; }

  .tf-projects .sidebar {
    width: var(--sidebar-width);
    background: var(--bg-secondary);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    position: fixed;
    top: 0;
    left: 0;
    height: 100vh;
    z-index: 100;
    transition: transform 0.3s ease;
  }

  .tf-projects .sidebar-header { padding: 20px; border-bottom: 1px solid var(--border); }
  .tf-projects .logo { display: flex; align-items: center; gap: 12px; text-decoration: none; }
  .tf-projects .logo-icon {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .tf-projects .logo-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .tf-projects .logo-text { font-size: 18px; font-weight: 700; color: var(--text-primary); }

  .tf-projects .sidebar-nav { flex: 1; padding: 16px 12px; overflow-y: auto; }
  .tf-projects .nav-section-title {
    font-size: 11px;
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 0 12px;
    margin-bottom: 8px;
  }
  .tf-projects .nav-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border-radius: 10px;
    color: var(--text-secondary);
    text-decoration: none;
    font-size: 14px;
    font-weight: 500;
    transition: all 0.2s ease;
    margin-bottom: 4px;
  }
  .tf-projects .nav-item:hover { background: var(--bg-tertiary); color: var(--text-primary); }
  .tf-projects .nav-item.active { background: rgba(14, 165, 233, 0.15); color: var(--primary); }
  .tf-projects .nav-icon { width: 20px; height: 20px; flex-shrink: 0; }
  .tf-projects .nav-badge {
    margin-left: auto;
    background: var(--primary);
    color: white;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 10px;
  }

  .tf-projects .sidebar-footer { padding: 16px; border-top: 1px solid var(--border); }
  .tf-projects .user-card {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    background: var(--bg-tertiary);
    border-radius: 12px;
    margin-bottom: 12px;
  }
  .tf-projects .user-avatar {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 13px;
  }
  .tf-projects .user-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tf-projects .user-plan { display: flex; gap: 6px; font-size: 12px; color: var(--text-muted); }
  .tf-projects .plan-badge {
    background: var(--warning);
    color: #000;
    font-size: 10px;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 4px;
    text-transform: uppercase;
  }
  .tf-projects .plan-badge.pro { background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%); color: white; }

  .tf-projects .sidebar-action-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px;
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    border-radius: 8px;
    color: var(--text-secondary);
    font-size: 13px;
    cursor: pointer;
    transition: all 0.2s ease;
  }

  .tf-projects .sidebar-action-btn:hover {
    background: var(--bg-primary);
    color: var(--text-primary);
    border-color: var(--border-hover);
  }

  .tf-projects .sidebar-action-btn.danger:hover {
    color: var(--danger);
    border-color: var(--danger);
  }

  .tf-projects .main-content { flex: 1; margin-left: var(--sidebar-width); display: flex; flex-direction: column; min-height: 100vh; }
  .tf-projects .header {
    height: var(--header-height);
    background: var(--bg-secondary);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 24px;
    position: sticky;
    top: 0;
    z-index: 50;
  }
  .tf-projects .menu-toggle {
    display: none;
    width: 40px;
    height: 40px;
    background: var(--bg-tertiary);
    border: none;
    border-radius: 10px;
    color: var(--text-secondary);
    cursor: pointer;
    align-items: center;
    justify-content: center;
  }
  .tf-projects .header-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    border-radius: 10px;
    color: var(--text-secondary);
    cursor: pointer;
  }
  .tf-projects .header-btn:hover { background: var(--bg-primary); color: var(--text-primary); border-color: var(--border-hover); }
  .tf-projects .page-content { flex: 1; padding: 24px; }

  .tf-projects .btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
    border: none;
  }
  .tf-projects .btn-primary {
    background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%);
    color: white;
  }

  .tf-projects .storage-section {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 24px;
    padding: 20px 24px;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 16px;
  }
  .tf-projects .storage-icon {
    width: 48px;
    height: 48px;
    background: rgba(14, 165, 233, 0.15);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--primary);
  }
  .tf-projects .storage-bar { height: 8px; background: var(--bg-tertiary); border-radius: 4px; overflow: hidden; }
  .tf-projects .storage-bar-fill { height: 100%; background: linear-gradient(90deg, var(--primary) 0%, var(--primary-light) 100%); }
  .tf-projects .storage-bar-fill.warning { background: linear-gradient(90deg, var(--warning) 0%, #fbbf24 100%); }
  .tf-projects .storage-bar-fill.danger { background: linear-gradient(90deg, var(--danger) 0%, #f87171 100%); }

  .tf-projects .toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
  .tf-projects .search-box { position: relative; flex: 1; max-width: 400px; }
  .tf-projects .search-input {
    width: 100%;
    padding: 12px 16px 12px 44px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: 10px;
    font-size: 14px;
    color: var(--text-primary);
  }
  .tf-projects .search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); width: 20px; height: 20px; color: var(--text-muted); pointer-events: none; }
  .tf-projects .toolbar-actions { display: flex; align-items: center; gap: 12px; }
  .tf-projects .view-toggle { display: flex; background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 10px; overflow: hidden; }
  .tf-projects .view-btn { width: 40px; height: 40px; background: transparent; border: none; color: var(--text-muted); cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .tf-projects .view-btn.active { background: var(--primary); color: white; }

  .tf-projects .projects-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
  .tf-projects .projects-grid.list { grid-template-columns: 1fr; }
  .tf-projects .new-project-card {
    background: transparent;
    border: 2px dashed var(--border);
    border-radius: 16px;
    min-height: 260px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
  }
  .tf-projects .project-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; cursor: pointer; position: relative; }
  .tf-projects .project-thumbnail { height: 180px; background: var(--bg-tertiary); display: flex; align-items: center; justify-content: center; position: relative; }
  .tf-projects .project-actions { position: absolute; top: 12px; left: 12px; display: flex; gap: 8px; opacity: 0; transition: opacity 0.2s ease; }
  .tf-projects .project-card:hover .project-actions { opacity: 1; }
  .tf-projects .project-action-btn { width: 32px; height: 32px; border: none; border-radius: 8px; background: rgba(15, 23, 42, 0.8); color: var(--text-secondary); cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .tf-projects .project-action-btn.danger:hover { color: var(--danger); }
  .tf-projects .project-badge { position: absolute; top: 12px; right: 12px; background: var(--warning); color: #000; font-size: 10px; font-weight: 700; padding: 4px 8px; border-radius: 6px; text-transform: uppercase; }
  .tf-projects .project-badge.calibrated { background: var(--success); color: white; right: auto; left: 12px; }
  .tf-projects .project-info { padding: 16px; }
  .tf-projects .project-name { font-size: 15px; font-weight: 600; color: var(--text-primary); margin-bottom: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tf-projects .project-meta { display: flex; gap: 12px; font-size: 12px; color: var(--text-muted); }

  .tf-projects .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.9);
    backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 200;
  }
  .tf-projects .modal { background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 20px; width: 100%; max-width: 500px; max-height: 90vh; overflow: auto; }
  .tf-projects .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px; border-bottom: 1px solid var(--border); }
  .tf-projects .modal-close { width: 36px; height: 36px; background: var(--bg-tertiary); border: none; border-radius: 10px; color: var(--text-secondary); cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .tf-projects .modal-body { padding: 24px; }
  .tf-projects .upload-zone { border: 2px dashed var(--border); border-radius: 16px; padding: 48px 24px; text-align: center; cursor: pointer; transition: all 0.3s ease; }
  .tf-projects .upload-zone.dragover { border-color: var(--primary); background: rgba(14, 165, 233, 0.05); }
  .tf-projects .upload-zone-icon { width: 64px; height: 64px; background: var(--bg-tertiary); border-radius: 16px; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px; color: var(--primary); }
  .tf-projects .upload-zone-hint { font-size: 12px; color: var(--text-muted); }
  .tf-projects .upload-progress { margin-top: 24px; }
  .tf-projects .upload-progress-bar { height: 6px; background: var(--bg-tertiary); border-radius: 3px; overflow: hidden; }
  .tf-projects .upload-progress-fill { height: 100%; background: linear-gradient(90deg, var(--primary) 0%, var(--primary-light) 100%); width: 0%; transition: width 0.3s ease; }

  .tf-projects .sidebar-overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.5); z-index: 99; opacity: 0; visibility: hidden; transition: all 0.3s ease; }
  .tf-projects .sidebar-overlay.show { opacity: 1; visibility: visible; }

  @media (max-width: 1024px) {
    .tf-projects .sidebar { transform: translateX(-100%); }
    .tf-projects .sidebar.open { transform: translateX(0); }
    .tf-projects .main-content { margin-left: 0; }
    .tf-projects .menu-toggle { display: flex; }
    .tf-projects .storage-section { flex-direction: column; align-items: stretch; }
  }
`;

function getInitials(value: string | null | undefined) {
  const text = (value || '').trim();
  if (!text) return 'U';
  const parts = text.split(/\\s+/).filter(Boolean);
  const first = parts[0]?.[0] || 'U';
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] : parts[0]?.[1];
  return `${first}${second || ''}`.toUpperCase();
}

function fileNameToProjectName(fileName: string) {
  return fileName.toLowerCase().endsWith('.pdf') ? fileName.slice(0, -4) : fileName;
}

export default function ProjectsPage() {
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'size'>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [storageUsed, setStorageUsed] = useState(0);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const limits = user ? SUBSCRIPTION_LIMITS[user.subscription] : SUBSCRIPTION_LIMITS.free;

  useEffect(() => {
    async function load() {
      if (!user) return;
      try {
        const [{ projects: loaded }, storage] = await Promise.all([
          listProjects(user.uid),
          calculateStorageUsage(user.uid),
        ]);
        setProjects(loaded);
        setStorageUsed(storage);
      } catch (error) {
        console.error('Erro ao carregar projetos:', error);
        toast.error('Erro ao carregar projetos');
      } finally {
        setIsLoading(false);
      }
    }

    void load();
  }, [user]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const openProject = useCallback(
    (projectId: string) => {
      void router.push(`/projects/${projectId}`);
    },
    [router]
  );

  const refreshStorage = useCallback(async () => {
    if (!user) return;
    const storage = await calculateStorageUsage(user.uid);
    setStorageUsed(storage);
  }, [user]);

  const handleCreateFromFile = useCallback(
    async (file: File) => {
      if (!user) return;

      if (file.type !== 'application/pdf') {
        toast.error('Apenas arquivos PDF são permitidos');
        return;
      }

      if (file.size > 50 * 1024 * 1024) {
        toast.error('O arquivo deve ter no máximo 50MB');
        return;
      }

      const canCreate = await canCreateProject(user.uid, user.subscription);
      if (!canCreate.allowed) {
        toast.error(canCreate.reason || 'Limite de projetos atingido');
        return;
      }

      const canUpload = await canUploadFile(storageUsed, file.size, user.subscription);
      if (!canUpload.allowed) {
        toast.error(canUpload.reason || 'Limite de armazenamento atingido');
        return;
      }

      setIsUploading(true);
      setUploadFile(file);
      setUploadProgress(0);

      try {
        const project = await createProject(user.uid, file, fileNameToProjectName(file.name), '', {
          onProgress: setUploadProgress,
        });
        setProjects((prev) => [project, ...prev]);
        await refreshStorage();
        toast.success('Projeto criado com sucesso!');
        setShowUploadModal(false);
        void router.push(`/projects/${project.id}`);
      } catch (error) {
        console.error('Erro ao criar projeto:', error);
        toast.error('Erro ao criar projeto');
      } finally {
        setIsUploading(false);
      }
    },
    [refreshStorage, router, storageUsed, user]
  );

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;
      await handleCreateFromFile(file);
    },
    [handleCreateFromFile]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    maxFiles: 1,
    disabled: isUploading,
  });

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let data = q ? projects.filter((p) => p.name.toLowerCase().includes(q)) : projects;

    data = [...data].sort((a, b) => {
      if (sortBy === 'recent') return b.updatedAt.getTime() - a.updatedAt.getTime();
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
      return b.originalPdfSize - a.originalPdfSize;
    });

    return data;
  }, [projects, searchQuery, sortBy]);

  const storagePercentage = useMemo(() => {
    if (limits.maxStorageBytes <= 0) return 0;
    return Math.min(100, (storageUsed / limits.maxStorageBytes) * 100);
  }, [limits.maxStorageBytes, storageUsed]);

  const storageFillClass = storagePercentage > 90 ? 'danger' : storagePercentage > 70 ? 'warning' : '';

  const handleLogout = useCallback(async () => {
    await logout();
    router.push('/login');
  }, [logout, router]);

  const closeUploadModal = useCallback(() => {
    if (isUploading) return;
    setShowUploadModal(false);
    setUploadFile(null);
    setUploadProgress(0);
  }, [isUploading]);

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      if (!confirm('Tem certeza que deseja excluir este projeto?')) return;
      try {
        await softDeleteProject(projectId);
        setProjects((prev) => prev.filter((p) => p.id !== projectId));
        await refreshStorage();
        toast.success('Projeto excluído');
      } catch (error) {
        console.error('Erro ao excluir projeto:', error);
        toast.error('Erro ao excluir projeto');
      }
    },
    [refreshStorage]
  );

  const handleDuplicateProject = useCallback(
    async (projectId: string) => {
      if (!user) return;
      try {
        const project = await duplicateProject(user.uid, projectId);
        setProjects((prev) => [project, ...prev]);
        await refreshStorage();
        toast.success('Projeto duplicado');
      } catch (error) {
        console.error('Erro ao duplicar projeto:', error);
        toast.error('Erro ao duplicar projeto');
      }
    },
    [refreshStorage, user]
  );

  if (isLoading) {
    return (
      <div className="tf-projects">
        <style jsx global>{STYLES}</style>
        <div style={{ padding: 24, color: 'var(--text-muted)' }}>Carregando projetos...</div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="tf-projects">
      <style jsx global>{STYLES}</style>

      <div className={`sidebar-overlay ${sidebarOpen ? 'show' : ''}`} onClick={toggleSidebar} aria-hidden={!sidebarOpen} />

      <div className="app-container">
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Navegação">
          <div className="sidebar-header">
            <Link href="/projects" className="logo">
              <div className="logo-icon">
                <Logo className="w-9 h-9" />
              </div>
              <span className="logo-text">Template Fácil</span>
            </Link>
          </div>

          <nav className="sidebar-nav">
            <div className="nav-section">
              <div className="nav-section-title">Menu</div>
              <Link href="/projects" className="nav-item active">
                <FileText className="nav-icon" />
                Projetos
                <span className="nav-badge">{projects.length}</span>
              </Link>
              <Link href="/stamps" className="nav-item">
                <Layers className="nav-icon" />
                Carimbos
              </Link>
            </div>
          </nav>

          <div className="sidebar-footer">
            <div className="user-card">
              <div className="user-avatar">{getInitials(user.displayName || user.email)}</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="user-name">{user.displayName || user.email}</div>
                <div className="user-plan">
                  <span className={`plan-badge ${user.subscription !== 'free' ? 'pro' : ''}`}>{user.subscription}</span>
                  <span>
                    {limits.maxProjects === -1 ? 'projetos ilimitados' : `${projects.length}/${limits.maxProjects} projetos`}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="sidebar-action-btn danger" type="button" onClick={handleLogout}>
                Sair
              </button>
            </div>
          </div>
        </aside>

        <main className="main-content">
          <header className="header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <button className="menu-toggle" type="button" onClick={toggleSidebar} aria-label="Abrir menu">
                <Menu size={20} />
              </button>
              <div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>Meus Projetos</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                  Gerencie seus laudos e anotações
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button className="header-btn" type="button" aria-label="Notificações">
                <Bell size={18} />
              </button>
              <button className="header-btn" type="button" aria-label="Ajuda">
                <HelpCircle size={18} />
              </button>
            </div>
          </header>

          <div className="page-content">
            <div className="storage-section">
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1 }}>
                <div className="storage-icon">
                  <FileText size={22} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>Armazenamento</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {limits.maxProjects === -1
                      ? `${projects.length} projetos`
                      : `${projects.length} de ${limits.maxProjects} projetos utilizados`}
                  </div>
                </div>
              </div>

              <div style={{ flex: 1, maxWidth: 320 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Espaço usado</span>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {formatBytes(storageUsed)} / {formatBytes(limits.maxStorageBytes)}
                  </span>
                </div>
                <div className="storage-bar">
                  <div className={`storage-bar-fill ${storageFillClass}`} style={{ width: `${storagePercentage}%` }} />
                </div>
              </div>

              <button className="btn btn-primary" type="button" onClick={() => setShowUploadModal(true)}>
                <Plus size={18} />
                Novo Projeto
              </button>
            </div>

            <div className="toolbar">
              <div className="search-box">
                <Search className="search-icon" />
                <input
                  type="text"
                  className="search-input"
                  placeholder="Buscar projetos..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="toolbar-actions">
                <div className="view-toggle" aria-label="Modo de visualização">
                  <button
                    className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Ver em grade"
                  >
                    <LayoutGrid size={18} />
                  </button>
                  <button
                    className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="Ver em lista"
                  >
                    <List size={18} />
                  </button>
                </div>

                <select
                  className="sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'recent' | 'name' | 'size')}
                >
                  <option value="recent">Mais recentes</option>
                  <option value="name">Nome (A-Z)</option>
                  <option value="size">Tamanho</option>
                </select>
              </div>
            </div>

            <div className={`projects-grid ${viewMode === 'list' ? 'list' : ''}`}>
              <button className="new-project-card" type="button" onClick={() => setShowUploadModal(true)}>
                <Plus size={28} />
                <div style={{ marginTop: 12, fontWeight: 700 }}>Novo Projeto</div>
                <div style={{ marginTop: 4, fontSize: 13, color: 'var(--text-muted)' }}>
                  Arraste um PDF ou clique aqui
                </div>
              </button>

              {filteredProjects.map((project) => (
                <div
                  key={project.id}
                  className="project-card"
                  role="link"
                  tabIndex={0}
                  onClick={() => openProject(project.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') openProject(project.id);
                  }}
                >
                  <div className="project-thumbnail">
                    {project.thumbnailUrl ? (
                      <img src={project.thumbnailUrl} alt={project.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: 'var(--text-muted)' }}>
                        <FileText size={48} />
                        <span style={{ fontSize: 12 }}>Preview</span>
                      </div>
                    )}

                    {limits.hasWatermark && <span className="project-badge">Free</span>}
                    {project.calibration && <span className="project-badge calibrated">Calibrado</span>}

                    <div className="project-actions">
                      <button
                        className="project-action-btn"
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDuplicateProject(project.id);
                        }}
                        aria-label="Duplicar"
                      >
                        <Copy size={16} />
                      </button>
                      <button
                        className="project-action-btn danger"
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteProject(project.id);
                        }}
                        aria-label="Excluir"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  <div className="project-info">
                    <div className="project-name">{project.name}</div>
                    <div className="project-meta">
                      <span>{formatDate(project.updatedAt)}</span>
                      <span>{formatBytes(project.originalPdfSize)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>

      {showUploadModal && (
        <div
          className="modal-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeUploadModal();
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-label="Novo Projeto">
            <div className="modal-header">
              <div style={{ fontSize: 18, fontWeight: 600 }}>Novo Projeto</div>
              <button className="modal-close" type="button" onClick={closeUploadModal} disabled={isUploading} aria-label="Fechar">
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <div
                {...getRootProps({
                  className: `upload-zone ${isDragActive ? 'dragover' : ''}`,
                })}
                aria-disabled={isUploading}
              >
                <input {...getInputProps()} />
                <div className="upload-zone-icon">
                  <Upload size={28} />
                </div>
                <h4>{isDragActive ? 'Solte seu PDF aqui' : 'Arraste seu PDF aqui'}</h4>
                <p>ou clique para selecionar</p>
                <span className="upload-zone-hint">Máximo 50MB • Apenas arquivos PDF</span>
              </div>

              {uploadFile && (
                <div className="upload-progress">
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 10 }}>
                    {uploadFile.name} • {formatBytes(uploadFile.size)}
                  </div>
                  <div className="upload-progress-bar">
                    <div className="upload-progress-fill" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
