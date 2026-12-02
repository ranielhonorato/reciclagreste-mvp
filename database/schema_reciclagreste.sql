-- ============================================================================
-- ReciclAgreste - Sistema de Gestão de Reciclagem
-- Script DDL MySQL 8+ baseado no diagrama DIAGRAMA_ATUAL_16-11-26.mwb (3FN)
-- Estendido para suportar Autenticação, RBAC (Permissões), Fluxo de OS
-- (Coleta, Locação de Caçamba PJ, Recebimento e Venda) e Controle Financeiro.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS reciclagreste
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE reciclagreste;

-- 1. Tabela base de Cargos
CREATE TABLE Cargo (
  idCargo INT NOT NULL AUTO_INCREMENT,
  nomeCargo VARCHAR(100) NOT NULL,
  valorSalario DOUBLE NOT NULL,
  descricao TEXT NOT NULL,
  PRIMARY KEY (idCargo),
  UNIQUE KEY uq_cargo_nome (nomeCargo)
) ENGINE=InnoDB;

-- 2. Matriz de Permissões por Cargo (RBAC dinâmico por tela e ação)
CREATE TABLE CargoPermissao (
  idPermissao INT NOT NULL AUTO_INCREMENT,
  Cargo_idCargo INT NOT NULL,
  codigoTela ENUM(
    'DASHBOARD',
    'CLIENTES',
    'FUNCIONARIOS',
    'CARGOS',
    'ORDENS_SERVICO',
    'MOTORISTA',
    'PERMISSOES'
  ) NOT NULL,
  podeVisualizar TINYINT(1) NOT NULL DEFAULT 0,
  podeCriar TINYINT(1) NOT NULL DEFAULT 0,
  podeEditar TINYINT(1) NOT NULL DEFAULT 0,
  podeExcluir TINYINT(1) NOT NULL DEFAULT 0,
  -- Só vale para ORDENS_SERVICO: oculta valores em R$ das ordens de serviço
  ocultarValores TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (idPermissao),
  UNIQUE KEY uq_cargo_tela (Cargo_idCargo, codigoTela),
  CONSTRAINT fk_CargoPermissao_Cargo
    FOREIGN KEY (Cargo_idCargo) REFERENCES Cargo (idCargo)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 3. Superclasse Usuario (centraliza Endereços, Telefones, Autenticação e Perfis)
CREATE TABLE Usuario (
  idUsuario INT NOT NULL AUTO_INCREMENT,
  tipoUsuario ENUM('FUNCIONARIO', 'PESSOA_FISICA', 'PESSOA_JURIDICA') NOT NULL,
  email VARCHAR(150) NULL,
  senhaHash VARCHAR(255) NULL,
  ativo TINYINT(1) NOT NULL DEFAULT 1,
  criadoEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (idUsuario),
  UNIQUE KEY uq_usuario_email (email)
) ENGINE=InnoDB;

-- 4. Endereços vinculados a Usuario (1:N)
CREATE TABLE Endereco (
  idEndereco INT NOT NULL AUTO_INCREMENT,
  logradouro TEXT NOT NULL,
  numero TEXT NOT NULL,
  complemento TEXT NULL,
  bairro TEXT NOT NULL,
  cidade TEXT NOT NULL,
  estado TEXT NOT NULL,
  cep TEXT NOT NULL,
  Usuario_idUsuario INT NOT NULL,
  PRIMARY KEY (idEndereco),
  INDEX fk_Endereco_Usuario1_idx (Usuario_idUsuario),
  CONSTRAINT fk_Endereco_Usuario1
    FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 5. Telefones vinculados a Usuario (1:N)
CREATE TABLE Telefone (
  idTelefone INT NOT NULL AUTO_INCREMENT,
  numeroTelefone VARCHAR(11) NOT NULL,
  Usuario_idUsuario INT NOT NULL,
  PRIMARY KEY (idTelefone),
  INDEX fk_Telefone_Usuario1_idx (Usuario_idUsuario),
  CONSTRAINT fk_Telefone_Usuario1
    FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 6. Funcionários (especialização de Usuario + vínculo obrigatório a Cargo)
CREATE TABLE Funcionario (
  idFuncionario INT NOT NULL AUTO_INCREMENT,
  nomeCompleto VARCHAR(100) NOT NULL,
  cpf VARCHAR(11) NOT NULL,
  matricula VARCHAR(10) NULL,
  Usuario_idUsuario INT NOT NULL,
  Cargo_idCargo INT NOT NULL,
  PRIMARY KEY (idFuncionario),
  UNIQUE KEY uq_funcionario_cpf (cpf),
  UNIQUE KEY uq_funcionario_matricula (matricula),
  INDEX fk_Funcionario_Usuario1_idx (Usuario_idUsuario),
  INDEX fk_Funcionario_Cargo1_idx (Cargo_idCargo),
  CONSTRAINT fk_Funcionario_Usuario1
    FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_Funcionario_Cargo1
    FOREIGN KEY (Cargo_idCargo) REFERENCES Cargo (idCargo)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 7. Horários padrão e Registros de Horários (do diagrama original)
CREATE TABLE Horarios (
  idHorarios INT NOT NULL AUTO_INCREMENT,
  entrada VARCHAR(5) NULL,
  saidaAlmoco VARCHAR(5) NULL,
  voltaAlmoco VARCHAR(5) NULL,
  saida VARCHAR(5) NULL,
  PRIMARY KEY (idHorarios)
) ENGINE=InnoDB;

CREATE TABLE RegistrosDeHorarios (
  idRegistroHorario INT NOT NULL AUTO_INCREMENT,
  idHorarios INT NOT NULL,
  data DATE NOT NULL,
  Funcionario_idFuncionario INT NOT NULL,
  PRIMARY KEY (idRegistroHorario),
  INDEX fk_RegistrosDeHorarios_Horarios_idx (idHorarios),
  INDEX fk_RegistrosDeHorarios_Funcionario1_idx (Funcionario_idFuncionario),
  CONSTRAINT fk_RegistrosDeHorarios_Horarios
    FOREIGN KEY (idHorarios) REFERENCES Horarios (idHorarios)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_RegistrosDeHorarios_Funcionario1
    FOREIGN KEY (Funcionario_idFuncionario) REFERENCES Funcionario (idFuncionario)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 8. Clientes Pessoa Física
CREATE TABLE tb_pessoa_fisica (
  id INT NOT NULL AUTO_INCREMENT,
  nome VARCHAR(100) NOT NULL,
  data_nascimento DATE NOT NULL,
  email VARCHAR(150) NOT NULL,
  cpf VARCHAR(11) NOT NULL,
  Usuario_idUsuario INT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pf_cpf (cpf),
  INDEX fk_tb_pessoa_fisica_Usuario1_idx (Usuario_idUsuario),
  CONSTRAINT fk_tb_pessoa_fisica_Usuario1
    FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 9. Clientes Pessoa Jurídica
CREATE TABLE tb_pessoa_juridica (
  id INT NOT NULL AUTO_INCREMENT,
  nome VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL,
  cnpj VARCHAR(14) NOT NULL,
  Usuario_idUsuario INT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_pj_cnpj (cnpj),
  INDEX fk_tb_pessoa_juridica_Usuario1_idx (Usuario_idUsuario),
  CONSTRAINT fk_tb_pessoa_juridica_Usuario1
    FOREIGN KEY (Usuario_idUsuario) REFERENCES Usuario (idUsuario)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 10. Materiais Recicláveis (com valoração de custo, venda e perdas)
CREATE TABLE material (
  id_material INT NOT NULL AUTO_INCREMENT,
  tipo VARCHAR(100) NOT NULL,
  peso_kg DECIMAL(10,3) NOT NULL,
  peso_perdido_kg DECIMAL(10,3) NOT NULL DEFAULT 0.000,
  valor_custo_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  valor_venda_kg DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  status ENUM('BRUTO_RECEBIDO', 'TRIADO', 'TRATADO', 'VENDIDO', 'PERDIDO') NOT NULL DEFAULT 'BRUTO_RECEBIDO',
  data_movimentacao DATE NOT NULL DEFAULT (CURRENT_DATE),
  PRIMARY KEY (id_material)
) ENGINE=InnoDB;

-- 11. Ordens de Serviço / Solicitações de Retirada
CREATE TABLE ordem_servico (
  id_os INT NOT NULL AUTO_INCREMENT,
  data_abertura DATE NOT NULL DEFAULT (CURRENT_DATE),
  data_conclusao DATE NULL,
  tipo ENUM('COLETA_CLIENTE', 'LOCACAO_CACAMBA', 'RECEBIMENTO_TERCEIRO', 'VENDA_MATERIAL') NOT NULL,
  status ENUM('ABERTA', 'EM_ANDAMENTO', 'CONCLUIDA', 'FINALIZADA', 'CANCELADA') NOT NULL DEFAULT 'ABERTA',
  Funcionario_idFuncionario INT NOT NULL,
  Cliente_Usuario_idUsuario INT NULL,
  Endereco_idEndereco INT NULL,
  quantidade_cacambas INT NULL,
  prazo_locacao_dias INT NULL,
  observacoes TEXT NULL,
  motivo_cancelamento TEXT NULL,
  -- Registro do motorista: início e fim da coleta/entrega
  inicio_execucao DATETIME NULL,
  fim_execucao DATETIME NULL,
  PRIMARY KEY (id_os),
  INDEX fk_ordem_servico_Funcionario1_idx (Funcionario_idFuncionario),
  INDEX fk_ordem_servico_Cliente_idx (Cliente_Usuario_idUsuario),
  CONSTRAINT fk_ordem_servico_Funcionario1
    FOREIGN KEY (Funcionario_idFuncionario) REFERENCES Funcionario (idFuncionario)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_ordem_servico_Cliente
    FOREIGN KEY (Cliente_Usuario_idUsuario) REFERENCES Usuario (idUsuario)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_ordem_servico_Endereco
    FOREIGN KEY (Endereco_idEndereco) REFERENCES Endereco (idEndereco)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 12. Tabela associativa Ordem de Serviço x Material
CREATE TABLE ordem_servico_material (
  id_os_material INT NOT NULL AUTO_INCREMENT,
  material_id_material INT NOT NULL,
  ordem_servico_id_os INT NOT NULL,
  PRIMARY KEY (id_os_material),
  UNIQUE KEY uq_os_material (ordem_servico_id_os, material_id_material),
  INDEX fk_ordem_servico_material_material1_idx (material_id_material),
  INDEX fk_ordem_servico_material_ordem_servico1_idx (ordem_servico_id_os),
  CONSTRAINT fk_ordem_servico_material_material1
    FOREIGN KEY (material_id_material) REFERENCES material (id_material)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_ordem_servico_material_ordem_servico1
    FOREIGN KEY (ordem_servico_id_os) REFERENCES ordem_servico (id_os)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;
