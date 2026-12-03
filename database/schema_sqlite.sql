-- ============================================================================
-- ReciclAgreste - Schema SQLite (usado pelo app no navegador via sql.js)
-- Mesmo modelo das 13 tabelas do schema MySQL, com FOREIGN KEYs, UNIQUEs,
-- CHECKs de domínio e um TRIGGER que impõe "locação de caçamba só para PJ".
-- Pode ser aberto em qualquer cliente SQLite (ex.: DB Browser for SQLite) após
-- usar o botão "Exportar banco (.sqlite)" dentro do sistema.
-- ============================================================================

CREATE TABLE IF NOT EXISTS Cargo (
  idCargo INTEGER PRIMARY KEY,
  nomeCargo TEXT NOT NULL UNIQUE,
  valorSalario REAL NOT NULL CHECK (valorSalario >= 0),
  descricao TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS CargoPermissao (
  idPermissao INTEGER PRIMARY KEY,
  Cargo_idCargo INTEGER NOT NULL,
  codigoTela TEXT NOT NULL CHECK (codigoTela IN
    ('DASHBOARD','CLIENTES','FUNCIONARIOS','CARGOS','ORDENS_SERVICO','MOTORISTA','PERMISSOES')),
  podeVisualizar INTEGER NOT NULL DEFAULT 0 CHECK (podeVisualizar IN (0,1)),
  podeCriar INTEGER NOT NULL DEFAULT 0 CHECK (podeCriar IN (0,1)),
  podeEditar INTEGER NOT NULL DEFAULT 0 CHECK (podeEditar IN (0,1)),
  podeExcluir INTEGER NOT NULL DEFAULT 0 CHECK (podeExcluir IN (0,1)),
  ocultarValores INTEGER NOT NULL DEFAULT 0 CHECK (ocultarValores IN (0,1)),
  UNIQUE (Cargo_idCargo, codigoTela),
  FOREIGN KEY (Cargo_idCargo) REFERENCES Cargo (idCargo) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS Usuario (
  idUsuario INTEGER PRIMARY KEY,
  tipoUsuario TEXT NOT NULL CHECK (tipoUsuario IN ('FUNCIONARIO','PESSOA_FISICA','PESSOA_JURIDICA')),
  email TEXT UNIQUE,
  senha TEXT,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1)),
  criadoEm TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS Endereco (
  idEndereco INTEGER PRIMARY KEY,
  logradouro TEXT NOT NULL,
  numero TEXT NOT NULL,
  complemento TEXT NOT NULL DEFAULT '',
  bairro TEXT NOT NULL,
  cidade TEXT NOT NULL,
  estado TEXT NOT NULL,
  cep TEXT NOT NULL,
  Usuario_idUsuario INTEGER NOT NULL,
  FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS Telefone (
  idTelefone INTEGER PRIMARY KEY,
  numeroTelefone TEXT NOT NULL,
  Usuario_idUsuario INTEGER NOT NULL,
  FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS Funcionario (
  idFuncionario INTEGER PRIMARY KEY,
  nomeCompleto TEXT NOT NULL,
  cpf TEXT NOT NULL UNIQUE,
  matricula TEXT UNIQUE,
  Usuario_idUsuario INTEGER NOT NULL,
  Cargo_idCargo INTEGER NOT NULL,
  FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (Cargo_idCargo) REFERENCES Cargo (idCargo) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS Horarios (
  idHorarios INTEGER PRIMARY KEY,
  entrada TEXT,
  saidaAlmoco TEXT,
  voltaAlmoco TEXT,
  saida TEXT
);

CREATE TABLE IF NOT EXISTS RegistrosDeHorarios (
  idRegistroHorario INTEGER PRIMARY KEY,
  idHorarios INTEGER NOT NULL,
  data TEXT NOT NULL,
  Funcionario_idFuncionario INTEGER NOT NULL,
  FOREIGN KEY (idHorarios) REFERENCES Horarios (idHorarios) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (Funcionario_idFuncionario) REFERENCES Funcionario (idFuncionario) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS tb_pessoa_fisica (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  data_nascimento TEXT NOT NULL,
  email TEXT NOT NULL,
  cpf TEXT NOT NULL UNIQUE,
  Usuario_idUsuario INTEGER NOT NULL,
  FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS tb_pessoa_juridica (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  cnpj TEXT NOT NULL UNIQUE,
  Usuario_idUsuario INTEGER NOT NULL,
  FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS material (
  id_material INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL,
  peso_kg REAL NOT NULL CHECK (peso_kg >= 0),
  peso_perdido_kg REAL NOT NULL DEFAULT 0 CHECK (peso_perdido_kg >= 0),
  valor_custo_kg REAL NOT NULL DEFAULT 0 CHECK (valor_custo_kg >= 0),
  valor_venda_kg REAL NOT NULL DEFAULT 0 CHECK (valor_venda_kg >= 0),
  status TEXT NOT NULL DEFAULT 'BRUTO_RECEBIDO'
    CHECK (status IN ('BRUTO_RECEBIDO','TRIADO','TRATADO','VENDIDO','PERDIDO')),
  data_movimentacao TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ordem_servico (
  id_os INTEGER PRIMARY KEY,
  data_abertura TEXT NOT NULL,
  data_conclusao TEXT,
  tipo TEXT NOT NULL
    CHECK (tipo IN ('COLETA_CLIENTE','LOCACAO_CACAMBA','RECEBIMENTO_TERCEIRO','VENDA_MATERIAL')),
  status TEXT NOT NULL DEFAULT 'ABERTA'
    CHECK (status IN ('ABERTA','EM_ANDAMENTO','CONCLUIDA','FINALIZADA','CANCELADA')),
  Funcionario_idFuncionario INTEGER NOT NULL,
  Cliente_Usuario_idUsuario INTEGER,
  Endereco_idEndereco INTEGER,
  quantidade_cacambas INTEGER CHECK (quantidade_cacambas IS NULL OR quantidade_cacambas > 0),
  prazo_locacao_dias INTEGER CHECK (prazo_locacao_dias IS NULL OR prazo_locacao_dias > 0),
  observacoes TEXT NOT NULL DEFAULT '',
  motivo_cancelamento TEXT NOT NULL DEFAULT '',
  inicio_execucao TEXT,
  fim_execucao TEXT,
  FOREIGN KEY (Funcionario_idFuncionario) REFERENCES Funcionario (idFuncionario) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (Cliente_Usuario_idUsuario) REFERENCES Usuario (idUsuario) ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY (Endereco_idEndereco) REFERENCES Endereco (idEndereco) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS ordem_servico_material (
  id_os_material INTEGER PRIMARY KEY,
  material_id_material INTEGER NOT NULL,
  ordem_servico_id_os INTEGER NOT NULL,
  UNIQUE (ordem_servico_id_os, material_id_material),
  FOREIGN KEY (material_id_material) REFERENCES material (id_material) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (ordem_servico_id_os) REFERENCES ordem_servico (id_os) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_os_funcionario ON ordem_servico (Funcionario_idFuncionario);
CREATE INDEX IF NOT EXISTS idx_os_cliente ON ordem_servico (Cliente_Usuario_idUsuario);
CREATE INDEX IF NOT EXISTS idx_os_status ON ordem_servico (status);
CREATE INDEX IF NOT EXISTS idx_endereco_usuario ON Endereco (Usuario_idUsuario);
CREATE INDEX IF NOT EXISTS idx_telefone_usuario ON Telefone (Usuario_idUsuario);

-- Regra de negócio: locação de caçamba somente para cliente Pessoa Jurídica.
CREATE TRIGGER IF NOT EXISTS trg_locacao_somente_pj_ins
BEFORE INSERT ON ordem_servico
WHEN NEW.tipo = 'LOCACAO_CACAMBA'
 AND NOT EXISTS (SELECT 1 FROM tb_pessoa_juridica WHERE Usuario_idUsuario = NEW.Cliente_Usuario_idUsuario)
BEGIN
  SELECT RAISE(ABORT, 'Locação de caçamba é permitida somente para Pessoa Jurídica.');
END;

CREATE TRIGGER IF NOT EXISTS trg_locacao_somente_pj_upd
BEFORE UPDATE ON ordem_servico
WHEN NEW.tipo = 'LOCACAO_CACAMBA'
 AND NOT EXISTS (SELECT 1 FROM tb_pessoa_juridica WHERE Usuario_idUsuario = NEW.Cliente_Usuario_idUsuario)
BEGIN
  SELECT RAISE(ABORT, 'Locação de caçamba é permitida somente para Pessoa Jurídica.');
END;

-- Ordem finalizada não pode mais ser alterada nem excluída.
CREATE TRIGGER IF NOT EXISTS trg_os_finalizada_imutavel
BEFORE UPDATE ON ordem_servico
WHEN OLD.status = 'FINALIZADA'
BEGIN
  SELECT RAISE(ABORT, 'Ordem finalizada: não permite mais alterações.');
END;

CREATE TRIGGER IF NOT EXISTS trg_os_finalizada_sem_exclusao
BEFORE DELETE ON ordem_servico
WHEN OLD.status = 'FINALIZADA'
BEGIN
  SELECT RAISE(ABORT, 'Ordem finalizada: não permite exclusão.');
END;
