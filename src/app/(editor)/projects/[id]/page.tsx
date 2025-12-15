'use client';

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { useEditorStore } from '@/stores/editor-store';
import { getProject, savePageAnnotations } from '@/lib/firebase/projects';
import { canCreateStamp, createStamp, listStamps } from '@/lib/firebase/stamps';
import { getPDFRenderer, PDFPageInfo } from '@/lib/pdf/renderer';
import { Stamp, StampStyle, SUBSCRIPTION_LIMITS } from '@/types';
import toast from 'react-hot-toast';
import dynamic from 'next/dynamic';

// Importar AnnotationCanvas dinamicamente para evitar SSR
const AnnotationCanvas = dynamic(
  () => import('@/components/editor/AnnotationCanvas'),
  { ssr: false }
);
import {
  ArrowLeft,
  Save,
  Download,
  ZoomIn,
  ZoomOut,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  MousePointer,
  Minus,
  ArrowRight,
  Circle,
  Square,
  Type,
  Ruler,
  Undo2,
  Redo2,
  Hand,
  Stamp as StampIcon,
  Loader2,
  X,
  Search,
  Plus,
  Maximize,
  Triangle,
} from 'lucide-react';
import MeasurementSettings from '@/components/editor/MeasurementSettings';

type RightSidebarTab = 'stamps' | 'properties';

// Estilos inline para garantir que funcionem
const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    height: '100vh',
    width: '100vw',
    backgroundColor: '#0f172a',
    overflow: 'hidden',
    position: 'fixed' as const,
    top: 0,
    left: 0,
    zIndex: 9999,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    height: '56px',
    minHeight: '56px',
    backgroundColor: '#1e293b',
    borderBottom: '1px solid #334155',
    padding: '0 16px',
    gap: '16px',
    flexShrink: 0,
  },
  mainContent: {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
    height: 'calc(100vh - 56px)',
  },
  leftSidebar: {
    width: '120px',
    minWidth: '120px',
    backgroundColor: '#1e293b',
    borderRight: '1px solid #334155',
    display: 'flex',
    flexDirection: 'column' as const,
    overflow: 'hidden',
    flexShrink: 0,
  },
  leftSidebarCollapsed: {
    width: '0px',
    minWidth: '0px',
  },
  canvasArea: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column' as const,
    position: 'relative' as const,
    overflow: 'hidden',
  },
  canvasWrapper: {
    flex: 1,
    overflow: 'auto',
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    padding: '40px',
    background: 'radial-gradient(circle at center, #1e293b 0%, #0f172a 100%)',
  },
  rightSidebar: {
    width: '280px',
    minWidth: '280px',
    backgroundColor: '#1e293b',
    borderLeft: '1px solid #334155',
    display: 'flex',
    flexDirection: 'column' as const,
    overflow: 'hidden',
    flexShrink: 0,
  },
  rightSidebarCollapsed: {
    width: '0px',
    minWidth: '0px',
  },
  footer: {
    height: '48px',
    minHeight: '48px',
    backgroundColor: '#1e293b',
    borderTop: '1px solid #334155',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 16px',
    flexShrink: 0,
  },
};

const DEFAULT_CUSTOM_STAMP_STYLE: StampStyle = {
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

export default function EditorPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const { user } = useAuthStore();
  const {
    project,
    setProject,
    isLoading,
    setIsLoading,
    isSaving,
    setIsSaving,
    hasUnsavedChanges,
    markAsSaved,
    currentPage,
    totalPages,
    setCurrentPage,
    nextPage,
    previousPage,
    setTotalPages,
    zoom,
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    rotation,
    rotateClockwise,
    activeTool,
    setActiveTool,
    annotations,
    selectedStamp,
    setSelectedStamp,
    history,
    historyIndex,
    undo,
    redo,
    measurementColors,
    setMeasurementColors,
    currentMeasurementStyle,
    setCurrentMeasurementStyle,
  } = useEditorStore();

  const [stamps, setStamps] = useState<Stamp[]>([]);
  const [pageRendering, setPageRendering] = useState(false);
  const [pageInfo, setPageInfo] = useState<PDFPageInfo | null>(null);
  const [leftSidebarOpen, setLeftSidebarOpen] = useState(true);
  const [rightSidebarOpen, setRightSidebarOpen] = useState(true);
  const [rightSidebarTab, setRightSidebarTab] = useState<RightSidebarTab>('stamps');
  const [stampSearch, setStampSearch] = useState('');
  const [isStampModalOpen, setIsStampModalOpen] = useState(false);
  const [newStampName, setNewStampName] = useState('');
  const [newStampText, setNewStampText] = useState('');
  const [isStampSaving, setIsStampSaving] = useState(false);
  const [selectedColor, setSelectedColor] = useState('#ef4444');
  const [fillEnabled, setFillEnabled] = useState(false);
  const [fillColor, setFillColor] = useState('#ef4444');
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [opacity, setOpacity] = useState(100);
  const [selectedCanvasObject, setSelectedCanvasObject] = useState<any | null>(null);

  const [textFontFamily, setTextFontFamily] = useState('Inter');
  const [textFontSize, setTextFontSize] = useState(16);
  const [textBold, setTextBold] = useState(false);
  const [textItalic, setTextItalic] = useState(false);
  const [textUnderline, setTextUnderline] = useState(false);
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [pdfLoaded, setPdfLoaded] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pageThumbnails, setPageThumbnails] = useState<Record<number, string>>({});

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRenderer = useRef(getPDFRenderer());
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const thumbnailUrlsRef = useRef<string[]>([]);
  const isPanDraggingRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(null);
  const prevUserSelectRef = useRef<string | null>(null);

  // Scroll/pan: garante que o zoom permita mover para cima/esquerda também.
  useEffect(() => {
    const wrapper = canvasWrapperRef.current;
    if (!wrapper) return;

    wrapper.style.cursor = activeTool === 'pan' ? 'grab' : 'default';

    const handleWheel = (event: WheelEvent) => {
      // Mantém Ctrl/Cmd+scroll para o comportamento do navegador (ex.: zoom da página)
      if (event.ctrlKey || event.metaKey) return;

      const horizontalFromVertical = event.shiftKey && event.deltaX === 0;
      const deltaX = horizontalFromVertical ? event.deltaY : event.deltaX;
      const deltaY = horizontalFromVertical ? 0 : event.deltaY;

      wrapper.scrollLeft += deltaX;
      wrapper.scrollTop += deltaY;
      event.preventDefault();
    };

    const restoreUserSelect = () => {
      if (prevUserSelectRef.current === null) return;
      document.body.style.userSelect = prevUserSelectRef.current;
      prevUserSelectRef.current = null;
    };

    const endPan = () => {
      if (!isPanDraggingRef.current) return;
      isPanDraggingRef.current = false;
      panStartRef.current = null;
      restoreUserSelect();
      wrapper.style.cursor = activeTool === 'pan' ? 'grab' : 'default';
    };

    const handleMouseDown = (event: MouseEvent) => {
      if (activeTool !== 'pan') return;
      if (event.button !== 0 && event.button !== 1) return;

      const target = event.target as HTMLElement | null;
      if (target && target.closest('button, input, textarea, select')) return;

      isPanDraggingRef.current = true;
      prevUserSelectRef.current = document.body.style.userSelect;
      document.body.style.userSelect = 'none';
      wrapper.style.cursor = 'grabbing';
      panStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        scrollLeft: wrapper.scrollLeft,
        scrollTop: wrapper.scrollTop,
      };
      event.preventDefault();
    };

    const handleMouseMove = (event: MouseEvent) => {
      if (!isPanDraggingRef.current || !panStartRef.current) return;
      const dx = event.clientX - panStartRef.current.x;
      const dy = event.clientY - panStartRef.current.y;
      wrapper.scrollLeft = panStartRef.current.scrollLeft - dx;
      wrapper.scrollTop = panStartRef.current.scrollTop - dy;
    };

    wrapper.addEventListener('wheel', handleWheel, { passive: false });
    wrapper.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', endPan);
    wrapper.addEventListener('mouseleave', endPan);

    return () => {
      wrapper.removeEventListener('wheel', handleWheel as any);
      wrapper.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', endPan);
      wrapper.removeEventListener('mouseleave', endPan);
      endPan();
    };
  }, [activeTool]);

  // Carregar projeto e carimbos
  useEffect(() => {
    async function loadData() {
      if (!user || !projectId) return;

      setIsLoading(true);
      try {
        const [loadedProject, loadedStamps] = await Promise.all([
          getProject(projectId),
          listStamps(user.uid),
        ]);

        if (!loadedProject) {
          toast.error('Projeto não encontrado');
          router.push('/projects');
          return;
        }

        if (loadedProject.userId !== user.uid) {
          toast.error('Você não tem permissão para acessar este projeto');
          router.push('/projects');
          return;
        }

        setProject(loadedProject);
        setStamps(loadedStamps);

        try {
          if (loadedProject.originalPdfUrl) {
            console.log('Carregando PDF de:', loadedProject.originalPdfUrl);
            const proxyUrl = `/api/pdf?url=${encodeURIComponent(loadedProject.originalPdfUrl)}`;
            console.log('URL do proxy:', proxyUrl);

            const response = await fetch(proxyUrl);
            console.log('Response status:', response.status);

            if (!response.ok) {
              const errorText = await response.text();
              console.error('Erro na resposta:', errorText);
              throw new Error(`Falha ao baixar PDF: ${response.status}`);
            }

            const pdfBuffer = await response.arrayBuffer();
            console.log('PDF buffer size:', pdfBuffer.byteLength);

            const docInfo = await pdfRenderer.current.loadDocumentFromBuffer(pdfBuffer);
            console.log('PDF carregado, páginas:', docInfo.numPages);

            setTotalPages(docInfo.numPages);
            setPdfLoaded(true);
            setPdfError(null);
          } else {
            console.warn('Projeto não tem URL de PDF');
            setPdfError('Este projeto não possui um PDF anexado');
          }
        } catch (pdfErr: any) {
          console.error('Erro ao carregar PDF:', pdfErr);
          setPdfError(pdfErr.message || 'Erro desconhecido ao carregar PDF');
          toast.error('Erro ao carregar o PDF');
        }
      } catch (error) {
        console.error('Erro ao carregar projeto:', error);
        toast.error('Erro ao carregar projeto');
        router.push('/projects');
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [user, projectId, setProject, setIsLoading, setTotalPages, router]);

  // Renderizar thumbnails do PDF (sidebar de páginas)
  useEffect(() => {
    if (!pdfLoaded || totalPages <= 0) return;

    let cancelled = false;

    thumbnailUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    thumbnailUrlsRef.current = [];
    setPageThumbnails({});

    (async () => {
      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        if (cancelled) return;
        try {
          const blob = await pdfRenderer.current.renderPageToBlob(pageNum, 120, 'jpeg', 0.75);
          if (cancelled) return;
          const url = URL.createObjectURL(blob);
          thumbnailUrlsRef.current.push(url);
          setPageThumbnails((prev) => ({ ...prev, [pageNum]: url }));
        } catch (error) {
          console.warn('Erro ao gerar thumbnail da página', pageNum, error);
        }
      }
    })();

    return () => {
      cancelled = true;
      thumbnailUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      thumbnailUrlsRef.current = [];
    };
  }, [pdfLoaded, totalPages]);

  // Renderizar página do PDF
  useEffect(() => {
    let isCancelled = false;

    async function renderCurrentPage() {
      if (!pdfLoaded) return;
      const canvasEl = canvasRef.current;
      if (!canvasEl) return;

      console.log('Iniciando renderização da página', currentPage, 'zoom:', zoom);
      setPageRendering(true);

      try {
        const info = await pdfRenderer.current.renderPage(
          currentPage,
          canvasEl,
          zoom,
          rotation
        );
        if (!isCancelled) {
          setPageInfo(info);
          console.log('Página renderizada:', info);
        }
      } catch (error: any) {
        if (error.name !== 'RenderingCancelledException' && !isCancelled) {
          console.error('Erro ao renderizar página:', error);
          setPdfError('Erro ao renderizar página: ' + error.message);
        }
      } finally {
        if (!isCancelled) setPageRendering(false);
      }
    }

    renderCurrentPage();
    return () => { isCancelled = true; };
  }, [pdfLoaded, currentPage, zoom, rotation]);

  // Salvar projeto
  const handleSave = useCallback(async () => {
    if (!project || !user || isSaving) return;

    setIsSaving(true);
    try {
      const pageWidthPt = pageInfo?.originalWidth ?? 0;
      const pageHeightPt = pageInfo?.originalHeight ?? 0;
      if (!pageWidthPt || !pageHeightPt) {
        throw new Error('Dimensões da página indisponíveis');
      }

      await savePageAnnotations(project.id, currentPage, annotations, pageWidthPt, pageHeightPt);
      markAsSaved();
      toast.success('Projeto salvo!');
    } catch (error) {
      console.error('Erro ao salvar:', error);
      toast.error('Erro ao salvar projeto');
    } finally {
      setIsSaving(false);
    }
  }, [project, user, isSaving, setIsSaving, currentPage, annotations, markAsSaved, pageInfo]);

  const openCreateStampModal = useCallback(() => {
    router.push('/stamps');
  }, [router]);

  const closeCreateStampModal = useCallback(() => {
    if (isStampSaving) return;
    setIsStampModalOpen(false);
  }, [isStampSaving]);

  const handleCreateStamp = useCallback(async () => {
    if (!user) return;

    const name = newStampName.trim();
    const text = newStampText.trim();

    if (!name || !text) {
      toast.error('Preencha o nome e o texto do carimbo');
      return;
    }

    setIsStampSaving(true);
    try {
      const canCreate = await canCreateStamp(user.uid, user.subscription);
      if (!canCreate.allowed) {
        toast.error(canCreate.reason || 'Limite de carimbos atingido');
        return;
      }

      const created = await createStamp(user.uid, {
        name,
        category: 'custom',
        content: { type: 'text', text },
        style: DEFAULT_CUSTOM_STAMP_STYLE,
      });

      setStamps((prev) => [...prev, created]);
      setSelectedStamp(created);
      toast.success('Carimbo criado!');
      setIsStampModalOpen(false);
    } catch (error) {
      console.error('Erro ao criar carimbo:', error);
      toast.error('Erro ao criar carimbo');
    } finally {
      setIsStampSaving(false);
    }
  }, [newStampName, newStampText, setSelectedStamp, user]);

  // Atalhos de teclado
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); handleSave(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
      if (e.key === 'v' && !e.ctrlKey && !e.metaKey) setActiveTool('select');
      if (e.key === 'h' && !e.ctrlKey && !e.metaKey) setActiveTool('pan');
      if (e.key === 'l' && !e.ctrlKey && !e.metaKey) setActiveTool('line');
      if (e.key === 'a' && !e.ctrlKey && !e.metaKey) setActiveTool('arrow');
      if (e.key === 'c' && !e.ctrlKey && !e.metaKey) setActiveTool('circle');
      if (e.key === 'r' && !e.ctrlKey && !e.metaKey) setActiveTool('rectangle');
      if (e.key === 't' && !e.ctrlKey && !e.metaKey) setActiveTool('text');
      if (e.key === 'm' && !e.ctrlKey && !e.metaKey) setActiveTool('measurement');
      if (e.key === 'g' && !e.ctrlKey && !e.metaKey) setActiveTool('angle');
      if (e.key === '+' || e.key === '=') zoomIn();
      if (e.key === '-') zoomOut();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave, undo, redo, setActiveTool, zoomIn, zoomOut]);

  // Aviso ao sair
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const canvasTextStyle = useMemo(
    () => ({
      fontFamily: textFontFamily,
      fontSize: Math.max(8, Math.min(96, textFontSize || 16)),
      fontWeight: textBold ? ('bold' as const) : ('normal' as const),
      fontStyle: textItalic ? ('italic' as const) : ('normal' as const),
      underline: textUnderline,
      textAlign,
    }),
    [textAlign, textBold, textFontFamily, textFontSize, textItalic, textUnderline]
  );

  const canvasShapeStyle = useMemo(
    () => ({
      fillEnabled,
      fillColor,
    }),
    [fillColor, fillEnabled]
  );

  // Ao selecionar ferramentas, abrir automaticamente a aba mais relevante
  useEffect(() => {
    if (activeTool === 'stamp') {
      setRightSidebarTab('stamps');
      return;
    }

    setRightSidebarTab('properties');
  }, [activeTool]);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  if (isLoading || !project) {
    return (
      <div style={{ ...styles.container, alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <Loader2 style={{ width: 48, height: 48, color: '#0ea5e9', animation: 'spin 1s linear infinite' }} />
          <p style={{ color: '#94a3b8' }}>Carregando editor...</p>
        </div>
      </div>
    );
  }

  const tools = [
    { id: 'select', icon: MousePointer, label: 'Seleção', shortcut: 'V' },
    { id: 'pan', icon: Hand, label: 'Mover', shortcut: 'H' },
    { id: 'divider1', divider: true },
    { id: 'line', icon: Minus, label: 'Linha', shortcut: 'L' },
    { id: 'arrow', icon: ArrowRight, label: 'Seta', shortcut: 'A' },
    { id: 'circle', icon: Circle, label: 'Círculo', shortcut: 'C' },
    { id: 'rectangle', icon: Square, label: 'Retângulo', shortcut: 'R' },
    { id: 'divider2', divider: true },
    { id: 'text', icon: Type, label: 'Texto', shortcut: 'T' },
    { id: 'measurement', icon: Ruler, label: 'Medição', shortcut: 'M' },
    { id: 'angle', icon: Triangle, label: 'Ângulo', shortcut: 'G' },
  ];

  const colors = [
    '#000000',
    '#ef4444',
    '#f97316',
    '#f59e0b',
    '#eab308',
    '#84cc16',
    '#22c55e',
    '#10b981',
    '#14b8a6',
    '#06b6d4',
    '#0ea5e9',
    '#3b82f6',
    '#6366f1',
    '#8b5cf6',
    '#a855f7',
    '#d946ef',
    '#ec4899',
    '#f43f5e',
    '#0f172a',
    '#1f2937',
    '#334155',
    '#64748b',
    '#94a3b8',
    '#e2e8f0',
    '#ffffff',
  ];

  const filteredStamps = stamps.filter(stamp =>
    stamp.name.toLowerCase().includes(stampSearch.toLowerCase()) ||
    stamp.content.text?.toLowerCase().includes(stampSearch.toLowerCase())
  );

  const stampLimits = user ? SUBSCRIPTION_LIMITS[user.subscription] : SUBSCRIPTION_LIMITS.free;
  const customStampsCount = stamps.filter((stamp) => stamp.category === 'custom' || stamp.isDefault === false).length;
  const canCreateMoreStamps = stampLimits.maxStamps === -1 || customStampsCount < stampLimits.maxStamps;

  const isFillShapeSelected =
    activeTool === 'select' &&
    (selectedCanvasObject?.type === 'circle' || selectedCanvasObject?.type === 'rect');
  const showFillControls = activeTool === 'circle' || activeTool === 'rectangle' || isFillShapeSelected;

  const isTextSelected =
    activeTool === 'select' &&
    (selectedCanvasObject?.type === 'i-text' || selectedCanvasObject?.type === 'textbox');
  const showTextControls = activeTool === 'text' || isTextSelected;

  return (
    <div style={styles.container}>
      {/* Header */}
      <header style={styles.header}>
        {/* Left */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            onClick={() => router.push('/projects')}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 36, height: 36, borderRadius: 8, border: 'none',
              background: 'transparent', color: '#94a3b8', cursor: 'pointer'
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <span style={{ fontWeight: 600, color: 'white', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {project.name}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: hasUnsavedChanges ? '#fbbf24' : '#64748b' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: hasUnsavedChanges ? '#fbbf24' : '#22c55e' }} />
            {hasUnsavedChanges ? 'Não salvo' : 'Salvo'}
          </div>
        </div>

        {/* Center - Tools */}
        <div style={{ display: 'flex', alignItems: 'center', background: '#334155', borderRadius: 12, padding: 4, gap: 2, margin: '0 auto' }}>
          {tools.map((tool) =>
            tool.divider ? (
              <div key={tool.id} style={{ width: 1, height: 24, background: '#475569', margin: '0 4px' }} />
            ) : (
              <button
                key={tool.id}
                onClick={() => setActiveTool(tool.id as any)}
                title={`${tool.label} (${tool.shortcut})`}
                style={{
                  position: 'relative',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 40, height: 36, borderRadius: 8, border: 'none',
                  background: activeTool === tool.id ? '#0ea5e9' : 'transparent',
                  color: activeTool === tool.id ? 'white' : '#94a3b8',
                  cursor: 'pointer'
                }}
              >
                {tool.icon && <tool.icon size={18} />}
                <span style={{
                  position: 'absolute', bottom: 2, right: 4,
                  fontSize: 8, fontWeight: 600,
                  color: activeTool === tool.id ? 'rgba(255,255,255,0.7)' : '#475569'
                }}>
                  {tool.shortcut}
                </span>
              </button>
            )
          )}
          <div style={{ width: 1, height: 24, background: '#475569', margin: '0 4px' }} />
          <button
            onClick={undo}
            disabled={!canUndo}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 40, height: 36, borderRadius: 8, border: 'none',
              background: 'transparent',
              color: canUndo ? '#94a3b8' : '#475569',
              cursor: canUndo ? 'pointer' : 'not-allowed'
            }}
          >
            <Undo2 size={18} />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 40, height: 36, borderRadius: 8, border: 'none',
              background: 'transparent',
              color: canRedo ? '#94a3b8' : '#475569',
              cursor: canRedo ? 'pointer' : 'not-allowed'
            }}
          >
            <Redo2 size={18} />
          </button>
        </div>

        {/* Right */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={handleSave}
            disabled={isSaving}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '8px 16px', borderRadius: 8, border: 'none',
              background: 'transparent', color: '#e2e8f0', cursor: 'pointer'
            }}
          >
            {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            <span style={{ fontSize: 14, fontWeight: 500 }}>Salvar</span>
          </button>
          <button
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '8px 16px', borderRadius: 8, border: 'none',
              background: '#0ea5e9', color: 'white', cursor: 'pointer'
            }}
          >
            <Download size={18} />
            <span style={{ fontSize: 14, fontWeight: 500 }}>Exportar PDF</span>
          </button>
        </div>
      </header>

      {/* Main content */}
      <div style={styles.mainContent}>
        {/* Left sidebar - Thumbnails */}
        <aside style={{ ...styles.leftSidebar, ...(leftSidebarOpen ? {} : styles.leftSidebarCollapsed) }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderBottom: '1px solid #334155' }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 }}>Páginas</span>
            <button
              onClick={() => setLeftSidebarOpen(false)}
              style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4, border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer' }}
            >
              <ChevronLeft size={14} />
            </button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 8 }}>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => setCurrentPage(pageNum)}
                style={{
                  width: '100%', padding: 4, marginBottom: 8, borderRadius: 8,
                  border: currentPage === pageNum ? '2px solid #0ea5e9' : '2px solid transparent',
                  background: 'transparent', cursor: 'pointer'
                }}
              >
                <div
                  style={{
                    width: '100%',
                    aspectRatio: '3/4',
                    background: 'white',
                    borderRadius: 4,
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {pageThumbnails[pageNum] ? (
                    <img
                      src={pageThumbnails[pageNum]}
                      alt={`Página ${pageNum}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <span style={{ fontSize: 10, color: '#94a3b8' }}>PDF</span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: '#64748b', textAlign: 'center', marginTop: 4 }}>{pageNum}</div>
              </button>
            ))}
          </div>
        </aside>

        {/* Toggle left sidebar */}
        {!leftSidebarOpen && (
          <button
            onClick={() => setLeftSidebarOpen(true)}
            style={{
              position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)', zIndex: 10,
              width: 20, height: 40, border: 'none', borderRadius: '0 6px 6px 0',
              background: '#334155', color: '#94a3b8', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            <ChevronRight size={12} />
          </button>
        )}

        {/* Canvas area */}
        <main style={styles.canvasArea}>
          {/* Calibration indicator - agora opcional */}
          {/* Nota: Com o novo sistema de medição geométrica, a calibração manual
              não é mais necessária. As medições são calculadas diretamente a partir
              das coordenadas do PDF (72pt = 1 inch = 25.4mm). */}

          {/* Canvas wrapper */}
          <div
            ref={canvasWrapperRef}
            style={{
              ...styles.canvasWrapper,
              cursor: activeTool === 'pan' ? 'grab' : 'default',
            }}
          >
            {pdfError ? (
              <div style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                padding: 40, background: '#1e293b', borderRadius: 12, textAlign: 'center', maxWidth: 400
              }}>
                <div style={{
                  width: 64, height: 64, borderRadius: '50%', background: 'rgba(239,68,68,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16
                }}>
                  <X size={32} color="#ef4444" />
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 600, color: 'white', marginBottom: 8 }}>
                  Erro ao carregar PDF
                </h3>
                <p style={{ fontSize: 14, color: '#94a3b8', marginBottom: 16 }}>
                  {pdfError}
                </p>
                <button
                  onClick={() => window.location.reload()}
                  style={{
                    padding: '10px 20px', borderRadius: 8, border: 'none',
                    background: '#0ea5e9', color: 'white', cursor: 'pointer', fontSize: 14
                  }}
                >
                  Tentar novamente
                </button>
              </div>
            ) : !pdfLoaded ? (
              <div style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                padding: 40
              }}>
                <Loader2 size={48} color="#0ea5e9" style={{ animation: 'spin 1s linear infinite', marginBottom: 16 }} />
                <p style={{ fontSize: 14, color: '#94a3b8' }}>Carregando PDF...</p>
              </div>
            ) : (
              <div style={{ position: 'relative', background: 'white', borderRadius: 4, boxShadow: '0 8px 32px rgba(0,0,0,0.3)', margin: '0 auto' }}>
                {/* Canvas do PDF */}
                <canvas
                  ref={canvasRef}
                  style={{ display: 'block', borderRadius: 4 }}
                />

                {/* Canvas de anotações sobreposto */}
                {pageInfo && (
                    <AnnotationCanvas
                      width={pageInfo.originalWidth}
                      height={pageInfo.originalHeight}
                      activeTool={activeTool as any}
                      strokeColor={selectedColor}
                      strokeWidth={strokeWidth}
                      opacity={opacity}
                      zoom={zoom}
                      textStyle={canvasTextStyle}
                      shapeStyle={canvasShapeStyle}
                      selectedStamp={selectedStamp}
                      pdfViewport={pageInfo.viewport} // Novo: viewport para conversão precisa
                      onObjectAdded={(obj) => {
                        console.log('Objeto adicionado:', obj);
                      }}
                      onSelectionChange={(obj) => {
                        setSelectedCanvasObject(obj || null);

                        if (!obj) return;
                        const objType = (obj as any).type;
                        if (objType === 'circle' || objType === 'rect') {
                          const fill = (obj as any).fill;
                          if (
                            typeof fill === 'string' &&
                            fill &&
                            fill !== 'transparent' &&
                            fill !== 'rgba(0,0,0,0)' &&
                            fill !== 'rgb(0,0,0,0)'
                          ) {
                            setFillEnabled(true);
                            setFillColor(fill);
                          } else {
                            setFillEnabled(false);
                          }
                        }

                        if (objType !== 'i-text' && objType !== 'textbox') return;

                        const fontFamily = (obj as any).fontFamily;
                        const fontSize = Number((obj as any).fontSize);
                        const fontWeight = (obj as any).fontWeight;
                        const fontStyle = (obj as any).fontStyle;
                       const underline = Boolean((obj as any).underline);
                       const align = (obj as any).textAlign;

                       if (typeof fontFamily === 'string' && fontFamily.trim()) {
                         setTextFontFamily(fontFamily);
                       }
                       if (Number.isFinite(fontSize) && fontSize > 0) {
                         setTextFontSize(fontSize);
                       }
                       setTextBold(fontWeight === 'bold' || (typeof fontWeight === 'number' && fontWeight >= 600));
                       setTextItalic(fontStyle === 'italic');
                       setTextUnderline(underline);
                       if (align === 'left' || align === 'center' || align === 'right') {
                         setTextAlign(align);
                       }
                     }}
                   />
                 )}
                {pageRendering && (
                  <div style={{
                    position: 'absolute', inset: 0, zIndex: 20, background: 'rgba(255,255,255,0.8)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 4
                  }}>
                    <Loader2 size={32} color="#0ea5e9" style={{ animation: 'spin 1s linear infinite' }} />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div style={styles.footer}>
            {/* Page nav */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                onClick={previousPage}
                disabled={currentPage <= 1}
                style={{
                  width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: 6, border: 'none', background: '#334155',
                  color: currentPage <= 1 ? '#475569' : '#94a3b8',
                  cursor: currentPage <= 1 ? 'not-allowed' : 'pointer'
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <span style={{ fontSize: 13, color: '#94a3b8', minWidth: 100, textAlign: 'center' }}>
                Página {currentPage} de {totalPages}
              </span>
              <button
                onClick={nextPage}
                disabled={currentPage >= totalPages}
                style={{
                  width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: 6, border: 'none', background: '#334155',
                  color: currentPage >= totalPages ? '#475569' : '#94a3b8',
                  cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer'
                }}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {/* Zoom */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                onClick={zoomOut}
                style={{
                  width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: 6, border: 'none', background: '#334155', color: '#94a3b8', cursor: 'pointer'
                }}
              >
                <ZoomOut size={16} />
              </button>
              <input
                type="range"
                min="25"
                max="200"
                value={Math.round(zoom * 100)}
                onChange={(e) => setZoom(Number(e.target.value) / 100)}
                style={{ width: 100, accentColor: '#0ea5e9' }}
              />
              <span style={{ fontSize: 13, color: '#94a3b8', minWidth: 45, textAlign: 'center' }}>
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={zoomIn}
                style={{
                  width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: 6, border: 'none', background: '#334155', color: '#94a3b8', cursor: 'pointer'
                }}
              >
                <ZoomIn size={16} />
              </button>
            </div>

            {/* View controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <button
                onClick={rotateClockwise}
                style={{
                  width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: 6, border: 'none', background: '#334155', color: '#94a3b8', cursor: 'pointer'
                }}
              >
                <RotateCw size={16} />
              </button>
              <button
                onClick={resetZoom}
                style={{
                  width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  borderRadius: 6, border: 'none', background: '#334155', color: '#94a3b8', cursor: 'pointer'
                }}
              >
                <Maximize size={16} />
              </button>
            </div>
          </div>
        </main>

        {/* Toggle right sidebar */}
        {!rightSidebarOpen && (
          <button
            onClick={() => setRightSidebarOpen(true)}
            style={{
              position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)', zIndex: 10,
              width: 20, height: 40, border: 'none', borderRadius: '6px 0 0 6px',
              background: '#334155', color: '#94a3b8', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            <ChevronLeft size={12} />
          </button>
        )}

        {/* Right sidebar */}
        <aside style={{ ...styles.rightSidebar, ...(rightSidebarOpen ? {} : styles.rightSidebarCollapsed) }}>
          {/* Tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid #334155' }}>
            {(['stamps', 'properties'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setRightSidebarTab(tab)}
                style={{
                  flex: 1, padding: '12px 0', border: 'none', background: 'transparent',
                  fontSize: 13, fontWeight: 500,
                  color: rightSidebarTab === tab ? '#0ea5e9' : '#64748b',
                  borderBottom: rightSidebarTab === tab ? '2px solid #0ea5e9' : '2px solid transparent',
                  cursor: 'pointer'
                }}
              >
                {tab === 'stamps' ? 'Carimbos' : 'Propriedades'}
              </button>
            ))}
            <button
              onClick={() => setRightSidebarOpen(false)}
              style={{
                padding: '12px', border: 'none', background: 'transparent',
                color: '#64748b', cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Content */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
            {/* Stamps panel */}
            {rightSidebarTab === 'stamps' && (
              <>
                <div style={{ position: 'relative', marginBottom: 12 }}>
                  <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input
                    type="text"
                    placeholder="Buscar carimbos..."
                    value={stampSearch}
                    onChange={(e) => setStampSearch(e.target.value)}
                    style={{
                      width: '100%', padding: '10px 12px 10px 36px',
                      background: '#334155', border: '1px solid #475569', borderRadius: 8,
                      color: 'white', fontSize: 13
                    }}
                  />
                </div>

                {filteredStamps.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '32px 0' }}>
                    <StampIcon size={40} color="#475569" style={{ margin: '0 auto 12px' }} />
                    <p style={{ fontSize: 14, color: '#64748b', marginBottom: 4 }}>Nenhum carimbo encontrado</p>
                    <p style={{ fontSize: 12, color: '#475569' }}>Crie carimbos para usar nas anotações</p>
                  </div>
                ) : (
                  <div>
                    {filteredStamps.map((stamp) => (
                      <button
                        key={stamp.id}
                        onClick={() => setSelectedStamp(stamp)}
                        style={{
                          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                          padding: 10, marginBottom: 6, borderRadius: 8, border: 'none',
                          background: '#334155',
                          outline: selectedStamp?.id === stamp.id ? '2px solid #0ea5e9' : 'none',
                          cursor: 'pointer', textAlign: 'left'
                        }}
                      >
                        <div style={{
                          width: 32, height: 32, borderRadius: 6,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 12, fontWeight: 600,
                          background: stamp.style.background.enabled ? stamp.style.background.color : '#fef2f2',
                          color: stamp.style.font.color || '#dc2626'
                        }}>
                          {stamp.content.text?.substring(0, 2).toUpperCase() || 'C'}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 500, color: 'white', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stamp.name}</div>
                          <div style={{ fontSize: 11, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stamp.content.text || 'Sem texto'}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  aria-disabled={!canCreateMoreStamps}
                  style={{
                    width: '100%',
                    marginTop: 12,
                    padding: 12,
                    border: `2px dashed ${canCreateMoreStamps ? '#475569' : '#334155'}`,
                    borderRadius: 8,
                    background: 'transparent',
                    color: canCreateMoreStamps ? '#64748b' : '#475569',
                    fontSize: 13,
                    cursor: canCreateMoreStamps ? 'pointer' : 'not-allowed',
                    opacity: canCreateMoreStamps ? 1 : 0.8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                  onClick={openCreateStampModal}
                >
                  <Plus size={16} />
                  Criar novo carimbo
                </button>
              </>
            )}

            {/* Properties panel */}
            {rightSidebarTab === 'properties' && (
              <div>
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>Cor</label>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {colors.map((color) => (
                      <button
                        key={color}
                        onClick={() => setSelectedColor(color)}
                        style={{
                          width: 28, height: 28, borderRadius: 6, border: '1px solid rgba(255,255,255,0.12)',
                          background: color, cursor: 'pointer',
                          outline: selectedColor === color ? '2px solid white' : 'none',
                          outlineOffset: 2
                        }}
                      />
                    ))}
                  </div>
                </div>

                {showFillControls && (
                  <div style={{ marginBottom: 20 }}>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                      Preenchimento
                    </label>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setFillEnabled(false)}
                        title="Sem preenchimento"
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 6,
                          border: '1px solid rgba(255,255,255,0.12)',
                          background:
                            'repeating-linear-gradient(45deg, #0f172a 0 6px, #1e293b 6px 12px)',
                          cursor: 'pointer',
                          outline: !fillEnabled ? '2px solid white' : 'none',
                          outlineOffset: 2,
                        }}
                      />
                      {colors.map((color) => (
                        <button
                          key={`fill-${color}`}
                          type="button"
                          onClick={() => {
                            setFillEnabled(true);
                            setFillColor(color);
                          }}
                          title={`Preencher: ${color}`}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 6,
                            border: '1px solid rgba(255,255,255,0.12)',
                            background: color,
                            cursor: 'pointer',
                            outline: fillEnabled && fillColor === color ? '2px solid white' : 'none',
                            outlineOffset: 2,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>Espessura</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      value={strokeWidth}
                      onChange={(e) => setStrokeWidth(Number(e.target.value))}
                      style={{ flex: 1, accentColor: '#0ea5e9' }}
                    />
                    <span style={{ fontSize: 13, color: '#94a3b8', minWidth: 35, textAlign: 'right' }}>{strokeWidth}px</span>
                  </div>
                </div>

                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>Opacidade</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={opacity}
                      onChange={(e) => setOpacity(Number(e.target.value))}
                      style={{ flex: 1, accentColor: '#0ea5e9' }}
                    />
                    <span style={{ fontSize: 13, color: '#94a3b8', minWidth: 35, textAlign: 'right' }}>{opacity}%</span>
                  </div>
                </div>

                {activeTool === 'measurement' && (
                  <>
                    <div style={{ height: 1, background: '#334155', margin: '20px 0' }} />
                    <MeasurementSettings />

                    <div style={{ marginBottom: 20 }}>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                        Cores das Medições
                      </label>
                      <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                        As cores alternarão automaticamente entre as cores selecionadas
                      </div>
                      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                        <div style={{ flex: 1 }}>
                          <label style={{ display: 'block', fontSize: 10, color: '#64748b', marginBottom: 4 }}>Cor 1</label>
                          <input
                            type="color"
                            value={measurementColors[0]}
                            onChange={(e) => setMeasurementColors([e.target.value, measurementColors[1]])}
                            style={{
                              width: '100%',
                              height: 40,
                              border: '1px solid #475569',
                              borderRadius: 8,
                              cursor: 'pointer',
                              background: '#334155',
                            }}
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ display: 'block', fontSize: 10, color: '#64748b', marginBottom: 4 }}>Cor 2</label>
                          <input
                            type="color"
                            value={measurementColors[1]}
                            onChange={(e) => setMeasurementColors([measurementColors[0], e.target.value])}
                            style={{
                              width: '100%',
                              height: 40,
                              border: '1px solid #475569',
                              borderRadius: 8,
                              cursor: 'pointer',
                              background: '#334155',
                            }}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, fontSize: 11 }}>
                        <div style={{ flex: 1, padding: 6, borderRadius: 4, background: '#334155', textAlign: 'center', color: measurementColors[0] }}>
                          {measurementColors[0]}
                        </div>
                        <div style={{ flex: 1, padding: 6, borderRadius: 4, background: '#334155', textAlign: 'center', color: measurementColors[1] }}>
                          {measurementColors[1]}
                        </div>
                      </div>
                    </div>

                    <div style={{ marginBottom: 20 }}>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                        Posição do Valor
                      </label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {(['top', 'center', 'bottom'] as const).map((position) => (
                          <button
                            key={position}
                            type="button"
                            onClick={() => setCurrentMeasurementStyle({ labelPosition: position })}
                            style={{
                              flex: 1,
                              padding: '10px 0',
                              borderRadius: 8,
                              border: '1px solid #475569',
                              background: currentMeasurementStyle.labelPosition === position ? '#0ea5e9' : '#334155',
                              color: 'white',
                              fontSize: 12,
                              cursor: 'pointer',
                            }}
                          >
                            {position === 'top' ? 'Acima' : position === 'center' ? 'Centro' : 'Abaixo'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ marginBottom: 20 }}>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                        Espessura da Linha
                      </label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <input
                          type="range"
                          min="0.5"
                          max="10"
                          step="0.5"
                          value={currentMeasurementStyle.width}
                          onChange={(e) => setCurrentMeasurementStyle({ width: Number(e.target.value) })}
                          style={{ flex: 1, accentColor: '#0ea5e9' }}
                        />
                        <span style={{ fontSize: 13, color: '#94a3b8', minWidth: 35, textAlign: 'right' }}>{currentMeasurementStyle.width}px</span>
                      </div>
                    </div>

                    <div style={{ marginBottom: 20 }}>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                        Tamanho da Fonte
                      </label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <input
                          type="range"
                          min="4"
                          max="24"
                          step="1"
                          value={currentMeasurementStyle.labelFontSize}
                          onChange={(e) => setCurrentMeasurementStyle({ labelFontSize: Number(e.target.value) })}
                          style={{ flex: 1, accentColor: '#0ea5e9' }}
                        />
                        <span style={{ fontSize: 13, color: '#94a3b8', minWidth: 35, textAlign: 'right' }}>{currentMeasurementStyle.labelFontSize}px</span>
                      </div>
                    </div>

                    <div style={{ padding: 12, background: '#334155', borderRadius: 8, fontSize: 12, color: '#94a3b8' }}>
                      💡 <strong style={{ color: '#e2e8f0' }}>Dica:</strong> Após criar a medição, você pode selecionar e mover o texto livremente para ajustar sua posição.
                    </div>
                  </>
                )}

                {showTextControls ? (
                  <>
                    <div style={{ height: 1, background: '#334155', margin: '20px 0' }} />

                    <div style={{ marginBottom: 18 }}>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 6 }}>
                        Texto
                      </label>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {isTextSelected ? 'Editando o texto selecionado' : 'Estas opções serão usadas no próximo texto'}
                      </div>
                    </div>

                    <div style={{ marginBottom: 16 }}>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                        Fonte
                      </label>
                      <select
                        value={textFontFamily}
                        onChange={(e) => setTextFontFamily(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          background: '#334155',
                          border: '1px solid #475569',
                          borderRadius: 8,
                          color: 'white',
                          fontSize: 13,
                          cursor: 'pointer',
                        }}
                      >
                        {['Inter', 'Arial', 'Helvetica', 'Times New Roman', 'Courier New'].map((font) => (
                          <option key={font} value={font}>
                            {font}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
                      <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                          Tamanho
                        </label>
                        <input
                          type="number"
                          min={8}
                          max={96}
                          value={textFontSize}
                          onChange={(e) => setTextFontSize(Number(e.target.value))}
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            background: '#334155',
                            border: '1px solid #475569',
                            borderRadius: 8,
                            color: 'white',
                            fontSize: 13,
                          }}
                        />
                      </div>
                      <div style={{ flex: 1 }}>
                        <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                          Alinhamento
                        </label>
                        <div style={{ display: 'flex', gap: 8 }}>
                          {(['left', 'center', 'right'] as const).map((align) => (
                            <button
                              key={align}
                              type="button"
                              onClick={() => setTextAlign(align)}
                              style={{
                                flex: 1,
                                padding: '10px 0',
                                borderRadius: 8,
                                border: '1px solid #475569',
                                background: textAlign === align ? '#0ea5e9' : '#334155',
                                color: 'white',
                                fontSize: 13,
                                cursor: 'pointer',
                              }}
                            >
                              {align === 'left' ? 'Esq' : align === 'center' ? 'Centro' : 'Dir'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div style={{ marginBottom: 8 }}>
                      <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
                        Estilo
                      </label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => setTextBold((v) => !v)}
                          style={{
                            flex: 1,
                            padding: '10px 0',
                            borderRadius: 8,
                            border: '1px solid #475569',
                            background: textBold ? '#0ea5e9' : '#334155',
                            color: 'white',
                            fontSize: 13,
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() => setTextItalic((v) => !v)}
                          style={{
                            flex: 1,
                            padding: '10px 0',
                            borderRadius: 8,
                            border: '1px solid #475569',
                            background: textItalic ? '#0ea5e9' : '#334155',
                            color: 'white',
                            fontSize: 13,
                            fontStyle: 'italic',
                            cursor: 'pointer',
                          }}
                        >
                          I
                        </button>
                        <button
                          type="button"
                          onClick={() => setTextUnderline((v) => !v)}
                          style={{
                            flex: 1,
                            padding: '10px 0',
                            borderRadius: 8,
                            border: '1px solid #475569',
                            background: textUnderline ? '#0ea5e9' : '#334155',
                            color: 'white',
                            fontSize: 13,
                            textDecoration: 'underline',
                            cursor: 'pointer',
                          }}
                        >
                          U
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ height: 1, background: '#334155', margin: '20px 0' }} />
                    <div style={{ textAlign: 'center', padding: '24px 0' }}>
                      <MousePointer size={40} color="#475569" style={{ margin: '0 auto 12px', opacity: 0.5 }} />
                      <p style={{ fontSize: 14, color: '#64748b' }}>Selecione um elemento</p>
                      <p style={{ fontSize: 12, color: '#475569' }}>para editar suas propriedades</p>
                    </div>
                  </>
                )}
              </div>
            )}

          </div>
        </aside>
      </div>

      {/* Calibration Modal */}
      {/* Create Stamp Modal */}
      {isStampModalOpen && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 50,
          background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
        }}>
          <div style={{
            background: '#1e293b', borderRadius: 16, maxWidth: 420, width: '100%',
            padding: 24, border: '1px solid #334155'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 40, height: 40, borderRadius: '50%',
                  background: 'rgba(14,165,233,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <StampIcon size={20} color="#0ea5e9" />
                </div>
                <div>
                  <h2 style={{ fontSize: 18, fontWeight: 700, color: 'white', marginBottom: 2 }}>Novo carimbo</h2>
                  <p style={{ fontSize: 13, color: '#64748b' }}>Crie um carimbo personalizado</p>
                </div>
              </div>
              <button
                onClick={closeCreateStampModal}
                style={{
                  width: 36, height: 36, borderRadius: 10, border: 'none',
                  background: '#334155', color: '#94a3b8',
                  cursor: isStampSaving ? 'not-allowed' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
                disabled={isStampSaving}
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#e2e8f0', marginBottom: 8 }}>
                Nome
              </label>
              <input
                type="text"
                placeholder="Ex: Lesão periapical"
                value={newStampName}
                onChange={(e) => setNewStampName(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#334155',
                  border: '1px solid #475569',
                  borderRadius: 8,
                  color: 'white',
                  fontSize: 14,
                }}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#e2e8f0', marginBottom: 8 }}>
                Texto
              </label>
              <textarea
                placeholder="Texto do carimbo"
                value={newStampText}
                onChange={(e) => setNewStampText(e.target.value)}
                rows={4}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#334155',
                  border: '1px solid #475569',
                  borderRadius: 8,
                  color: 'white',
                  fontSize: 14,
                  resize: 'vertical',
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
              <button
                onClick={closeCreateStampModal}
                disabled={isStampSaving}
                style={{
                  flex: 1, padding: '10px 16px', borderRadius: 8, border: 'none',
                  background: '#334155', color: 'white',
                  cursor: isStampSaving ? 'not-allowed' : 'pointer'
                }}
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateStamp}
                disabled={isStampSaving}
                style={{
                  flex: 1, padding: '10px 16px', borderRadius: 8, border: 'none',
                  background: '#0ea5e9', color: 'white',
                  cursor: isStampSaving ? 'not-allowed' : 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                }}
              >
                {isStampSaving ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Plus size={16} />}
                Criar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSS for animations */}
      <style jsx global>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
    </div>
  );
}
