import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Edit3, Eye, Plus, Search, ShieldCheck, Trash2, Users } from 'lucide-react';
import { useDatabase } from '../store/databaseStore';
import { Cargo } from '../types/database';
import { Modal } from '../components/Common/Modal';
import { ConfirmDialog } from '../components/Common/ConfirmDialog';
import { ReadOnlyBanner } from '../components/Common/ReadOnlyBanner';
import { formatCurrency } from '../utils/formatters';

export const RolesPage: React.FC = () => {
  const { db, canAccess, canAction, createCargo, updateCargo, deleteCargo } = useDatabase();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [detailCargo, setDetailCargo] = useState<Cargo | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCargo, setEditingCargo] = useState<Cargo | null>(null);
  const [nomeCargo, setNomeCargo] = useState('');
  const [valorSalario, setValorSalario] = useState('2200');
  const [descricao, setDescricao] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Cargo | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canCreate = canAction('CARGOS', 'podeCriar');
  const canEdit = canAction('CARGOS', 'podeEditar');
  const canDelete = canAction('CARGOS', 'podeExcluir');

  const filteredCargos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.cargos.filter((c) => {
      if (!q) return true;
      return (
        c.nomeCargo.toLowerCase().includes(q) ||
        c.descricao.toLowerCase().includes(q) ||
        String(c.idCargo) === q
      );
    });
  }, [db.cargos, search]);

  const openCreate = () => {
    setEditingCargo(null);
    setNomeCargo('');
    setValorSalario('2200');
    setDescricao('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (cargo: Cargo) => {
    setEditingCargo(cargo);
    setNomeCargo(cargo.nomeCargo);
    setValorSalario(String(cargo.valorSalario));
    setDescricao(cargo.descricao);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    try {
      const payload = {
        nomeCargo,
        valorSalario: Number(valorSalario),
        descricao,
      };
      if (editingCargo) {
        updateCargo(editingCargo.idCargo, payload);
      } else {
        createCargo(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar cargo.');
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      deleteCargo(deleteTarget.idCargo);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Erro ao excluir cargo.');
    }
  };

  return (
    <div className="space-y-6">
      <ReadOnlyBanner screen="CARGOS" />

      <div className="nature-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Controle de Cargos</h1>
          <p className="text-sm text-ink-2">
            Defina os cargos organizacionais, salários base e acesse diretamente a matriz de permissões.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:from-emerald-700 hover:to-teal-700"
          >
            <Plus className="h-4 w-4" />
            Novo Cargo
          </button>
        )}
      </div>

      {/* Search */}
      <div className="eco-card p-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-emerald-600/60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cargo por ID, nome ou atribuições..."
            className="w-full rounded-xl border border-line-2 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {filteredCargos.length === 0 ? (
          <div className="col-span-full eco-card p-10 text-center text-sm text-ink-3">
            Nenhum cargo encontrado.
          </div>
        ) : (
          filteredCargos.map((cargo) => {
            const empCount = db.funcionarios.filter((f) => f.Cargo_idCargo === cargo.idCargo).length;
            const allowedScreens = db.permissoes.filter(
              (p) => p.Cargo_idCargo === cargo.idCargo && p.podeVisualizar
            ).length;

            return (
              <div
                key={cargo.idCargo}
                onClick={() => setDetailCargo(cargo)}
                className="flex cursor-pointer flex-col justify-between eco-card p-5 transition hover:border-emerald-400/60 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-ok">
                        <Briefcase className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-ink-4">#{cargo.idCargo}</span>
                          <h3 className="text-base font-bold text-ink">{cargo.nomeCargo}</h3>
                        </div>
                        <div className="text-sm font-semibold text-ok tabular-nums">
                          Salário base: {formatCurrency(cargo.valorSalario)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setDetailCargo(cargo)}
                        className="rounded-lg p-2 text-ink-3 hover:bg-surface hover:text-ok"
                        title="Ver detalhes"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEdit(cargo)}
                          className="rounded-lg p-2 text-ink-3 hover:bg-surface hover:text-ink"
                          title="Editar cargo"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(cargo);
                          }}
                          className="rounded-lg p-2 text-ink-3 hover:bg-bad/10 hover:text-bad"
                          title="Excluir cargo"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-ink-2">{cargo.descricao}</p>
                </div>

                <div
                  className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5 text-xs"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-3 text-ink-2">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-emerald-600/70" />
                      {empCount} funcionário(s)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                      {allowedScreens} tela(s) liberada(s)
                    </span>
                  </div>

                  {canAccess('PERMISSOES') && (
                    <button
                      type="button"
                      onClick={() => navigate(`/permissoes?cargo=${cargo.idCargo}`)}
                      className="font-semibold text-ok hover:underline"
                    >
                      Configurar Permissões →
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Read-Only Detail Modal */}
      <Modal
        open={Boolean(detailCargo)}
        title={detailCargo?.nomeCargo ?? 'Detalhes do Cargo'}
        subtitle={`Cargo #${detailCargo?.idCargo ?? ''}`}
        onClose={() => setDetailCargo(null)}
        maxWidthClass="max-w-lg"
      >
        {detailCargo && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="text-xs text-ink-3">Salário Base</div>
              <div className="text-lg font-bold text-ok tabular-nums">
                {formatCurrency(detailCargo.valorSalario)}
              </div>
              <div className="mt-3 text-xs text-ink-3">Descrição e Atribuições</div>
              <p className="mt-1 text-ink">{detailCargo.descricao}</p>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-3">
                Funcionários com este Cargo
              </h4>
              <div className="space-y-1.5">
                {db.funcionarios.filter((f) => f.Cargo_idCargo === detailCargo.idCargo).length ===
                0 ? (
                  <p className="text-xs text-ink-4">Nenhum funcionário vinculado.</p>
                ) : (
                  db.funcionarios
                    .filter((f) => f.Cargo_idCargo === detailCargo.idCargo)
                    .map((f) => (
                      <div
                        key={f.idFuncionario}
                        className="flex items-center justify-between rounded-lg border border-line-2 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-ink">{f.nomeCompleto}</span>
                        <span className="font-mono text-ink-3">{f.matricula}</span>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        title={editingCargo ? 'Atualizar Cargo' : 'Cadastrar Novo Cargo'}
        onClose={() => setFormOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">
              Nome do Cargo *
            </label>
            <input
              type="text"
              required
              value={nomeCargo}
              onChange={(e) => setNomeCargo(e.target.value)}
              placeholder="Ex.: Supervisor de Logística"
              className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink">
              Valor Salário Base (R$) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={valorSalario}
              onChange={(e) => setValorSalario(e.target.value)}
              className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-ink">
              Descrição / Atribuições *
            </label>
            <textarea
              rows={3}
              required
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva as responsabilidades deste cargo..."
              className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {formError && (
            <div className="rounded-xl border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-line-2 px-4 py-2 text-sm font-medium text-ink hover:bg-surface"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {editingCargo ? 'Salvar Alterações' : 'Cadastrar Cargo'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir Cargo"
        message={`Confirma a remoção do cargo "${deleteTarget?.nomeCargo ?? ''}"?`}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
