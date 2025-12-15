'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/stores/auth-store';
import { Button } from '@/components/ui/button';
import {
  FileText,
  Stamp,
  Settings,
  LogOut,
  Menu,
  Sun,
  Moon,
  Ruler,
  User,
  HelpCircle,
} from 'lucide-react';
import { useTheme } from 'next-themes';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isInitialized, isLoading, logout } = useAuthStore();
  const { theme, setTheme } = useTheme();
  const hideHeader = pathname === '/projects' || pathname === '/stamps';

  useEffect(() => {
    if (isInitialized && !user && !isLoading) {
      router.push('/login');
    }
  }, [user, isInitialized, isLoading, router]);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (!isInitialized || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark">
      {/* Header */}
      {!hideHeader && (
        <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40">
        <div className="flex items-center justify-between h-16 px-4 md:px-6">
          {/* Logo */}
          <Link href="/projects" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-gray-900 dark:text-white hidden sm:inline">
              Template Fácil
            </span>
          </Link>

          {/* Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            <Link href="/projects">
              <Button variant="ghost" size="sm" className="gap-2">
                <FileText className="w-4 h-4" />
                Projetos
              </Button>
            </Link>
            <Link href="/stamps">
              <Button variant="ghost" size="sm" className="gap-2">
                <Stamp className="w-4 h-4" />
                Carimbos
              </Button>
            </Link>
            <Link href="/calibration">
              <Button variant="ghost" size="sm" className="gap-2">
                <Ruler className="w-4 h-4" />
                Calibração
              </Button>
            </Link>
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            {/* Theme toggle */}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="text-gray-500"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </Button>

            {/* Help */}
            <Button variant="ghost" size="icon-sm" className="text-gray-500">
              <HelpCircle className="w-4 h-4" />
            </Button>

            {/* User menu */}
            <div className="flex items-center gap-3 ml-2 pl-2 border-l border-gray-200 dark:border-gray-700">
              <div className="hidden sm:block text-right">
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {user.displayName || 'Usuário'}
                </p>
                <p className="text-xs text-gray-500 capitalize">{user.subscription}</p>
              </div>

              <div className="relative group">
                <button className="w-9 h-9 rounded-full bg-primary-100 dark:bg-primary-900 flex items-center justify-center text-primary-600 dark:text-primary-400 font-medium">
                  {user.displayName?.charAt(0).toUpperCase() || 'U'}
                </button>

                {/* Dropdown */}
                <div className="absolute right-0 top-full mt-2 w-48 py-2 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                  <Link
                    href="/settings"
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    <Settings className="w-4 h-4" />
                    Configurações
                  </Link>
                  <Link
                    href="/settings/profile"
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    <User className="w-4 h-4" />
                    Perfil
                  </Link>
                  <hr className="my-2 border-gray-200 dark:border-gray-700" />
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 px-4 py-2 text-sm text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-900/20 w-full"
                  >
                    <LogOut className="w-4 h-4" />
                    Sair
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        </header>
      )}

      {/* Main content */}
      <main>{children}</main>
    </div>
  );
}
