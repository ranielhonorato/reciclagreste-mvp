import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import type { ReciclAgresteDatabase } from '../types/database';
import { createSchema, hasData, loadFromSqlite, saveToSqlite } from './sqliteMapper';

const IDB_NAME = 'reciclagreste_sqlite';
const IDB_STORE = 'files';
const IDB_KEY = 'reciclagreste.db';

let SQL: SqlJsStatic | null = null;
let sqlDb: Database | null = null;
let flushTimer: number | undefined;
let storageWarning: string | null = null;

/* ----------------------------- IndexedDB ----------------------------- */

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbRead(): Promise<Uint8Array | null> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const req = idb.transaction(IDB_STORE).objectStore(IDB_STORE).get(IDB_KEY);
    req.onsuccess = () => resolve((req.result as Uint8Array | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbWrite(bytes: Uint8Array): Promise<void> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(bytes, IDB_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(): Promise<void> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(IDB_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/* ------------------------------- WASM ------------------------------- */

async function loadWasmBinary(): Promise<ArrayBuffer | undefined> {
  // Build de arquivo único (artefato): o .wasm vem embutido como data URI.
  if (wasmUrl.startsWith('data:')) {
    const bin = atob(wasmUrl.slice(wasmUrl.indexOf(',') + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  return undefined;
}

/* ------------------------------ API ------------------------------ */

/**
 * Abre o SQLite (sql.js/WASM), restaura o arquivo salvo no IndexedDB e devolve o estado atual.
 * Se não houver banco salvo, usa `fallback()` (migração do localStorage antigo ou seed) e grava nas tabelas.
 */
export async function openSqlite(fallback: () => ReciclAgresteDatabase): Promise<ReciclAgresteDatabase> {
  const wasmBinary = await loadWasmBinary();
  SQL = await initSqlJs(wasmBinary ? { wasmBinary } : { locateFile: () => wasmUrl });

  let saved: Uint8Array | null = null;
  try {
    saved = await idbRead();
  } catch {
    storageWarning = 'Este navegador não permite salvar o banco (IndexedDB indisponível): os dados valem só nesta sessão.';
  }

  if (saved) {
    try {
      sqlDb = new SQL.Database(saved);
      createSchema(sqlDb); // idempotente: cria tabelas/triggers que faltarem em versões antigas
      if (hasData(sqlDb)) return loadFromSqlite(sqlDb);
    } catch (err) {
      console.error('Arquivo SQLite salvo está inválido; recriando.', err);
      sqlDb?.close();
    }
  }

  sqlDb = new SQL.Database();
  createSchema(sqlDb);
  const initial = fallback();
  saveToSqlite(sqlDb, initial);
  scheduleFlush(0);
  return initial;
}

/** Sincroniza o estado com as tabelas SQLite. Lança erro se o banco rejeitar (FK, UNIQUE, CHECK, trigger). */
export function persistToSqlite(data: ReciclAgresteDatabase): void {
  if (!sqlDb) return;
  saveToSqlite(sqlDb, data);
  scheduleFlush(250);
}

/** Relê o estado direto do banco (usado para desfazer uma alteração rejeitada). */
export function reloadFromSqlite(): ReciclAgresteDatabase | null {
  return sqlDb ? loadFromSqlite(sqlDb) : null;
}

export function getStorageWarning(): string | null {
  return storageWarning;
}

function scheduleFlush(delay: number) {
  window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(flushNow, delay);
}

export function flushNow() {
  if (!sqlDb) return;
  window.clearTimeout(flushTimer);
  try {
    const bytes = sqlDb.export(); // atenção: export() reinicia os PRAGMAs da conexão
    sqlDb.run('PRAGMA foreign_keys = ON;');
    idbWrite(bytes).catch(() => {
      storageWarning = 'Não foi possível salvar o banco no navegador.';
    });
  } catch (err) {
    console.error('Falha ao exportar o banco SQLite', err);
  }
}

/** Arquivo .sqlite para download (abre no DB Browser for SQLite, DBeaver etc.). */
export function exportSqliteFile(): Uint8Array | null {
  if (!sqlDb) return null;
  const bytes = sqlDb.export();
  sqlDb.run('PRAGMA foreign_keys = ON;');
  return bytes;
}

export async function resetSqliteStorage(): Promise<void> {
  try {
    await idbDelete();
  } catch {
    /* ignora */
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushNow();
  });
}
