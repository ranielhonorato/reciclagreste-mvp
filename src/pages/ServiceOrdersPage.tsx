import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Lock,
  RotateCcw,
  Ban,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Eye,
  Kanban,
  Layers,
  List,
  Package,
  Plus,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import { useDatabase } from '../store/databaseStore';
import { MaterialItemInput, OrdemServicoPayload } from '../store/databaseOperations';
import { Material, OrdemServico, StatusMaterial, StatusOs, TipoOs } from '../types/database';
import { Modal } from '../components/Common/Modal';
import { ConfirmDialog } from '../components/Common/ConfirmDialog';
import { ReadOnlyBanner } from '../components/Common/ReadOnlyBanner';
import {
  formatCurrency,
  formatDateBR,
  formatWeight,
  STATUS_MATERIAL_LABELS,
  STATUS_OS_LABELS,
  TIPO_OS_LABELS,
} from '../utils/formatters';

const STATUS_BADGE: Record<StatusOs, string> = {
  ABERTA: 'bg-info/10 text-info border-info/30',
  EM_ANDAMENTO: 'bg-warn/10 text-warn border-warn/30',
  CONCLUIDA: 'bg-surface text-ok border-line-2',
  FINALIZADA: 'bg-ok/15 text-ok border-ok/40',
  CANCELADA: 'bg-bad/10 text-bad border-bad/30',
};

const MAT_BADGE: Record<StatusMaterial, string> = {
  BRUTO_RECEBIDO: 'bg-surface-2 text-ink',
  TRIADO: 'bg-info/10 text-info',
  TRATADO: 'bg-info/10 text-info',
  VENDIDO: 'bg-surface text-ok',
  PERDIDO: 'bg-bad/10 text-bad',
};

const KANBAN_COLUMNS: { status: StatusOs; title: string; accent: string }[] = [
  { status: 'ABERTA', title: 'Solicitação Aberta', accent: 'border-t-sky-500' },
  { status: 'EM_ANDAMENTO', title: 'Em Execução / Coleta', accent: 'border-t-amber-500' },
  { status: 'CONCLUIDA', title: 'Concluída', accent: 'border-t-emerald-600' },
  { status: 'FINALIZADA', title: 'Finalizada', accent: 'border-t-lime-500' },
  { status: 'CANCELADA', title: 'Cancelada', accent: 'border-t-rose-500' },
];

const EMPTY_MAT: MaterialItemInput = {
  tipo: 'Plástico PET',
  peso_kg: 100,
  peso_perdido_kg: 0,
  valor_custo_kg: 1.5,
  valor_venda_kg: 3.2,
  status: 'BRUTO_RECEBIDO',
};

export const ServiceOrdersPage: React.FC = () => {
  const {
    db,
    canAction,
    createServiceOrder,
    updateServiceOrder,
    transitionServiceOrderStatus,
    deleteServiceOrder,
    upsertMaterial,
    deleteMaterial,
    hideOsValues,
    reopenServiceOrder,
    finalizeServiceOrder,
  } = useDatabase();

  // Cargos sem acesso a valores não definem preços: novos itens entram zerados.
  const emptyMat: MaterialItemInput = hideOsValues
    ? { ...EMPTY_MAT, valor_custo_kg: 0, valor_venda_kg: 0 }
    : EMPTY_MAT;

  const [viewMode, setViewMode] = useState<'kanban' | 'table' | 'materials'>('kanban');
  const [search, setSearch] = useState('');
  const [tipoFilter, setTipoFilter] = useState<TipoOs | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusOs | 'ALL'>('ALL');

  const [detailOs, setDetailOs] = useState<OrdemServico | null>(null);

  // OS Modal
  const [osModalOpen, setOsModalOpen] = useState(false);
  const [editingOs, setEditingOs] = useState<OrdemServico | null>(null);
  const [osTipo, setOsTipo] = useState<TipoOs>('COLETA_CLIENTE');
  const [osStatus, setOsStatus] = useState<StatusOs>('ABERTA');
  const [osFuncId, setOsFuncId] = useState<number>(db.funcionarios[0]?.idFuncionario ?? 1);
  const [osClientUserId, setOsClientUserId] = useState<number | ''>('');
  const [osEnderecoId, setOsEnderecoId] = useState<number | ''>('');
  const [qtdCacambas, setQtdCacambas] = useState<number>(1);
  const [prazoDias, setPrazoDias] = useState<number>(7);
  const [observacoes, setObservacoes] = useState('');
  const [motivoCancelamento, setMotivoCancelamento] = useState('');
  const [osMateriais, setOsMateriais] = useState<MaterialItemInput[]>([{ ...emptyMat }]);
  const [osError, setOsError] = useState<string | null>(null);

  const [finalizeTarget, setFinalizeTarget] = useState<OrdemServico | null>(null);
  const [reopenTarget, setReopenTarget] = useState<OrdemServico | null>(null);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrdemServico | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [deleteOsTarget, setDeleteOsTarget] = useState<OrdemServico | null>(null);
  const [deleteMatTarget, setDeleteMatTarget] = useState<Material | null>(null);
  const [deleteMatError, setDeleteMatError] = useState<string | null>(null);

  const [matModalOpen, setMatModalOpen] = useState(false);
  const [matForm, setMatForm] = useState<MaterialItemInput>({ ...emptyMat });
  const [matError, setMatError] = useState<string | null>(null);

  const canCreate = canAction('ORDENS_SERVICO', 'podeCriar');
  const canEdit = canAction('ORDENS_SERVICO', 'podeEditar');
  const canDelete = canAction('ORDENS_SERVICO', 'podeExcluir');

  const clientOptions = useMemo(() => {
    const pfs = db.pessoasFisicas.map((pf) => ({
      usuarioId: pf.Usuario_idUsuario,
      label: `${pf.nome} (PF)`,
      tipo: 'PESSOA_FISICA' as const,
    }));
    const pjs = db.pessoasJuridicas.map((pj) => ({
      usuarioId: pj.Usuario_idUsuario,
      label: `${pj.nome} (PJ)`,
      tipo: 'PESSOA_JURIDICA' as const,
    }));
    return [...pjs, ...pfs];
  }, [db.pessoasFisicas, db.pessoasJuridicas]);

  const availableClientsForTipo = useMemo(() => {
    if (osTipo === 'LOCACAO_CACAMBA') {
      return clientOptions.filter((c) => c.tipo === 'PESSOA_JURIDICA');
    }
    return clientOptions;
  }, [clientOptions, osTipo]);

  const clientAddresses = useMemo(() => {
    if (!osClientUserId) return [];
    return db.enderecos.filter((e) => e.Usuario_idUsuario === Number(osClientUserId));
  }, [db.enderecos, osClientUserId]);

  const getClientName = (usuarioId: number | null) => {
    if (!usuarioId) return 'Interno / Avulso';
    return clientOptions.find((c) => c.usuarioId === usuarioId)?.label ?? 'Cliente';
  };

  const getEmployeeName = (empId: number) =>
    db.funcionarios.find((f) => f.idFuncionario === empId)?.nomeCompleto ?? '—';

  const getOsMaterials = (osId: number): Material[] => {
    const matIds = new Set(
      db.ordemServicoMateriais
        .filter((l) => l.ordem_servico_id_os === osId)
        .map((l) => l.material_id_material)
    );
    return db.materiais.filter((m) => matIds.has(m.id_material));
  };

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.ordensServico.filter((os) => {
      if (tipoFilter !== 'ALL' && os.tipo !== tipoFilter) return false;
      if (statusFilter !== 'ALL' && os.status !== statusFilter) return false;
      if (!q) return true;
      const clientLabel = getClientName(os.Cliente_Usuario_idUsuario).toLowerCase();
      const empLabel = getEmployeeName(os.Funcionario_idFuncionario).toLowerCase();
      return (
        String(os.id_os).includes(q) ||
        clientLabel.includes(q) ||
        empLabel.includes(q) ||
        os.observacoes.toLowerCase().includes(q)
      );
    });
  }, [db.ordensServico, search, statusFilter, tipoFilter, clientOptions, db.funcionarios]);

  const openCreateOs = () => {
    const firstClient = clientOptions[0];
    const firstAddr = firstClient
      ? db.enderecos.find((e) => e.Usuario_idUsuario === firstClient.usuarioId)
      : undefined;

    setEditingOs(null);
    setOsTipo('COLETA_CLIENTE');
    setOsStatus('ABERTA');
    setOsFuncId(db.funcionarios[0]?.idFuncionario ?? 1);
    setOsClientUserId(firstClient?.usuarioId ?? '');
    setOsEnderecoId(firstAddr?.idEndereco ?? '');
    setQtdCacambas(1);
    setPrazoDias(7);
    setObservacoes('');
    setMotivoCancelamento('');
    setOsMateriais([{ ...emptyMat }]);
    setOsError(null);
    setOsModalOpen(true);
  };

  const openEditOs = (os: OrdemServico) => {
    const mats = getOsMaterials(os.id_os);
    setEditingOs(os);
    setOsTipo(os.tipo);
    setOsStatus(os.status);
    setOsFuncId(os.Funcionario_idFuncionario);
    setOsClientUserId(os.Cliente_Usuario_idUsuario ?? '');
    setOsEnderecoId(os.Endereco_idEndereco ?? '');
    setQtdCacambas(os.quantidade_cacambas ?? 1);
    setPrazoDias(os.prazo_locacao_dias ?? 7);
    setObservacoes(os.observacoes);
    setMotivoCancelamento(os.motivo_cancelamento);
    setOsMateriais(
      mats.length > 0
        ? mats.map((m) => ({
            id_material: m.id_material,
            tipo: m.tipo,
            peso_kg: m.peso_kg,
            peso_perdido_kg: m.peso_perdido_kg,
            valor_custo_kg: m.valor_custo_kg,
            valor_venda_kg: m.valor_venda_kg,
            status: m.status,
          }))
        : [{ ...emptyMat }]
    );
    setOsError(null);
    setOsModalOpen(true);
  };

  const handleTipoChange = (nextTipo: TipoOs) => {
    setOsTipo(nextTipo);
    if (nextTipo === 'LOCACAO_CACAMBA') {
      const currentIsPj = clientOptions.some(
        (c) => c.usuarioId === Number(osClientUserId) && c.tipo === 'PESSOA_JURIDICA'
      );
      if (!currentIsPj) {
        const firstPj = clientOptions.find((c) => c.tipo === 'PESSOA_JURIDICA');
        setOsClientUserId(firstPj?.usuarioId ?? '');
        const addr = firstPj
          ? db.enderecos.find((e) => e.Usuario_idUsuario === firstPj.usuarioId)
          : undefined;
        setOsEnderecoId(addr?.idEndereco ?? '');
      }
    }
  };

  const handleClientChange = (val: string) => {
    const uid = val ? Number(val) : '';
    setOsClientUserId(uid);
    if (uid) {
      const addr = db.enderecos.find((e) => e.Usuario_idUsuario === uid);
      setOsEnderecoId(addr?.idEndereco ?? '');
    } else {
      setOsEnderecoId('');
    }
  };

  const handleSaveOs = (e: React.FormEvent) => {
    e.preventDefault();
    setOsError(null);
    const payload: OrdemServicoPayload = {
      tipo: osTipo,
      status: osStatus,
      Funcionario_idFuncionario: Number(osFuncId),
      Cliente_Usuario_idUsuario: osClientUserId ? Number(osClientUserId) : null,
      Endereco_idEndereco: osEnderecoId ? Number(osEnderecoId) : null,
      quantidade_cacambas: osTipo === 'LOCACAO_CACAMBA' ? Number(qtdCacambas) : null,
      prazo_locacao_dias: osTipo === 'LOCACAO_CACAMBA' ? Number(prazoDias) : null,
      observacoes,
      motivo_cancelamento: motivoCancelamento,
      materiais: osMateriais,
    };

    try {
      if (editingOs) {
        updateServiceOrder(editingOs.id_os, payload);
      } else {
        createServiceOrder(payload);
      }
      setOsModalOpen(false);
    } catch (err) {
      setOsError(err instanceof Error ? err.message : 'Erro ao salvar Ordem de Serviço.');
    }
  };

  const attachExistingMaterial = (idx: number, matIdStr: string) => {
    if (!matIdStr) {
      setOsMateriais((prev) => prev.map((item, i) => (i === idx ? { ...emptyMat } : item)));
      return;
    }
    const found = db.materiais.find((m) => m.id_material === Number(matIdStr));
    if (!found) return;
    setOsMateriais((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              id_material: found.id_material,
              tipo: found.tipo,
              peso_kg: found.peso_kg,
              peso_perdido_kg: found.peso_perdido_kg,
              valor_custo_kg: found.valor_custo_kg,
              valor_venda_kg: found.valor_venda_kg,
              status: found.status,
            }
          : item
      )
    );
  };

  const updateMatLine = (idx: number, patch: Partial<MaterialItemInput>) => {
    setOsMateriais((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const openMaterialModal = (mat?: Material) => {
    if (mat) {
      setMatForm({
        id_material: mat.id_material,
        tipo: mat.tipo,
        peso_kg: mat.peso_kg,
        peso_perdido_kg: mat.peso_perdido_kg,
        valor_custo_kg: mat.valor_custo_kg,
        valor_venda_kg: mat.valor_venda_kg,
        status: mat.status,
      });
    } else {
      setMatForm({ ...emptyMat });
    }
    setMatError(null);
    setMatModalOpen(true);
  };

  const handleSaveMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    setMatError(null);
    try {
      upsertMaterial(matForm);
      setMatModalOpen(false);
    } catch (err) {
      setMatError(err instanceof Error ? err.message : 'Erro ao salvar material.');
    }
  };

  return (
    <div className="space-y-6">
      <ReadOnlyBanner screen="ORDENS_SERVICO" />

      {/* Header */}
      <div className="nature-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">
            Ordens de Serviço &amp; Solicitações de Retirada
          </h1>
          <p className="text-sm text-ink-2">
            Controle o fluxo operacional de coletas, locações de caçambas (PJ), triagem e vendas de lotes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreate && viewMode === 'materials' && (
            <button
              type="button"
              onClick={() => openMaterialModal()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-700"
            >
              <Plus className="h-4 w-4" />
              Novo Lote de Material
            </button>
          )}
          {canCreate && viewMode !== 'materials' && (
            <button
              type="button"
              onClick={openCreateOs}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-700"
            >
              <Plus className="h-4 w-4" />
              Nova Ordem de Serviço
            </button>
          )}
        </div>
      </div>

      {/* View Switch + Filters */}
      <div className="flex flex-col gap-3 eco-card p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-sunk p-1">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'kanban'
                ? 'bg-surface text-ink shadow-2xs'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Kanban className="h-3.5 w-3.5" />
            Fluxo Kanban
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'table'
                ? 'bg-surface text-ink shadow-2xs'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Lista Detalhada
          </button>
          <button
            type="button"
            onClick={() => setViewMode('materials')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'materials'
                ? 'bg-surface text-ink shadow-2xs'
                : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Estoque de Materiais ({db.materiais.length})
          </button>
        </div>

        {viewMode !== 'materials' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-emerald-600/60" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar #OS, cliente, responsável..."
                className="w-full rounded-xl border border-line-2 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <select
              value={tipoFilter}
              onChange={(e) => setTipoFilter(e.target.value as TipoOs | 'ALL')}
              className="rounded-xl border border-line-2 bg-surface px-3 py-2 text-xs font-medium text-ink focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">Todos os Tipos</option>
              {(Object.keys(TIPO_OS_LABELS) as TipoOs[]).map((t) => (
                <option key={t} value={t}>
                  {TIPO_OS_LABELS[t]}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusOs | 'ALL')}
              className="rounded-xl border border-line-2 bg-surface px-3 py-2 text-xs font-medium text-ink focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">Todos os Status</option>
              {(Object.keys(STATUS_OS_LABELS) as StatusOs[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_OS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* KANBAN VIEW */}
      {viewMode === 'kanban' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {KANBAN_COLUMNS.map((col) => {
            const colOrders = filteredOrders.filter((o) => o.status === col.status);
            return (
              <div
                key={col.status}
                className={`flex flex-col rounded-2xl border border-line border-t-4 bg-surface p-3 shadow-sm shadow-emerald-950/5 ${col.accent}`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-ink">
                    {col.title}
                  </span>
                  <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold text-ink ring-1 ring-emerald-900/10">
                    {colOrders.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colOrders.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line-2 bg-surface p-4 text-center text-xs text-ink-4">
                      Nenhuma OS nesta etapa
                    </div>
                  ) : (
                    colOrders.map((os) => {
                      const mats = getOsMaterials(os.id_os);
                      const pesoTotal = mats.reduce((acc, m) => acc + m.peso_kg, 0);
                      const valorEst = mats.reduce(
                        (acc, m) => acc + m.peso_kg * m.valor_venda_kg,
                        0
                      );
                      return (
                        <div
                          key={os.id_os}
                          onClick={() => setDetailOs(os)}
                          className="cursor-pointer rounded-xl border border-line bg-surface p-3.5 shadow-2xs transition hover:border-emerald-400/60 hover:shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-ink">
                              OS #{os.id_os}
                            </span>
                            <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ok">
                              {TIPO_OS_LABELS[os.tipo]}
                            </span>
                          </div>

                          <div className="mt-2 text-sm font-semibold text-ink">
                            {getClientName(os.Cliente_Usuario_idUsuario)}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-ink-3">
                            <Truck className="h-3 w-3 text-emerald-600/70" />
                            <span>{getEmployeeName(os.Funcionario_idFuncionario)}</span>
                          </div>

                          {os.tipo === 'LOCACAO_CACAMBA' && (
                            <div className="mt-2 rounded-lg bg-info/10 px-2.5 py-1 text-xs font-medium text-info">
                              {os.quantidade_cacambas} caçamba(s) · {os.prazo_locacao_dias} dias
                            </div>
                          )}

                          <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-xs text-ink-2 tabular-nums">
                            <span>{formatWeight(pesoTotal)}</span>
                            {!hideOsValues && (
                              <span className="font-semibold text-ok">
                                {formatCurrency(valorEst)}
                              </span>
                            )}
                          </div>

                          {os.observacoes && (
                            <p className="mt-1.5 line-clamp-2 text-xs text-ink-3">
                              {os.observacoes}
                            </p>
                          )}

                          {/* Workflow Quick Actions */}
                          <div
                            className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-line pt-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-1">
                              {canEdit && os.status === 'ABERTA' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    transitionServiceOrderStatus(os.id_os, 'EM_ANDAMENTO')
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-warn/10 px-2 py-1 text-xs font-semibold text-warn hover:bg-warn/15"
                                >
                                  Iniciar <ArrowRight className="h-3 w-3" />
                                </button>
                              )}
                              {canEdit && os.status === 'EM_ANDAMENTO' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    transitionServiceOrderStatus(os.id_os, 'CONCLUIDA')
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-surface px-2 py-1 text-xs font-semibold text-ok hover:bg-ok/15"
                                >
                                  <CheckCircle2 className="h-3 w-3" /> Concluir
                                </button>
                              )}
                              {canEdit && os.status === 'CONCLUIDA' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLifecycleError(null);
                                      setReopenTarget(os);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-warn/10 px-2 py-1 text-xs font-semibold text-warn hover:bg-warn/15"
                                  >
                                    <RotateCcw className="h-3 w-3" /> Reabrir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLifecycleError(null);
                                      setFinalizeTarget(os);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-ok/15 px-2 py-1 text-xs font-semibold text-ok hover:bg-ok/25"
                                  >
                                    <Lock className="h-3 w-3" /> Finalizar
                                  </button>
                                </>
                              )}
                              {os.status === 'FINALIZADA' && (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-1 text-xs font-semibold text-ink-3">
                                  <Lock className="h-3 w-3" /> Travada
                                </span>
                              )}
                              {canEdit &&
                                (os.status === 'ABERTA' || os.status === 'EM_ANDAMENTO') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCancelReason('');
                                      setCancelTarget(os);
                                    }}
                                    className="rounded-lg p-1 text-ink-4 hover:bg-bad/10 hover:text-bad"
                                    title="Cancelar OS"
                                  >
                                    <Ban className="h-3.5 w-3.5" />
                                  </button>
                                )}
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setDetailOs(os)}
                                className="rounded-lg p-1 text-ink-4 hover:bg-surface hover:text-ok"
                                title="Ver detalhes"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              {canEdit && os.status !== 'FINALIZADA' && (
                                <button
                                  type="button"
                                  onClick={() => openEditOs(os)}
                                  className="rounded-lg p-1 text-ink-4 hover:bg-surface hover:text-ink"
                                  title="Editar OS"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canDelete && os.status !== 'FINALIZADA' && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteOsTarget(os)}
                                  className="rounded-lg p-1 text-ink-4 hover:bg-bad/10 hover:text-bad"
                                  title="Excluir OS"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="overflow-hidden eco-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface text-xs font-semibold uppercase tracking-wider text-ink-3">
                <tr>
                  <th className="px-5 py-3.5">OS</th>
                  <th className="px-5 py-3.5">Tipo &amp; Status</th>
                  <th className="px-5 py-3.5">Cliente</th>
                  <th className="px-5 py-3.5">Responsável</th>
                  <th className="px-5 py-3.5">Materiais</th>
                  <th className="px-5 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredOrders.map((os) => {
                  const mats = getOsMaterials(os.id_os);
                  const peso = mats.reduce((acc, m) => acc + m.peso_kg, 0);
                  const valor = mats.reduce((acc, m) => acc + m.peso_kg * m.valor_venda_kg, 0);
                  return (
                    <tr
                      key={os.id_os}
                      onClick={() => setDetailOs(os)}
                      className="cursor-pointer transition hover:bg-surface"
                    >
                      <td className="px-5 py-4">
                        <div className="font-mono font-bold text-ink">#{os.id_os}</div>
                        <div className="text-xs text-ink-4">{formatDateBR(os.data_abertura)}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-xs font-semibold text-ink">
                          {TIPO_OS_LABELS[os.tipo]}
                        </div>
                        <span
                          className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${
                            STATUS_BADGE[os.status]
                          }`}
                        >
                          {STATUS_OS_LABELS[os.status]}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-ink">
                        {getClientName(os.Cliente_Usuario_idUsuario)}
                      </td>
                      <td className="px-5 py-4 text-ink">
                        {getEmployeeName(os.Funcionario_idFuncionario)}
                      </td>
                      <td className="px-5 py-4 tabular-nums">
                        <div className="font-semibold text-ink">{formatWeight(peso)}</div>
                        {!hideOsValues && <div className="text-xs text-ok">{formatCurrency(valor)}</div>}
                      </td>
                      <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailOs(os)}
                            className="rounded-lg p-2 text-ink-3 hover:bg-surface hover:text-ok"
                            title="Ver detalhes"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canEdit && os.status === 'CONCLUIDA' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setLifecycleError(null);
                                  setReopenTarget(os);
                                }}
                                className="rounded-lg p-2 text-ink-3 hover:bg-warn/10 hover:text-warn"
                                title="Reabrir OS"
                              >
                                <RotateCcw className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setLifecycleError(null);
                                  setFinalizeTarget(os);
                                }}
                                className="rounded-lg p-2 text-ink-3 hover:bg-ok/15 hover:text-ok"
                                title="Finalizar OS"
                              >
                                <Lock className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          {os.status === 'FINALIZADA' && (
                            <span className="p-2 text-ink-4" title="Finalizada: sem alterações">
                              <Lock className="h-4 w-4" />
                            </span>
                          )}
                          {canEdit && os.status !== 'FINALIZADA' && (
                            <button
                              type="button"
                              onClick={() => openEditOs(os)}
                              className="rounded-lg p-2 text-ink-3 hover:bg-surface hover:text-ink"
                              title="Editar OS"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && os.status !== 'FINALIZADA' && (
                            <button
                              type="button"
                              onClick={() => setDeleteOsTarget(os)}
                              className="rounded-lg p-2 text-ink-3 hover:bg-bad/10 hover:text-bad"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MATERIALS INVENTORY VIEW */}
      {viewMode === 'materials' && (
        <div className="overflow-hidden eco-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface text-xs font-semibold uppercase tracking-wider text-ink-3">
                <tr>
                  <th className="px-5 py-3.5">Lote</th>
                  <th className="px-5 py-3.5">Material</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Peso Aproveitado</th>
                  <th className="px-5 py-3.5 text-right">Peso Perdido</th>
                  {!hideOsValues && <th className="px-5 py-3.5 text-right">Custo / Venda (kg)</th>}
                  {!hideOsValues && <th className="px-5 py-3.5 text-right">Valor Estimado</th>}
                  {(canEdit || canDelete) && <th className="px-5 py-3.5 text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {db.materiais.map((mat) => (
                  <tr key={mat.id_material} className="hover:bg-surface">
                    <td className="px-5 py-3.5 font-mono text-xs text-ink-3">
                      #{mat.id_material}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-ink">{mat.tipo}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          MAT_BADGE[mat.status]
                        }`}
                      >
                        {STATUS_MATERIAL_LABELS[mat.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums">
                      {formatWeight(mat.peso_kg)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-bad tabular-nums">
                      {formatWeight(mat.peso_perdido_kg)}
                    </td>
                    {!hideOsValues && (
                      <td className="px-5 py-3.5 text-right text-xs text-ink-2 tabular-nums">
                        {formatCurrency(mat.valor_custo_kg)} / {formatCurrency(mat.valor_venda_kg)}
                      </td>
                    )}
                    {!hideOsValues && (
                      <td className="px-5 py-3.5 text-right font-semibold text-ok tabular-nums">
                        {formatCurrency(mat.peso_kg * mat.valor_venda_kg)}
                      </td>
                    )}
                    {(canEdit || canDelete) && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openMaterialModal(mat)}
                              className="rounded-lg p-1.5 text-ink-3 hover:bg-surface"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteMatError(null);
                                setDeleteMatTarget(mat);
                              }}
                              className="rounded-lg p-1.5 text-ink-3 hover:bg-bad/10 hover:text-bad"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Read-Only OS Detail Modal */}
      <Modal
        open={Boolean(detailOs)}
        title={`Ordem de Serviço #${detailOs?.id_os ?? ''}`}
        subtitle={detailOs ? TIPO_OS_LABELS[detailOs.tipo] : undefined}
        onClose={() => setDetailOs(null)}
        maxWidthClass="max-w-2xl"
      >
        {detailOs && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
              <div>
                <div className="text-xs text-ink-3">Status</div>
                <span
                  className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    STATUS_BADGE[detailOs.status]
                  }`}
                >
                  {STATUS_OS_LABELS[detailOs.status]}
                </span>
              </div>
              <div>
                <div className="text-xs text-ink-3">Abertura / Conclusão</div>
                <div className="font-medium text-ink">
                  {formatDateBR(detailOs.data_abertura)} ·{' '}
                  {detailOs.data_conclusao ? formatDateBR(detailOs.data_conclusao) : 'Em aberto'}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-3">Cliente</div>
                <div className="font-semibold text-ink">
                  {getClientName(detailOs.Cliente_Usuario_idUsuario)}
                </div>
              </div>
              <div>
                <div className="text-xs text-ink-3">Funcionário Responsável</div>
                <div className="font-semibold text-ink">
                  {getEmployeeName(detailOs.Funcionario_idFuncionario)}
                </div>
              </div>
              {detailOs.tipo === 'LOCACAO_CACAMBA' && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-ink-3">Detalhes da Locação</div>
                  <div className="font-semibold text-info">
                    {detailOs.quantidade_cacambas} caçamba(s) · Prazo de{' '}
                    {detailOs.prazo_locacao_dias} dia(s)
                  </div>
                </div>
              )}
              {detailOs.observacoes && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-ink-3">Observações</div>
                  <p className="mt-0.5 text-ink">{detailOs.observacoes}</p>
                </div>
              )}
              {detailOs.motivo_cancelamento && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-bad">Motivo do Cancelamento</div>
                  <p className="mt-0.5 font-medium text-bad">
                    {detailOs.motivo_cancelamento}
                  </p>
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-3">
                Materiais Vinculados
              </h4>
              <div className="divide-y divide-line rounded-xl border border-line-2">
                {getOsMaterials(detailOs.id_os).map((mat) => (
                  <div
                    key={mat.id_material}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-ink">{mat.tipo}</span>
                      <span
                        className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          MAT_BADGE[mat.status]
                        }`}
                      >
                        {STATUS_MATERIAL_LABELS[mat.status]}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-ink-2">{formatWeight(mat.peso_kg)}</span>
                      {mat.peso_perdido_kg > 0 && (
                        <span className="text-bad">
                          Perda: {formatWeight(mat.peso_perdido_kg)}
                        </span>
                      )}
                      {!hideOsValues && (
                        <span className="font-bold text-ok">
                          {formatCurrency(mat.peso_kg * mat.valor_venda_kg)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* OS Create / Edit Modal */}
      <Modal
        open={osModalOpen}
        title={editingOs ? `Editar Ordem de Serviço #${editingOs.id_os}` : 'Nova Ordem de Serviço'}
        subtitle="Defina tipo operacional, cliente, funcionário responsável e materiais vinculados."
        onClose={() => setOsModalOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveOs} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink">Tipo de OS *</label>
              <select
                value={osTipo}
                onChange={(e) => handleTipoChange(e.target.value as TipoOs)}
                className="w-full rounded-lg border border-line-2 bg-surface px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {(Object.keys(TIPO_OS_LABELS) as TipoOs[]).map((t) => (
                  <option key={t} value={t}>
                    {TIPO_OS_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink">Status *</label>
              <select
                value={osStatus}
                onChange={(e) => setOsStatus(e.target.value as StatusOs)}
                className="w-full rounded-lg border border-line-2 bg-surface px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {(Object.keys(STATUS_OS_LABELS) as StatusOs[]).filter((s) => s !== 'FINALIZADA').map((s) => (
                  <option key={s} value={s}>
                    {STATUS_OS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink">
                Funcionário Responsável *
              </label>
              <select
                value={osFuncId}
                onChange={(e) => setOsFuncId(Number(e.target.value))}
                className="w-full rounded-lg border border-line-2 bg-surface px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {db.funcionarios.map((f) => (
                  <option key={f.idFuncionario} value={f.idFuncionario}>
                    {f.nomeCompleto} ({f.matricula})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink">
                Cliente {osTipo === 'LOCACAO_CACAMBA' ? '(Exclusivo PJ *)' : ''}
              </label>
              <select
                value={osClientUserId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="w-full rounded-lg border border-line-2 bg-surface px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {osTipo !== 'LOCACAO_CACAMBA' && <option value="">Sem cliente (interno)</option>}
                {availableClientsForTipo.map((c) => (
                  <option key={c.usuarioId} value={c.usuarioId}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {osClientUserId && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-ink">
                  Endereço de Coleta / Entrega
                </label>
                <select
                  value={osEnderecoId}
                  onChange={(e) => setOsEnderecoId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full rounded-lg border border-line-2 bg-surface px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="">Selecione um endereço do cliente...</option>
                  {clientAddresses.map((a) => (
                    <option key={a.idEndereco} value={a.idEndereco}>
                      {a.logradouro}, {a.numero} — {a.bairro}, {a.cidade}/{a.estado}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {osTipo === 'LOCACAO_CACAMBA' && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink">
                    Quantidade de Caçambas *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={qtdCacambas}
                    onChange={(e) => setQtdCacambas(Number(e.target.value))}
                    className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink">
                    Prazo de Locação (dias) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={prazoDias}
                    onChange={(e) => setPrazoDias(Number(e.target.value))}
                    className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-ink">Observações</label>
              <textarea
                rows={2}
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Detalhes da coleta, triagem ou entrega..."
                className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {osStatus === 'CANCELADA' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-bad">
                  Motivo do Cancelamento
                </label>
                <input
                  type="text"
                  value={motivoCancelamento}
                  onChange={(e) => setMotivoCancelamento(e.target.value)}
                  placeholder="Informe o motivo do cancelamento..."
                  className="w-full rounded-lg border border-bad/30 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-line pt-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Layers className="h-4 w-4 text-ok" />
                Materiais Recicláveis da OS *
              </span>
              <button
                type="button"
                onClick={() => setOsMateriais((prev) => [...prev, { ...emptyMat }])}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-ok hover:bg-surface"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar Item
              </button>
            </div>

            {osMateriais.map((mat, idx) => (
              <div
                key={idx}
                className="space-y-2.5 rounded-xl border border-line-2 bg-surface p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={mat.id_material ?? ''}
                    onChange={(e) => attachExistingMaterial(idx, e.target.value)}
                    className="rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-xs text-ink"
                  >
                    <option value="">+ Criar novo lote de material</option>
                    {db.materiais.map((existing) => (
                      <option key={existing.id_material} value={existing.id_material}>
                        Vincular Lote #{existing.id_material}: {existing.tipo} ({existing.peso_kg} kg -{' '}
                        {STATUS_MATERIAL_LABELS[existing.status]})
                      </option>
                    ))}
                  </select>

                  {osMateriais.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setOsMateriais((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-xs font-medium text-bad hover:underline"
                    >
                      Remover item
                    </button>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-6">
                  <div className="sm:col-span-2">
                    <label className="mb-0.5 block text-xs text-ink-3">Tipo</label>
                    <input
                      type="text"
                      value={mat.tipo}
                      onChange={(e) => updateMatLine(idx, { tipo: e.target.value })}
                      className="w-full rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-xs text-ink-3">Peso (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={mat.peso_kg}
                      onChange={(e) => updateMatLine(idx, { peso_kg: Number(e.target.value) })}
                      className="w-full rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-xs text-ink-3">Perda (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={mat.peso_perdido_kg}
                      onChange={(e) =>
                        updateMatLine(idx, { peso_perdido_kg: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  {!hideOsValues && (
                    <>
                  <div>
                    <label className="mb-0.5 block text-xs text-ink-3">Custo/kg (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={mat.valor_custo_kg}
                      onChange={(e) =>
                        updateMatLine(idx, { valor_custo_kg: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-xs text-ink-3">Venda/kg (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={mat.valor_venda_kg}
                      onChange={(e) =>
                        updateMatLine(idx, { valor_venda_kg: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-xs"
                    />
                  </div>
                    </>
                  )}
                  <div className="sm:col-span-6">
                    <label className="mb-0.5 block text-xs text-ink-3">
                      Estágio do Material (StatusMaterial)
                    </label>
                    <select
                      value={mat.status}
                      onChange={(e) =>
                        updateMatLine(idx, { status: e.target.value as StatusMaterial })
                      }
                      className="w-full rounded-lg border border-line-2 bg-surface px-2.5 py-1.5 text-xs"
                    >
                      {(Object.keys(STATUS_MATERIAL_LABELS) as StatusMaterial[]).map((st) => (
                        <option key={st} value={st}>
                          {STATUS_MATERIAL_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {osError && (
            <div className="rounded-xl border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">
              {osError}
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setOsModalOpen(false)}
              className="rounded-lg border border-line-2 px-4 py-2 text-sm font-medium text-ink hover:bg-surface"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <ClipboardList className="h-4 w-4" />
              {editingOs ? 'Salvar Alterações' : 'Registrar OS'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Cancel Justification Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        title={`Cancelar OS #${cancelTarget?.id_os ?? ''}`}
        onClose={() => setCancelTarget(null)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-ink-2">
            Informe a justificativa do cancelamento desta Ordem de Serviço:
          </p>
          <textarea
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Ex.: Cliente solicitou reagendamento / carga contaminada"
            className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="rounded-lg border border-line-2 px-4 py-2 text-sm font-medium text-ink"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={() => {
                if (cancelTarget) {
                  transitionServiceOrderStatus(cancelTarget.id_os, 'CANCELADA', cancelReason);
                  setCancelTarget(null);
                }
              }}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Confirmar Cancelamento
            </button>
          </div>
        </div>
      </Modal>

      {/* Standalone Material Modal */}
      <Modal
        open={matModalOpen}
        title={matForm.id_material ? `Atualizar Lote #${matForm.id_material}` : 'Novo Lote de Material'}
        onClose={() => setMatModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveMaterial} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">
              Tipo / Categoria *
            </label>
            <input
              type="text"
              required
              value={matForm.tipo}
              onChange={(e) => setMatForm((p) => ({ ...p, tipo: e.target.value }))}
              className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink">Peso (kg) *</label>
              <input
                type="number"
                step="0.1"
                required
                value={matForm.peso_kg}
                onChange={(e) => setMatForm((p) => ({ ...p, peso_kg: Number(e.target.value) }))}
                className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink">
                Peso Perdido (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={matForm.peso_perdido_kg}
                onChange={(e) =>
                  setMatForm((p) => ({ ...p, peso_perdido_kg: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm"
              />
            </div>
            {!hideOsValues && (
              <>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink">
                Custo/kg (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={matForm.valor_custo_kg}
                onChange={(e) =>
                  setMatForm((p) => ({ ...p, valor_custo_kg: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink">
                Venda/kg (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={matForm.valor_venda_kg}
                onChange={(e) =>
                  setMatForm((p) => ({ ...p, valor_venda_kg: Number(e.target.value) }))
                }
                className="w-full rounded-lg border border-line-2 px-3 py-2 text-sm"
              />
            </div>
              </>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink">Status</label>
            <select
              value={matForm.status}
              onChange={(e) =>
                setMatForm((p) => ({ ...p, status: e.target.value as StatusMaterial }))
              }
              className="w-full rounded-lg border border-line-2 bg-surface px-3 py-2 text-sm"
            >
              {(Object.keys(STATUS_MATERIAL_LABELS) as StatusMaterial[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_MATERIAL_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
          {matError && (
            <div className="rounded-xl border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">
              {matError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMatModalOpen(false)}
              className="rounded-lg border border-line-2 px-4 py-2 text-sm font-medium text-ink"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Salvar Material
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(reopenTarget)}
        title={`Reabrir OS #${reopenTarget?.id_os ?? ''}`}
        message="A ordem volta para Em Andamento (o horário de término é apagado) para que você corrija inconsistências. Depois, conclua e finalize novamente."
        confirmLabel="Reabrir OS"
        error={lifecycleError}
        onCancel={() => setReopenTarget(null)}
        onConfirm={() => {
          if (!reopenTarget) return;
          try {
            reopenServiceOrder(reopenTarget.id_os);
            setReopenTarget(null);
          } catch (err) {
            setLifecycleError(err instanceof Error ? err.message : 'Não foi possível reabrir a OS.');
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(finalizeTarget)}
        title={`Finalizar OS #${finalizeTarget?.id_os ?? ''}`}
        message="Ao finalizar, a ordem é movida para Finalizadas e não poderá mais ser editada, reaberta nem excluída. Esta ação não pode ser desfeita."
        confirmLabel="Finalizar OS"
        error={lifecycleError}
        onCancel={() => setFinalizeTarget(null)}
        onConfirm={() => {
          if (!finalizeTarget) return;
          try {
            finalizeServiceOrder(finalizeTarget.id_os);
            setFinalizeTarget(null);
          } catch (err) {
            setLifecycleError(err instanceof Error ? err.message : 'Não foi possível finalizar a OS.');
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteOsTarget)}
        title="Excluir Ordem de Serviço"
        message={`Deseja excluir permanentemente a OS #${deleteOsTarget?.id_os ?? ''}?`}
        onCancel={() => setDeleteOsTarget(null)}
        onConfirm={() => {
          if (deleteOsTarget) {
            deleteServiceOrder(deleteOsTarget.id_os);
            setDeleteOsTarget(null);
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteMatTarget)}
        title="Excluir Lote de Material"
        message={`Deseja excluir o lote #${deleteMatTarget?.id_material ?? ''} (${deleteMatTarget?.tipo ?? ''})?`}
        error={deleteMatError}
        onCancel={() => setDeleteMatTarget(null)}
        onConfirm={() => {
          if (!deleteMatTarget) return;
          try {
            deleteMaterial(deleteMatTarget.id_material);
            setDeleteMatTarget(null);
          } catch (err) {
            setDeleteMatError(err instanceof Error ? err.message : 'Erro ao excluir material.');
          }
        }}
      />
    </div>
  );
};
