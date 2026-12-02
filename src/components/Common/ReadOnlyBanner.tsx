import React from 'react';
import { Eye } from 'lucide-react';
import { useDatabase } from '../../store/databaseStore';
import { ScreenKey } from '../../types/database';

interface ReadOnlyBannerProps {
  screen: ScreenKey;
}

export const ReadOnlyBanner: React.FC<ReadOnlyBannerProps> = ({ screen }) => {
  const { isViewOnly } = useDatabase();

  if (!isViewOnly(screen)) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs text-emerald-50">
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300">
          <Eye className="h-3.5 w-3.5" />
        </span>
        <span>
          <strong>Modo Somente Visualização:</strong> Seu cargo possui permissão para consultar
          dados e abrir detalhes nesta tela, sem alterações cadastrais.
        </span>
      </div>
      <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-emerald-200 ring-1 ring-white/20">
        Apenas Visualizar
      </span>
    </div>
  );
};
