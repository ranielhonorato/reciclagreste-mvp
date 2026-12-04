import { describe, expect, it } from 'vitest';
import { createInitialSeed } from '../data/seed';
import * as ops from '../store/databaseOperations';
import { computeFinancialMetrics } from '../utils/financialMetrics';
import { isValidCEP, isValidCNPJ, isValidCPF, isValidPhone } from '../utils/validators';

describe('Validadores cadastrais', () => {
  it('valida CPF, CNPJ, CEP e telefone corretamente', () => {
    expect(isValidCPF('111.222.333-44')).toBe(true);
    expect(isValidCPF('000.000.000-00')).toBe(false);
    expect(isValidCPF('12345')).toBe(false);

    expect(isValidCNPJ('12.345.678/0001-90')).toBe(true);
    expect(isValidCNPJ('11.111.111/1111-11')).toBe(false);

    expect(isValidCEP('55296-300')).toBe(true);
    expect(isValidCEP('5529')).toBe(false);

    expect(isValidPhone('(87) 99911-0001')).toBe(true);
    expect(isValidPhone('(87) 3761-2200')).toBe(true);
    expect(isValidPhone('123')).toBe(false);
  });
});

describe('Autenticação, Cargos e Permissões (RBAC)', () => {
  it('autentica usuário existente e cria operador padrão no auto-cadastro', () => {
    const db = createInitialSeed();
    const admin = ops.authenticateUser(db, 'admin@reciclagreste.com.br', '123');
    expect(admin.nomeCargo).toBe('Administrador');

    const { db: nextDb, session } = ops.registerAccount(db, {
      nomeCompleto: 'Novo Operador Teste',
      cpf: '98765432100',
      email: 'novo@reciclagreste.com.br',
      senha: '123',
    });
    expect(session.nomeCargo).toBe('Operador de Coleta');
    expect(nextDb.funcionarios.some((f) => f.cpf === '98765432100')).toBe(true);
  });

  it('bloqueia exclusão de cargo com funcionários vinculados e protege permissão do Admin', () => {
    const db = createInitialSeed();
    expect(() => ops.deleteCargo(db, 2)).toThrow(/funcionário/);
    expect(() =>
      ops.updateCargoPermission(db, 1, 'PERMISSOES', { podeVisualizar: false })
    ).toThrow(/Administrador/);

    const updated = ops.updateCargoPermission(db, 2, 'DASHBOARD', { podeVisualizar: true });
    const perms = ops.getPermissionsForCargo(updated, 2);
    expect(perms.DASHBOARD.podeVisualizar).toBe(true);
  });

  it('alterna corretamente entre Bloqueado, Apenas Visualizar e Gerenciar nas permissões', () => {
    let db = createInitialSeed();

    db = ops.setScreenPermissionMode(db, 2, 'FUNCIONARIOS', 'MANAGE');
    let perm = ops.getPermissionsForCargo(db, 2).FUNCIONARIOS;
    expect(ops.getPermissionAccessMode(perm)).toBe('MANAGE');
    expect(perm.podeVisualizar && perm.podeCriar && perm.podeEditar && perm.podeExcluir).toBe(true);

    db = ops.setScreenPermissionMode(db, 2, 'FUNCIONARIOS', 'VIEW_ONLY');
    perm = ops.getPermissionsForCargo(db, 2).FUNCIONARIOS;
    expect(ops.getPermissionAccessMode(perm)).toBe('VIEW_ONLY');
    expect(perm.podeVisualizar).toBe(true);
    expect(perm.podeCriar || perm.podeEditar || perm.podeExcluir).toBe(false);

    db = ops.setScreenPermissionMode(db, 2, 'FUNCIONARIOS', 'BLOCKED');
    perm = ops.getPermissionsForCargo(db, 2).FUNCIONARIOS;
    expect(ops.getPermissionAccessMode(perm)).toBe('BLOCKED');
    expect(perm.podeVisualizar).toBe(false);
  });
});

describe('Clientes, Funcionários e Regras de Ordem de Serviço', () => {
  it('permite cadastrar e remover cliente PF sem OS ativas, bloqueando cliente com OS ativa', () => {
    let db = createInitialSeed();
    db = ops.createClient(db, {
      tipo: 'PESSOA_FISICA',
      nome: 'Cliente Teste PF',
      email: 'teste.pf@email.com',
      documento: '12398745600',
      dataNascimento: '1995-07-10',
      enderecos: [
        {
          logradouro: 'Rua das Flores',
          numero: '10',
          bairro: 'Centro',
          cidade: 'Garanhuns',
          estado: 'PE',
          cep: '55295000',
        },
      ],
      telefones: [{ numeroTelefone: '87999001122' }],
    });
    const created = db.pessoasFisicas.find((p) => p.cpf === '12398745600');
    expect(created).toBeDefined();

    db = ops.deleteClient(db, created!.Usuario_idUsuario);
    expect(db.pessoasFisicas.some((p) => p.cpf === '12398745600')).toBe(false);

    // Usuario 5 possui OS 105 EM_ANDAMENTO
    expect(() => ops.deleteClient(db, 5)).toThrow(/ativa/);
  });

  it('restringe LOCACAO_CACAMBA exclusivamente a Pessoa Jurídica (RF36)', () => {
    const db = createInitialSeed();
    expect(() =>
      ops.createServiceOrder(db, {
        tipo: 'LOCACAO_CACAMBA',
        status: 'ABERTA',
        Funcionario_idFuncionario: 2,
        Cliente_Usuario_idUsuario: 5, // PF
        Endereco_idEndereco: 3,
        quantidade_cacambas: 2,
        prazo_locacao_dias: 10,
        observacoes: 'Tentativa PF',
        materiais: [
          {
            tipo: 'Ferro',
            peso_kg: 500,
            peso_perdido_kg: 0,
            valor_custo_kg: 0.5,
            valor_venda_kg: 1.2,
            status: 'BRUTO_RECEBIDO',
          },
        ],
      })
    ).toThrow(/Pessoa Jurídica/);

    const okDb = ops.createServiceOrder(db, {
      tipo: 'LOCACAO_CACAMBA',
      status: 'ABERTA',
      Funcionario_idFuncionario: 2,
      Cliente_Usuario_idUsuario: 8, // PJ
      Endereco_idEndereco: 6,
      quantidade_cacambas: 2,
      prazo_locacao_dias: 10,
      observacoes: 'Locação PJ válida',
      materiais: [
        {
          tipo: 'Papelão Ondulado',
          peso_kg: 500,
          peso_perdido_kg: 0,
          valor_custo_kg: 0.45,
          valor_venda_kg: 1.05,
          status: 'BRUTO_RECEBIDO',
        },
      ],
    });
    expect(okDb.ordensServico.length).toBe(db.ordensServico.length + 1);
  });

  it('permite reatribuir OS a outro funcionário', () => {
    const db = createInitialSeed();
    const updated = ops.assignOsToEmployee(db, 107, 1);
    const os107 = updated.ordensServico.find((o) => o.id_os === 107);
    expect(os107?.Funcionario_idFuncionario).toBe(1);
  });
});

describe('Motor de Métricas Financeiras (Dashboard)', () => {
  it('calcula receita, valor em estoque, custo de perdas e ranking mais/menos vendidos', () => {
    const db = createInitialSeed();
    const metrics = computeFinancialMetrics(db, {
      period: 'ALL',
      materialTipo: 'ALL',
      tipoOs: 'ALL',
      statusOs: 'ALL',
    });

    expect(metrics.receitaVendas).toBeGreaterThan(0);
    expect(metrics.valorEmEstoque).toBeGreaterThan(0);
    expect(metrics.custoItensPerdidos).toBeGreaterThan(0);
    expect(metrics.maisVendidos[0].receitaTotal).toBeGreaterThanOrEqual(
      metrics.menosVendidos[0].receitaTotal
    );

    const filteredPet = computeFinancialMetrics(db, {
      period: 'ALL',
      materialTipo: 'Plástico PET',
      tipoOs: 'ALL',
      statusOs: 'ALL',
    });
    expect(filteredPet.rankingCompleto.every((r) => r.tipo === 'Plástico PET')).toBe(true);
    expect(filteredPet.receitaVendas).toBeLessThan(metrics.receitaVendas);
  });
  it('registra início e fim da execução e calcula a duração da OS', () => {
    const db = createInitialSeed();
    const started = ops.startServiceOrder(db, 107);
    const os = started.ordensServico.find((o) => o.id_os === 107)!;
    expect(os.status).toBe('EM_ANDAMENTO');
    expect(os.inicio_execucao).toBeTruthy();
    expect(os.fim_execucao).toBeNull();
    expect(() => ops.startServiceOrder(started, 107)).toThrow();

    const done = ops.transitionServiceOrderStatus(started, 107, 'CONCLUIDA');
    const fin = done.ordensServico.find((o) => o.id_os === 107)!;
    expect(fin.fim_execucao).toBeTruthy();
    expect(fin.inicio_execucao).toBe(os.inicio_execucao);
  });

  it('permite ocultar valores das OS por cargo', () => {
    const db = createInitialSeed();
    const motorista = db.cargos.find((c) => c.nomeCargo === 'Motorista')!;
    expect(ops.getPermissionsForCargo(db, motorista.idCargo).ORDENS_SERVICO.ocultarValores).toBe(true);
    const next = ops.setOsValuesHidden(db, 1, true);
    expect(ops.getPermissionsForCargo(next, 1).ORDENS_SERVICO.ocultarValores).toBe(true);
    const back = ops.setOsValuesHidden(next, 1, false);
    expect(ops.getPermissionsForCargo(back, 1).ORDENS_SERVICO.ocultarValores).toBe(false);
  });
  it('reabre OS concluída e trava OS finalizada contra qualquer alteração', () => {
    const db = createInitialSeed();
    // OS 112 já está concluída
    const reopened = ops.reopenServiceOrder(db, 112);
    const os = reopened.ordensServico.find((o) => o.id_os === 112)!;
    expect(os.status).toBe('EM_ANDAMENTO');
    expect(os.fim_execucao).toBeNull();
    expect(os.data_conclusao).toBeNull();
    expect(() => ops.reopenServiceOrder(reopened, 112)).toThrow();

    expect(() => ops.finalizeServiceOrder(db, 107)).toThrow(); // aberta não finaliza
    const locked = ops.finalizeServiceOrder(db, 112);
    expect(locked.ordensServico.find((o) => o.id_os === 112)!.status).toBe('FINALIZADA');
    expect(() => ops.reopenServiceOrder(locked, 112)).toThrow();
    expect(() => ops.deleteServiceOrder(locked, 112)).toThrow();
    expect(() => ops.transitionServiceOrderStatus(locked, 112, 'CANCELADA')).toThrow();
    expect(() => ops.assignOsToEmployee(locked, 112, 1)).toThrow();
  });
  it('cadastra, edita e exclui horários de trabalho do funcionário', () => {
    const db = createInitialSeed();
    const base = { data: '2026-12-01', entrada: '07:00', saidaAlmoco: '11:30', voltaAlmoco: '12:30', saida: '16:00' };
    const added = ops.addEmployeeSchedule(db, 3, base);
    const reg = added.registrosHorarios.find((r) => r.Funcionario_idFuncionario === 3)!;
    expect(ops.getCurrentSchedule(added, 3)!.horario.entrada).toBe('07:00');

    expect(() => ops.addEmployeeSchedule(added, 3, base)).toThrow(/mesma data|essa data/);
    expect(() => ops.addEmployeeSchedule(db, 3, { ...base, data: '2026-12-02', saidaAlmoco: '13:00', voltaAlmoco: '12:00' })).toThrow(/ordem/);
    expect(() => ops.addEmployeeSchedule(db, 3, { ...base, data: '2026-12-02', entrada: '25:00' })).toThrow();

    const noLunch = ops.addEmployeeSchedule(db, 4, { ...base, saidaAlmoco: '', voltaAlmoco: '' });
    expect(noLunch.horarios.at(-1)!.saidaAlmoco).toBe('');

    // editar não altera o horário compartilhado de outros funcionários
    const edited = ops.updateEmployeeSchedule(db, 1, { ...base, data: db.registrosHorarios[0].data });
    expect(edited.horarios.find((h) => h.idHorarios === edited.registrosHorarios[0].idHorarios)!.entrada).toBe('07:00');
    expect(ops.getCurrentSchedule(edited, 2)!.horario.entrada).toBe('08:00');

    const removed = ops.deleteEmployeeSchedule(added, reg.idRegistroHorario);
    expect(removed.registrosHorarios.some((r) => r.idRegistroHorario === reg.idRegistroHorario)).toBe(false);
    expect(removed.horarios.some((h) => h.idHorarios === reg.idHorarios)).toBe(false);
  });
});
