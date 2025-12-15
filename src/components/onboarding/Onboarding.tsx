'use client';

import { useEffect, useCallback } from 'react';
import { driver, DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useAuthStore } from '@/stores/auth-store';

interface OnboardingProps {
  onComplete?: () => void;
}

// Passos do onboarding para a página de projetos
const projectsSteps: DriveStep[] = [
  {
    element: '[data-tour="upload-button"]',
    popover: {
      title: 'Novo Projeto',
      description: 'Clique aqui para fazer upload de um PDF e criar um novo projeto.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="storage-indicator"]',
    popover: {
      title: 'Seu Armazenamento',
      description: 'Acompanhe quanto espaço você está usando. No plano gratuito você tem 500MB disponíveis.',
      side: 'bottom',
      align: 'start',
    },
  },
  {
    element: '[data-tour="search-input"]',
    popover: {
      title: 'Buscar Projetos',
      description: 'Use a busca para encontrar rapidamente seus projetos pelo nome.',
      side: 'bottom',
      align: 'start',
    },
  },
];

// Passos do onboarding para o editor
const editorSteps: DriveStep[] = [
  {
    element: '[data-tour="toolbar"]',
    popover: {
      title: 'Barra de Ferramentas',
      description: 'Aqui estão todas as ferramentas para anotar seu PDF: linhas, setas, círculos, texto e muito mais.',
      side: 'bottom',
      align: 'center',
    },
  },
  {
    element: '[data-tour="tool-select"]',
    popover: {
      title: 'Ferramenta de Seleção',
      description: 'Use esta ferramenta para selecionar e mover anotações existentes. Atalho: V',
      side: 'right',
      align: 'start',
    },
  },
  {
    element: '[data-tour="tool-line"]',
    popover: {
      title: 'Linha',
      description: 'Desenhe linhas retas clicando e arrastando. Atalho: L',
      side: 'right',
      align: 'start',
    },
  },
  {
    element: '[data-tour="tool-arrow"]',
    popover: {
      title: 'Seta',
      description: 'Adicione setas para indicar estruturas ou achados. Atalho: A',
      side: 'right',
      align: 'start',
    },
  },
  {
    element: '[data-tour="tool-measurement"]',
    popover: {
      title: 'Medição',
      description: 'Faça medições precisas em milímetros. Lembre-se de calibrar primeiro! Atalho: M',
      side: 'right',
      align: 'start',
    },
  },
  {
    element: '[data-tour="calibration-button"]',
    popover: {
      title: 'Calibração ⭐',
      description: 'IMPORTANTE: Calibre o PDF antes de fazer medições. Desenhe uma linha sobre uma referência conhecida (ex: régua de 10mm) e informe o valor real.',
      side: 'bottom',
      align: 'center',
    },
  },
  {
    element: '[data-tour="stamps-panel"]',
    popover: {
      title: 'Carimbos',
      description: 'Use carimbos prontos para achados comuns como "Lesão periapical", "Cisto", etc. Você também pode criar seus próprios carimbos!',
      side: 'left',
      align: 'start',
    },
  },
  {
    element: '[data-tour="properties-panel"]',
    popover: {
      title: 'Propriedades',
      description: 'Personalize suas anotações: mude cores, espessuras e estilos.',
      side: 'left',
      align: 'start',
    },
  },
  {
    element: '[data-tour="save-button"]',
    popover: {
      title: 'Salvar',
      description: 'Salve seu trabalho a qualquer momento. Use Ctrl+S como atalho.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="export-button"]',
    popover: {
      title: 'Exportar',
      description: 'Quando terminar, exporte o PDF com todas as suas anotações.',
      side: 'bottom',
      align: 'end',
    },
  },
  {
    element: '[data-tour="page-navigation"]',
    popover: {
      title: 'Navegação de Páginas',
      description: 'Navegue entre as páginas do PDF. Use Ctrl+← e Ctrl+→ como atalhos.',
      side: 'top',
      align: 'center',
    },
  },
];

export function ProjectsOnboarding({ onComplete }: OnboardingProps) {
  const { user, completeOnboarding } = useAuthStore();

  const startTour = useCallback(() => {
    const driverObj = driver({
      showProgress: true,
      steps: projectsSteps,
      nextBtnText: 'Próximo',
      prevBtnText: 'Anterior',
      doneBtnText: 'Entendi!',
      progressText: '{{current}} de {{total}}',
      onDestroyStarted: async () => {
        if (onComplete) onComplete();
        driverObj.destroy();
      },
    });

    driverObj.drive();
  }, [onComplete]);

  useEffect(() => {
    // Inicia tour automaticamente se usuário não completou onboarding
    if (user && !user.onboardingCompleted) {
      // Pequeno delay para garantir que elementos estejam renderizados
      const timer = setTimeout(() => {
        startTour();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [user, startTour]);

  return null;
}

export function EditorOnboarding({ onComplete }: OnboardingProps) {
  const startTour = useCallback(() => {
    const driverObj = driver({
      showProgress: true,
      steps: editorSteps,
      nextBtnText: 'Próximo',
      prevBtnText: 'Anterior',
      doneBtnText: 'Começar a usar!',
      progressText: '{{current}} de {{total}}',
      popoverClass: 'editor-tour-popover',
      onDestroyStarted: async () => {
        if (onComplete) onComplete();
        driverObj.destroy();
      },
    });

    driverObj.drive();
  }, [onComplete]);

  return (
    <button
      onClick={startTour}
      className="text-sm text-primary-600 hover:text-primary-700 flex items-center gap-1"
    >
      <svg
        className="w-4 h-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      Ver tutorial
    </button>
  );
}

// Hook para iniciar tour manualmente
export function useOnboarding() {
  const startProjectsTour = useCallback(() => {
    const driverObj = driver({
      showProgress: true,
      steps: projectsSteps,
      nextBtnText: 'Próximo',
      prevBtnText: 'Anterior',
      doneBtnText: 'Entendi!',
      progressText: '{{current}} de {{total}}',
    });
    driverObj.drive();
  }, []);

  const startEditorTour = useCallback(() => {
    const driverObj = driver({
      showProgress: true,
      steps: editorSteps,
      nextBtnText: 'Próximo',
      prevBtnText: 'Anterior',
      doneBtnText: 'Começar!',
      progressText: '{{current}} de {{total}}',
    });
    driverObj.drive();
  }, []);

  return {
    startProjectsTour,
    startEditorTour,
  };
}
