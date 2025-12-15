# 📏 Sistema de Cores Alternadas para Medidas

## ✨ Funcionalidade Implementada

O sistema de medidas agora possui **alternância automática de cores** entre medições consecutivas.

## 🎨 Como Funciona

### Cores Padrão
Por padrão, o sistema alterna entre duas cores:
1. **Azul** (#2563eb) - Primeira medida
2. **Vermelho** (#ef4444) - Segunda medida

A cada nova medida criada, a cor alterna automaticamente entre essas duas opções.

## 🔧 Uso no Código

### 1. Adicionar uma medida com cor automática

```typescript
import { useEditorStore } from '@/stores/editor-store';

function MeasurementTool() {
  const { getNextMeasurementColor, addAnnotation, currentMeasurementStyle } = useEditorStore();

  const createMeasurement = (start: Point, end: Point) => {
    // Obtém automaticamente a próxima cor (alterna entre as cores configuradas)
    const color = getNextMeasurementColor();

    const measurement: Annotation = {
      id: `measurement-${Date.now()}`,
      type: 'measurement',
      pageNumber: currentPage,
      data: {
        start,
        end,
        style: {
          ...currentMeasurementStyle,
          color, // Usa a cor alternada
        },
      },
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    addAnnotation(measurement);
  };

  return (
    // ... componente
  );
}
```

### 2. Personalizar as cores

```typescript
import { useEditorStore } from '@/stores/editor-store';

function MeasurementSettings() {
  const { setMeasurementColors, measurementColors } = useEditorStore();

  const handleChangeColors = (newColors: string[]) => {
    // Define novas cores para alternância
    setMeasurementColors(newColors);
  };

  return (
    <div>
      <h3>Cores das Medidas</h3>
      <ColorPicker
        colors={measurementColors}
        onChange={handleChangeColors}
      />
    </div>
  );
}
```

### 3. Adicionar mais de 2 cores

```typescript
// Exemplo com 3 cores
setMeasurementColors([
  '#2563eb', // Azul
  '#ef4444', // Vermelho
  '#10b981', // Verde
]);

// As medidas alternarão em sequência: azul → vermelho → verde → azul → ...
```

## 📊 API do Store

### State
- `measurementColors: string[]` - Array de cores para alternância
- `currentMeasurementColorIndex: number` - Índice da cor atual

### Actions
- `setMeasurementColors(colors: string[])` - Define as cores disponíveis
- `getNextMeasurementColor()` - Retorna a próxima cor e atualiza o índice automaticamente

## 💡 Exemplo Completo

```typescript
// Configurar cores personalizadas
const customColors = [
  '#FF6B6B', // Vermelho claro
  '#4ECDC4', // Turquesa
  '#FFE66D', // Amarelo
  '#A8DADC', // Azul claro
];

setMeasurementColors(customColors);

// Criar medidas - cada uma terá uma cor diferente automaticamente
for (let i = 0; i < 10; i++) {
  const color = getNextMeasurementColor();
  console.log(`Medida ${i + 1}: ${color}`);
  // Cores alternarão: Vermelho → Turquesa → Amarelo → Azul → Vermelho → ...
}
```

## 🎯 Benefícios

1. **Diferenciação Visual** - Fácil identificação de medidas diferentes
2. **Automático** - Não precisa escolher cor manualmente
3. **Personalizável** - Defina suas próprias cores
4. **Flexível** - Suporta 2 ou mais cores
5. **Consistente** - Sempre respeita a sequência definida

## 🔄 Resetar para Cores Padrão

```typescript
import { DEFAULT_MEASUREMENT_COLORS } from '@/stores/editor-store';

setMeasurementColors(['#2563eb', '#ef4444']); // Azul e Vermelho
```
