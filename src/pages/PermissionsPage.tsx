import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, CheckCircle2, Eye, EyeOff, Lock, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useDatabase } from '../store/databaseStore';
import { SCREEN_DEFINITIONS, ScreenKey } from '../types/database';
import * as ops from '../store/databaseOperations';
import { ReadOnlyBanner } from '../components/Common/ReadOnlyBanner';

export const PermissionsPage: React.FC = () => {
  const {
    db,
    canAction,
    updatePermission,
    setPermissionMode,
    simulatedCargoId,
    setSimulatedCargoId,
  } = useDatabase();
  const [searchParams] = useSearchParams();

  const initialCargo =
    Number(searchParams.get('cargo')) || db.cargos[1]?.idCargo || db.cargos[0]?.idCargo || 1;
  const [selectedCargoId, setSelectedCargoId] = useState<number>(initialCargo);
  const [error, setError] = useState<string | null>(null);

  const canEdit = canAction('PERMISSOES', 'podeEditar');

  const selectedCargo = useMemo(
    () => db.cargos.find((c) => c.idCargo === selectedCargoId) ?? db.cargos[0],
    [db.cargos, selectedCargoId]
  );

  const cargoPerms = useMemo(
    () => (selectedCargo ? ops.getPermissionsForCargo(db, selectedCargo.idCargo) : null),
    [db, selectedCargo]
  );

  const handleModeChange = (screenKey: ScreenKey, mode: ops.PermissionAccessMode) => {
    if (!selectedCargo) return;
    setError(null);
    try {
      setPermissionMode(selectedCargo.idCargo, screenKey, mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível alterar o nível de acesso.');
    }
  };

  const handleActionToggle = (
    screenKey: ScreenKey,
    field: 'podeCriar' | 'podeEditar' | 'podeExcluir',
    nextVal: boolean
  ) => {
    if (!selectedCargo) return;
    setError(null);
    try {
      updatePermission(selectedCargo.idCargo, screenKey, { [field]: nextVal });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível alterar a permissão.');
    }
  };

  if (!selectedCargo || !cargoPerms) return null;

  return (
    <div className="space-y-6">
      <ReadOnlyBanner screen="PERMISSOES" />

      <div className="nature-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            Gerenciamento de Permissões dos Cargos
          </h1>
          <p className="text-sm text-ink-2">
            Defina para cada cargo se cada tela fica <strong>Bloqueada</strong>,{' '}
            <strong>Apenas Visualizar</strong> ou em modo <strong>Gerenciar</strong> com ações granulares.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setSimulatedCargoId(
              simulatedCargoId === selectedCargo.idCargo ? null : selectedCargo.idCargo
            )
          }
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            simulatedCargoId === selectedCargo.idCargo
              ? 'bg-amber-500 text-white shadow-sm hover:bg-amber-600'
              : 'border border-line-2 bg-surface text-ink shadow-2xs hover:bg-surface'
          }`}
        >
          <Eye className="h-4 w-4" />
          {simulatedCargoId === selectedCargo.idCargo
            ? 'Encerrar Simulação'
            : `Simular Visão: ${selectedCargo.nomeCargo}`}
        </button>
      </div>

      {/* Cargo Selector Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {db.cargos.map((cargo) => {
          const isSelected = cargo.idCargo === selectedCargo.idCargo;
          const perms = ops.getPermissionsForCargo(db, cargo.idCargo);
          const viewOnlyCount = SCREEN_DEFINITIONS.filter(
            (s) => ops.getPermissionAccessMode(perms[s.key]) === 'VIEW_ONLY'
          ).length;
          const manageCount = SCREEN_DEFINITIONS.filter(
            (s) => ops.getPermissionAccessMode(perms[s.key]) === 'MANAGE'
          ).length;

          return (
            <button
              key={cargo.idCargo}
              type="button"
              onClick={() => {
                setSelectedCargoId(cargo.idCargo);
                setError(null);
              }}
              className={`rounded-2xl border p-4 text-left transition ${
                isSelected
                  ? 'border-emerald-500 bg-gradient-to-br from-emerald-500/25 to-emerald-500/5 ring-2 ring-emerald-400/30'
                  : 'border-line bg-surface hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-ink">{cargo.nomeCargo}</span>
                <ShieldCheck
                  className={`h-4 w-4 ${isSelected ? 'text-ok' : 'text-ink-4'}`}
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-medium">
                <span className="rounded-md bg-ok/15 px-2 py-0.5 text-ok">
                  {manageCount} gerenciar
                </span>
                <span className="rounded-md bg-info/10 px-2 py-0.5 text-info">
                  {viewOnlyCount} só visualizar
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">
          {error}
        </div>
      )}

      {/* 3-Level Matrix */}
      <div className="overflow-hidden eco-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-6 py-4">
          <div>
            <h2 className="text-sm font-bold text-ink">
              Planejamento de Acesso — {selectedCargo.nomeCargo}
            </h2>
            <p className="text-xs text-ink-2">
              Escolha <strong>Apenas Visualizar</strong> para liberar consulta/detalhes sem permitir alterações.
            </p>
          </div>
          {canEdit && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  SCREEN_DEFINITIONS.forEach((s) => {
                    const isProtected =
                      selectedCargo.nomeCargo.toLowerCase() === 'administrador' &&
                      s.key === 'PERMISSOES';
                    if (!isProtected && cargoPerms[s.key].podeVisualizar) {
                      handleModeChange(s.key, 'VIEW_ONLY');
                    }
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-info/30 bg-surface px-3 py-1.5 text-xs font-semibold text-info hover:bg-info/10"
              >
                <Eye className="h-3.5 w-3.5" />
                Tornar telas liberadas Somente Leitura
              </button>
            </div>
          )}
        </div>

        <div className="divide-y divide-line">
          {SCREEN_DEFINITIONS.map((screen) => {
            const perm = cargoPerms[screen.key];
            const mode = ops.getPermissionAccessMode(perm);
            const isProtectedAdminPerm =
              selectedCargo.nomeCargo.toLowerCase() === 'administrador' &&
              screen.key === 'PERMISSOES';

            return (
              <div
                key={screen.key}
                className="flex flex-col gap-4 px-6 py-4 transition hover:bg-surface xl:flex-row xl:items-center xl:justify-between"
              >
                <div className="max-w-md">
                  <div className="flex items-center gap-2 font-semibold text-ink">
                    {screen.label}
                    {isProtectedAdminPerm && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-ink-2">
                        <Lock className="h-3 w-3" /> Protegida
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-3">{screen.description}</div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  {/* 3-level Segmented Control */}
                  <div className="inline-flex rounded-xl bg-surface-2 p-1">
                    <button
                      type="button"
                      disabled={!canEdit || isProtectedAdminPerm}
                      onClick={() => handleModeChange(screen.key, 'BLOCKED')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        mode === 'BLOCKED'
                          ? 'bg-surface text-bad shadow-2xs'
                          : 'text-ink-2 hover:text-ink'
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Bloqueado
                    </button>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => handleModeChange(screen.key, 'VIEW_ONLY')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        mode === 'VIEW_ONLY'
                          ? 'bg-teal-600 text-white shadow-2xs'
                          : 'text-ink-2 hover:text-ink'
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Apenas Visualizar
                    </button>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => handleModeChange(screen.key, 'MANAGE')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        mode === 'MANAGE'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-ink-2 hover:text-ink'
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Gerenciar
                    </button>
                  </div>

                  {/* Granular Checkboxes when in MANAGE mode */}
                  <div className="flex min-w-[210px] items-center gap-3 rounded-xl border border-line bg-surface px-3 py-1.5">
                    {mode === 'BLOCKED' ? (
                      <span className="text-xs text-ink-4">Tela oculta no menu</span>
                    ) : mode === 'VIEW_ONLY' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-info">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Consulta e detalhes liberados
                      </span>
                    ) : (
                      (['podeCriar', 'podeEditar', 'podeExcluir'] as const).map((act) => {
                        const label =
                          act === 'podeCriar'
                            ? 'Criar'
                            : act === 'podeEditar'
                            ? 'Editar'
                            : 'Excluir';
                        return (
                          <label
                            key={act}
                            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink"
                          >
                            <input
                              type="checkbox"
                              disabled={!canEdit}
                              checked={perm[act]}
                              onChange={(e) => handleActionToggle(screen.key, act, e.target.checked)}
                              className="h-3.5 w-3.5 rounded border-line-2 text-ok focus:ring-emerald-500"
                            />
                            {label}
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                {screen.key === 'ORDENS_SERVICO' && mode !== 'BLOCKED' && (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-xs font-semibold text-warn lg:ml-2">
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={Boolean(perm.ocultarValores)}
                      onChange={(e) => {
                        setError(null);
                        updatePermission(selectedCargo.idCargo, 'ORDENS_SERVICO', {
                          ocultarValores: e.target.checked,
                        });
                      }}
                      className="h-3.5 w-3.5 rounded border-line-2 text-ok focus:ring-emerald-500"
                    />
                    <EyeOff className="h-3.5 w-3.5" />
                    Ocultar valores (R$) das OS
                  </label>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
