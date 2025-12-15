'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface ExportData {
  panoramic: string | null;
  crossSections: string[];
  archPoints: { x: number; y: number }[];
  metadata: {
    date: string;
    thickness: number;
    sliceZ: number;
  };
}

export default function DicomViewerPage() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const router = useRouter();

  const handleIframeLoad = () => {
    const iframe = iframeRef.current;
    if (!iframe?.contentDocument) return;

    try {
      const css = `
        html, body, #app, #app-container, #content-main {
          height: 100% !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
        }
      `;
      const style = iframe.contentDocument.createElement('style');
      style.innerHTML = css;
      iframe.contentDocument.head.appendChild(style);
    } catch (e) {
      // ignore cross-origin errors
    }
  };

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      const { type, data, source } = event.data || {};
      if (source !== 'volview-dental') return;

      switch (type) {
        case 'DICOM_EXPORT_COMPLETE':
          localStorage.setItem('dicom_export', JSON.stringify(data));
          router.push('/editor?source=dicom');
          break;
        case 'DICOM_EXPORT_IMAGE':
          localStorage.setItem('dicom_single_image', data.imageDataUrl);
          router.push('/editor?source=dicom&type=single');
          break;
      }
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [router]);

  return (
    <div className="h-screen w-screen flex flex-col bg-black">
      <div className="h-14 bg-gray-900 text-white px-4 flex items-center justify-between flex-shrink-0">
        <h1 className="text-lg font-semibold">Template Fácil DICOM</h1>
        <button
          onClick={() => router.push('/dashboard')}
          className="px-3 py-1 text-sm text-gray-400 hover:text-white"
        >
          Voltar
        </button>
      </div>

      <iframe
        ref={iframeRef}
        src="/dicom-viewer/index.html"
        onLoad={handleIframeLoad}
        className="flex-1 w-full h-full border-0"
        style={{ minHeight: '0' }}
        allow="cross-origin-isolated"
        title="Visualizador DICOM"
      />
    </div>
  );
}

