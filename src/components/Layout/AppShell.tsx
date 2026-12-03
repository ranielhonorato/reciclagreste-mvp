import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Briefcase,
  ClipboardList,
  Eye,
  Leaf,
  LogOut,
  Database,
  Menu,
  Truck,
  Recycle,
  RotateCcw,
  ShieldCheck,
  Sprout,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ThemeToggle } from '../Common/ThemeToggle';
import { useDatabase } from '../../store/databaseStore';
import { SCREEN_DEFINITIONS, ScreenKey } from '../../types/database';

const SCREEN_ICONS: Record<ScreenKey, React.FC<{ className?: string }>> = {
  DASHBOARD: BarChart3,
  MOTORISTA: Truck,
  ORDENS_SERVICO: ClipboardList,
  CLIENTES: Users,
  FUNCIONARIOS: UserCheck,
  CARGOS: Briefcase,
  PERMISSOES: ShieldCheck,
};

export const AppShell: React.FC = () => {
  const {
    db,
    session,
    canAccess,
    isViewOnly,
    simulatedCargoId,
    setSimulatedCargoId,
    logout,
    resetDemoData,
    dbError,
    dismissDbError,
    downloadSqlite,
  } = useDatabase();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  if (!session) return null;

  const visibleScreens = SCREEN_DEFINITIONS.filter((s) => canAccess(s.key));
  const simulatedCargo = simulatedCargoId
    ? db.cargos.find((c) => c.idCargo === simulatedCargoId)
    : null;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navContent = (
    <div className="eco-botanical-pattern eco-topo-gap flex h-full flex-col justify-between px-4 py-6 text-ink">
      <div>
        <div className="mb-8 flex items-center gap-3 px-2">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-md shadow-emerald-950/40">
            <Recycle className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-base font-bold tracking-tight text-ink">
              ReciclAgreste
              <Leaf className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div className="text-xs text-emerald-300/80">Natureza em circulação</div>
          </div>
        </div>

        <div className="mb-2.5 flex items-center gap-1.5 px-2 text-xs font-semibold uppercase tracking-wider text-emerald-400/70">
          <Sprout className="h-3.5 w-3.5" />
          Módulos Liberados
        </div>
        <nav className="space-y-1.5">
          {visibleScreens.length === 0 ? (
            <div className="rounded-xl border border-emerald-800/60 bg-emerald-950/50 p-3 text-xs text-ink-3">
              Nenhuma tela liberada para este cargo.
            </div>
          ) : (
            visibleScreens.map((screen) => {
              const Icon = SCREEN_ICONS[screen.key];
              const viewOnly = isViewOnly(screen.key);
              return (
                <NavLink
                  key={screen.key}
                  to={screen.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-950/40'
                        : 'text-ink-2 hover:bg-emerald-900/50 hover:text-ink'
                    }`
                  }
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{screen.label}</span>
                  </span>
                  {viewOnly && (
                    <span
                      className="inline-flex shrink-0 items-center rounded-md bg-surface-3 px-1.5 py-0.5 text-[11px] font-semibold text-ink-2"
                      title="Apenas Visualizar"
                    >
                      <Eye className="h-3 w-3" />
                    </span>
                  )}
                </NavLink>
              );
            })
          )}
        </nav>
      </div>

      <div className="space-y-3 border-t border-emerald-900/80 pt-4">
        <div className="rounded-2xl border border-emerald-800/50 bg-emerald-950/60 p-3.5">
          <div className="truncate text-sm font-semibold text-ink">{session.nomeExibicao}</div>
          <div className="truncate text-xs text-ink-3">{session.email}</div>
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-ok/15 px-2.5 py-0.5 text-xs font-semibold text-ok">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {session.nomeCargo}
          </span>
        </div>

        <button
          type="button"
          onClick={downloadSqlite}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-800/80 px-3 py-2 text-xs font-medium text-ink-2 transition hover:bg-emerald-900/50 hover:text-ink"
          title="Baixa o banco SQLite com todas as tabelas"
        >
          <Database className="h-3.5 w-3.5" />
          Exportar banco (.sqlite)
        </button>

        <button
          type="button"
          onClick={resetDemoData}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-800/80 px-3 py-2 text-xs font-medium text-ink-2 transition hover:bg-emerald-900/50 hover:text-ink"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restaurar Dados Demo
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-950/80 px-3 py-2 text-xs font-medium text-bad transition hover:bg-rose-950/70 hover:text-bad"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sair do Sistema
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-transparent">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">{navContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-emerald-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-68">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-5 rounded-lg p-1 text-ok hover:text-ink"
              aria-label="Fechar menu"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-page/85 px-4 py-3 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-line-2 p-2 text-ok lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-ink-2">
              <span className="hidden h-2 w-2 rounded-full bg-emerald-500 sm:inline-block" />
              <span>Gestão Ambiental &amp; Logística Reversa</span>
              <span className="text-ink-4">·</span>
              <strong className="font-semibold text-ink">ReciclAgreste</strong>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            {simulatedCargo && (
              <div className="flex items-center gap-2 rounded-full border border-amber-300 bg-warn/10 px-3 py-1 text-xs font-medium text-warn shadow-2xs">
                <Eye className="h-3.5 w-3.5 text-warn" />
                <span>Simulando visão: {simulatedCargo.nomeCargo}</span>
                <button
                  type="button"
                  onClick={() => setSimulatedCargoId(null)}
                  className="ml-1 rounded-full bg-amber-200/80 px-2 py-0.5 text-xs font-semibold hover:bg-amber-300"
                >
                  Encerrar
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8">
          <div className="mx-auto max-w-7xl">
            {dbError && (
              <div
                role="alert"
                className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad"
              >
                <span>{dbError}</span>
                <button type="button" onClick={dismissDbError} className="text-xs font-semibold underline">
                  Fechar
                </button>
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
