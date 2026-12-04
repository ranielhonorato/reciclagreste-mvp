import { beforeAll, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { createInitialSeed } from '../data/seed';
import * as ops from '../store/databaseOperations';
import { createSchema, loadFromSqlite, saveToSqlite, tableCount, TABLES } from '../db/sqliteMapper';

let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await initSqlJs();
});

function freshDb() {
  const sqlDb = new SQL.Database();
  createSchema(sqlDb);
  return sqlDb;
}

describe('SQLite (sql.js)', () => {
  it('cria as 13 tabelas do modelo', () => {
    const sqlDb = freshDb();
    expect(tableCount(sqlDb)).toBe(13);
    expect(TABLES).toHaveLength(13);
  });

  it('grava o seed em todas as tabelas e relê idêntico', () => {
    const sqlDb = freshDb();
    const seed = createInitialSeed();
    saveToSqlite(sqlDb, seed);
    for (const spec of TABLES) {
      const n = Number(sqlDb.exec(`SELECT COUNT(*) FROM ${spec.table}`)[0].values[0][0]);
      expect(n).toBe((seed[spec.key] as unknown[]).length);
    }
    const back = loadFromSqlite(sqlDb);
    expect(back.ordensServico.map((o) => o.id_os)).toEqual(seed.ordensServico.map((o) => o.id_os).sort((a, b) => a - b));
    const os = back.ordensServico.find((o) => o.id_os === 112)!;
    const orig = seed.ordensServico.find((o) => o.id_os === 112)!;
    expect(os.inicio_execucao).toBe(orig.inicio_execucao);
    expect(os.status).toBe('CONCLUIDA');
    expect(back.permissoes.find((p) => p.codigoTela === 'ORDENS_SERVICO' && p.Cargo_idCargo === 5)!.ocultarValores).toBe(true);
  });

  it('persiste alterações das operações do app (editar, excluir, finalizar)', () => {
    const sqlDb = freshDb();
    let state = createInitialSeed();
    saveToSqlite(sqlDb, state);

    state = ops.startServiceOrder(state, 107);
    saveToSqlite(sqlDb, state);
    expect(loadFromSqlite(sqlDb).ordensServico.find((o) => o.id_os === 107)!.status).toBe('EM_ANDAMENTO');

    state = ops.finalizeServiceOrder(state, 112);
    saveToSqlite(sqlDb, state);
    expect(loadFromSqlite(sqlDb).ordensServico.find((o) => o.id_os === 112)!.status).toBe('FINALIZADA');

    state = ops.deleteServiceOrder(state, 110);
    saveToSqlite(sqlDb, state);
    expect(loadFromSqlite(sqlDb).ordensServico.some((o) => o.id_os === 110)).toBe(false);
  });

  it('o banco recusa locação de caçamba para Pessoa Física (trigger) e desfaz a transação', () => {
    const sqlDb = freshDb();
    const state = createInitialSeed();
    saveToSqlite(sqlDb, state);
    const bad = structuredClone(state);
    const os = bad.ordensServico.find((o) => o.tipo === 'COLETA_CLIENTE' && o.status === 'ABERTA')!;
    os.tipo = 'LOCACAO_CACAMBA'; // cliente PF
    os.Cliente_Usuario_idUsuario = bad.pessoasFisicas[0].Usuario_idUsuario;
    expect(() => saveToSqlite(sqlDb, bad)).toThrow(/Pessoa Jur/);
    expect(loadFromSqlite(sqlDb).ordensServico.find((o) => o.id_os === os.id_os)!.tipo).toBe('COLETA_CLIENTE');
  });

  it('o banco impede alterar OS finalizada, CPF duplicado e chave estrangeira inválida', () => {
    const sqlDb = freshDb();
    const state = ops.finalizeServiceOrder(createInitialSeed(), 112);
    saveToSqlite(sqlDb, state);

    const edited = structuredClone(state);
    edited.ordensServico.find((o) => o.id_os === 112)!.observacoes = 'tentativa';
    expect(() => saveToSqlite(sqlDb, edited)).toThrow(/finalizada/i);

    const dup = structuredClone(state);
    dup.funcionarios[1].cpf = dup.funcionarios[0].cpf;
    expect(() => saveToSqlite(sqlDb, dup)).toThrow(/UNIQUE/i);

    const orphan = structuredClone(state);
    orphan.ordensServico.find((o) => o.id_os === 107)!.Funcionario_idFuncionario = 9999;
    expect(() => saveToSqlite(sqlDb, orphan)).toThrow(/chave estrangeira/i);

    // continua consistente após as recusas
    expect(loadFromSqlite(sqlDb).ordensServico.find((o) => o.id_os === 107)!.Funcionario_idFuncionario).toBe(5);
  });

  it('exporta um arquivo SQLite válido que pode ser reaberto', () => {
    const sqlDb = freshDb();
    saveToSqlite(sqlDb, createInitialSeed());
    const bytes = sqlDb.export();
    const reopened = new SQL.Database(bytes);
    expect(loadFromSqlite(reopened).cargos.length).toBe(createInitialSeed().cargos.length);
  });
  it('grava horários de funcionário nas tabelas Horarios e RegistrosDeHorarios', () => {
    const sqlDb = freshDb();
    let state = createInitialSeed();
    saveToSqlite(sqlDb, state);
    state = ops.addEmployeeSchedule(state, 3, {
      data: '2026-12-01', entrada: '07:00', saidaAlmoco: '', voltaAlmoco: '', saida: '13:00',
    });
    saveToSqlite(sqlDb, state);
    const back = loadFromSqlite(sqlDb);
    const reg = back.registrosHorarios.find((r) => r.Funcionario_idFuncionario === 3)!;
    expect(back.horarios.find((h) => h.idHorarios === reg.idHorarios)!.saida).toBe('13:00');
  });
});
