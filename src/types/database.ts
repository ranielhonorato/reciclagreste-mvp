export type TipoUsuario = 'FUNCIONARIO' | 'PESSOA_FISICA' | 'PESSOA_JURIDICA';

export type ScreenKey =
  | 'DASHBOARD'
  | 'CLIENTES'
  | 'FUNCIONARIOS'
  | 'CARGOS'
  | 'ORDENS_SERVICO'
  | 'MOTORISTA'
  | 'PERMISSOES';

export type StatusMaterial =
  | 'BRUTO_RECEBIDO'
  | 'TRIADO'
  | 'TRATADO'
  | 'VENDIDO'
  | 'PERDIDO';

export type TipoOs =
  | 'COLETA_CLIENTE'
  | 'LOCACAO_CACAMBA'
  | 'RECEBIMENTO_TERCEIRO'
  | 'VENDA_MATERIAL';

export type StatusOs = 'ABERTA' | 'EM_ANDAMENTO' | 'CONCLUIDA' | 'FINALIZADA' | 'CANCELADA';

export interface Cargo {
  idCargo: number;
  nomeCargo: string;
  valorSalario: number;
  descricao: string;
}

export interface CargoPermissao {
  idPermissao: number;
  Cargo_idCargo: number;
  codigoTela: ScreenKey;
  podeVisualizar: boolean;
  podeCriar: boolean;
  podeEditar: boolean;
  podeExcluir: boolean;
  /** Só tem efeito em ORDENS_SERVICO: oculta valores (R$) das ordens de serviço. */
  ocultarValores?: boolean;
}

export interface Usuario {
  idUsuario: number;
  tipoUsuario: TipoUsuario;
  email: string;
  senha: string;
  ativo: boolean;
  criadoEm: string;
}

export interface Endereco {
  idEndereco: number;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
  Usuario_idUsuario: number;
}

export interface Telefone {
  idTelefone: number;
  numeroTelefone: string;
  Usuario_idUsuario: number;
}

export interface Funcionario {
  idFuncionario: number;
  nomeCompleto: string;
  cpf: string;
  matricula: string;
  Usuario_idUsuario: number;
  Cargo_idCargo: number;
}

export interface Horarios {
  idHorarios: number;
  entrada: string;
  saidaAlmoco: string;
  voltaAlmoco: string;
  saida: string;
}

export interface RegistrosDeHorarios {
  idRegistroHorario: number;
  idHorarios: number;
  data: string;
  Funcionario_idFuncionario: number;
}

export interface PessoaFisica {
  id: number;
  nome: string;
  data_nascimento: string;
  email: string;
  cpf: string;
  Usuario_idUsuario: number;
}

export interface PessoaJuridica {
  id: number;
  nome: string;
  email: string;
  cnpj: string;
  Usuario_idUsuario: number;
}

export interface Material {
  id_material: number;
  tipo: string;
  peso_kg: number;
  peso_perdido_kg: number;
  valor_custo_kg: number;
  valor_venda_kg: number;
  status: StatusMaterial;
  data_movimentacao: string;
}

export interface OrdemServico {
  id_os: number;
  data_abertura: string;
  data_conclusao: string | null;
  tipo: TipoOs;
  status: StatusOs;
  Funcionario_idFuncionario: number;
  Cliente_Usuario_idUsuario: number | null;
  Endereco_idEndereco: number | null;
  quantidade_cacambas: number | null;
  prazo_locacao_dias: number | null;
  observacoes: string;
  motivo_cancelamento: string;
  /** Data/hora (ISO) em que o motorista iniciou a coleta/entrega. */
  inicio_execucao?: string | null;
  /** Data/hora (ISO) em que a ordem foi finalizada. */
  fim_execucao?: string | null;
}

export interface OrdemServicoMaterial {
  id_os_material: number;
  material_id_material: number;
  ordem_servico_id_os: number;
}

export interface ReciclAgresteDatabase {
  cargos: Cargo[];
  permissoes: CargoPermissao[];
  usuarios: Usuario[];
  enderecos: Endereco[];
  telefones: Telefone[];
  funcionarios: Funcionario[];
  horarios: Horarios[];
  registrosHorarios: RegistrosDeHorarios[];
  pessoasFisicas: PessoaFisica[];
  pessoasJuridicas: PessoaJuridica[];
  materiais: Material[];
  ordensServico: OrdemServico[];
  ordemServicoMateriais: OrdemServicoMaterial[];
}

export interface AuthSession {
  idUsuario: number;
  idFuncionario: number | null;
  idCargo: number | null;
  nomeExibicao: string;
  email: string;
  nomeCargo: string;
}

export interface ScreenDefinition {
  key: ScreenKey;
  label: string;
  path: string;
  description: string;
}

export const SCREEN_DEFINITIONS: ScreenDefinition[] = [
  {
    key: 'DASHBOARD',
    label: 'Dashboard Financeiro',
    path: '/dashboard',
    description: 'KPIs financeiros, itens mais/menos vendidos, valor em estoque e perdas.',
  },
  {
    key: 'MOTORISTA',
    label: 'Área do Motorista',
    path: '/motorista',
    description: 'Coletas e locações atribuídas ao motorista, rota no Maps, início/fim e relatório de tempos.',
  },
  {
    key: 'ORDENS_SERVICO',
    label: 'Ordens de Serviço & Retirada',
    path: '/ordens-servico',
    description: 'Fluxo de solicitações de coleta, caçambas, triagem e vendas de materiais.',
  },
  {
    key: 'CLIENTES',
    label: 'Clientes (PF / PJ)',
    path: '/clientes',
    description: 'Cadastro, busca, atualização e remoção de clientes Pessoa Física e Jurídica.',
  },
  {
    key: 'FUNCIONARIOS',
    label: 'Funcionários',
    path: '/funcionarios',
    description: 'Gestão da equipe, endereços, telefones e vinculação a ordens de serviço.',
  },
  {
    key: 'CARGOS',
    label: 'Cargos',
    path: '/cargos',
    description: 'Controle de cargos organizacionais, salários base e atribuições.',
  },
  {
    key: 'PERMISSOES',
    label: 'Permissões dos Cargos',
    path: '/permissoes',
    description: 'Liberação de telas e permissões operacionais para cada cargo.',
  },
];
