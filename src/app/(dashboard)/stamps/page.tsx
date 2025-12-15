'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/stores/auth-store';
import { Logo } from '@/components/Logo';
import {
  listStamps,
  createStamp,
  updateStamp,
  deleteStamp,
  canCreateStamp,
  duplicateStamp,
} from '@/lib/firebase/stamps';
import { Stamp, StampCategory, StampStyle, SUBSCRIPTION_LIMITS } from '@/types';
import { Copy, Edit2, FileText, Layers, Menu, Plus, Search, Trash2, X } from 'lucide-react';

const STYLES = `
  .tf-stamps {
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

  .tf-stamps * { box-sizing: border-box; }

  .tf-stamps .app-container { display: flex; min-height: 100vh; }

  .tf-stamps .sidebar {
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

  .tf-stamps .sidebar-header { padding: 20px; border-bottom: 1px solid var(--border); }
  .tf-stamps .logo { display: flex; align-items: center; gap: 12px; text-decoration: none; }
  .tf-stamps .logo-icon {
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .tf-stamps .logo-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .tf-stamps .logo-text { font-size: 18px; font-weight: 700; color: var(--text-primary); }

  .tf-stamps .sidebar-nav { flex: 1; padding: 16px 12px; overflow-y: auto; }
  .tf-stamps .nav-section-title {
    font-size: 11px;
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    padding: 0 12px;
    margin-bottom: 8px;
  }
  .tf-stamps .nav-item {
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
  .tf-stamps .nav-item:hover { background: var(--bg-tertiary); color: var(--text-primary); }
  .tf-stamps .nav-item.active { background: rgba(14, 165, 233, 0.15); color: var(--primary); }
  .tf-stamps .nav-icon { width: 20px; height: 20px; flex-shrink: 0; }
  .tf-stamps .nav-badge {
    margin-left: auto;
    background: var(--primary);
    color: white;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 10px;
  }

  .tf-stamps .sidebar-footer { padding: 16px; border-top: 1px solid var(--border); }
  .tf-stamps .user-card {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    background: var(--bg-tertiary);
    border-radius: 12px;
    margin-bottom: 12px;
  }
  .tf-stamps .user-avatar {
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
  .tf-stamps .user-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tf-stamps .user-plan { display: flex; gap: 6px; font-size: 12px; color: var(--text-muted); }
  .tf-stamps .plan-badge {
    background: var(--warning);
    color: #000;
    font-size: 10px;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 4px;
    text-transform: uppercase;
  }
  .tf-stamps .plan-badge.pro { background: linear-gradient(135deg, var(--primary) 0%, var(--accent) 100%); color: white; }

  .tf-stamps .sidebar-action-btn {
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

  .tf-stamps .sidebar-action-btn:hover {
    background: var(--bg-primary);
    color: var(--text-primary);
    border-color: var(--border-hover);
  }

  .tf-stamps .sidebar-action-btn.danger:hover {
    color: var(--danger);
    border-color: var(--danger);
  }

  .tf-stamps .main-content { flex: 1; margin-left: var(--sidebar-width); display: flex; flex-direction: column; min-height: 100vh; }
  .tf-stamps .header {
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
  .tf-stamps .menu-toggle {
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
  .tf-stamps .header-btn {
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
  .tf-stamps .header-btn:hover { background: var(--bg-primary); color: var(--text-primary); border-color: var(--border-hover); }
  .tf-stamps .page-content { flex: 1; padding: 24px; }

  .tf-stamps .btn {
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
  .tf-stamps .btn-primary {
    background: linear-gradient(135deg, var(--primary) 0%, var(--primary-dark) 100%);
    color: white;
  }
  .tf-stamps .btn-outline {
    background: transparent;
    border: 1px solid var(--border);
    color: var(--text-primary);
  }
  .tf-stamps .btn-outline:hover {
    background: var(--bg-tertiary);
    border-color: var(--border-hover);
  }

  .tf-stamps .stats-section {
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
  .tf-stamps .stats-icon {
    width: 48px;
    height: 48px;
    background: rgba(139, 92, 246, 0.15);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--accent);
  }

  .tf-stamps .toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
  .tf-stamps .search-box { position: relative; flex: 1; max-width: 400px; }
  .tf-stamps .search-input {
    width: 100%;
    padding: 12px 16px 12px 44px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: 10px;
    font-size: 14px;
    color: var(--text-primary);
  }
  .tf-stamps .search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); width: 20px; height: 20px; color: var(--text-muted); pointer-events: none; }

  .tf-stamps .category-tabs {
    display: flex;
    gap: 8px;
    margin-bottom: 24px;
    overflow-x: auto;
    padding-bottom: 8px;
  }
  .tf-stamps .category-tab {
    padding: 10px 16px;
    background: var(--bg-secondary);
    border: 1px solid var(--border);
    border-radius: 10px;
    color: var(--text-secondary);
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.2s ease;
  }
  .tf-stamps .category-tab:hover { background: var(--bg-tertiary); color: var(--text-primary); }
  .tf-stamps .category-tab.active { background: var(--primary); color: white; border-color: var(--primary); }

  .tf-stamps .stamps-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
  .tf-stamps .new-stamp-card {
    background: transparent;
    border: 2px dashed var(--border);
    border-radius: 16px;
    min-height: 180px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
    transition: all 0.2s ease;
  }
  .tf-stamps .new-stamp-card:hover { border-color: var(--primary); color: var(--primary); }
  .tf-stamps .stamp-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; position: relative; transition: all 0.2s ease; }
  .tf-stamps .stamp-card:hover { border-color: var(--border-hover); box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3); }
  .tf-stamps .stamp-preview {
    height: 120px;
    background: var(--bg-tertiary);
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    padding: 16px;
  }
  .tf-stamps .stamp-actions { position: absolute; top: 12px; right: 12px; display: flex; gap: 8px; opacity: 0; transition: opacity 0.2s ease; }
  .tf-stamps .stamp-card:hover .stamp-actions { opacity: 1; }
  .tf-stamps .stamp-action-btn { width: 32px; height: 32px; border: none; border-radius: 8px; background: rgba(15, 23, 42, 0.9); color: var(--text-secondary); cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s ease; }
  .tf-stamps .stamp-action-btn:hover { color: var(--text-primary); background: rgba(15, 23, 42, 1); }
  .tf-stamps .stamp-action-btn.danger:hover { color: var(--danger); }
  .tf-stamps .stamp-badge { position: absolute; top: 12px; left: 12px; background: var(--bg-secondary); color: var(--text-muted); font-size: 10px; font-weight: 700; padding: 4px 8px; border-radius: 6px; text-transform: uppercase; }
  .tf-stamps .stamp-info { padding: 16px; }
  .tf-stamps .stamp-name { font-size: 15px; font-weight: 600; color: var(--text-primary); margin-bottom: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tf-stamps .stamp-meta { display: flex; gap: 12px; font-size: 12px; color: var(--text-muted); }

  .tf-stamps .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.9);
    backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 200;
  }
  .tf-stamps .modal { background: var(--bg-secondary); border: 1px solid var(--border); border-radius: 20px; width: 100%; max-width: 600px; max-height: 90vh; overflow: auto; }
  .tf-stamps .modal-header { display: flex; align-items: center; justify-content: space-between; padding: 20px 24px; border-bottom: 1px solid var(--border); }
  .tf-stamps .modal-close { width: 36px; height: 36px; background: var(--bg-tertiary); border: none; border-radius: 10px; color: var(--text-secondary); cursor: pointer; display: flex; align-items: center; justify-content: center; }
  .tf-stamps .modal-body { padding: 24px; }
  .tf-stamps .modal-footer { display: flex; gap: 12px; padding: 20px 24px; border-top: 1px solid var(--border); }

  .tf-stamps .form-group { margin-bottom: 20px; }
  .tf-stamps .form-label { display: block; font-size: 13px; font-weight: 500; color: var(--text-secondary); margin-bottom: 8px; }
  .tf-stamps .form-input {
    width: 100%;
    padding: 12px 16px;
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    border-radius: 10px;
    font-size: 14px;
    color: var(--text-primary);
  }
  .tf-stamps .form-input:focus { outline: none; border-color: var(--primary); }
  .tf-stamps .form-select {
    width: 100%;
    padding: 12px 16px;
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    border-radius: 10px;
    font-size: 14px;
    color: var(--text-primary);
  }

  .tf-stamps .color-picker { display: flex; gap: 8px; flex-wrap: wrap; }
  .tf-stamps .color-btn {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    border: 2px solid transparent;
    cursor: pointer;
    transition: all 0.2s ease;
  }
  .tf-stamps .color-btn:hover { transform: scale(1.1); }
  .tf-stamps .color-btn.active { border-color: var(--primary); box-shadow: 0 0 0 2px rgba(14, 165, 233, 0.3); }

  .tf-stamps .preview-box {
    padding: 24px;
    background: var(--bg-tertiary);
    border: 1px solid var(--border);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100px;
    margin-bottom: 20px;
  }

  .tf-stamps .sidebar-overlay { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.5); z-index: 99; opacity: 0; visibility: hidden; transition: all 0.3s ease; }
  .tf-stamps .sidebar-overlay.show { opacity: 1; visibility: visible; }

  @media (max-width: 1024px) {
    .tf-stamps .sidebar { transform: translateX(-100%); }
    .tf-stamps .sidebar.open { transform: translateX(0); }
    .tf-stamps .main-content { margin-left: 0; }
    .tf-stamps .menu-toggle { display: flex; }
    .tf-stamps .stats-section { flex-direction: column; align-items: stretch; }
  }
`;

const CATEGORIES: { value: StampCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'findings', label: 'Achados' },
  { value: 'anatomy', label: 'Anatomia' },
  { value: 'measurements', label: 'Observações' },
  { value: 'symbols', label: 'Símbolos' },
  { value: 'signatures', label: 'Assinaturas' },
  { value: 'custom', label: 'Personalizados' },
];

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
    enabled: false,
    color: 'rgba(0,0,0,0.1)',
    blur: 4,
    offsetX: 0,
    offsetY: 2,
  },
};

const TEXT_COLORS = [
  { value: '#1f2937', label: 'Cinza' },
  { value: '#dc2626', label: 'Vermelho' },
  { value: '#d97706', label: 'Laranja' },
  { value: '#16a34a', label: 'Verde' },
  { value: '#2563eb', label: 'Azul' },
  { value: '#7c3aed', label: 'Roxo' },
];

const BG_COLORS = [
  { value: '#ffffff', label: 'Branco' },
  { value: '#fef2f2', label: 'Vermelho claro' },
  { value: '#fffbeb', label: 'Laranja claro' },
  { value: '#f0fdf4', label: 'Verde claro' },
  { value: '#eff6ff', label: 'Azul claro' },
  { value: '#faf5ff', label: 'Roxo claro' },
];

function getInitials(value: string | null | undefined) {
  const text = (value || '').trim();
  if (!text) return 'U';
  const parts = text.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || 'U';
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] : parts[0]?.[1];
  return `${first}${second || ''}`.toUpperCase();
}

export default function StampsPage() {
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const [stamps, setStamps] = useState<Stamp[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<StampCategory | 'all'>('all');

  const [showEditorModal, setShowEditorModal] = useState(false);
  const [editingStamp, setEditingStamp] = useState<Stamp | null>(null);
  const [stampName, setStampName] = useState('');
  const [stampText, setStampText] = useState('');
  const [stampCategory, setStampCategory] = useState<StampCategory>('custom');
  const [stampStyle, setStampStyle] = useState<StampStyle>(DEFAULT_STAMP_STYLE);
  const [isSaving, setIsSaving] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const limits = user ? SUBSCRIPTION_LIMITS[user.subscription] : SUBSCRIPTION_LIMITS.free;

  useEffect(() => {
    async function load() {
      if (!user) return;
      try {
        const loadedStamps = await listStamps(user.uid);
        setStamps(loadedStamps);
      } catch (error) {
        console.error('Erro ao carregar carimbos:', error);
        toast.error('Erro ao carregar carimbos');
      } finally {
        setIsLoading(false);
      }
    }

    void load();
  }, [user]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const customStampsCount = useMemo(() => stamps.filter((s) => !s.isDefault).length, [stamps]);

  const filteredStamps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let data = stamps;

    if (selectedCategory !== 'all') {
      data = data.filter((s) => s.category === selectedCategory);
    }

    if (q) {
      data = data.filter((s) =>
        s.name.toLowerCase().includes(q) ||
        (s.content.text || '').toLowerCase().includes(q)
      );
    }

    return data;
  }, [stamps, selectedCategory, searchQuery]);

  const openEditor = useCallback((stamp?: Stamp) => {
    if (stamp) {
      setEditingStamp(stamp);
      setStampName(stamp.name);
      setStampText(stamp.content.text || '');
      setStampCategory(stamp.category);
      setStampStyle(stamp.style);
    } else {
      setEditingStamp(null);
      setStampName('');
      setStampText('');
      setStampCategory('custom');
      setStampStyle(DEFAULT_STAMP_STYLE);
    }
    setShowEditorModal(true);
  }, []);

  const closeEditor = useCallback(() => {
    if (isSaving) return;
    setShowEditorModal(false);
    setEditingStamp(null);
  }, [isSaving]);

  const handleSave = useCallback(async () => {
    if (!user) return;

    if (!stampName.trim() || !stampText.trim()) {
      toast.error('Preencha o nome e o texto do carimbo');
      return;
    }

    setIsSaving(true);

    try {
      if (editingStamp) {
        await updateStamp(editingStamp.id, {
          name: stampName,
          category: stampCategory,
          content: { type: 'text', text: stampText },
          style: stampStyle,
        });

        setStamps((prev) =>
          prev.map((s) =>
            s.id === editingStamp.id
              ? { ...s, name: stampName, category: stampCategory, content: { type: 'text', text: stampText }, style: stampStyle }
              : s
          )
        );

        toast.success('Carimbo atualizado!');
      } else {
        const canCreate = await canCreateStamp(user.uid, user.subscription);
        if (!canCreate.allowed) {
          toast.error(canCreate.reason || 'Limite de carimbos atingido');
          return;
        }

        const newStamp = await createStamp(user.uid, {
          name: stampName,
          category: stampCategory,
          content: { type: 'text', text: stampText },
          style: stampStyle,
        });

        setStamps((prev) => [...prev, newStamp]);
        toast.success('Carimbo criado!');
      }

      closeEditor();
    } catch (error) {
      console.error('Erro ao salvar carimbo:', error);
      toast.error('Erro ao salvar carimbo');
    } finally {
      setIsSaving(false);
    }
  }, [user, stampName, stampText, stampCategory, stampStyle, editingStamp, closeEditor]);

  const handleDelete = useCallback(async (stamp: Stamp) => {
    if (stamp.isDefault) {
      toast.error('Não é possível excluir carimbos padrão');
      return;
    }

    if (!confirm(`Tem certeza que deseja excluir "${stamp.name}"?`)) {
      return;
    }

    try {
      await deleteStamp(stamp.id);
      setStamps((prev) => prev.filter((s) => s.id !== stamp.id));
      toast.success('Carimbo excluído!');
    } catch (error) {
      console.error('Erro ao excluir carimbo:', error);
      toast.error('Erro ao excluir carimbo');
    }
  }, []);

  const handleDuplicate = useCallback(async (stamp: Stamp) => {
    if (!user) return;

    const canCreate = await canCreateStamp(user.uid, user.subscription);
    if (!canCreate.allowed) {
      toast.error(canCreate.reason || 'Limite de carimbos atingido');
      return;
    }

    try {
      const newStamp = await duplicateStamp(user.uid, stamp.id);
      setStamps((prev) => [...prev, newStamp]);
      toast.success('Carimbo duplicado!');
    } catch (error) {
      console.error('Erro ao duplicar carimbo:', error);
      toast.error('Erro ao duplicar carimbo');
    }
  }, [user]);

  const handleLogout = useCallback(async () => {
    await logout();
    router.push('/login');
  }, [logout, router]);

  if (isLoading) {
    return (
      <div className="tf-stamps">
        <style jsx global>{STYLES}</style>
        <div style={{ padding: 24, color: 'var(--text-muted)' }}>Carregando carimbos...</div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="tf-stamps">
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
              <Link href="/projects" className="nav-item">
                <FileText className="nav-icon" />
                Projetos
              </Link>
              <Link href="/stamps" className="nav-item active">
                <Layers className="nav-icon" />
                Carimbos
                <span className="nav-badge">{stamps.length}</span>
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
                    {limits.maxStamps === -1 ? 'carimbos ilimitados' : `${customStampsCount}/${limits.maxStamps} personalizados`}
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
                <div style={{ fontSize: 20, fontWeight: 700 }}>Meus Carimbos</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                  Gerencie seus carimbos personalizados
                </div>
              </div>
            </div>
          </header>

          <div className="page-content">
            <div className="stats-section">
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1 }}>
                <div className="stats-icon">
                  <Layers size={22} />
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>Total de Carimbos</div>
                  <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    {stamps.length} carimbos ({customStampsCount} personalizados)
                  </div>
                </div>
              </div>

              <div style={{ flex: 1, maxWidth: 320 }}>
                {limits.maxStamps !== -1 && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Carimbos personalizados</span>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>
                        {customStampsCount} / {limits.maxStamps}
                      </span>
                    </div>
                    <div style={{ height: 8, background: 'var(--bg-tertiary)', borderRadius: 4, overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          background: 'linear-gradient(90deg, var(--accent) 0%, var(--primary) 100%)',
                          width: `${Math.min(100, (customStampsCount / limits.maxStamps) * 100)}%`,
                          transition: 'width 0.3s ease'
                        }}
                      />
                    </div>
                  </>
                )}
              </div>

              <button className="btn btn-primary" type="button" onClick={() => openEditor()}>
                <Plus size={18} />
                Novo Carimbo
              </button>
            </div>

            <div className="toolbar">
              <div className="search-box">
                <Search className="search-icon" />
                <input
                  type="text"
                  className="search-input"
                  placeholder="Buscar carimbos..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="category-tabs">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  className={`category-tab ${selectedCategory === cat.value ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat.value)}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="stamps-grid">
              <button className="new-stamp-card" type="button" onClick={() => openEditor()}>
                <Plus size={28} />
                <div style={{ marginTop: 12, fontWeight: 700 }}>Novo Carimbo</div>
                <div style={{ marginTop: 4, fontSize: 13, color: 'var(--text-muted)' }}>
                  Crie um carimbo personalizado
                </div>
              </button>

              {filteredStamps.map((stamp) => (
                <div key={stamp.id} className="stamp-card">
                  <div className="stamp-preview">
                    {stamp.isDefault && <span className="stamp-badge">Padrão</span>}

                    <div
                      style={{
                        fontFamily: stamp.style.font.family,
                        fontSize: Math.min(stamp.style.font.size, 16),
                        fontWeight: stamp.style.font.weight,
                        fontStyle: stamp.style.font.style,
                        color: stamp.style.font.color,
                        backgroundColor: stamp.style.background.enabled ? stamp.style.background.color : 'transparent',
                        padding: stamp.style.background.enabled ? `${stamp.style.background.padding}px` : 0,
                        borderRadius: stamp.style.background.borderRadius,
                        border: stamp.style.border.enabled
                          ? `${stamp.style.border.width}px solid ${stamp.style.border.color}`
                          : 'none',
                      }}
                    >
                      {stamp.content.text}
                    </div>

                    <div className="stamp-actions">
                      <button
                        className="stamp-action-btn"
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDuplicate(stamp);
                        }}
                        aria-label="Duplicar"
                      >
                        <Copy size={16} />
                      </button>
                      <button
                        className="stamp-action-btn"
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditor(stamp);
                        }}
                        aria-label="Editar"
                      >
                        <Edit2 size={16} />
                      </button>
                      {!stamp.isDefault && (
                        <button
                          className="stamp-action-btn danger"
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDelete(stamp);
                          }}
                          aria-label="Excluir"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="stamp-info">
                    <div className="stamp-name">{stamp.name}</div>
                    <div className="stamp-meta">
                      <span>{CATEGORIES.find((c) => c.value === stamp.category)?.label}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>

      {showEditorModal && (
        <div
          className="modal-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeEditor();
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-label={editingStamp ? 'Editar Carimbo' : 'Novo Carimbo'}>
            <div className="modal-header">
              <div style={{ fontSize: 18, fontWeight: 600 }}>
                {editingStamp ? 'Editar Carimbo' : 'Novo Carimbo'}
              </div>
              <button className="modal-close" type="button" onClick={closeEditor} disabled={isSaving} aria-label="Fechar">
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              <div className="preview-box">
                <div
                  style={{
                    fontFamily: stampStyle.font.family,
                    fontSize: stampStyle.font.size,
                    fontWeight: stampStyle.font.weight,
                    fontStyle: stampStyle.font.style,
                    color: stampStyle.font.color,
                    backgroundColor: stampStyle.background.enabled ? stampStyle.background.color : 'transparent',
                    padding: stampStyle.background.enabled ? `${stampStyle.background.padding}px` : 0,
                    borderRadius: stampStyle.background.borderRadius,
                    border: stampStyle.border.enabled
                      ? `${stampStyle.border.width}px solid ${stampStyle.border.color}`
                      : 'none',
                  }}
                >
                  {stampText || 'Preview do carimbo'}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="stamp-name">Nome do carimbo</label>
                <input
                  id="stamp-name"
                  type="text"
                  className="form-input"
                  placeholder="Ex: Lesão periapical"
                  value={stampName}
                  onChange={(e) => setStampName(e.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="stamp-text">Texto</label>
                <input
                  id="stamp-text"
                  type="text"
                  className="form-input"
                  placeholder="Texto que aparecerá no carimbo"
                  value={stampText}
                  onChange={(e) => setStampText(e.target.value)}
                  disabled={isSaving}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="stamp-category">Categoria</label>
                <select
                  id="stamp-category"
                  className="form-select"
                  value={stampCategory}
                  onChange={(e) => setStampCategory(e.target.value as StampCategory)}
                  disabled={isSaving}
                >
                  {CATEGORIES.filter(c => c.value !== 'all').map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Cor do texto</label>
                <div className="color-picker">
                  {TEXT_COLORS.map((color) => (
                    <button
                      key={color.value}
                      className={`color-btn ${stampStyle.font.color === color.value ? 'active' : ''}`}
                      style={{ backgroundColor: color.value }}
                      onClick={() => setStampStyle({ ...stampStyle, font: { ...stampStyle.font, color: color.value } })}
                      disabled={isSaving}
                      title={color.label}
                      type="button"
                    />
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Cor do fundo</label>
                <div className="color-picker">
                  {BG_COLORS.map((color) => (
                    <button
                      key={color.value}
                      className={`color-btn ${stampStyle.background.color === color.value ? 'active' : ''}`}
                      style={{ backgroundColor: color.value, border: '1px solid var(--border)' }}
                      onClick={() => setStampStyle({ ...stampStyle, background: { ...stampStyle.background, color: color.value } })}
                      disabled={isSaving}
                      title={color.label}
                      type="button"
                    />
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="font-size">
                  Tamanho da fonte: {stampStyle.font.size}px
                </label>
                <input
                  id="font-size"
                  type="range"
                  min="10"
                  max="24"
                  value={stampStyle.font.size}
                  onChange={(e) => setStampStyle({ ...stampStyle, font: { ...stampStyle.font, size: parseInt(e.target.value) } })}
                  disabled={isSaving}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button className="btn btn-outline" style={{ flex: 1 }} type="button" onClick={closeEditor} disabled={isSaving}>
                Cancelar
              </button>
              <button className="btn btn-primary" style={{ flex: 1 }} type="button" onClick={handleSave} disabled={isSaving}>
                {isSaving ? 'Salvando...' : editingStamp ? 'Salvar' : 'Criar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
