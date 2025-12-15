'use client';

import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function TestDesignPage() {
  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-gradient-primary mb-2">Design System Test</h1>
          <p className="text-gray-600">Teste das novas cores e componentes</p>
        </div>

        {/* Paleta de Cores */}
        <Card>
          <CardHeader>
            <CardTitle>Paleta de Cores</CardTitle>
            <CardDescription>Nova paleta profissional</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm font-semibold mb-2">Primary (Verde-azulado)</p>
              <div className="flex gap-2">
                <div className="w-16 h-16 bg-primary-600 rounded-lg shadow-glow-primary flex items-center justify-center text-white text-xs font-bold">
                  600
                </div>
                <div className="w-16 h-16 bg-primary-500 rounded-lg"></div>
                <div className="w-16 h-16 bg-primary-400 rounded-lg"></div>
                <div className="w-16 h-16 bg-primary-300 rounded-lg"></div>
                <div className="w-16 h-16 bg-primary-200 rounded-lg"></div>
              </div>
            </div>

            <div>
              <p className="text-sm font-semibold mb-2">Accent (Laranja/Amber)</p>
              <div className="flex gap-2">
                <div className="w-16 h-16 bg-accent-500 rounded-lg shadow-glow-accent flex items-center justify-center text-white text-xs font-bold">
                  500
                </div>
                <div className="w-16 h-16 bg-accent-400 rounded-lg"></div>
                <div className="w-16 h-16 bg-accent-300 rounded-lg"></div>
                <div className="w-16 h-16 bg-accent-200 rounded-lg"></div>
                <div className="w-16 h-16 bg-accent-100 rounded-lg"></div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Botões */}
        <Card>
          <CardHeader>
            <CardTitle>Botões</CardTitle>
            <CardDescription>Todos os estilos com micro-animações</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Button>Primary Button</Button>
              <Button variant="accent">Accent Button ✨</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="success">Success</Button>
              <Button variant="warning">Warning</Button>
              <Button variant="destructive">Destructive</Button>
            </div>

            <div className="flex gap-3">
              <Button size="sm">Small</Button>
              <Button size="default">Default</Button>
              <Button size="lg">Large</Button>
              <Button size="xl">Extra Large</Button>
            </div>
          </CardContent>
        </Card>

        {/* Cards Interativos */}
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="interactive-card cursor-pointer">
            <CardHeader>
              <CardTitle>Card Interativo</CardTitle>
              <CardDescription>Passe o mouse para ver o efeito</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">
                Este card tem efeito de elevação ao passar o mouse
              </p>
            </CardContent>
          </Card>

          <Card className="glass">
            <CardHeader>
              <CardTitle>Card Glass</CardTitle>
              <CardDescription>Efeito glassmorphism</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">
                Background translúcido com blur
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Inputs */}
        <Card>
          <CardHeader>
            <CardTitle>Inputs</CardTitle>
            <CardDescription>Campos com bordas aprimoradas</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="Nome completo"
              placeholder="Digite seu nome"
              helperText="Borda mais grossa (2px) e efeitos de hover"
            />
            <Input
              label="Email"
              type="email"
              placeholder="seu@email.com"
            />
            <Input
              label="Senha"
              type="password"
              placeholder="••••••••"
              error="Senha muito curta"
            />
          </CardContent>
        </Card>

        {/* Badges */}
        <Card>
          <CardHeader>
            <CardTitle>Badges</CardTitle>
            <CardDescription>Status com hover effect</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <span className="badge badge-success">Sucesso</span>
              <span className="badge badge-warning">Aviso</span>
              <span className="badge badge-danger">Erro</span>
              <span className="badge badge-info">Info</span>
            </div>
          </CardContent>
        </Card>

        {/* Gradientes */}
        <Card>
          <CardHeader>
            <CardTitle>Gradientes</CardTitle>
            <CardDescription>Backgrounds e textos com gradiente</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-24 gradient-primary rounded-lg flex items-center justify-center">
              <p className="text-white font-bold">Gradient Primary</p>
            </div>
            <div className="h-24 gradient-accent rounded-lg flex items-center justify-center">
              <p className="text-white font-bold">Gradient Accent</p>
            </div>
            <div>
              <h2 className="text-gradient-primary">Texto com Gradiente Primary</h2>
              <h2 className="text-gradient-accent">Texto com Gradiente Accent</h2>
            </div>
          </CardContent>
        </Card>

        {/* Animações */}
        <Card>
          <CardHeader>
            <CardTitle>Animações</CardTitle>
            <CardDescription>Micro-animações e transições</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="p-4 bg-primary-50 rounded-lg animate-fade-in">
                animate-fade-in
              </div>
              <div className="p-4 bg-accent-50 rounded-lg animate-slide-up">
                animate-slide-up
              </div>
              <div className="p-4 bg-success-50 rounded-lg animate-scale-in">
                animate-scale-in
              </div>
              <div className="p-4 bg-warning-50 rounded-lg smooth-appear">
                smooth-appear
              </div>
            </div>

            <div className="interactive-item p-4 bg-gray-100 rounded-lg cursor-pointer">
              Interactive Item - Clique para ver o efeito scale
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
