import {
  AuthSession,
  CargoPermissao,
  Endereco,
  Material,
  OrdemServico,
  PessoaFisica,
  PessoaJuridica,
  ReciclAgresteDatabase,
  SCREEN_DEFINITIONS,
  ScreenKey,
  StatusMaterial,
  StatusOs,
  Telefone,
  TipoOs,
} from '../types/database';
import { isValidCEP, isValidCNPJ, isValidCPF, isValidEmail, isValidPhone, onlyDigits } from '../utils/validators';

export interface EnderecoInput {
  idEndereco?: number;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
}

export interface TelefoneInput {
  idTelefone?: number;
  numeroTelefone: string;
}

export interface ClientPayload {
  tipo: 'PESSOA_FISICA' | 'PESSOA_JURIDICA';
  nome: string;
  email: string;
  documento: string; // CPF ou CNPJ
  dataNascimento?: string; // obrigatório para PF
  enderecos: EnderecoInput[];
  telefones: TelefoneInput[];
}

export interface EmployeePayload {
  nomeCompleto: string;
  cpf: string;
  matricula: string;
  email: string;
  senha?: string;
  Cargo_idCargo: number;
  enderecos: EnderecoInput[];
  telefones: TelefoneInput[];
}

export interface CargoPayload {
  nomeCargo: string;
  valorSalario: number;
  descricao: string;
}

export interface MaterialItemInput {
  id_material?: number;
  tipo: string;
  peso_kg: number;
  peso_perdido_kg: number;
  valor_custo_kg: number;
  valor_venda_kg: number;
  status: StatusMaterial;
}

export interface OrdemServicoPayload {
  tipo: TipoOs;
  status: StatusOs;
  Funcionario_idFuncionario: number;
  Cliente_Usuario_idUsuario: number | null;
  Endereco_idEndereco: number | null;
  quantidade_cacambas: number | null;
  prazo_locacao_dias: number | null;
  observacoes: string;
  motivo_cancelamento?: string;
  materiais: MaterialItemInput[];
}

function nextId<T>(items: T[], selector: (item: T) => number): number {
  return items.reduce((max, item) => Math.max(max, selector(item)), 0) + 1;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function validateAddressesAndPhones(enderecos: EnderecoInput[], telefones: TelefoneInput[]) {
  if (enderecos.length === 0) {
    throw new Error('Informe pelo menos um endereço.');
  }
  for (const end of enderecos) {
    if (!end.logradouro.trim() || !end.numero.trim() || !end.bairro.trim() || !end.cidade.trim() || !end.estado.trim()) {
      throw new Error('Preencha todos os campos obrigatórios do endereço (logradouro, número, bairro, cidade e estado).');
    }
    if (!isValidCEP(end.cep)) {
      throw new Error(`CEP inválido: ${end.cep}. Informe 8 dígitos.`);
    }
  }
  if (telefones.length === 0) {
    throw new Error('Informe pelo menos um telefone de contato.');
  }
  for (const tel of telefones) {
    if (!isValidPhone(tel.numeroTelefone)) {
      throw new Error(`Telefone inválido: ${tel.numeroTelefone}. Informe DDD + 8 ou 9 dígitos.`);
    }
  }
}

function replaceUserContacts(
  db: ReciclAgresteDatabase,
  userId: number,
  enderecosInput: EnderecoInput[],
  telefonesInput: TelefoneInput[]
): { enderecos: Endereco[]; telefones: Telefone[] } {
  let nextEndId = nextId(db.enderecos, (e) => e.idEndereco);
  const keptEnderecos = db.enderecos.filter((e) => e.Usuario_idUsuario !== userId);
  const newEnderecos: Endereco[] = enderecosInput.map((e) => ({
    idEndereco: e.idEndereco && e.idEndereco > 0 ? e.idEndereco : nextEndId++,
    logradouro: e.logradouro.trim(),
    numero: e.numero.trim(),
    complemento: (e.complemento ?? '').trim(),
    bairro: e.bairro.trim(),
    cidade: e.cidade.trim(),
    estado: e.estado.trim().toUpperCase(),
    cep: onlyDigits(e.cep),
    Usuario_idUsuario: userId,
  }));

  let nextTelId = nextId(db.telefones, (t) => t.idTelefone);
  const keptTelefones = db.telefones.filter((t) => t.Usuario_idUsuario !== userId);
  const newTelefones: Telefone[] = telefonesInput.map((t) => ({
    idTelefone: t.idTelefone && t.idTelefone > 0 ? t.idTelefone : nextTelId++,
    numeroTelefone: onlyDigits(t.numeroTelefone),
    Usuario_idUsuario: userId,
  }));

  return {
    enderecos: [...keptEnderecos, ...newEnderecos],
    telefones: [...keptTelefones, ...newTelefones],
  };
}

// ============================================================================
// AUTENTICAÇÃO & PERMISSÕES
// ============================================================================

export function authenticateUser(
  db: ReciclAgresteDatabase,
  email: string,
  senha: string
): AuthSession {
  const normalizedEmail = email.trim().toLowerCase();
  const usuario = db.usuarios.find(
    (u) => u.email.toLowerCase() === normalizedEmail && u.senha === senha && u.ativo
  );
  if (!usuario) {
    throw new Error('E-mail ou senha inválidos.');
  }

  if (usuario.tipoUsuario === 'FUNCIONARIO') {
    const func = db.funcionarios.find((f) => f.Usuario_idUsuario === usuario.idUsuario);
    const cargo = func ? db.cargos.find((c) => c.idCargo === func.Cargo_idCargo) : undefined;
    return {
      idUsuario: usuario.idUsuario,
      idFuncionario: func?.idFuncionario ?? null,
      idCargo: cargo?.idCargo ?? null,
      nomeExibicao: func?.nomeCompleto ?? usuario.email,
      email: usuario.email,
      nomeCargo: cargo?.nomeCargo ?? 'Sem Cargo',
    };
  }

  throw new Error('Acesso restrito a contas de funcionários/operadores cadastrados.');
}

export function registerAccount(
  db: ReciclAgresteDatabase,
  input: { nomeCompleto: string; cpf: string; email: string; senha: string }
): { db: ReciclAgresteDatabase; session: AuthSession } {
  const email = input.email.trim().toLowerCase();
  const cpf = onlyDigits(input.cpf);
  if (!input.nomeCompleto.trim()) throw new Error('Informe o nome completo.');
  if (!isValidCPF(cpf)) throw new Error('CPF inválido. Informe 11 dígitos válidos.');
  if (!isValidEmail(email)) throw new Error('E-mail inválido.');
  if (input.senha.trim().length < 3) throw new Error('A senha deve ter pelo menos 3 caracteres.');

  if (db.usuarios.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('Já existe uma conta cadastrada com este e-mail.');
  }
  if (db.funcionarios.some((f) => f.cpf === cpf)) {
    throw new Error('Já existe um funcionário cadastrado com este CPF.');
  }

  // Cargo padrão para auto-cadastro: Operador de Coleta (idCargo 2) ou primeiro cargo disponível
  const defaultCargo =
    db.cargos.find((c) => c.nomeCargo.toLowerCase().includes('operador')) ?? db.cargos[0];
  if (!defaultCargo) {
    throw new Error('Nenhum cargo disponível para vincular o novo usuário.');
  }

  const idUsuario = nextId(db.usuarios, (u) => u.idUsuario);
  const idFuncionario = nextId(db.funcionarios, (f) => f.idFuncionario);
  const matricula = `MAT${String(idFuncionario).padStart(4, '0')}`;

  const nextDb: ReciclAgresteDatabase = {
    ...db,
    usuarios: [
      ...db.usuarios,
      {
        idUsuario,
        tipoUsuario: 'FUNCIONARIO',
        email,
        senha: input.senha,
        ativo: true,
        criadoEm: todayISO(),
      },
    ],
    funcionarios: [
      ...db.funcionarios,
      {
        idFuncionario,
        nomeCompleto: input.nomeCompleto.trim(),
        cpf,
        matricula,
        Usuario_idUsuario: idUsuario,
        Cargo_idCargo: defaultCargo.idCargo,
      },
    ],
  };

  return {
    db: nextDb,
    session: {
      idUsuario,
      idFuncionario,
      idCargo: defaultCargo.idCargo,
      nomeExibicao: input.nomeCompleto.trim(),
      email,
      nomeCargo: defaultCargo.nomeCargo,
    },
  };
}

export function getPermissionsForCargo(
  db: ReciclAgresteDatabase,
  idCargo: number | null
): Record<ScreenKey, CargoPermissao> {
  const result = {} as Record<ScreenKey, CargoPermissao>;
  for (const def of SCREEN_DEFINITIONS) {
    const existing =
      idCargo !== null
        ? db.permissoes.find((p) => p.Cargo_idCargo === idCargo && p.codigoTela === def.key)
        : undefined;
    result[def.key] = existing ?? {
      idPermissao: 0,
      Cargo_idCargo: idCargo ?? 0,
      codigoTela: def.key,
      podeVisualizar: false,
      podeCriar: false,
      podeEditar: false,
      podeExcluir: false,
    };
  }
  return result;
}

export type PermissionAccessMode = 'BLOCKED' | 'VIEW_ONLY' | 'MANAGE';

export function getPermissionAccessMode(perm: CargoPermissao): PermissionAccessMode {
  if (!perm.podeVisualizar) return 'BLOCKED';
  if (perm.podeCriar || perm.podeEditar || perm.podeExcluir) return 'MANAGE';
  return 'VIEW_ONLY';
}

export function setScreenPermissionMode(
  db: ReciclAgresteDatabase,
  idCargo: number,
  codigoTela: ScreenKey,
  mode: PermissionAccessMode
): ReciclAgresteDatabase {
  if (mode === 'BLOCKED') {
    return updateCargoPermission(db, idCargo, codigoTela, {
      podeVisualizar: false,
      podeCriar: false,
      podeEditar: false,
      podeExcluir: false,
    });
  }
  if (mode === 'VIEW_ONLY') {
    return updateCargoPermission(db, idCargo, codigoTela, {
      podeVisualizar: true,
      podeCriar: false,
      podeEditar: false,
      podeExcluir: false,
    });
  }
  return updateCargoPermission(db, idCargo, codigoTela, {
    podeVisualizar: true,
    podeCriar: true,
    podeEditar: true,
    podeExcluir: true,
  });
}

/** Liga/desliga a ocultação de valores (R$) nas Ordens de Serviço para o cargo. */
export function setOsValuesHidden(
  db: ReciclAgresteDatabase,
  idCargo: number,
  hidden: boolean
): ReciclAgresteDatabase {
  return updateCargoPermission(db, idCargo, 'ORDENS_SERVICO', { ocultarValores: hidden });
}

export function updateCargoPermission(
  db: ReciclAgresteDatabase,
  idCargo: number,
  codigoTela: ScreenKey,
  patch: Partial<
    Pick<CargoPermissao, 'podeVisualizar' | 'podeCriar' | 'podeEditar' | 'podeExcluir' | 'ocultarValores'>
  >
): ReciclAgresteDatabase {
  const cargo = db.cargos.find((c) => c.idCargo === idCargo);
  if (!cargo) throw new Error('Cargo não encontrado.');

  if (
    cargo.nomeCargo.toLowerCase() === 'administrador' &&
    codigoTela === 'PERMISSOES' &&
    patch.podeVisualizar === false
  ) {
    throw new Error('Por segurança, o cargo Administrador não pode perder acesso à tela de Permissões.');
  }

  const existing = db.permissoes.find(
    (p) => p.Cargo_idCargo === idCargo && p.codigoTela === codigoTela
  );

  if (existing) {
    return {
      ...db,
      permissoes: db.permissoes.map((p) => {
        if (p.idPermissao !== existing.idPermissao) return p;
        const nextVisualizar =
          patch.podeVisualizar !== undefined ? patch.podeVisualizar : p.podeVisualizar;
        return {
          ...p,
          ...patch,
          podeVisualizar: nextVisualizar,
          podeCriar: nextVisualizar ? (patch.podeCriar ?? p.podeCriar) : false,
          podeEditar: nextVisualizar ? (patch.podeEditar ?? p.podeEditar) : false,
          podeExcluir: nextVisualizar ? (patch.podeExcluir ?? p.podeExcluir) : false,
        };
      }),
    };
  }

  const idPermissao = nextId(db.permissoes, (p) => p.idPermissao);
  const vis = patch.podeVisualizar ?? false;
  return {
    ...db,
    permissoes: [
      ...db.permissoes,
      {
        idPermissao,
        Cargo_idCargo: idCargo,
        codigoTela,
        podeVisualizar: vis,
        podeCriar: vis ? (patch.podeCriar ?? false) : false,
        podeEditar: vis ? (patch.podeEditar ?? false) : false,
        podeExcluir: vis ? (patch.podeExcluir ?? false) : false,
        ocultarValores: patch.ocultarValores ?? false,
      },
    ],
  };
}

// ============================================================================
// CARGOS
// ============================================================================

export function createCargo(db: ReciclAgresteDatabase, payload: CargoPayload): ReciclAgresteDatabase {
  const nome = payload.nomeCargo.trim();
  if (!nome) throw new Error('Informe o nome do cargo.');
  if (!payload.descricao.trim()) throw new Error('Informe a descrição do cargo.');
  if (!Number.isFinite(payload.valorSalario) || payload.valorSalario < 0) {
    throw new Error('Informe um valor de salário válido.');
  }
  if (db.cargos.some((c) => c.nomeCargo.toLowerCase() === nome.toLowerCase())) {
    throw new Error('Já existe um cargo com este nome.');
  }

  const idCargo = nextId(db.cargos, (c) => c.idCargo);
  let permId = nextId(db.permissoes, (p) => p.idPermissao);
  const defaultPerms: CargoPermissao[] = SCREEN_DEFINITIONS.map((s) => ({
    idPermissao: permId++,
    Cargo_idCargo: idCargo,
    codigoTela: s.key,
    podeVisualizar: s.key === 'ORDENS_SERVICO',
    podeCriar: false,
    podeEditar: false,
    podeExcluir: false,
  }));

  return {
    ...db,
    cargos: [
      ...db.cargos,
      {
        idCargo,
        nomeCargo: nome,
        valorSalario: Number(payload.valorSalario),
        descricao: payload.descricao.trim(),
      },
    ],
    permissoes: [...db.permissoes, ...defaultPerms],
  };
}

export function updateCargo(
  db: ReciclAgresteDatabase,
  idCargo: number,
  payload: CargoPayload
): ReciclAgresteDatabase {
  const nome = payload.nomeCargo.trim();
  if (!nome) throw new Error('Informe o nome do cargo.');
  if (!payload.descricao.trim()) throw new Error('Informe a descrição do cargo.');
  if (!Number.isFinite(payload.valorSalario) || payload.valorSalario < 0) {
    throw new Error('Informe um valor de salário válido.');
  }
  if (db.cargos.some((c) => c.idCargo !== idCargo && c.nomeCargo.toLowerCase() === nome.toLowerCase())) {
    throw new Error('Já existe outro cargo com este nome.');
  }

  return {
    ...db,
    cargos: db.cargos.map((c) =>
      c.idCargo === idCargo
        ? {
            ...c,
            nomeCargo: nome,
            valorSalario: Number(payload.valorSalario),
            descricao: payload.descricao.trim(),
          }
        : c
    ),
  };
}

export function deleteCargo(db: ReciclAgresteDatabase, idCargo: number): ReciclAgresteDatabase {
  const vinculados = db.funcionarios.filter((f) => f.Cargo_idCargo === idCargo).length;
  if (vinculados > 0) {
    throw new Error(
      `Não é possível excluir este cargo pois há ${vinculados} funcionário(s) vinculado(s) a ele.`
    );
  }
  return {
    ...db,
    cargos: db.cargos.filter((c) => c.idCargo !== idCargo),
    permissoes: db.permissoes.filter((p) => p.Cargo_idCargo !== idCargo),
  };
}

// ============================================================================
// CLIENTES (PF & PJ)
// ============================================================================

export function createClient(db: ReciclAgresteDatabase, payload: ClientPayload): ReciclAgresteDatabase {
  const nome = payload.nome.trim();
  const email = payload.email.trim().toLowerCase();
  const doc = onlyDigits(payload.documento);

  if (!nome) throw new Error('Informe o nome / razão social do cliente.');
  if (!isValidEmail(email)) throw new Error('E-mail inválido.');
  validateAddressesAndPhones(payload.enderecos, payload.telefones);

  if (payload.tipo === 'PESSOA_FISICA') {
    if (!isValidCPF(doc)) throw new Error('CPF inválido. Informe 11 dígitos.');
    if (!payload.dataNascimento) throw new Error('Informe a data de nascimento.');
    if (db.pessoasFisicas.some((pf) => pf.cpf === doc)) {
      throw new Error('Já existe um cliente Pessoa Física com este CPF.');
    }
  } else {
    if (!isValidCNPJ(doc)) throw new Error('CNPJ inválido. Informe 14 dígitos.');
    if (db.pessoasJuridicas.some((pj) => pj.cnpj === doc)) {
      throw new Error('Já existe um cliente Pessoa Jurídica com este CNPJ.');
    }
  }

  const idUsuario = nextId(db.usuarios, (u) => u.idUsuario);
  const contacts = replaceUserContacts(db, idUsuario, payload.enderecos, payload.telefones);

  const nextDb: ReciclAgresteDatabase = {
    ...db,
    usuarios: [
      ...db.usuarios,
      {
        idUsuario,
        tipoUsuario: payload.tipo,
        email,
        senha: '123',
        ativo: true,
        criadoEm: todayISO(),
      },
    ],
    enderecos: contacts.enderecos,
    telefones: contacts.telefones,
  };

  if (payload.tipo === 'PESSOA_FISICA') {
    const newPf: PessoaFisica = {
      id: nextId(db.pessoasFisicas, (p) => p.id),
      nome,
      data_nascimento: payload.dataNascimento!,
      email,
      cpf: doc,
      Usuario_idUsuario: idUsuario,
    };
    nextDb.pessoasFisicas = [...db.pessoasFisicas, newPf];
  } else {
    const newPj: PessoaJuridica = {
      id: nextId(db.pessoasJuridicas, (p) => p.id),
      nome,
      email,
      cnpj: doc,
      Usuario_idUsuario: idUsuario,
    };
    nextDb.pessoasJuridicas = [...db.pessoasJuridicas, newPj];
  }

  return nextDb;
}

export function updateClient(
  db: ReciclAgresteDatabase,
  usuarioId: number,
  payload: ClientPayload
): ReciclAgresteDatabase {
  const nome = payload.nome.trim();
  const email = payload.email.trim().toLowerCase();
  const doc = onlyDigits(payload.documento);

  if (!nome) throw new Error('Informe o nome / razão social do cliente.');
  if (!isValidEmail(email)) throw new Error('E-mail inválido.');
  validateAddressesAndPhones(payload.enderecos, payload.telefones);

  if (payload.tipo === 'PESSOA_FISICA') {
    if (!isValidCPF(doc)) throw new Error('CPF inválido. Informe 11 dígitos.');
    if (!payload.dataNascimento) throw new Error('Informe a data de nascimento.');
    if (db.pessoasFisicas.some((pf) => pf.Usuario_idUsuario !== usuarioId && pf.cpf === doc)) {
      throw new Error('Já existe outro cliente Pessoa Física com este CPF.');
    }
  } else {
    if (!isValidCNPJ(doc)) throw new Error('CNPJ inválido. Informe 14 dígitos.');
    if (db.pessoasJuridicas.some((pj) => pj.Usuario_idUsuario !== usuarioId && pj.cnpj === doc)) {
      throw new Error('Já existe outro cliente Pessoa Jurídica com este CNPJ.');
    }
  }

  const contacts = replaceUserContacts(db, usuarioId, payload.enderecos, payload.telefones);

  return {
    ...db,
    usuarios: db.usuarios.map((u) => (u.idUsuario === usuarioId ? { ...u, email } : u)),
    enderecos: contacts.enderecos,
    telefones: contacts.telefones,
    pessoasFisicas:
      payload.tipo === 'PESSOA_FISICA'
        ? db.pessoasFisicas.map((pf) =>
            pf.Usuario_idUsuario === usuarioId
              ? {
                  ...pf,
                  nome,
                  email,
                  cpf: doc,
                  data_nascimento: payload.dataNascimento!,
                }
              : pf
          )
        : db.pessoasFisicas,
    pessoasJuridicas:
      payload.tipo === 'PESSOA_JURIDICA'
        ? db.pessoasJuridicas.map((pj) =>
            pj.Usuario_idUsuario === usuarioId ? { ...pj, nome, email, cnpj: doc } : pj
          )
        : db.pessoasJuridicas,
  };
}

export function deleteClient(db: ReciclAgresteDatabase, usuarioId: number): ReciclAgresteDatabase {
  const osAtivas = db.ordensServico.filter(
    (os) =>
      os.Cliente_Usuario_idUsuario === usuarioId &&
      (os.status === 'ABERTA' || os.status === 'EM_ANDAMENTO')
  ).length;
  if (osAtivas > 0) {
    throw new Error(
      `Não é possível excluir este cliente pois ele possui ${osAtivas} Ordem(ns) de Serviço ativa(s).`
    );
  }

  return {
    ...db,
    usuarios: db.usuarios.filter((u) => u.idUsuario !== usuarioId),
    pessoasFisicas: db.pessoasFisicas.filter((pf) => pf.Usuario_idUsuario !== usuarioId),
    pessoasJuridicas: db.pessoasJuridicas.filter((pj) => pj.Usuario_idUsuario !== usuarioId),
    enderecos: db.enderecos.filter((e) => e.Usuario_idUsuario !== usuarioId),
    telefones: db.telefones.filter((t) => t.Usuario_idUsuario !== usuarioId),
    ordensServico: db.ordensServico.map((os) =>
      os.Cliente_Usuario_idUsuario === usuarioId
        ? { ...os, Cliente_Usuario_idUsuario: null, Endereco_idEndereco: null }
        : os
    ),
  };
}

// ============================================================================
// FUNCIONÁRIOS & VINCULAÇÃO A ORDENS DE SERVIÇO
// ============================================================================

export function createEmployee(
  db: ReciclAgresteDatabase,
  payload: EmployeePayload
): ReciclAgresteDatabase {
  const nome = payload.nomeCompleto.trim();
  const cpf = onlyDigits(payload.cpf);
  const matricula = payload.matricula.trim().toUpperCase();
  const email = payload.email.trim().toLowerCase();

  if (!nome) throw new Error('Informe o nome completo do funcionário.');
  if (!isValidCPF(cpf)) throw new Error('CPF inválido. Informe 11 dígitos.');
  if (!matricula) throw new Error('Informe a matrícula do funcionário.');
  if (!isValidEmail(email)) throw new Error('E-mail inválido.');
  if (!db.cargos.some((c) => c.idCargo === payload.Cargo_idCargo)) {
    throw new Error('Selecione um cargo válido.');
  }
  validateAddressesAndPhones(payload.enderecos, payload.telefones);

  if (db.funcionarios.some((f) => f.cpf === cpf)) {
    throw new Error('Já existe um funcionário com este CPF.');
  }
  if (db.funcionarios.some((f) => f.matricula.toUpperCase() === matricula)) {
    throw new Error('Já existe um funcionário com esta matrícula.');
  }
  if (db.usuarios.some((u) => u.email.toLowerCase() === email)) {
    throw new Error('Já existe um usuário com este e-mail.');
  }

  const idUsuario = nextId(db.usuarios, (u) => u.idUsuario);
  const idFuncionario = nextId(db.funcionarios, (f) => f.idFuncionario);
  const contacts = replaceUserContacts(db, idUsuario, payload.enderecos, payload.telefones);

  return {
    ...db,
    usuarios: [
      ...db.usuarios,
      {
        idUsuario,
        tipoUsuario: 'FUNCIONARIO',
        email,
        senha: payload.senha?.trim() || '123',
        ativo: true,
        criadoEm: todayISO(),
      },
    ],
    funcionarios: [
      ...db.funcionarios,
      {
        idFuncionario,
        nomeCompleto: nome,
        cpf,
        matricula,
        Usuario_idUsuario: idUsuario,
        Cargo_idCargo: payload.Cargo_idCargo,
      },
    ],
    enderecos: contacts.enderecos,
    telefones: contacts.telefones,
  };
}

export function updateEmployee(
  db: ReciclAgresteDatabase,
  idFuncionario: number,
  payload: EmployeePayload
): ReciclAgresteDatabase {
  const existing = db.funcionarios.find((f) => f.idFuncionario === idFuncionario);
  if (!existing) throw new Error('Funcionário não encontrado.');

  const nome = payload.nomeCompleto.trim();
  const cpf = onlyDigits(payload.cpf);
  const matricula = payload.matricula.trim().toUpperCase();
  const email = payload.email.trim().toLowerCase();

  if (!nome) throw new Error('Informe o nome completo do funcionário.');
  if (!isValidCPF(cpf)) throw new Error('CPF inválido. Informe 11 dígitos.');
  if (!matricula) throw new Error('Informe a matrícula.');
  if (!isValidEmail(email)) throw new Error('E-mail inválido.');
  validateAddressesAndPhones(payload.enderecos, payload.telefones);

  if (db.funcionarios.some((f) => f.idFuncionario !== idFuncionario && f.cpf === cpf)) {
    throw new Error('Já existe outro funcionário com este CPF.');
  }
  if (
    db.funcionarios.some(
      (f) => f.idFuncionario !== idFuncionario && f.matricula.toUpperCase() === matricula
    )
  ) {
    throw new Error('Já existe outro funcionário com esta matrícula.');
  }
  if (db.usuarios.some((u) => u.idUsuario !== existing.Usuario_idUsuario && u.email.toLowerCase() === email)) {
    throw new Error('Já existe outro usuário com este e-mail.');
  }

  const contacts = replaceUserContacts(
    db,
    existing.Usuario_idUsuario,
    payload.enderecos,
    payload.telefones
  );

  return {
    ...db,
    usuarios: db.usuarios.map((u) =>
      u.idUsuario === existing.Usuario_idUsuario
        ? {
            ...u,
            email,
            senha: payload.senha?.trim() ? payload.senha.trim() : u.senha,
          }
        : u
    ),
    funcionarios: db.funcionarios.map((f) =>
      f.idFuncionario === idFuncionario
        ? {
            ...f,
            nomeCompleto: nome,
            cpf,
            matricula,
            Cargo_idCargo: payload.Cargo_idCargo,
          }
        : f
    ),
    enderecos: contacts.enderecos,
    telefones: contacts.telefones,
  };
}

export interface SchedulePayload {
  /** Data de início da vigência deste horário (AAAA-MM-DD). */
  data: string;
  entrada: string;
  saidaAlmoco: string;
  voltaAlmoco: string;
  saida: string;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function validateSchedule(
  db: ReciclAgresteDatabase,
  idFuncionario: number,
  payload: SchedulePayload,
  ignoreRegistroId?: number
) {
  if (!db.funcionarios.some((f) => f.idFuncionario === idFuncionario)) {
    throw new Error('Funcionário não encontrado.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.data)) throw new Error('Informe a data de início da vigência.');
  if (!HHMM.test(payload.entrada) || !HHMM.test(payload.saida)) {
    throw new Error('Informe os horários de entrada e saída (HH:MM).');
  }
  const hasLunch = Boolean(payload.saidaAlmoco || payload.voltaAlmoco);
  if (hasLunch) {
    if (!HHMM.test(payload.saidaAlmoco) || !HHMM.test(payload.voltaAlmoco)) {
      throw new Error('Preencha saída e volta do almoço (ou deixe os dois em branco).');
    }
    const t = [payload.entrada, payload.saidaAlmoco, payload.voltaAlmoco, payload.saida].map(toMinutes);
    if (!(t[0] < t[1] && t[1] < t[2] && t[2] < t[3])) {
      throw new Error('Os horários devem seguir a ordem: entrada, saída do almoço, volta do almoço e saída.');
    }
  } else if (toMinutes(payload.entrada) >= toMinutes(payload.saida)) {
    throw new Error('A saída deve ser depois da entrada.');
  }
  const dup = db.registrosHorarios.some(
    (r) =>
      r.Funcionario_idFuncionario === idFuncionario &&
      r.data === payload.data &&
      r.idRegistroHorario !== ignoreRegistroId
  );
  if (dup) throw new Error('Este funcionário já tem um horário com essa data de início. Edite o existente.');
}

function removeOrphanSchedules(db: ReciclAgresteDatabase): ReciclAgresteDatabase {
  const used = new Set(db.registrosHorarios.map((r) => r.idHorarios));
  return { ...db, horarios: db.horarios.filter((h) => used.has(h.idHorarios)) };
}

/** Horário vigente hoje: o registro mais recente com início até hoje (ou o mais próximo no futuro). */
export function getCurrentSchedule(db: ReciclAgresteDatabase, idFuncionario: number) {
  const regs = db.registrosHorarios
    .filter((r) => r.Funcionario_idFuncionario === idFuncionario)
    .sort((a, b) => b.data.localeCompare(a.data));
  const today = todayISO();
  const registro = regs.find((r) => r.data <= today) ?? regs[regs.length - 1];
  if (!registro) return null;
  const horario = db.horarios.find((h) => h.idHorarios === registro.idHorarios);
  return horario ? { registro, horario } : null;
}

export function addEmployeeSchedule(
  db: ReciclAgresteDatabase,
  idFuncionario: number,
  payload: SchedulePayload
): ReciclAgresteDatabase {
  validateSchedule(db, idFuncionario, payload);
  const idHorarios = Math.max(0, ...db.horarios.map((h) => h.idHorarios)) + 1;
  const idRegistroHorario = Math.max(0, ...db.registrosHorarios.map((r) => r.idRegistroHorario)) + 1;
  return {
    ...db,
    horarios: [
      ...db.horarios,
      {
        idHorarios,
        entrada: payload.entrada,
        saidaAlmoco: payload.saidaAlmoco,
        voltaAlmoco: payload.voltaAlmoco,
        saida: payload.saida,
      },
    ],
    registrosHorarios: [
      ...db.registrosHorarios,
      { idRegistroHorario, idHorarios, data: payload.data, Funcionario_idFuncionario: idFuncionario },
    ],
  };
}

export function updateEmployeeSchedule(
  db: ReciclAgresteDatabase,
  idRegistroHorario: number,
  payload: SchedulePayload
): ReciclAgresteDatabase {
  const reg = db.registrosHorarios.find((r) => r.idRegistroHorario === idRegistroHorario);
  if (!reg) throw new Error('Registro de horário não encontrado.');
  validateSchedule(db, reg.Funcionario_idFuncionario, payload, idRegistroHorario);
  // cria um horário novo (o antigo pode ser compartilhado com outros funcionários)
  const idHorarios = Math.max(0, ...db.horarios.map((h) => h.idHorarios)) + 1;
  const next: ReciclAgresteDatabase = {
    ...db,
    horarios: [
      ...db.horarios,
      {
        idHorarios,
        entrada: payload.entrada,
        saidaAlmoco: payload.saidaAlmoco,
        voltaAlmoco: payload.voltaAlmoco,
        saida: payload.saida,
      },
    ],
    registrosHorarios: db.registrosHorarios.map((r) =>
      r.idRegistroHorario === idRegistroHorario ? { ...r, idHorarios, data: payload.data } : r
    ),
  };
  return removeOrphanSchedules(next);
}

export function deleteEmployeeSchedule(
  db: ReciclAgresteDatabase,
  idRegistroHorario: number
): ReciclAgresteDatabase {
  if (!db.registrosHorarios.some((r) => r.idRegistroHorario === idRegistroHorario)) {
    throw new Error('Registro de horário não encontrado.');
  }
  return removeOrphanSchedules({
    ...db,
    registrosHorarios: db.registrosHorarios.filter((r) => r.idRegistroHorario !== idRegistroHorario),
  });
}

export function deleteEmployee(
  db: ReciclAgresteDatabase,
  idFuncionario: number,
  currentUserId?: number
): ReciclAgresteDatabase {
  const emp = db.funcionarios.find((f) => f.idFuncionario === idFuncionario);
  if (!emp) throw new Error('Funcionário não encontrado.');
  if (currentUserId && emp.Usuario_idUsuario === currentUserId) {
    throw new Error('Você não pode excluir o próprio funcionário logado na sessão.');
  }

  const osVinculadas = db.ordensServico.filter(
    (os) => os.Funcionario_idFuncionario === idFuncionario
  ).length;
  if (osVinculadas > 0) {
    throw new Error(
      `Este funcionário possui ${osVinculadas} Ordem(ns) de Serviço vinculada(s). Reatribua as OS antes de removê-lo.`
    );
  }

  return {
    ...db,
    funcionarios: db.funcionarios.filter((f) => f.idFuncionario !== idFuncionario),
    usuarios: db.usuarios.filter((u) => u.idUsuario !== emp.Usuario_idUsuario),
    enderecos: db.enderecos.filter((e) => e.Usuario_idUsuario !== emp.Usuario_idUsuario),
    telefones: db.telefones.filter((t) => t.Usuario_idUsuario !== emp.Usuario_idUsuario),
    registrosHorarios: db.registrosHorarios.filter(
      (r) => r.Funcionario_idFuncionario !== idFuncionario
    ),
  };
}

export function assignOsToEmployee(
  db: ReciclAgresteDatabase,
  idOs: number,
  idFuncionario: number
): ReciclAgresteDatabase {
  if (!db.funcionarios.some((f) => f.idFuncionario === idFuncionario)) {
    throw new Error('Funcionário destino não encontrado.');
  }
  assertNotFinalized(db.ordensServico.find((o) => o.id_os === idOs));
  return {
    ...db,
    ordensServico: db.ordensServico.map((os) =>
      os.id_os === idOs ? { ...os, Funcionario_idFuncionario: idFuncionario } : os
    ),
  };
}

// ============================================================================
// ORDENS DE SERVIÇO & MATERIAIS
// ============================================================================

function validateServiceOrderPayload(db: ReciclAgresteDatabase, payload: OrdemServicoPayload) {
  if (!db.funcionarios.some((f) => f.idFuncionario === payload.Funcionario_idFuncionario)) {
    throw new Error('Selecione um funcionário responsável válido.');
  }

  if (payload.tipo === 'LOCACAO_CACAMBA') {
    if (!payload.Cliente_Usuario_idUsuario) {
      throw new Error('Locação de Caçamba exige a seleção de um cliente Pessoa Jurídica (PJ).');
    }
    const clienteUser = db.usuarios.find((u) => u.idUsuario === payload.Cliente_Usuario_idUsuario);
    if (!clienteUser || clienteUser.tipoUsuario !== 'PESSOA_JURIDICA') {
      throw new Error('Locação de Caçamba é permitida exclusivamente para clientes Pessoa Jurídica (PJ).');
    }
    if (!payload.quantidade_cacambas || payload.quantidade_cacambas < 1) {
      throw new Error('Informe a quantidade de caçambas (mínimo 1).');
    }
    if (!payload.prazo_locacao_dias || payload.prazo_locacao_dias < 1) {
      throw new Error('Informe o prazo de locação em dias (mínimo 1).');
    }
  }

  if (payload.materiais.length === 0) {
    throw new Error('Vincule pelo menos um material reciclável à Ordem de Serviço.');
  }

  for (const m of payload.materiais) {
    if (!m.tipo.trim()) throw new Error('Informe o tipo do material.');
    if (!Number.isFinite(m.peso_kg) || m.peso_kg <= 0) {
      throw new Error(`Peso inválido para o material "${m.tipo}".`);
    }
    if (!Number.isFinite(m.peso_perdido_kg) || m.peso_perdido_kg < 0) {
      throw new Error(`Peso perdido inválido para "${m.tipo}".`);
    }
    if (!Number.isFinite(m.valor_custo_kg) || m.valor_custo_kg < 0) {
      throw new Error(`Valor de custo/kg inválido para "${m.tipo}".`);
    }
    if (!Number.isFinite(m.valor_venda_kg) || m.valor_venda_kg < 0) {
      throw new Error(`Valor de venda/kg inválido para "${m.tipo}".`);
    }
  }
}

export function createServiceOrder(
  db: ReciclAgresteDatabase,
  payload: OrdemServicoPayload
): ReciclAgresteDatabase {
  validateServiceOrderPayload(db, payload);
  if (payload.status === 'FINALIZADA') throw new Error('Uma nova ordem não pode nascer finalizada.');

  const id_os = Math.max(100, ...db.ordensServico.map((o) => o.id_os)) + 1;
  let nextMatId = nextId(db.materiais, (m) => m.id_material);
  let nextLinkId = nextId(db.ordemServicoMateriais, (l) => l.id_os_material);

  const updatedMateriais = [...db.materiais];
  const newLinks = [];

  for (const item of payload.materiais) {
    if (item.id_material) {
      const idx = updatedMateriais.findIndex((m) => m.id_material === item.id_material);
      if (idx >= 0) {
        updatedMateriais[idx] = {
          ...updatedMateriais[idx],
          tipo: item.tipo.trim(),
          peso_kg: item.peso_kg,
          peso_perdido_kg: item.peso_perdido_kg,
          valor_custo_kg: item.valor_custo_kg,
          valor_venda_kg: item.valor_venda_kg,
          status: item.status,
          data_movimentacao: todayISO(),
        };
        newLinks.push({
          id_os_material: nextLinkId++,
          ordem_servico_id_os: id_os,
          material_id_material: item.id_material,
        });
        continue;
      }
    }

    const newMatId = nextMatId++;
    updatedMateriais.push({
      id_material: newMatId,
      tipo: item.tipo.trim(),
      peso_kg: item.peso_kg,
      peso_perdido_kg: item.peso_perdido_kg,
      valor_custo_kg: item.valor_custo_kg,
      valor_venda_kg: item.valor_venda_kg,
      status: item.status,
      data_movimentacao: todayISO(),
    });
    newLinks.push({
      id_os_material: nextLinkId++,
      ordem_servico_id_os: id_os,
      material_id_material: newMatId,
    });
  }

  const newOs: OrdemServico = {
    id_os,
    data_abertura: todayISO(),
    data_conclusao: payload.status === 'CONCLUIDA' || payload.status === 'CANCELADA' ? todayISO() : null,
    tipo: payload.tipo,
    status: payload.status,
    Funcionario_idFuncionario: payload.Funcionario_idFuncionario,
    Cliente_Usuario_idUsuario: payload.Cliente_Usuario_idUsuario,
    Endereco_idEndereco: payload.Endereco_idEndereco,
    quantidade_cacambas: payload.tipo === 'LOCACAO_CACAMBA' ? payload.quantidade_cacambas : null,
    prazo_locacao_dias: payload.tipo === 'LOCACAO_CACAMBA' ? payload.prazo_locacao_dias : null,
    observacoes: payload.observacoes.trim(),
    motivo_cancelamento: payload.status === 'CANCELADA' ? (payload.motivo_cancelamento ?? '').trim() : '',
  };

  return {
    ...db,
    materiais: updatedMateriais,
    ordensServico: [newOs, ...db.ordensServico],
    ordemServicoMateriais: [...db.ordemServicoMateriais, ...newLinks],
  };
}

export function updateServiceOrder(
  db: ReciclAgresteDatabase,
  id_os: number,
  payload: OrdemServicoPayload
): ReciclAgresteDatabase {
  const existing = db.ordensServico.find((o) => o.id_os === id_os);
  if (!existing) throw new Error('Ordem de Serviço não encontrada.');
  assertNotFinalized(existing);
  validateServiceOrderPayload(db, payload);

  let nextMatId = nextId(db.materiais, (m) => m.id_material);
  let nextLinkId = nextId(db.ordemServicoMateriais, (l) => l.id_os_material);

  const updatedMateriais = [...db.materiais];
  const keptLinks = db.ordemServicoMateriais.filter((l) => l.ordem_servico_id_os !== id_os);
  const newLinks = [];

  for (const item of payload.materiais) {
    if (item.id_material) {
      const idx = updatedMateriais.findIndex((m) => m.id_material === item.id_material);
      if (idx >= 0) {
        updatedMateriais[idx] = {
          ...updatedMateriais[idx],
          tipo: item.tipo.trim(),
          peso_kg: item.peso_kg,
          peso_perdido_kg: item.peso_perdido_kg,
          valor_custo_kg: item.valor_custo_kg,
          valor_venda_kg: item.valor_venda_kg,
          status: item.status,
          data_movimentacao: todayISO(),
        };
        newLinks.push({
          id_os_material: nextLinkId++,
          ordem_servico_id_os: id_os,
          material_id_material: item.id_material,
        });
        continue;
      }
    }

    const newMatId = nextMatId++;
    updatedMateriais.push({
      id_material: newMatId,
      tipo: item.tipo.trim(),
      peso_kg: item.peso_kg,
      peso_perdido_kg: item.peso_perdido_kg,
      valor_custo_kg: item.valor_custo_kg,
      valor_venda_kg: item.valor_venda_kg,
      status: item.status,
      data_movimentacao: todayISO(),
    });
    newLinks.push({
      id_os_material: nextLinkId++,
      ordem_servico_id_os: id_os,
      material_id_material: newMatId,
    });
  }

  const finished = payload.status === 'CONCLUIDA' || payload.status === 'CANCELADA';
  if (payload.status === 'FINALIZADA') {
    throw new Error('Use a ação Finalizar para travar a ordem.');
  }

  return {
    ...db,
    materiais: updatedMateriais,
    ordemServicoMateriais: [...keptLinks, ...newLinks],
    ordensServico: db.ordensServico.map((os) =>
      os.id_os === id_os
        ? {
            ...os,
            tipo: payload.tipo,
            status: payload.status,
            ...applyExecutionTimes(os, payload.status),
            data_conclusao: finished ? os.data_conclusao ?? todayISO() : null,
            Funcionario_idFuncionario: payload.Funcionario_idFuncionario,
            Cliente_Usuario_idUsuario: payload.Cliente_Usuario_idUsuario,
            Endereco_idEndereco: payload.Endereco_idEndereco,
            quantidade_cacambas:
              payload.tipo === 'LOCACAO_CACAMBA' ? payload.quantidade_cacambas : null,
            prazo_locacao_dias:
              payload.tipo === 'LOCACAO_CACAMBA' ? payload.prazo_locacao_dias : null,
            observacoes: payload.observacoes.trim(),
            motivo_cancelamento:
              payload.status === 'CANCELADA'
                ? (payload.motivo_cancelamento ?? os.motivo_cancelamento).trim()
                : '',
          }
        : os
    ),
  };
}

const LOCKED_MSG = 'Ordem finalizada: não permite mais alterações.';

function assertNotFinalized(os: OrdemServico | undefined) {
  if (os?.status === 'FINALIZADA') throw new Error(LOCKED_MSG);
}

function nowISO(): string {
  return new Date().toISOString();
}

/** Mantém inicio_execucao / fim_execucao coerentes com o status da OS. */
function applyExecutionTimes(os: OrdemServico, nextStatus: StatusOs) {
  const inicio = os.inicio_execucao ?? null;
  if (nextStatus === 'ABERTA') return { inicio_execucao: null, fim_execucao: null };
  if (nextStatus === 'EM_ANDAMENTO') return { inicio_execucao: inicio ?? nowISO(), fim_execucao: null };
  if (nextStatus === 'CONCLUIDA') {
    return { inicio_execucao: inicio, fim_execucao: os.fim_execucao ?? nowISO() };
  }
  if (nextStatus === 'FINALIZADA') {
    return { inicio_execucao: inicio, fim_execucao: os.fim_execucao ?? nowISO() };
  }
  return { inicio_execucao: inicio, fim_execucao: null };
}

/** Motorista inicia a coleta/entrega: ABERTA -> EM_ANDAMENTO registrando data e hora. */
export function startServiceOrder(db: ReciclAgresteDatabase, id_os: number): ReciclAgresteDatabase {
  const os = db.ordensServico.find((o) => o.id_os === id_os);
  if (!os) throw new Error('Ordem de Serviço não encontrada.');
  if (os.status !== 'ABERTA') throw new Error('Somente ordens abertas podem ser iniciadas.');
  return transitionServiceOrderStatus(db, id_os, 'EM_ANDAMENTO');
}

/** Reabre uma OS concluída (ex.: inconsistência) devolvendo-a para Em Andamento. */
export function reopenServiceOrder(db: ReciclAgresteDatabase, id_os: number): ReciclAgresteDatabase {
  const os = db.ordensServico.find((o) => o.id_os === id_os);
  if (!os) throw new Error('Ordem de Serviço não encontrada.');
  assertNotFinalized(os);
  if (os.status !== 'CONCLUIDA') throw new Error('Somente ordens concluídas podem ser reabertas.');
  return transitionServiceOrderStatus(db, id_os, 'EM_ANDAMENTO');
}

/** Finaliza uma OS concluída: trava definitivamente a ordem para qualquer alteração. */
export function finalizeServiceOrder(db: ReciclAgresteDatabase, id_os: number): ReciclAgresteDatabase {
  return transitionServiceOrderStatus(db, id_os, 'FINALIZADA');
}

export function transitionServiceOrderStatus(
  db: ReciclAgresteDatabase,
  id_os: number,
  nextStatus: StatusOs,
  motivoCancelamento?: string
): ReciclAgresteDatabase {
  const os = db.ordensServico.find((o) => o.id_os === id_os);
  if (!os) throw new Error('Ordem de Serviço não encontrada.');
  assertNotFinalized(os);
  if (nextStatus === 'FINALIZADA' && os.status !== 'CONCLUIDA') {
    throw new Error('Só é possível finalizar uma ordem já concluída.');
  }

  const linkedMatIds = new Set(
    db.ordemServicoMateriais
      .filter((l) => l.ordem_servico_id_os === id_os)
      .map((l) => l.material_id_material)
  );

  // Ao concluir uma OS de Venda, promove materiais vinculados para VENDIDO automaticamente se ainda em estoque
  const updatedMateriais = db.materiais.map((m) => {
    if (!linkedMatIds.has(m.id_material)) return m;
    if (nextStatus === 'CONCLUIDA' && os.tipo === 'VENDA_MATERIAL' && m.status !== 'PERDIDO') {
      return { ...m, status: 'VENDIDO' as StatusMaterial, data_movimentacao: todayISO() };
    }
    if (nextStatus === 'CONCLUIDA' && os.tipo === 'COLETA_CLIENTE' && m.status === 'BRUTO_RECEBIDO') {
      return { ...m, status: 'TRIADO' as StatusMaterial, data_movimentacao: todayISO() };
    }
    return m;
  });

  const finished =
    nextStatus === 'CONCLUIDA' || nextStatus === 'FINALIZADA' || nextStatus === 'CANCELADA';

  return {
    ...db,
    materiais: updatedMateriais,
    ordensServico: db.ordensServico.map((o) =>
      o.id_os === id_os
        ? {
            ...o,
            status: nextStatus,
            ...applyExecutionTimes(o, nextStatus),
            data_conclusao: finished ? (nextStatus === 'FINALIZADA' ? o.data_conclusao ?? todayISO() : todayISO()) : null,
            motivo_cancelamento:
              nextStatus === 'CANCELADA' ? (motivoCancelamento ?? o.motivo_cancelamento) : '',
          }
        : o
    ),
  };
}

export function deleteServiceOrder(db: ReciclAgresteDatabase, id_os: number): ReciclAgresteDatabase {
  assertNotFinalized(db.ordensServico.find((o) => o.id_os === id_os));
  return {
    ...db,
    ordensServico: db.ordensServico.filter((o) => o.id_os !== id_os),
    ordemServicoMateriais: db.ordemServicoMateriais.filter(
      (l) => l.ordem_servico_id_os !== id_os
    ),
  };
}

export function upsertStandaloneMaterial(
  db: ReciclAgresteDatabase,
  input: MaterialItemInput
): ReciclAgresteDatabase {
  if (!input.tipo.trim()) throw new Error('Informe o tipo do material.');
  if (!Number.isFinite(input.peso_kg) || input.peso_kg <= 0) {
    throw new Error('Peso deve ser maior que zero.');
  }

  if (input.id_material) {
    return {
      ...db,
      materiais: db.materiais.map((m) =>
        m.id_material === input.id_material
          ? {
              ...m,
              tipo: input.tipo.trim(),
              peso_kg: input.peso_kg,
              peso_perdido_kg: input.peso_perdido_kg,
              valor_custo_kg: input.valor_custo_kg,
              valor_venda_kg: input.valor_venda_kg,
              status: input.status,
              data_movimentacao: todayISO(),
            }
          : m
      ),
    };
  }

  const newMat: Material = {
    id_material: nextId(db.materiais, (m) => m.id_material),
    tipo: input.tipo.trim(),
    peso_kg: input.peso_kg,
    peso_perdido_kg: input.peso_perdido_kg,
    valor_custo_kg: input.valor_custo_kg,
    valor_venda_kg: input.valor_venda_kg,
    status: input.status,
    data_movimentacao: todayISO(),
  };

  return {
    ...db,
    materiais: [newMat, ...db.materiais],
  };
}

export function deleteMaterial(db: ReciclAgresteDatabase, id_material: number): ReciclAgresteDatabase {
  const vinculado = db.ordemServicoMateriais.some((l) => l.material_id_material === id_material);
  if (vinculado) {
    throw new Error('Material vinculado a uma Ordem de Serviço. Remova-o pela edição da OS.');
  }
  return {
    ...db,
    materiais: db.materiais.filter((m) => m.id_material !== id_material),
  };
}
