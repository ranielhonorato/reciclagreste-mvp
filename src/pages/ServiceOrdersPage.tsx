import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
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
  ABERTA: 'bg-sky-400/10 text-sky-800 border-sky-400/30',
  EM_ANDAMENTO: 'bg-amber-300/10 text-amber-200 border-amber-300/30',
  CONCLUIDA: 'bg-white/5 text-emerald-200 border-white/15',
  CANCELADA: 'bg-rose-400/10 text-rose-200 border-rose-400/30',
};

const MAT_BADGE: Record<StatusMaterial, string> = {
  BRUTO_RECEBIDO: 'bg-white/10 text-emerald-50',
  TRIADO: 'bg-sky-400/10 text-sky-300',
  TRATADO: 'bg-teal-400/10 text-teal-300',
  VENDIDO: 'bg-white/5 text-emerald-300',
  PERDIDO: 'bg-rose-400/10 text-rose-300',
};

const KANBAN_COLUMNS: { status: StatusOs; title: string; accent: string }[] = [
  { status: 'ABERTA', title: 'Solicitação Aberta', accent: 'border-t-sky-500' },
  { status: 'EM_ANDAMENTO', title: 'Em Execução / Coleta', accent: 'border-t-amber-500' },
  { status: 'CONCLUIDA', title: 'Concluída', accent: 'border-t-emerald-600' },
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
  } = useDatabase();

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
  const [osMateriais, setOsMateriais] = useState<MaterialItemInput[]>([{ ...EMPTY_MAT }]);
  const [osError, setOsError] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<OrdemServico | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const [deleteOsTarget, setDeleteOsTarget] = useState<OrdemServico | null>(null);
  const [deleteMatTarget, setDeleteMatTarget] = useState<Material | null>(null);
  const [deleteMatError, setDeleteMatError] = useState<string | null>(null);

  const [matModalOpen, setMatModalOpen] = useState(false);
  const [matForm, setMatForm] = useState<MaterialItemInput>({ ...EMPTY_MAT });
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
    setOsMateriais([{ ...EMPTY_MAT }]);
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
        : [{ ...EMPTY_MAT }]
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
      setOsMateriais((prev) => prev.map((item, i) => (i === idx ? { ...EMPTY_MAT } : item)));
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
      setMatForm({ ...EMPTY_MAT });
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
          <h1 className="text-2xl font-bold text-white">
            Ordens de Serviço &amp; Solicitações de Retirada
          </h1>
          <p className="text-sm text-emerald-100/85">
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
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-black/25 p-1">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'kanban'
                ? 'bg-white/5 text-white shadow-2xs'
                : 'text-emerald-100/85 hover:text-emerald-50'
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
                ? 'bg-white/5 text-white shadow-2xs'
                : 'text-emerald-100/85 hover:text-emerald-50'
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
                ? 'bg-white/5 text-white shadow-2xs'
                : 'text-emerald-100/85 hover:text-emerald-50'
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
                className="w-full rounded-xl border border-white/15 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <select
              value={tipoFilter}
              onChange={(e) => setTipoFilter(e.target.value as TipoOs | 'ALL')}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-emerald-50 focus:border-emerald-500 focus:outline-none"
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
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-emerald-50 focus:border-emerald-500 focus:outline-none"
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
        <div className="grid gap-4 lg:grid-cols-4">
          {KANBAN_COLUMNS.map((col) => {
            const colOrders = filteredOrders.filter((o) => o.status === col.status);
            return (
              <div
                key={col.status}
                className={`flex flex-col rounded-2xl border border-white/10 border-t-4 bg-white/5 p-3 shadow-sm shadow-emerald-950/5 ${col.accent}`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-50">
                    {col.title}
                  </span>
                  <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs font-bold text-emerald-50 ring-1 ring-emerald-900/10">
                    {colOrders.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colOrders.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/15 bg-white/5 p-4 text-center text-xs text-emerald-200/60">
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
                          className="cursor-pointer rounded-xl border border-white/10 bg-white/5 p-3.5 shadow-2xs transition hover:border-emerald-400/60 hover:shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-white">
                              OS #{os.id_os}
                            </span>
                            <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                              {TIPO_OS_LABELS[os.tipo]}
                            </span>
                          </div>

                          <div className="mt-2 text-sm font-semibold text-white">
                            {getClientName(os.Cliente_Usuario_idUsuario)}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-xs text-emerald-200/80">
                            <Truck className="h-3 w-3 text-emerald-600/70" />
                            <span>{getEmployeeName(os.Funcionario_idFuncionario)}</span>
                          </div>

                          {os.tipo === 'LOCACAO_CACAMBA' && (
                            <div className="mt-2 rounded-lg bg-teal-400/10 px-2.5 py-1 text-xs font-medium text-teal-300">
                              {os.quantidade_cacambas} caçamba(s) · {os.prazo_locacao_dias} dias
                            </div>
                          )}

                          <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-xs text-emerald-100/85 tabular-nums">
                            <span>{formatWeight(pesoTotal)}</span>
                            <span className="font-semibold text-emerald-300">
                              {formatCurrency(valorEst)}
                            </span>
                          </div>

                          {os.observacoes && (
                            <p className="mt-1.5 line-clamp-2 text-xs text-emerald-200/80">
                              {os.observacoes}
                            </p>
                          )}

                          {/* Workflow Quick Actions */}
                          <div
                            className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 pt-2.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-1">
                              {canEdit && os.status === 'ABERTA' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    transitionServiceOrderStatus(os.id_os, 'EM_ANDAMENTO')
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-amber-300/10 px-2 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-300/15"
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
                                  className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-400/15"
                                >
                                  <CheckCircle2 className="h-3 w-3" /> Concluir
                                </button>
                              )}
                              {canEdit &&
                                (os.status === 'ABERTA' || os.status === 'EM_ANDAMENTO') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCancelReason('');
                                      setCancelTarget(os);
                                    }}
                                    className="rounded-lg p-1 text-emerald-200/60 hover:bg-rose-400/10 hover:text-rose-300"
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
                                className="rounded-lg p-1 text-emerald-200/60 hover:bg-white/5 hover:text-emerald-300"
                                title="Ver detalhes"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => openEditOs(os)}
                                  className="rounded-lg p-1 text-emerald-200/60 hover:bg-white/5 hover:text-emerald-50"
                                  title="Editar OS"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteOsTarget(os)}
                                  className="rounded-lg p-1 text-emerald-200/60 hover:bg-rose-400/10 hover:text-rose-300"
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
              <thead className="border-b border-white/10 bg-white/5 text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
                <tr>
                  <th className="px-5 py-3.5">OS</th>
                  <th className="px-5 py-3.5">Tipo &amp; Status</th>
                  <th className="px-5 py-3.5">Cliente</th>
                  <th className="px-5 py-3.5">Responsável</th>
                  <th className="px-5 py-3.5">Materiais</th>
                  <th className="px-5 py-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredOrders.map((os) => {
                  const mats = getOsMaterials(os.id_os);
                  const peso = mats.reduce((acc, m) => acc + m.peso_kg, 0);
                  const valor = mats.reduce((acc, m) => acc + m.peso_kg * m.valor_venda_kg, 0);
                  return (
                    <tr
                      key={os.id_os}
                      onClick={() => setDetailOs(os)}
                      className="cursor-pointer transition hover:bg-white/5"
                    >
                      <td className="px-5 py-4">
                        <div className="font-mono font-bold text-white">#{os.id_os}</div>
                        <div className="text-xs text-emerald-200/60">{formatDateBR(os.data_abertura)}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="text-xs font-semibold text-emerald-50">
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
                      <td className="px-5 py-4 text-emerald-50">
                        {getClientName(os.Cliente_Usuario_idUsuario)}
                      </td>
                      <td className="px-5 py-4 text-emerald-50">
                        {getEmployeeName(os.Funcionario_idFuncionario)}
                      </td>
                      <td className="px-5 py-4 tabular-nums">
                        <div className="font-semibold text-emerald-50">{formatWeight(peso)}</div>
                        <div className="text-xs text-emerald-300">{formatCurrency(valor)}</div>
                      </td>
                      <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailOs(os)}
                            className="rounded-lg p-2 text-emerald-200/80 hover:bg-white/5 hover:text-emerald-300"
                            title="Ver detalhes"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditOs(os)}
                              className="rounded-lg p-2 text-emerald-200/80 hover:bg-white/5 hover:text-white"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteOsTarget(os)}
                              className="rounded-lg p-2 text-emerald-200/80 hover:bg-rose-400/10 hover:text-rose-300"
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
              <thead className="border-b border-white/10 bg-white/5 text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
                <tr>
                  <th className="px-5 py-3.5">Lote</th>
                  <th className="px-5 py-3.5">Material</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Peso Aproveitado</th>
                  <th className="px-5 py-3.5 text-right">Peso Perdido</th>
                  <th className="px-5 py-3.5 text-right">Custo / Venda (kg)</th>
                  <th className="px-5 py-3.5 text-right">Valor Estimado</th>
                  {(canEdit || canDelete) && <th className="px-5 py-3.5 text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {db.materiais.map((mat) => (
                  <tr key={mat.id_material} className="hover:bg-white/5">
                    <td className="px-5 py-3.5 font-mono text-xs text-emerald-200/80">
                      #{mat.id_material}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-white">{mat.tipo}</td>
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
                    <td className="px-5 py-3.5 text-right text-rose-300 tabular-nums">
                      {formatWeight(mat.peso_perdido_kg)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-emerald-100/85 tabular-nums">
                      {formatCurrency(mat.valor_custo_kg)} / {formatCurrency(mat.valor_venda_kg)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-emerald-300 tabular-nums">
                      {formatCurrency(mat.peso_kg * mat.valor_venda_kg)}
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openMaterialModal(mat)}
                              className="rounded-lg p-1.5 text-emerald-200/80 hover:bg-white/5"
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
                              className="rounded-lg p-1.5 text-emerald-200/80 hover:bg-rose-400/10 hover:text-rose-300"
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
            <div className="grid gap-3 rounded-xl border border-white/10 bg-white/5 p-4 sm:grid-cols-2">
              <div>
                <div className="text-xs text-emerald-200/80">Status</div>
                <span
                  className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    STATUS_BADGE[detailOs.status]
                  }`}
                >
                  {STATUS_OS_LABELS[detailOs.status]}
                </span>
              </div>
              <div>
                <div className="text-xs text-emerald-200/80">Abertura / Conclusão</div>
                <div className="font-medium text-white">
                  {formatDateBR(detailOs.data_abertura)} ·{' '}
                  {detailOs.data_conclusao ? formatDateBR(detailOs.data_conclusao) : 'Em aberto'}
                </div>
              </div>
              <div>
                <div className="text-xs text-emerald-200/80">Cliente</div>
                <div className="font-semibold text-white">
                  {getClientName(detailOs.Cliente_Usuario_idUsuario)}
                </div>
              </div>
              <div>
                <div className="text-xs text-emerald-200/80">Funcionário Responsável</div>
                <div className="font-semibold text-white">
                  {getEmployeeName(detailOs.Funcionario_idFuncionario)}
                </div>
              </div>
              {detailOs.tipo === 'LOCACAO_CACAMBA' && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-emerald-200/80">Detalhes da Locação</div>
                  <div className="font-semibold text-teal-300">
                    {detailOs.quantidade_cacambas} caçamba(s) · Prazo de{' '}
                    {detailOs.prazo_locacao_dias} dia(s)
                  </div>
                </div>
              )}
              {detailOs.observacoes && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-emerald-200/80">Observações</div>
                  <p className="mt-0.5 text-emerald-50">{detailOs.observacoes}</p>
                </div>
              )}
              {detailOs.motivo_cancelamento && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-rose-300">Motivo do Cancelamento</div>
                  <p className="mt-0.5 font-medium text-rose-300">
                    {detailOs.motivo_cancelamento}
                  </p>
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-200/80">
                Materiais Vinculados
              </h4>
              <div className="divide-y divide-white/10 rounded-xl border border-white/15">
                {getOsMaterials(detailOs.id_os).map((mat) => (
                  <div
                    key={mat.id_material}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-white">{mat.tipo}</span>
                      <span
                        className={`ml-2 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          MAT_BADGE[mat.status]
                        }`}
                      >
                        {STATUS_MATERIAL_LABELS[mat.status]}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-emerald-100/85">{formatWeight(mat.peso_kg)}</span>
                      {mat.peso_perdido_kg > 0 && (
                        <span className="text-rose-300">
                          Perda: {formatWeight(mat.peso_perdido_kg)}
                        </span>
                      )}
                      <span className="font-bold text-emerald-300">
                        {formatCurrency(mat.peso_kg * mat.valor_venda_kg)}
                      </span>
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
              <label className="mb-1 block text-xs font-medium text-emerald-50">Tipo de OS *</label>
              <select
                value={osTipo}
                onChange={(e) => handleTipoChange(e.target.value as TipoOs)}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {(Object.keys(TIPO_OS_LABELS) as TipoOs[]).map((t) => (
                  <option key={t} value={t}>
                    {TIPO_OS_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">Status *</label>
              <select
                value={osStatus}
                onChange={(e) => setOsStatus(e.target.value as StatusOs)}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {(Object.keys(STATUS_OS_LABELS) as StatusOs[]).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_OS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">
                Funcionário Responsável *
              </label>
              <select
                value={osFuncId}
                onChange={(e) => setOsFuncId(Number(e.target.value))}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {db.funcionarios.map((f) => (
                  <option key={f.idFuncionario} value={f.idFuncionario}>
                    {f.nomeCompleto} ({f.matricula})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">
                Cliente {osTipo === 'LOCACAO_CACAMBA' ? '(Exclusivo PJ *)' : ''}
              </label>
              <select
                value={osClientUserId}
                onChange={(e) => handleClientChange(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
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
                <label className="mb-1 block text-xs font-medium text-emerald-50">
                  Endereço de Coleta / Entrega
                </label>
                <select
                  value={osEnderecoId}
                  onChange={(e) => setOsEnderecoId(e.target.value ? Number(e.target.value) : '')}
                  className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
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
                  <label className="mb-1 block text-xs font-medium text-emerald-50">
                    Quantidade de Caçambas *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={qtdCacambas}
                    onChange={(e) => setQtdCacambas(Number(e.target.value))}
                    className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-emerald-50">
                    Prazo de Locação (dias) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={prazoDias}
                    onChange={(e) => setPrazoDias(Number(e.target.value))}
                    className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-emerald-50">Observações</label>
              <textarea
                rows={2}
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Detalhes da coleta, triagem ou entrega..."
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {osStatus === 'CANCELADA' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-rose-300">
                  Motivo do Cancelamento
                </label>
                <input
                  type="text"
                  value={motivoCancelamento}
                  onChange={(e) => setMotivoCancelamento(e.target.value)}
                  placeholder="Informe o motivo do cancelamento..."
                  className="w-full rounded-lg border border-rose-400/30 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-50">
                <Layers className="h-4 w-4 text-emerald-300" />
                Materiais Recicláveis da OS *
              </span>
              <button
                type="button"
                onClick={() => setOsMateriais((prev) => [...prev, { ...EMPTY_MAT }])}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-white/5"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar Item
              </button>
            </div>

            {osMateriais.map((mat, idx) => (
              <div
                key={idx}
                className="space-y-2.5 rounded-xl border border-white/15 bg-white/5 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={mat.id_material ?? ''}
                    onChange={(e) => attachExistingMaterial(idx, e.target.value)}
                    className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs text-emerald-50"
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
                      className="text-xs font-medium text-rose-300 hover:underline"
                    >
                      Remover item
                    </button>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-6">
                  <div className="sm:col-span-2">
                    <label className="mb-0.5 block text-xs text-emerald-200/80">Tipo</label>
                    <input
                      type="text"
                      value={mat.tipo}
                      onChange={(e) => updateMatLine(idx, { tipo: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-xs text-emerald-200/80">Peso (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={mat.peso_kg}
                      onChange={(e) => updateMatLine(idx, { peso_kg: Number(e.target.value) })}
                      className="w-full rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-xs text-emerald-200/80">Perda (kg)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={mat.peso_perdido_kg}
                      onChange={(e) =>
                        updateMatLine(idx, { peso_perdido_kg: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-xs text-emerald-200/80">Custo/kg (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={mat.valor_custo_kg}
                      onChange={(e) =>
                        updateMatLine(idx, { valor_custo_kg: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-xs text-emerald-200/80">Venda/kg (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={mat.valor_venda_kg}
                      onChange={(e) =>
                        updateMatLine(idx, { valor_venda_kg: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label className="mb-0.5 block text-xs text-emerald-200/80">
                      Estágio do Material (StatusMaterial)
                    </label>
                    <select
                      value={mat.status}
                      onChange={(e) =>
                        updateMatLine(idx, { status: e.target.value as StatusMaterial })
                      }
                      className="w-full rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs"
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
            <div className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-300">
              {osError}
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => setOsModalOpen(false)}
              className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-emerald-50 hover:bg-white/5"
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
          <p className="text-sm text-emerald-100/85">
            Informe a justificativa do cancelamento desta Ordem de Serviço:
          </p>
          <textarea
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Ex.: Cliente solicitou reagendamento / carga contaminada"
            className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-rose-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-emerald-50"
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
            <label className="mb-1 block text-xs font-medium text-emerald-50">
              Tipo / Categoria *
            </label>
            <input
              type="text"
              required
              value={matForm.tipo}
              onChange={(e) => setMatForm((p) => ({ ...p, tipo: e.target.value }))}
              className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">Peso (kg) *</label>
              <input
                type="number"
                step="0.1"
                required
                value={matForm.peso_kg}
                onChange={(e) => setMatForm((p) => ({ ...p, peso_kg: Number(e.target.value) }))}
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">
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
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">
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
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">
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
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-emerald-50">Status</label>
            <select
              value={matForm.status}
              onChange={(e) =>
                setMatForm((p) => ({ ...p, status: e.target.value as StatusMaterial }))
              }
              className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm"
            >
              {(Object.keys(STATUS_MATERIAL_LABELS) as StatusMaterial[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_MATERIAL_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
          {matError && (
            <div className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm text-rose-300">
              {matError}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMatModalOpen(false)}
              className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-emerald-50"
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
