import React, { useMemo, useState } from 'react';
import {
  ClipboardList,
  Edit3,
  Eye,
  Link2,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useDatabase } from '../store/databaseStore';
import { EmployeePayload, EnderecoInput, TelefoneInput } from '../store/databaseOperations';
import { Funcionario } from '../types/database';
import { Modal } from '../components/Common/Modal';
import { ConfirmDialog } from '../components/Common/ConfirmDialog';
import { ContactFieldsEditor, EMPTY_ADDRESS } from '../components/Common/ContactFieldsEditor';
import { ReadOnlyBanner } from '../components/Common/ReadOnlyBanner';
import {
  formatCPF,
  formatDateBR,
  formatPhone,
  STATUS_OS_LABELS,
  TIPO_OS_LABELS,
} from '../utils/formatters';

export const EmployeesPage: React.FC = () => {
  const {
    db,
    canAction,
    createEmployee,
    updateEmployee,
    deleteEmployee,
    assignOsToEmployee,
  } = useDatabase();

  const [search, setSearch] = useState('');
  const [cargoFilter, setCargoFilter] = useState<string>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<number | null>(null);
  const [nomeCompleto, setNomeCompleto] = useState('');
  const [cpf, setCpf] = useState('');
  const [matricula, setMatricula] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('123');
  const [cargoId, setCargoId] = useState<number>(db.cargos[0]?.idCargo ?? 1);
  const [enderecos, setEnderecos] = useState<EnderecoInput[]>([{ ...EMPTY_ADDRESS }]);
  const [telefones, setTelefones] = useState<TelefoneInput[]>([{ numeroTelefone: '' }]);
  const [formError, setFormError] = useState<string | null>(null);

  // OS Linkage / Detail Modal (also supports read-only inspection)
  const [linkEmp, setLinkEmp] = useState<Funcionario | null>(null);
  const [osToAssignId, setOsToAssignId] = useState<number | ''>('');
  const [linkMessage, setLinkMessage] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Funcionario | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canCreate = canAction('FUNCIONARIOS', 'podeCriar');
  const canEdit = canAction('FUNCIONARIOS', 'podeEditar');
  const canDelete = canAction('FUNCIONARIOS', 'podeExcluir');

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.funcionarios.filter((f) => {
      if (cargoFilter !== 'ALL' && f.Cargo_idCargo !== Number(cargoFilter)) return false;
      if (!q) return true;
      const user = db.usuarios.find((u) => u.idUsuario === f.Usuario_idUsuario);
      return (
        f.nomeCompleto.toLowerCase().includes(q) ||
        f.cpf.includes(q.replace(/\D/g, '') || q) ||
        f.matricula.toLowerCase().includes(q) ||
        (user?.email.toLowerCase().includes(q) ?? false) ||
        String(f.idFuncionario) === q
      );
    });
  }, [cargoFilter, db.funcionarios, db.usuarios, search]);

  const openCreateModal = () => {
    const nextNum = db.funcionarios.length + 1;
    setEditingEmpId(null);
    setNomeCompleto('');
    setCpf('');
    setMatricula(`MAT${String(nextNum).padStart(4, '0')}`);
    setEmail('');
    setSenha('123');
    setCargoId(db.cargos[0]?.idCargo ?? 1);
    setEnderecos([{ ...EMPTY_ADDRESS }]);
    setTelefones([{ numeroTelefone: '' }]);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (emp: Funcionario) => {
    const user = db.usuarios.find((u) => u.idUsuario === emp.Usuario_idUsuario);
    const empEnderecos = db.enderecos
      .filter((e) => e.Usuario_idUsuario === emp.Usuario_idUsuario)
      .map((e) => ({ ...e }));
    const empTelefones = db.telefones
      .filter((t) => t.Usuario_idUsuario === emp.Usuario_idUsuario)
      .map((t) => ({ ...t }));

    setEditingEmpId(emp.idFuncionario);
    setNomeCompleto(emp.nomeCompleto);
    setCpf(emp.cpf);
    setMatricula(emp.matricula);
    setEmail(user?.email ?? '');
    setSenha('');
    setCargoId(emp.Cargo_idCargo);
    setEnderecos(empEnderecos.length > 0 ? empEnderecos : [{ ...EMPTY_ADDRESS }]);
    setTelefones(empTelefones.length > 0 ? empTelefones : [{ numeroTelefone: '' }]);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const payload: EmployeePayload = {
      nomeCompleto,
      cpf,
      matricula,
      email,
      senha,
      Cargo_idCargo: Number(cargoId),
      enderecos,
      telefones,
    };

    try {
      if (editingEmpId !== null) {
        updateEmployee(editingEmpId, payload);
      } else {
        createEmployee(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar funcionário.');
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      deleteEmployee(deleteTarget.idFuncionario);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Erro ao excluir funcionário.');
    }
  };

  const openOsLinkage = (emp: Funcionario) => {
    setLinkEmp(emp);
    setOsToAssignId('');
    setLinkMessage(null);
  };

  const handleAssignOs = () => {
    if (!linkEmp || !osToAssignId) return;
    assignOsToEmployee(Number(osToAssignId), linkEmp.idFuncionario);
    setOsToAssignId('');
    setLinkMessage(`OS #${osToAssignId} vinculada a ${linkEmp.nomeCompleto} com sucesso.`);
  };

  const handleReassignOs = (osId: number, newEmployeeId: number) => {
    assignOsToEmployee(osId, newEmployeeId);
    const targetName =
      db.funcionarios.find((f) => f.idFuncionario === newEmployeeId)?.nomeCompleto ?? 'funcionário';
    setLinkMessage(`OS #${osId} reatribuída para ${targetName}.`);
  };

  const getClientName = (usuarioId: number | null): string => {
    if (!usuarioId) return 'Uso Interno / Sem Cliente';
    const pf = db.pessoasFisicas.find((p) => p.Usuario_idUsuario === usuarioId);
    if (pf) return pf.nome;
    const pj = db.pessoasJuridicas.find((p) => p.Usuario_idUsuario === usuarioId);
    if (pj) return pj.nome;
    return 'Cliente';
  };

  return (
    <div className="space-y-6">
      <ReadOnlyBanner screen="FUNCIONARIOS" />

      <div className="nature-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Controle de Funcionários</h1>
          <p className="text-sm text-emerald-100/85">
            Gestão da equipe, atribuição de cargos, contatos e vinculação direta a Ordens de Serviço.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:from-emerald-700 hover:to-teal-700"
          >
            <Plus className="h-4 w-4" />
            Novo Funcionário
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 eco-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-emerald-600/60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, matrícula, CPF ou e-mail..."
            className="w-full rounded-xl border border-white/15 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <select
          value={cargoFilter}
          onChange={(e) => setCargoFilter(e.target.value)}
          className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-emerald-50 focus:border-emerald-500 focus:outline-none"
        >
          <option value="ALL">Todos os Cargos ({db.funcionarios.length})</option>
          {db.cargos.map((c) => (
            <option key={c.idCargo} value={c.idCargo}>
              {c.nomeCargo}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden eco-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-white/5 text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
              <tr>
                <th className="px-5 py-3.5">Funcionário</th>
                <th className="px-5 py-3.5">Cargo / Matrícula</th>
                <th className="px-5 py-3.5">Contatos</th>
                <th className="px-5 py-3.5">Ordens de Serviço</th>
                <th className="px-5 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-emerald-200/80">
                    Nenhum funcionário encontrado.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const user = db.usuarios.find((u) => u.idUsuario === emp.Usuario_idUsuario);
                  const cargo = db.cargos.find((c) => c.idCargo === emp.Cargo_idCargo);
                  const empPhones = db.telefones.filter(
                    (t) => t.Usuario_idUsuario === emp.Usuario_idUsuario
                  );
                  const empAddresses = db.enderecos.filter(
                    (e) => e.Usuario_idUsuario === emp.Usuario_idUsuario
                  );
                  const linkedOs = db.ordensServico.filter(
                    (os) => os.Funcionario_idFuncionario === emp.idFuncionario
                  );
                  const activeOsCount = linkedOs.filter(
                    (o) => o.status === 'ABERTA' || o.status === 'EM_ANDAMENTO'
                  ).length;

                  return (
                    <tr
                      key={emp.idFuncionario}
                      onClick={() => openOsLinkage(emp)}
                      className="cursor-pointer transition hover:bg-white/5"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5 text-emerald-300">
                            <UserCheck className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="font-semibold text-white">{emp.nomeCompleto}</div>
                            <div className="text-xs text-emerald-200/80">{user?.email}</div>
                            <div className="font-mono text-xs text-emerald-200/60">
                              CPF: {formatCPF(emp.cpf)}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span className="inline-flex rounded-full bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                          {cargo?.nomeCargo ?? '—'}
                        </span>
                        <div className="mt-1 font-mono text-xs text-emerald-200/80">
                          Matrícula: {emp.matricula}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-xs text-emerald-100/85">
                        <div className="space-y-1">
                          {empPhones.map((t) => (
                            <div key={t.idTelefone} className="flex items-center gap-1.5">
                              <Phone className="h-3 w-3 text-emerald-600/70" />
                              {formatPhone(t.numeroTelefone)}
                            </div>
                          ))}
                          {empAddresses[0] && (
                            <div className="flex items-center gap-1.5 text-emerald-200/80">
                              <MapPin className="h-3 w-3 text-emerald-600/70" />
                              {empAddresses[0].bairro}, {empAddresses[0].cidade}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openOsLinkage(emp)}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-emerald-50 transition hover:border-emerald-400 hover:bg-emerald-400/15"
                        >
                          <Link2 className="h-3.5 w-3.5 text-emerald-300" />
                          <span>
                            {linkedOs.length} OS ({activeOsCount} ativas)
                          </span>
                        </button>
                      </td>

                      <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openOsLinkage(emp)}
                            className="rounded-lg p-2 text-emerald-200/80 hover:bg-white/5 hover:text-emerald-300"
                            title="Ver ficha e Ordens de Serviço"
                          >
                            {canEdit ? <ClipboardList className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(emp)}
                              className="rounded-lg p-2 text-emerald-200/80 hover:bg-white/5 hover:text-white"
                              title="Editar funcionário"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(emp);
                              }}
                              className="rounded-lg p-2 text-emerald-200/80 hover:bg-rose-400/10 hover:text-rose-300"
                              title="Remover funcionário"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        title={editingEmpId !== null ? 'Atualizar Funcionário' : 'Cadastrar Funcionário'}
        subtitle="Vincule um cargo organizacional, login de acesso, endereços e telefones."
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-emerald-50">
                Nome Completo *
              </label>
              <input
                type="text"
                required
                value={nomeCompleto}
                onChange={(e) => setNomeCompleto(e.target.value)}
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">
                CPF (11 dígitos) *
              </label>
              <input
                type="text"
                required
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">Matrícula *</label>
              <input
                type="text"
                required
                value={matricula}
                onChange={(e) => setMatricula(e.target.value)}
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm uppercase focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">Cargo *</label>
              <select
                value={cargoId}
                onChange={(e) => setCargoId(Number(e.target.value))}
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              >
                {db.cargos.map((c) => (
                  <option key={c.idCargo} value={c.idCargo}>
                    {c.nomeCargo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">
                E-mail de Acesso *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-emerald-50">
                {editingEmpId !== null
                  ? 'Nova Senha (deixe em branco para manter a atual)'
                  : 'Senha Inicial *'}
              </label>
              <input
                type="password"
                required={editingEmpId === null}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <ContactFieldsEditor
            enderecos={enderecos}
            telefones={telefones}
            onChangeEnderecos={setEnderecos}
            onChangeTelefones={setTelefones}
          />

          {formError && (
            <div className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-300">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-emerald-50 hover:bg-white/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {editingEmpId !== null ? 'Salvar Alterações' : 'Cadastrar Funcionário'}
            </button>
          </div>
        </form>
      </Modal>

      {/* OS Linkage / Detail Modal */}
      <Modal
        open={Boolean(linkEmp)}
        title={`Ficha & Ordens de Serviço — ${linkEmp?.nomeCompleto ?? ''}`}
        subtitle={
          canEdit
            ? 'Vincule uma OS existente ou transfira responsabilidades entre funcionários.'
            : 'Visualização detalhada do funcionário e suas Ordens de Serviço.'
        }
        onClose={() => setLinkEmp(null)}
        maxWidthClass="max-w-3xl"
      >
        {linkEmp && (
          <div className="space-y-5">
            {canEdit && (
              <div className="flex flex-col gap-2 rounded-xl border border-white/15 bg-white/5 p-4 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-semibold text-emerald-50">
                    Vincular OS existente a {linkEmp.nomeCompleto}
                  </label>
                  <select
                    value={osToAssignId}
                    onChange={(e) =>
                      setOsToAssignId(e.target.value ? Number(e.target.value) : '')
                    }
                    className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="">Selecione uma Ordem de Serviço...</option>
                    {db.ordensServico
                      .filter((os) => os.Funcionario_idFuncionario !== linkEmp.idFuncionario)
                      .map((os) => (
                        <option key={os.id_os} value={os.id_os}>
                          OS #{os.id_os} — {TIPO_OS_LABELS[os.tipo]} ({STATUS_OS_LABELS[os.status]}) ·{' '}
                          {getClientName(os.Cliente_Usuario_idUsuario)}
                        </option>
                      ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={!osToAssignId}
                  onClick={handleAssignOs}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Vincular OS
                </button>
              </div>
            )}

            {linkMessage && (
              <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-sm text-emerald-200">
                {linkMessage}
              </div>
            )}

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
                OS atualmente atribuídas (
                {db.ordensServico.filter((o) => o.Funcionario_idFuncionario === linkEmp.idFuncionario).length}
                )
              </h3>
              {db.ordensServico.filter((o) => o.Funcionario_idFuncionario === linkEmp.idFuncionario)
                .length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-emerald-200/80">
                  Nenhuma Ordem de Serviço vinculada a este funcionário.
                </div>
              ) : (
                <div className="divide-y divide-white/10 rounded-xl border border-white/15">
                  {db.ordensServico
                    .filter((o) => o.Funcionario_idFuncionario === linkEmp.idFuncionario)
                    .map((os) => (
                      <div
                        key={os.id_os}
                        className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-white">
                              OS #{os.id_os}
                            </span>
                            <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-semibold text-emerald-50">
                              {TIPO_OS_LABELS[os.tipo]}
                            </span>
                            <span className="rounded-md bg-white/5 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                              {STATUS_OS_LABELS[os.status]}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-emerald-200/80">
                            Cliente: {getClientName(os.Cliente_Usuario_idUsuario)} · Abertura:{' '}
                            {formatDateBR(os.data_abertura)}
                          </div>
                        </div>

                        {canEdit && (
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-emerald-200/80">Transferir para:</label>
                            <select
                              value={os.Funcionario_idFuncionario}
                              onChange={(e) => handleReassignOs(os.id_os, Number(e.target.value))}
                              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                            >
                              {db.funcionarios.map((f) => (
                                <option key={f.idFuncionario} value={f.idFuncionario}>
                                  {f.nomeCompleto}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remover Funcionário"
        message={`Deseja excluir o funcionário "${deleteTarget?.nomeCompleto ?? ''}" (${deleteTarget?.matricula ?? ''})?`}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
