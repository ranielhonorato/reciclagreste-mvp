import React, { useMemo, useState } from 'react';
import { Building2, Edit3, Eye, MapPin, Phone, Plus, Search, Trash2, User } from 'lucide-react';
import { useDatabase } from '../store/databaseStore';
import { ClientPayload, EnderecoInput, TelefoneInput } from '../store/databaseOperations';
import { Modal } from '../components/Common/Modal';
import { ConfirmDialog } from '../components/Common/ConfirmDialog';
import { ContactFieldsEditor, EMPTY_ADDRESS } from '../components/Common/ContactFieldsEditor';
import { ReadOnlyBanner } from '../components/Common/ReadOnlyBanner';
import { formatCEP, formatCNPJ, formatCPF, formatDateBR, formatPhone } from '../utils/formatters';

interface ClientRow {
  usuarioId: number;
  tipo: 'PESSOA_FISICA' | 'PESSOA_JURIDICA';
  entityId: number;
  nome: string;
  email: string;
  documento: string;
  dataNascimento?: string;
}

export const ClientsPage: React.FC = () => {
  const { db, canAction, createClient, updateClient, deleteClient } = useDatabase();

  const [tab, setTab] = useState<'ALL' | 'PESSOA_FISICA' | 'PESSOA_JURIDICA'>('ALL');
  const [search, setSearch] = useState('');

  const [detailClient, setDetailClient] = useState<ClientRow | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingUsuarioId, setEditingUsuarioId] = useState<number | null>(null);
  const [formTipo, setFormTipo] = useState<'PESSOA_FISICA' | 'PESSOA_JURIDICA'>('PESSOA_FISICA');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [documento, setDocumento] = useState('');
  const [dataNascimento, setDataNascimento] = useState('1990-01-01');
  const [enderecos, setEnderecos] = useState<EnderecoInput[]>([{ ...EMPTY_ADDRESS }]);
  const [telefones, setTelefones] = useState<TelefoneInput[]>([{ numeroTelefone: '' }]);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ClientRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const canCreate = canAction('CLIENTES', 'podeCriar');
  const canEdit = canAction('CLIENTES', 'podeEditar');
  const canDelete = canAction('CLIENTES', 'podeExcluir');

  const clients = useMemo<ClientRow[]>(() => {
    const pfs: ClientRow[] = db.pessoasFisicas.map((pf) => ({
      usuarioId: pf.Usuario_idUsuario,
      tipo: 'PESSOA_FISICA',
      entityId: pf.id,
      nome: pf.nome,
      email: pf.email,
      documento: pf.cpf,
      dataNascimento: pf.data_nascimento,
    }));
    const pjs: ClientRow[] = db.pessoasJuridicas.map((pj) => ({
      usuarioId: pj.Usuario_idUsuario,
      tipo: 'PESSOA_JURIDICA',
      entityId: pj.id,
      nome: pj.nome,
      email: pj.email,
      documento: pj.cnpj,
    }));
    return [...pfs, ...pjs];
  }, [db.pessoasFisicas, db.pessoasJuridicas]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (tab !== 'ALL' && c.tipo !== tab) return false;
      if (!q) return true;
      return (
        c.nome.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.documento.includes(q.replace(/\D/g, '') || q) ||
        String(c.usuarioId) === q
      );
    });
  }, [clients, search, tab]);

  const openCreateModal = () => {
    setEditingUsuarioId(null);
    setFormTipo(tab === 'PESSOA_JURIDICA' ? 'PESSOA_JURIDICA' : 'PESSOA_FISICA');
    setNome('');
    setEmail('');
    setDocumento('');
    setDataNascimento('1990-01-01');
    setEnderecos([{ ...EMPTY_ADDRESS }]);
    setTelefones([{ numeroTelefone: '' }]);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (row: ClientRow) => {
    const userEnderecos = db.enderecos
      .filter((e) => e.Usuario_idUsuario === row.usuarioId)
      .map((e) => ({ ...e }));
    const userTelefones = db.telefones
      .filter((t) => t.Usuario_idUsuario === row.usuarioId)
      .map((t) => ({ ...t }));

    setEditingUsuarioId(row.usuarioId);
    setFormTipo(row.tipo);
    setNome(row.nome);
    setEmail(row.email);
    setDocumento(row.documento);
    setDataNascimento(row.dataNascimento ?? '1990-01-01');
    setEnderecos(userEnderecos.length > 0 ? userEnderecos : [{ ...EMPTY_ADDRESS }]);
    setTelefones(userTelefones.length > 0 ? userTelefones : [{ numeroTelefone: '' }]);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const payload: ClientPayload = {
      tipo: formTipo,
      nome,
      email,
      documento,
      dataNascimento: formTipo === 'PESSOA_FISICA' ? dataNascimento : undefined,
      enderecos,
      telefones,
    };

    try {
      if (editingUsuarioId !== null) {
        updateClient(editingUsuarioId, payload);
      } else {
        createClient(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar cliente.');
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      deleteClient(deleteTarget.usuarioId);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Erro ao remover cliente.');
    }
  };

  return (
    <div className="space-y-6">
      <ReadOnlyBanner screen="CLIENTES" />

      {/* Header */}
      <div className="nature-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Controle de Clientes</h1>
          <p className="text-sm text-emerald-100/85">
            Cadastro normalizado de Pessoa Física e Pessoa Jurídica com endereços de coleta e contatos.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:from-emerald-700 hover:to-teal-700"
          >
            <Plus className="h-4 w-4" />
            Novo Cliente
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="eco-card px-5 py-3.5">
          <div className="text-xs font-medium text-emerald-200/80">Total de Clientes</div>
          <div className="mt-1 text-xl font-bold text-white tabular-nums">{clients.length}</div>
        </div>
        <div className="eco-card px-5 py-3.5">
          <div className="text-xs font-medium text-emerald-200/80">Pessoa Física (PF)</div>
          <div className="mt-1 text-xl font-bold text-emerald-300 tabular-nums">
            {clients.filter((c) => c.tipo === 'PESSOA_FISICA').length}
          </div>
        </div>
        <div className="eco-card px-5 py-3.5">
          <div className="text-xs font-medium text-emerald-200/80">Pessoa Jurídica (PJ)</div>
          <div className="mt-1 text-xl font-bold text-teal-300 tabular-nums">
            {clients.filter((c) => c.tipo === 'PESSOA_JURIDICA').length}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 eco-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-black/25 p-1">
          {[
            { key: 'ALL', label: `Todos (${clients.length})` },
            {
              key: 'PESSOA_FISICA',
              label: `Pessoa Física (${clients.filter((c) => c.tipo === 'PESSOA_FISICA').length})`,
            },
            {
              key: 'PESSOA_JURIDICA',
              label: `Pessoa Jurídica (${clients.filter((c) => c.tipo === 'PESSOA_JURIDICA').length})`,
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === item.key
                  ? 'bg-white/5 text-white shadow-2xs'
                  : 'text-emerald-100/85 hover:text-emerald-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-emerald-600/60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, CPF, CNPJ ou e-mail..."
            className="w-full rounded-xl border border-white/15 py-2 pl-9 pr-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden eco-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-white/5 text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
              <tr>
                <th className="px-5 py-3.5">Cliente</th>
                <th className="px-5 py-3.5">Perfil / Documento</th>
                <th className="px-5 py-3.5">Contatos</th>
                <th className="px-5 py-3.5">Endereços</th>
                <th className="px-5 py-3.5 text-center">OS</th>
                <th className="px-5 py-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-emerald-200/80">
                    Nenhum cliente encontrado para os filtros informados.
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => {
                  const clientAddresses = db.enderecos.filter(
                    (e) => e.Usuario_idUsuario === client.usuarioId
                  );
                  const clientPhones = db.telefones.filter(
                    (t) => t.Usuario_idUsuario === client.usuarioId
                  );
                  const osCount = db.ordensServico.filter(
                    (os) => os.Cliente_Usuario_idUsuario === client.usuarioId
                  ).length;

                  return (
                    <tr
                      key={`${client.tipo}-${client.usuarioId}`}
                      onClick={() => setDetailClient(client)}
                      className="cursor-pointer transition hover:bg-white/5"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              client.tipo === 'PESSOA_JURIDICA'
                                ? 'bg-teal-400/10 text-teal-300'
                                : 'bg-white/5 text-emerald-300'
                            }`}
                          >
                            {client.tipo === 'PESSOA_JURIDICA' ? (
                              <Building2 className="h-4 w-4" />
                            ) : (
                              <User className="h-4 w-4" />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-white">{client.nome}</div>
                            <div className="text-xs text-emerald-200/80">{client.email}</div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            client.tipo === 'PESSOA_JURIDICA'
                              ? 'bg-teal-400/10 text-teal-300'
                              : 'bg-white/5 text-emerald-200'
                          }`}
                        >
                          {client.tipo === 'PESSOA_JURIDICA' ? 'Pessoa Jurídica' : 'Pessoa Física'}
                        </span>
                        <div className="mt-1 font-mono text-xs text-emerald-50">
                          {client.tipo === 'PESSOA_JURIDICA'
                            ? formatCNPJ(client.documento)
                            : formatCPF(client.documento)}
                        </div>
                        {client.dataNascimento && (
                          <div className="text-xs text-emerald-200/60">
                            Nasc.: {formatDateBR(client.dataNascimento)}
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="space-y-1 text-xs text-emerald-100/85">
                          {clientPhones.map((t) => (
                            <div key={t.idTelefone} className="flex items-center gap-1.5">
                              <Phone className="h-3 w-3 text-emerald-600/70" />
                              {formatPhone(t.numeroTelefone)}
                            </div>
                          ))}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="space-y-1 text-xs text-emerald-100/85">
                          {clientAddresses.map((e) => (
                            <div key={e.idEndereco} className="flex items-start gap-1.5">
                              <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600/70" />
                              <span>
                                {e.logradouro}, {e.numero} — {e.bairro}, {e.cidade}/{e.estado} (
                                {formatCEP(e.cep)})
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-center">
                        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-black/25 px-2 text-xs font-semibold text-emerald-50">
                          {osCount}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailClient(client)}
                            className="rounded-lg p-2 text-emerald-200/80 hover:bg-white/5 hover:text-emerald-300"
                            title="Ver detalhes"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(client)}
                              className="rounded-lg p-2 text-emerald-200/80 hover:bg-white/5 hover:text-white"
                              title="Editar cliente"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(client);
                              }}
                              className="rounded-lg p-2 text-emerald-200/80 hover:bg-rose-400/10 hover:text-rose-300"
                              title="Remover cliente"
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

      {/* Read-Only Detail Modal */}
      <Modal
        open={Boolean(detailClient)}
        title={detailClient?.nome ?? 'Detalhes do Cliente'}
        subtitle={
          detailClient?.tipo === 'PESSOA_JURIDICA'
            ? 'Cadastro Pessoa Jurídica'
            : 'Cadastro Pessoa Física'
        }
        onClose={() => setDetailClient(null)}
        maxWidthClass="max-w-xl"
      >
        {detailClient && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 rounded-xl border border-white/10 bg-white/5 p-4 sm:grid-cols-2">
              <div>
                <div className="text-xs text-emerald-200/80">Documento</div>
                <div className="font-mono font-semibold text-white">
                  {detailClient.tipo === 'PESSOA_JURIDICA'
                    ? formatCNPJ(detailClient.documento)
                    : formatCPF(detailClient.documento)}
                </div>
              </div>
              <div>
                <div className="text-xs text-emerald-200/80">E-mail</div>
                <div className="font-medium text-white">{detailClient.email}</div>
              </div>
              {detailClient.dataNascimento && (
                <div>
                  <div className="text-xs text-emerald-200/80">Data de Nascimento</div>
                  <div className="font-medium text-white">
                    {formatDateBR(detailClient.dataNascimento)}
                  </div>
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-200/80">
                Telefones
              </h4>
              <div className="flex flex-wrap gap-2">
                {db.telefones
                  .filter((t) => t.Usuario_idUsuario === detailClient.usuarioId)
                  .map((t) => (
                    <span
                      key={t.idTelefone}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-emerald-50"
                    >
                      <Phone className="h-3.5 w-3.5 text-emerald-300" />
                      {formatPhone(t.numeroTelefone)}
                    </span>
                  ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-200/80">
                Endereços Cadastrados
              </h4>
              <div className="space-y-2">
                {db.enderecos
                  .filter((e) => e.Usuario_idUsuario === detailClient.usuarioId)
                  .map((e) => (
                    <div
                      key={e.idEndereco}
                      className="rounded-xl border border-white/15 bg-white/5 p-3 text-xs text-emerald-50"
                    >
                      <div className="font-semibold text-white">
                        {e.logradouro}, {e.numero} {e.complemento && `— ${e.complemento}`}
                      </div>
                      <div className="mt-0.5 text-emerald-200/80">
                        {e.bairro} · {e.cidade}/{e.estado} · CEP {formatCEP(e.cep)}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        title={editingUsuarioId !== null ? 'Atualizar Cliente' : 'Cadastrar Novo Cliente'}
        subtitle="Os dados de contato (endereços e telefones) são vinculados à tabela Usuario."
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-5">
          {editingUsuarioId === null && (
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/25 p-1">
              <button
                type="button"
                onClick={() => setFormTipo('PESSOA_FISICA')}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  formTipo === 'PESSOA_FISICA'
                    ? 'bg-white/5 text-white shadow-2xs'
                    : 'text-emerald-100/85'
                }`}
              >
                Pessoa Física (PF)
              </button>
              <button
                type="button"
                onClick={() => setFormTipo('PESSOA_JURIDICA')}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  formTipo === 'PESSOA_JURIDICA'
                    ? 'bg-white/5 text-white shadow-2xs'
                    : 'text-emerald-100/85'
                }`}
              >
                Pessoa Jurídica (PJ)
              </button>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-emerald-50">
                {formTipo === 'PESSOA_JURIDICA' ? 'Razão Social / Nome Fantasia *' : 'Nome Completo *'}
              </label>
              <input
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">
                {formTipo === 'PESSOA_JURIDICA' ? 'CNPJ (14 dígitos) *' : 'CPF (11 dígitos) *'}
              </label>
              <input
                type="text"
                required
                value={documento}
                onChange={(e) => setDocumento(e.target.value)}
                placeholder={formTipo === 'PESSOA_JURIDICA' ? '12345678000190' : '11122233344'}
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-emerald-50">E-mail *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {formTipo === 'PESSOA_FISICA' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-emerald-50">
                  Data de Nascimento *
                </label>
                <input
                  type="date"
                  required
                  value={dataNascimento}
                  onChange={(e) => setDataNascimento(e.target.value)}
                  className="w-full rounded-lg border border-white/15 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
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
              {editingUsuarioId !== null ? 'Salvar Alterações' : 'Cadastrar Cliente'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remover Cliente"
        message={`Deseja remover o cliente "${deleteTarget?.nome ?? ''}" e todos os seus endereços e telefones vinculados?`}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
