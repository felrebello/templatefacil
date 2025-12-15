import React from 'react';
import { useEditorStore } from '@/stores/editor-store';

export default function MeasurementSettings() {
  const currentMeasurementStyle = useEditorStore(state => state.currentMeasurementStyle);
  const setCurrentMeasurementStyle = useEditorStore(state => state.setCurrentMeasurementStyle);

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', marginBottom: 8 }}>
          Cores do Texto da Medição
        </label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: 10, color: '#64748b', marginBottom: 4 }}>Texto</label>
            <input
              type="color"
              value={currentMeasurementStyle.labelColor}
              onChange={(e) => setCurrentMeasurementStyle({ labelColor: e.target.value })}
              style={{
                width: '100%',
                height: 36,
                border: '1px solid #475569',
                borderRadius: 8,
                cursor: 'pointer',
                background: '#334155',
              }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: 10, color: '#64748b', marginBottom: 4 }}>Fundo</label>
            <input
              type="color"
              value={currentMeasurementStyle.labelBackgroundColor}
              onChange={(e) => setCurrentMeasurementStyle({ labelBackgroundColor: e.target.value })}
              style={{
                width: '100%',
                height: 36,
                border: '1px solid #475569',
                borderRadius: 8,
                cursor: 'pointer',
                background: '#334155',
              }}
            />
          </div>
        </div>
      </div>
    </>
  );
}
