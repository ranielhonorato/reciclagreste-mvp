import React from 'react';
import { Navigate, Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useDatabase } from '../../store/databaseStore';
import { SCREEN_DEFINITIONS, ScreenKey } from '../../types/database';

interface PermissionGuardProps {
  screen: ScreenKey;
  children: React.ReactNode;
}

export const PermissionGuard: React.FC<PermissionGuardProps> = ({ screen, children }) => {
  const { session, canAccess, firstAllowedPath } = useDatabase();

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!canAccess(screen)) {
    const def = SCREEN_DEFINITIONS.find((s) => s.key === screen);
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="max-w-md eco-card p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-rose-400/10 text-rose-300">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-white">Acesso não liberado para este cargo</h2>
          <p className="mt-2 text-sm text-emerald-100/85">
            A tela <strong>{def?.label ?? screen}</strong> não está habilitada nas permissões do
            cargo atual. Solicite liberação ao Administrador na tela de Permissões dos Cargos.
          </p>
          {firstAllowedPath !== '/acesso-restrito' && (
            <Link
              to={firstAllowedPath}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Ir para tela permitida
            </Link>
          )}
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
