import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createInitialSeed } from '../data/seed';
import {
  exportSqliteFile,
  getStorageWarning,
  openSqlite,
  persistToSqlite,
  reloadFromSqlite,
} from '../db/sqliteStorage';
import {
  AuthSession,
  CargoPermissao,
  ReciclAgresteDatabase,
  SCREEN_DEFINITIONS,
  ScreenKey,
  StatusOs,
} from '../types/database';
import * as ops from './databaseOperations';

const DB_STORAGE_KEY = 'reciclagreste_mvp_db_v1';
const SESSION_STORAGE_KEY = 'reciclagreste_mvp_session_v1';

interface DatabaseContextValue {
  db: ReciclAgresteDatabase;
  session: AuthSession | null;
  simulatedCargoId: number | null;
  effectiveCargoId: number | null;
  permissions: Record<ScreenKey, CargoPermissao>;
  canAccess: (screen: ScreenKey) => boolean;
  canAction: (screen: ScreenKey, action: 'podeCriar' | 'podeEditar' | 'podeExcluir') => boolean;
  isViewOnly: (screen: ScreenKey) => boolean;
  /** true quando o cargo efetivo não pode ver valores (R$) das Ordens de Serviço */
  hideOsValues: boolean;
  firstAllowedPath: string;
  login: (email: string, senha: string) => AuthSession;
  register: (input: { nomeCompleto: string; cpf: string; email: string; senha: string }) => AuthSession;
  logout: () => void;
  setSimulatedCargoId: (idCargo: number | null) => void;
  resetDemoData: () => void;
  dbError: string | null;
  dismissDbError: () => void;
  downloadSqlite: () => void;
  // Mutators
  createCargo: (payload: ops.CargoPayload) => void;
  updateCargo: (idCargo: number, payload: ops.CargoPayload) => void;
  deleteCargo: (idCargo: number) => void;
  updatePermission: (
    idCargo: number,
    codigoTela: ScreenKey,
    patch: Partial<
      Pick<CargoPermissao, 'podeVisualizar' | 'podeCriar' | 'podeEditar' | 'podeExcluir' | 'ocultarValores'>
    >
  ) => void;
  setPermissionMode: (
    idCargo: number,
    codigoTela: ScreenKey,
    mode: ops.PermissionAccessMode
  ) => void;
  createClient: (payload: ops.ClientPayload) => void;
  updateClient: (usuarioId: number, payload: ops.ClientPayload) => void;
  deleteClient: (usuarioId: number) => void;
  createEmployee: (payload: ops.EmployeePayload) => void;
  updateEmployee: (idFuncionario: number, payload: ops.EmployeePayload) => void;
  deleteEmployee: (idFuncionario: number) => void;
  assignOsToEmployee: (idOs: number, idFuncionario: number) => void;
  createServiceOrder: (payload: ops.OrdemServicoPayload) => void;
  updateServiceOrder: (idOs: number, payload: ops.OrdemServicoPayload) => void;
  addEmployeeSchedule: (idFuncionario: number, payload: ops.SchedulePayload) => void;
  updateEmployeeSchedule: (idRegistro: number, payload: ops.SchedulePayload) => void;
  deleteEmployeeSchedule: (idRegistro: number) => void;
  startServiceOrder: (idOs: number) => void;
  reopenServiceOrder: (idOs: number) => void;
  finalizeServiceOrder: (idOs: number) => void;
  transitionServiceOrderStatus: (idOs: number, nextStatus: StatusOs, motivo?: string) => void;
  deleteServiceOrder: (idOs: number) => void;
  upsertMaterial: (input: ops.MaterialItemInput) => void;
  deleteMaterial: (idMaterial: number) => void;
}

const DatabaseContext = createContext<DatabaseContextValue | null>(null);

/** Bancos salvos por versões anteriores: garante permissões da nova tela Motorista. */
function migrateDb(db: ReciclAgresteDatabase): ReciclAgresteDatabase {
  if (db.permissoes.some((p) => p.codigoTela === 'MOTORISTA')) return db;
  let nextId = Math.max(0, ...db.permissoes.map((p) => p.idPermissao)) + 1;
  const extra = db.cargos.map((c) => {
    const admin = c.nomeCargo.toLowerCase() === 'administrador';
    return {
      idPermissao: nextId++,
      Cargo_idCargo: c.idCargo,
      codigoTela: 'MOTORISTA' as ScreenKey,
      podeVisualizar: admin,
      podeCriar: admin,
      podeEditar: admin,
      podeExcluir: admin,
    };
  });
  return { ...db, permissoes: [...db.permissoes, ...extra] };
}

/** Banco antigo (JSON no localStorage), usado só para migrar para o SQLite na primeira abertura. */
function loadLegacyOrSeed(): ReciclAgresteDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ReciclAgresteDatabase;
      if (parsed && Array.isArray(parsed.cargos) && Array.isArray(parsed.ordensServico)) {
        localStorage.removeItem(DB_STORAGE_KEY);
        return migrateDb(parsed);
      }
    }
  } catch {
    // ignore corrupted localStorage and fallback to seed
  }
  return createInitialSeed();
}

function loadInitialSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as AuthSession;
  } catch {
    // ignore
  }
  return null;
}

let initialDb: ReciclAgresteDatabase | null = null;

/** Abre o SQLite e carrega o estado antes de renderizar o app. */
export async function bootstrapDatabase(): Promise<void> {
  initialDb = await openSqlite(loadLegacyOrSeed);
}

export const DatabaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<ReciclAgresteDatabase>(() => initialDb ?? createInitialSeed());
  const [dbError, setDbError] = useState<string | null>(getStorageWarning);
  const [session, setSession] = useState<AuthSession | null>(loadInitialSession);
  const [simulatedCargoId, setSimulatedCargoId] = useState<number | null>(null);

  // Toda alteração é gravada nas tabelas SQLite. Se o banco recusar (FK, UNIQUE, CHECK, trigger),
  // a alteração é desfeita e a mensagem do SQLite é mostrada.
  useEffect(() => {
    try {
      persistToSqlite(db);
    } catch (err) {
      const reverted = reloadFromSqlite();
      setDbError(`O banco SQLite recusou a alteração: ${err instanceof Error ? err.message : String(err)}`);
      if (reverted) setDb(reverted);
    }
  }, [db]);

  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, [session]);

  // Mantém session sincronizada caso o cargo/nome do usuário logado seja atualizado
  const syncedSession = useMemo<AuthSession | null>(() => {
    if (!session) return null;
    const func = session.idFuncionario
      ? db.funcionarios.find((f) => f.idFuncionario === session.idFuncionario)
      : undefined;
    const cargo = func
      ? db.cargos.find((c) => c.idCargo === func.Cargo_idCargo)
      : db.cargos.find((c) => c.idCargo === session.idCargo);
    const user = db.usuarios.find((u) => u.idUsuario === session.idUsuario);
    if (!user) return null;
    return {
      ...session,
      idCargo: cargo?.idCargo ?? session.idCargo,
      nomeExibicao: func?.nomeCompleto ?? session.nomeExibicao,
      email: user.email,
      nomeCargo: cargo?.nomeCargo ?? session.nomeCargo,
    };
  }, [db.cargos, db.funcionarios, db.usuarios, session]);

  const effectiveCargoId = simulatedCargoId ?? syncedSession?.idCargo ?? null;

  const permissions = useMemo(
    () => ops.getPermissionsForCargo(db, effectiveCargoId),
    [db, effectiveCargoId]
  );

  const canAccess = useCallback(
    (screen: ScreenKey) => Boolean(permissions[screen]?.podeVisualizar),
    [permissions]
  );

  const canAction = useCallback(
    (screen: ScreenKey, action: 'podeCriar' | 'podeEditar' | 'podeExcluir') =>
      Boolean(permissions[screen]?.podeVisualizar && permissions[screen]?.[action]),
    [permissions]
  );

  const isViewOnly = useCallback(
    (screen: ScreenKey) => {
      const p = permissions[screen];
      return Boolean(p?.podeVisualizar && !p.podeCriar && !p.podeEditar && !p.podeExcluir);
    },
    [permissions]
  );

  const hideOsValues = Boolean(permissions.ORDENS_SERVICO?.ocultarValores);

  const firstAllowedPath = useMemo(() => {
    const allowed = SCREEN_DEFINITIONS.find((s) => permissions[s.key]?.podeVisualizar);
    return allowed?.path ?? '/acesso-restrito';
  }, [permissions]);

  const login = useCallback(
    (email: string, senha: string) => {
      const auth = ops.authenticateUser(db, email, senha);
      setSimulatedCargoId(null);
      setSession(auth);
      return auth;
    },
    [db]
  );

  const register = useCallback(
    (input: { nomeCompleto: string; cpf: string; email: string; senha: string }) => {
      const { db: nextDb, session: auth } = ops.registerAccount(db, input);
      setDb(nextDb);
      setSimulatedCargoId(null);
      setSession(auth);
      return auth;
    },
    [db]
  );

  const logout = useCallback(() => {
    setSimulatedCargoId(null);
    setSession(null);
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeed();
    setDb(fresh);
    setSimulatedCargoId(null);
    if (session) {
      const adminAuth = ops.authenticateUser(fresh, 'admin@reciclagreste.com.br', '123');
      setSession(adminAuth);
    }
  }, [session]);

  // Executa a operação na hora (fora do render) para que erros de validação cheguem ao formulário
  // em vez de derrubar a tela. O ref garante encadeamento correto de chamadas seguidas.
  const dbRef = useRef(db);
  dbRef.current = db;
  const applyOp = (fn: (prev: ReciclAgresteDatabase) => ReciclAgresteDatabase) => {
    const next = fn(dbRef.current);
    dbRef.current = next;
    setDb(next);
  };

  const dismissDbError = useCallback(() => setDbError(null), []);

  const downloadSqlite = useCallback(() => {
    const bytes = exportSqliteFile();
    if (!bytes) return;
    const blob = new Blob([bytes as BlobPart], { type: 'application/vnd.sqlite3' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reciclagreste.sqlite';
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const value: DatabaseContextValue = {
    dbError,
    dismissDbError,
    downloadSqlite,
    db,
    session: syncedSession,
    simulatedCargoId,
    effectiveCargoId,
    permissions,
    canAccess,
    canAction,
    isViewOnly,
    hideOsValues,
    firstAllowedPath,
    login,
    register,
    logout,
    setSimulatedCargoId,
    resetDemoData,
    createCargo: (p) => applyOp((prev) => ops.createCargo(prev, p)),
    updateCargo: (id, p) => applyOp((prev) => ops.updateCargo(prev, id, p)),
    deleteCargo: (id) => applyOp((prev) => ops.deleteCargo(prev, id)),
    updatePermission: (idCargo, tela, patch) =>
      applyOp((prev) => ops.updateCargoPermission(prev, idCargo, tela, patch)),
    setPermissionMode: (idCargo, tela, mode) =>
      applyOp((prev) => ops.setScreenPermissionMode(prev, idCargo, tela, mode)),
    createClient: (p) => applyOp((prev) => ops.createClient(prev, p)),
    updateClient: (uid, p) => applyOp((prev) => ops.updateClient(prev, uid, p)),
    deleteClient: (uid) => applyOp((prev) => ops.deleteClient(prev, uid)),
    createEmployee: (p) => applyOp((prev) => ops.createEmployee(prev, p)),
    updateEmployee: (fid, p) => applyOp((prev) => ops.updateEmployee(prev, fid, p)),
    deleteEmployee: (fid) =>
      applyOp((prev) => ops.deleteEmployee(prev, fid, syncedSession?.idUsuario)),
    assignOsToEmployee: (osId, fid) => applyOp((prev) => ops.assignOsToEmployee(prev, osId, fid)),
    createServiceOrder: (p) => applyOp((prev) => ops.createServiceOrder(prev, p)),
    updateServiceOrder: (osId, p) => applyOp((prev) => ops.updateServiceOrder(prev, osId, p)),
    addEmployeeSchedule: (idFunc, payload) => applyOp((prev) => ops.addEmployeeSchedule(prev, idFunc, payload)),
    updateEmployeeSchedule: (idReg, payload) => applyOp((prev) => ops.updateEmployeeSchedule(prev, idReg, payload)),
    deleteEmployeeSchedule: (idReg) => applyOp((prev) => ops.deleteEmployeeSchedule(prev, idReg)),
    reopenServiceOrder: (osId) => applyOp((prev) => ops.reopenServiceOrder(prev, osId)),
    finalizeServiceOrder: (osId) => applyOp((prev) => ops.finalizeServiceOrder(prev, osId)),
    startServiceOrder: (osId) => applyOp((prev) => ops.startServiceOrder(prev, osId)),
    transitionServiceOrderStatus: (osId, st, motivo) =>
      applyOp((prev) => ops.transitionServiceOrderStatus(prev, osId, st, motivo)),
    deleteServiceOrder: (osId) => applyOp((prev) => ops.deleteServiceOrder(prev, osId)),
    upsertMaterial: (input) => applyOp((prev) => ops.upsertStandaloneMaterial(prev, input)),
    deleteMaterial: (idMat) => applyOp((prev) => ops.deleteMaterial(prev, idMat)),
  };

  return <DatabaseContext.Provider value={value}>{children}</DatabaseContext.Provider>;
};

export function useDatabase(): DatabaseContextValue {
  const ctx = useContext(DatabaseContext);
  if (!ctx) {
    throw new Error('useDatabase deve ser usado dentro de DatabaseProvider.');
  }
  return ctx;
}
