# Template Fácil

Editor de PDF profissional para radiologia odontológica. Permite anotações, medições calibradas e carimbos personalizados em PDFs de exames radiográficos e tomográficos.

![Template Fácil](./docs/preview.png)

## 🎯 Funcionalidades

### Editor de PDF
- ✅ Visualização de PDFs com zoom, rotação e navegação
- ✅ Ferramentas de desenho (linha, seta, círculo, retângulo, texto)
- ✅ Sistema de medições calibradas (mm/cm)
- ✅ Carimbos personalizáveis para achados comuns
- ✅ Histórico com undo/redo
- ✅ Exportação do PDF com anotações

### Medições
- ✅ **Sistema de medição geométrica** - precisão automática sem calibração manual
- ✅ Medições em milímetros (conversão direta: 72pt = 1 inch = 25.4mm)
- ✅ Invariante a zoom e DPR (funciona igual em 80%, 100%, 175%)
- ✅ Consistência entre digital e impressão
- ✅ Compatibilidade com calibração manual legada

### Carimbos
- ✅ Biblioteca de carimbos padrão (lesão periapical, cisto, fratura, etc.)
- ✅ Carimbos personalizados ilimitados (plano Pro)
- ✅ Edição de cor, fonte e tamanho
- ✅ Categorização por tipo

### Usuário
- ✅ Login com email/senha ou Google
- ✅ Planos: Free, Pro, Clínica
- ✅ Modo claro/escuro
- ✅ Português e Inglês

## 🛠️ Tecnologias

- **Frontend**: Next.js 14, React 18, TypeScript
- **Estilização**: Tailwind CSS, shadcn/ui
- **Estado**: Zustand
- **PDF**: PDF.js (renderização), pdf-lib (exportação)
- **Canvas**: Fabric.js
- **Backend**: Firebase (Auth, Firestore, Storage)
- **Deploy**: Firebase Hosting

## 📦 Instalação

### Pré-requisitos
- Node.js 18+
- npm ou yarn
- Conta no Firebase

### Configuração

1. Clone o repositório:
```bash
git clone https://github.com/seu-usuario/template-facil.git
cd template-facil
```

2. Instale as dependências:
```bash
npm install
```

3. Configure o Firebase:
   - Crie um projeto no [Firebase Console](https://console.firebase.google.com/)
   - Ative Authentication (Email/Password e Google)
   - Crie um banco Firestore
   - Configure o Storage
   - Copie as credenciais

4. Configure as variáveis de ambiente:
```bash
cp .env.example .env.local
# Edite .env.local com suas credenciais do Firebase
```

5. (Opcional) Configure os emuladores locais:
```bash
npm install -g firebase-tools
firebase login
firebase init emulators
```

6. Inicie o servidor de desenvolvimento:
```bash
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000)

## 🗂️ Estrutura do Projeto

```
template-facil/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (auth)/            # Páginas de autenticação
│   │   │   ├── login/
│   │   │   ├── register/
│   │   │   └── forgot-password/
│   │   ├── (dashboard)/       # Área logada
│   │   │   ├── projects/      # Lista e editor de projetos
│   │   │   ├── stamps/        # Gerenciador de carimbos
│   │   │   ├── calibration/   # Presets de calibração
│   │   │   └── settings/      # Configurações
│   │   ├── api/               # API Routes
│   │   └── embed/             # Versão embed para integrações
│   │
│   ├── components/
│   │   ├── editor/            # Componentes do editor
│   │   ├── stamps/            # Componentes de carimbos
│   │   ├── ui/                # Componentes base (shadcn)
│   │   ├── layout/            # Layout e navegação
│   │   └── onboarding/        # Tutorial inicial
│   │
│   ├── lib/
│   │   ├── firebase/          # Configuração e serviços Firebase
│   │   ├── pdf/               # Renderização, exportação e unidades PDF
│   │   │   ├── renderer.ts    # PDF.js rendering com viewport
│   │   │   ├── exporter.ts    # Exportação com pdf-lib
│   │   │   └── units.ts       # Conversões de coordenadas e medições
│   │   ├── canvas/            # Ferramentas Fabric.js
│   │   └── utils/             # Utilitários
│   │
│   ├── stores/                # Zustand stores
│   ├── hooks/                 # Custom hooks
│   ├── types/                 # TypeScript types
│   ├── config/                # Configurações
│   └── i18n/                  # Internacionalização
│
├── public/                    # Assets estáticos
└── docs/
    ├── preview.png            # Screenshot do app
    └── COORDINATE_SYSTEM.md   # Documentação técnica do sistema de medições
```

## 🔧 Configuração do Firebase

### Regras do Firestore

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Usuários só podem ler/escrever seus próprios dados
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Projetos
    match /projects/{projectId} {
      allow read, write: if request.auth != null && 
        resource.data.userId == request.auth.uid;
      allow create: if request.auth != null;
    }
    
    // Carimbos
    match /stamps/{stampId} {
      allow read, write: if request.auth != null && 
        resource.data.userId == request.auth.uid;
      allow create: if request.auth != null;
    }
    
    // Presets de calibração
    match /calibration_presets/{presetId} {
      allow read, write: if request.auth != null && 
        resource.data.userId == request.auth.uid;
      allow create: if request.auth != null;
    }
  }
}
```

### Regras do Storage

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // PDFs e thumbnails do usuário
    match /pdfs/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    match /thumbnails/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    match /stamps/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

## 📱 Planos e Limites

| Recurso | Free | Pro | Clínica |
|---------|------|-----|---------|
| Projetos | 10/mês | Ilimitado | Ilimitado |
| Armazenamento | 500MB | 2GB | 10GB |
| Carimbos personalizados | 10 | Ilimitado | Ilimitado |
| Marca d'água | Sim | Não | Não |
| Retenção | 30 dias | Ilimitado | Ilimitado |
| Usuários | 1 | 1 | 10 |
| Suporte | Email | Prioritário | Dedicado |

## 🚀 Deploy

### Firebase Hosting

```bash
# Build
npm run build

# Deploy
firebase deploy --only hosting
```

### Variáveis de ambiente de produção

Configure as variáveis no Firebase:
```bash
firebase functions:config:set app.url="https://seudominio.com.br"
```

## 🤝 Integração com RadiLaudo

O Template Fácil pode ser integrado ao RadiLaudo de duas formas:

### 1. Embed via iframe
```html
<iframe 
  src="https://templatefacil.com.br/embed/{projectId}?token={jwt}"
  width="100%" 
  height="600"
/>
```

### 2. SDK React
```jsx
import { TemplateFacilEditor } from '@template-facil/embed';

<TemplateFacilEditor
  examId={examId}
  token={token}
  onSave={(pdfUrl) => attachToReport(pdfUrl)}
/>
```

## 📄 Licença

Proprietário - Template Fácil © 2024

## 📞 Suporte

- Email: suporte@templatefacil.com.br
- Documentação: https://docs.templatefacil.com.br
