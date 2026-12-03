import type { Database } from 'sql.js';
import type { ReciclAgresteDatabase } from '../types/database';
import schemaSql from '../../database/schema_sqlite.sql?raw';

type Row = Record<string, unknown>;

interface TableSpec {
  table: string;
  key: keyof ReciclAgresteDatabase;
  cols: string[];
  bools?: string[];
  nullable?: string[];
}

/** Ordem respeita as chaves estrangeiras (pais antes dos filhos). */
export const TABLES: TableSpec[] = [
  { table: 'Cargo', key: 'cargos', cols: ['idCargo', 'nomeCargo', 'valorSalario', 'descricao'] },
  {
    table: 'CargoPermissao',
    key: 'permissoes',
    cols: ['idPermissao', 'Cargo_idCargo', 'codigoTela', 'podeVisualizar', 'podeCriar', 'podeEditar', 'podeExcluir', 'ocultarValores'],
    bools: ['podeVisualizar', 'podeCriar', 'podeEditar', 'podeExcluir', 'ocultarValores'],
  },
  { table: 'Usuario', key: 'usuarios', cols: ['idUsuario', 'tipoUsuario', 'email', 'senha', 'ativo', 'criadoEm'], bools: ['ativo'] },
  {
    table: 'Endereco',
    key: 'enderecos',
    cols: ['idEndereco', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'estado', 'cep', 'Usuario_idUsuario'],
  },
  { table: 'Telefone', key: 'telefones', cols: ['idTelefone', 'numeroTelefone', 'Usuario_idUsuario'] },
  {
    table: 'Funcionario',
    key: 'funcionarios',
    cols: ['idFuncionario', 'nomeCompleto', 'cpf', 'matricula', 'Usuario_idUsuario', 'Cargo_idCargo'],
  },
  { table: 'Horarios', key: 'horarios', cols: ['idHorarios', 'entrada', 'saidaAlmoco', 'voltaAlmoco', 'saida'] },
  {
    table: 'RegistrosDeHorarios',
    key: 'registrosHorarios',
    cols: ['idRegistroHorario', 'idHorarios', 'data', 'Funcionario_idFuncionario'],
  },
  {
    table: 'tb_pessoa_fisica',
    key: 'pessoasFisicas',
    cols: ['id', 'nome', 'data_nascimento', 'email', 'cpf', 'Usuario_idUsuario'],
  },
  { table: 'tb_pessoa_juridica', key: 'pessoasJuridicas', cols: ['id', 'nome', 'email', 'cnpj', 'Usuario_idUsuario'] },
  {
    table: 'material',
    key: 'materiais',
    cols: ['id_material', 'tipo', 'peso_kg', 'peso_perdido_kg', 'valor_custo_kg', 'valor_venda_kg', 'status', 'data_movimentacao'],
  },
  {
    table: 'ordem_servico',
    key: 'ordensServico',
    cols: [
      'id_os', 'data_abertura', 'data_conclusao', 'tipo', 'status', 'Funcionario_idFuncionario',
      'Cliente_Usuario_idUsuario', 'Endereco_idEndereco', 'quantidade_cacambas', 'prazo_locacao_dias',
      'observacoes', 'motivo_cancelamento', 'inicio_execucao', 'fim_execucao',
    ],
  },
  {
    table: 'ordem_servico_material',
    key: 'ordemServicoMateriais',
    cols: ['id_os_material', 'material_id_material', 'ordem_servico_id_os'],
  },
];

/** Colunas que aceitam NULL; vazio/undefined vira NULL (ex.: matrícula opcional, datas). */
const NULLABLE = new Set([
  'email', 'senha', 'matricula', 'entrada', 'saidaAlmoco', 'voltaAlmoco', 'saida',
  'data_conclusao', 'Cliente_Usuario_idUsuario', 'Endereco_idEndereco', 'quantidade_cacambas',
  'prazo_locacao_dias', 'inicio_execucao', 'fim_execucao',
]);

export function createSchema(sqlDb: Database): void {
  sqlDb.run('PRAGMA foreign_keys = ON;');
  sqlDb.exec(schemaSql);
}

export function tableCount(sqlDb: Database): number {
  const res = sqlDb.exec("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  return Number(res[0]?.values[0]?.[0] ?? 0);
}

export function hasData(sqlDb: Database): boolean {
  const res = sqlDb.exec('SELECT COUNT(*) FROM Cargo');
  return Number(res[0]?.values[0]?.[0] ?? 0) > 0;
}

function normalize(spec: TableSpec, row: Row): (string | number | null)[] {
  return spec.cols.map((c) => {
    const v = row[c];
    if (spec.bools?.includes(c)) return v ? 1 : 0;
    if (v === undefined || v === null || (NULLABLE.has(c) && v === '')) return NULLABLE.has(c) ? null : '';
    return v as number | string;
  });
}

/**
 * Sincroniza o estado do app com as tabelas SQLite dentro de uma transação, gravando só o que mudou
 * (INSERT / UPDATE / DELETE por chave primária). As regras do banco (UNIQUE, CHECK, FOREIGN KEY e triggers,
 * como a imutabilidade de OS finalizada) são validadas pelo SQLite; se algo violar, faz ROLLBACK e lança erro.
 */
export function saveToSqlite(sqlDb: Database, data: ReciclAgresteDatabase): void {
  sqlDb.run('PRAGMA foreign_keys = OFF;'); // sincronização em bloco; integridade conferida no final
  sqlDb.run('BEGIN');
  try {
    const current = new Map<string, Map<number, string>>();
    for (const spec of TABLES) {
      const existing = new Map<number, string>();
      const stmt = sqlDb.prepare(`SELECT ${spec.cols.join(',')} FROM ${spec.table}`);
      try {
        while (stmt.step()) {
          const values = stmt.get();
          existing.set(Number(values[0]), JSON.stringify(values));
        }
      } finally {
        stmt.free();
      }
      current.set(spec.table, existing);
    }

    // 1) exclusões (filhos antes dos pais)
    for (const spec of [...TABLES].reverse()) {
      const rows = data[spec.key] as unknown as Row[];
      const keep = new Set(rows.map((r) => Number(r[spec.cols[0]])));
      for (const id of current.get(spec.table)!.keys()) {
        if (!keep.has(id)) sqlDb.run(`DELETE FROM ${spec.table} WHERE ${spec.cols[0]} = ?`, [id]);
      }
    }

    // 2) inclusões e alterações (pais antes dos filhos)
    for (const spec of TABLES) {
      const rows = data[spec.key] as unknown as Row[];
      const existing = current.get(spec.table)!;
      const pk = spec.cols[0];
      const rest = spec.cols.slice(1);
      for (const row of rows) {
        const params = normalize(spec, row);
        const id = Number(params[0]);
        const before = existing.get(id);
        if (before === undefined) {
          sqlDb.run(
            `INSERT INTO ${spec.table} (${spec.cols.join(',')}) VALUES (${spec.cols.map(() => '?').join(',')})`,
            params
          );
        } else if (before !== JSON.stringify(params)) {
          sqlDb.run(`UPDATE ${spec.table} SET ${rest.map((c) => `${c} = ?`).join(', ')} WHERE ${pk} = ?`, [
            ...params.slice(1),
            id,
          ]);
        }
      }
    }

    const violations = sqlDb.exec('PRAGMA foreign_key_check');
    if (violations.length) {
      const [table, , parent] = violations[0].values[0] as [string, number, string];
      throw new Error(`Violação de chave estrangeira em ${table} (referência a ${parent}).`);
    }
    sqlDb.run('COMMIT');
  } catch (err) {
    try {
      sqlDb.run('ROLLBACK');
    } catch {
      /* já revertido */
    }
    throw err;
  } finally {
    sqlDb.run('PRAGMA foreign_keys = ON;');
  }
}

export function loadFromSqlite(sqlDb: Database): ReciclAgresteDatabase {
  const result = {} as Record<string, unknown[]>;
  for (const spec of TABLES) {
    const stmt = sqlDb.prepare(`SELECT ${spec.cols.join(',')} FROM ${spec.table} ORDER BY ${spec.cols[0]}`);
    const rows: Row[] = [];
    try {
      while (stmt.step()) {
        const raw = stmt.getAsObject() as Row;
        const row: Row = {};
        for (const c of spec.cols) {
          const v = raw[c];
          if (spec.bools?.includes(c)) row[c] = v === 1 || v === true;
          else if (v === null && !NULLABLE.has(c)) row[c] = '';
          else if (v === null && (c === 'email' || c === 'senha' || c === 'matricula')) row[c] = '';
          else row[c] = v;
        }
        rows.push(row);
      }
    } finally {
      stmt.free();
    }
    result[spec.key as string] = rows;
  }
  return result as unknown as ReciclAgresteDatabase;
}
