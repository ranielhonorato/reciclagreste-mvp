import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flag,
  MapPin,
  Navigation,
  Phone,
  Play,
  Timer,
  Truck,
} from 'lucide-react';
import { useDatabase } from '../store/databaseStore';
import { Endereco, OrdemServico, TipoOs } from '../types/database';
import { ConfirmDialog } from '../components/Common/ConfirmDialog';
import { ReadOnlyBanner } from '../components/Common/ReadOnlyBanner';
import { formatCEP, formatPhone, STATUS_OS_LABELS, TIPO_OS_LABELS } from '../utils/formatters';

const DRIVER_TYPES: TipoOs[] = ['COLETA_CLIENTE', 'LOCACAO_CACAMBA'];

const STATUS_BADGE = {
  ABERTA: 'bg-info/10 text-info border-info/30',
  EM_ANDAMENTO: 'bg-warn/10 text-warn border-warn/30',
  CONCLUIDA: 'bg-ok/15 text-ok border-line-2',
  FINALIZADA: 'bg-ok/15 text-ok border-line-2',
  CANCELADA: 'bg-bad/10 text-bad border-bad/30',
} as const;

function formatAddress(e: Endereco): string {
  const rua = [e.logradouro, e.numero].filter(Boolean).join(', ');
  const local = [e.bairro, [e.cidade, e.estado].filter(Boolean).join(' - ')].filter(Boolean).join(', ');
  return [rua, local, e.cep ? formatCEP(e.cep) : ''].filter(Boolean).join(' · ');
}

function mapsSearchUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function mapsRouteUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m} min`;
  return `${h}h ${String(m).padStart(2, '0')}min`;
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function durationMs(os: OrdemServico): number | null {
  if (!os.inicio_execucao || !os.fim_execucao) return null;
  const ms = new Date(os.fim_execucao).getTime() - new Date(os.inicio_execucao).getTime();
  return Number.isFinite(ms) && ms >= 0 ? ms : null;
}

export const DriverPage: React.FC = () => {
  const { db, session, canAction, startServiceOrder, transitionServiceOrderStatus } = useDatabase();

  const canOperate = canAction('MOTORISTA', 'podeEditar');
  const myId = session?.idFuncionario ?? null;

  const [tab, setTab] = useState<'ordens' | 'relatorio'>('ordens');
  const [driverId, setDriverId] = useState<number | null>(() => {
    const hasOpen = (id: number | null) =>
      db.ordensServico.some(
        (o) =>
          o.Funcionario_idFuncionario === id &&
          DRIVER_TYPES.includes(o.tipo) &&
          (o.status === 'ABERTA' || o.status === 'EM_ANDAMENTO')
      );
    if (myId !== null && hasOpen(myId)) return myId;
    const motoristaCargo = db.cargos.find((c) => c.nomeCargo.toLowerCase() === 'motorista');
    const firstDriver = db.funcionarios.find(
      (f) => f.Cargo_idCargo === motoristaCargo?.idCargo && hasOpen(f.idFuncionario)
    );
    return firstDriver?.idFuncionario ?? myId ?? db.funcionarios[0]?.idFuncionario ?? null;
  });
  const [reportDriver, setReportDriver] = useState<number | 'ALL'>('ALL');
  const [period, setPeriod] = useState<'7' | '30' | 'ALL'>('30');
  const [finishing, setFinishing] = useState<OrdemServico | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Atualiza o cronômetro das ordens em andamento a cada 30s
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, []);

  // Quem gerencia a tela (Editar) pode acompanhar qualquer motorista; os demais só veem as próprias ordens.
  const viewingId = canOperate ? driverId : myId;
  const isOwn = viewingId !== null && viewingId === myId;
  const canAct = canOperate && (isOwn || canAction('MOTORISTA', 'podeCriar'));

  const empName = (id: number) => db.funcionarios.find((f) => f.idFuncionario === id)?.nomeCompleto ?? '—';

  const clientInfo = (os: OrdemServico) => {
    const uid = os.Cliente_Usuario_idUsuario;
    if (!uid) return { nome: 'Interno / Avulso', telefone: null as string | null };
    const pf = db.pessoasFisicas.find((p) => p.Usuario_idUsuario === uid);
    const pj = db.pessoasJuridicas.find((p) => p.Usuario_idUsuario === uid);
    const tel = db.telefones.find((t) => t.Usuario_idUsuario === uid)?.numeroTelefone ?? null;
    return { nome: pf?.nome ?? pj?.nome ?? 'Cliente', telefone: tel };
  };

  const addressOf = (os: OrdemServico): Endereco | null => {
    if (os.Endereco_idEndereco) {
      const e = db.enderecos.find((x) => x.idEndereco === os.Endereco_idEndereco);
      if (e) return e;
    }
    if (os.Cliente_Usuario_idUsuario) {
      return db.enderecos.find((x) => x.Usuario_idUsuario === os.Cliente_Usuario_idUsuario) ?? null;
    }
    return null;
  };

  const myOrders = useMemo(() => {
    return db.ordensServico
      .filter(
        (o) =>
          o.Funcionario_idFuncionario === viewingId &&
          DRIVER_TYPES.includes(o.tipo) &&
          (o.status === 'ABERTA' || o.status === 'EM_ANDAMENTO')
      )
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'EM_ANDAMENTO' ? -1 : 1;
        return a.data_abertura.localeCompare(b.data_abertura);
      });
  }, [db.ordensServico, viewingId]);

  const doneToday = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return db.ordensServico.filter(
      (o) =>
        o.Funcionario_idFuncionario === viewingId &&
        (o.status === 'CONCLUIDA' || o.status === 'FINALIZADA') &&
        o.fim_execucao &&
        new Date(o.fim_execucao).getTime() >= start.getTime()
    ).length;
  }, [db.ordensServico, viewingId]);

  const toStart = myOrders.filter((o) => o.status === 'ABERTA').length;
  const running = myOrders.filter((o) => o.status === 'EM_ANDAMENTO').length;

  const handleStart = (os: OrdemServico) => {
    setError(null);
    try {
      startServiceOrder(os.id_os);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível iniciar a ordem.');
    }
  };

  const handleFinish = () => {
    if (!finishing) return;
    try {
      transitionServiceOrderStatus(finishing.id_os, 'CONCLUIDA');
      setFinishing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível finalizar a ordem.');
      setFinishing(null);
    }
  };

  // ---- Relatório
  const report = useMemo(() => {
    const limit =
      period === 'ALL' ? 0 : Date.now() - Number(period) * 24 * 60 * 60 * 1000;
    const rows = db.ordensServico
      .filter((o) => (o.status === 'CONCLUIDA' || o.status === 'FINALIZADA') && durationMs(o) !== null)
      .filter((o) => reportDriver === 'ALL' || o.Funcionario_idFuncionario === reportDriver)
      .filter((o) => new Date(o.fim_execucao as string).getTime() >= limit)
      .sort((a, b) => (b.fim_execucao as string).localeCompare(a.fim_execucao as string));

    const byDriver = new Map<number, { count: number; total: number }>();
    rows.forEach((o) => {
      const cur = byDriver.get(o.Funcionario_idFuncionario) ?? { count: 0, total: 0 };
      cur.count += 1;
      cur.total += durationMs(o) ?? 0;
      byDriver.set(o.Funcionario_idFuncionario, cur);
    });
    const total = rows.reduce((acc, o) => acc + (durationMs(o) ?? 0), 0);
    return { rows, byDriver: [...byDriver.entries()], total };
  }, [db.ordensServico, period, reportDriver]);

  const fieldClass =
    'rounded-xl border border-line-2 bg-surface px-3 py-2 text-xs font-medium text-ink focus:border-emerald-500 focus:outline-none';

  return (
    <div className="space-y-6">
      <ReadOnlyBanner screen="MOTORISTA" />

      <div className="nature-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Área do Motorista</h1>
          <p className="text-sm text-ink-2">
            Suas coletas e entregas de caçamba, com rota no Maps e registro de início e fim.
          </p>
        </div>
        {canOperate && db.funcionarios.length > 1 && tab === 'ordens' && (
          <label className="flex items-center gap-2 text-xs font-medium text-ink-2">
            Motorista
            <select
              value={driverId ?? ''}
              onChange={(e) => setDriverId(Number(e.target.value))}
              className={fieldClass}
            >
              {db.funcionarios.map((f) => (
                <option key={f.idFuncionario} value={f.idFuncionario}>
                  {f.nomeCompleto}
                  {f.idFuncionario === myId ? ' (você)' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Abas */}
      <div className="inline-flex rounded-xl bg-surface-2 p-1">
        {(
          [
            ['ordens', 'Minhas Ordens', Truck],
            ['relatorio', 'Relatório de Tempos', Timer],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === key ? 'bg-surface text-ink shadow-2xs' : 'text-ink-2 hover:text-ink'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-bad/30 bg-bad/10 px-4 py-3 text-sm text-bad">{error}</div>
      )}

      {tab === 'ordens' && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: 'A iniciar', value: toStart, icon: Flag },
              { label: 'Em andamento', value: running, icon: Play },
              { label: 'Concluídas hoje', value: doneToday, icon: CheckCircle2 },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="eco-dark p-5 text-ink">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">{label}</span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-2 text-ok">
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-3 text-3xl font-bold text-ink tabular-nums">{value}</div>
              </div>
            ))}
          </div>

          {myOrders.length === 0 ? (
            <div className="eco-card p-10 text-center">
              <Truck className="mx-auto h-8 w-8 text-ink-4" />
              <h2 className="mt-3 text-base font-bold text-ink">Nenhuma ordem em aberto</h2>
              <p className="mt-1 text-sm text-ink-3">
                {viewingId === null
                  ? 'Seu usuário não está vinculado a um funcionário.'
                  : 'Quando uma coleta ou locação for atribuída, ela aparece aqui.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {myOrders.map((os) => {
                const addr = addressOf(os);
                const addrText = addr ? formatAddress(addr) : '';
                const client = clientInfo(os);
                const isRunning = os.status === 'EM_ANDAMENTO';
                const isRental = os.tipo === 'LOCACAO_CACAMBA';
                const elapsed =
                  isRunning && os.inicio_execucao ? now - new Date(os.inicio_execucao).getTime() : null;

                return (
                  <article key={os.id_os} className="eco-card flex flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-ink">OS #{os.id_os}</span>
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-ok">
                          {TIPO_OS_LABELS[os.tipo]}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[os.status]}`}
                        >
                          {STATUS_OS_LABELS[os.status]}
                        </span>
                      </div>
                    </div>

                    <div>
                      <div className="text-base font-semibold text-ink">{client.nome}</div>
                      {client.telefone && (
                        <a
                          href={`tel:${client.telefone.replace(/\D/g, '')}`}
                          className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink"
                        >
                          <Phone className="h-3 w-3" />
                          {formatPhone(client.telefone)}
                        </a>
                      )}
                    </div>

                    <div className="flex items-start gap-2 rounded-xl bg-sunk p-3 text-sm text-ink-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
                      <span>{addrText || 'Endereço não informado nesta ordem.'}</span>
                    </div>

                    {isRental && (
                      <div className="rounded-lg bg-info/10 px-3 py-1.5 text-xs font-medium text-info">
                        Entregar {os.quantidade_cacambas} caçamba(s) · locação de{' '}
                        {os.prazo_locacao_dias} dias
                      </div>
                    )}

                    {os.observacoes && <p className="text-xs leading-relaxed text-ink-3">{os.observacoes}</p>}

                    {addrText && (
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={mapsSearchUrl(addrText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-line-2 bg-surface px-3 py-2 text-xs font-semibold text-ink transition hover:bg-surface-2"
                        >
                          <MapPin className="h-3.5 w-3.5 text-ok" />
                          Abrir no Maps
                        </a>
                        <a
                          href={mapsRouteUrl(addrText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-line-2 bg-surface px-3 py-2 text-xs font-semibold text-ink transition hover:bg-surface-2"
                        >
                          <Navigation className="h-3.5 w-3.5 text-info" />
                          Traçar rota
                        </a>
                      </div>
                    )}

                    <div className="mt-auto border-t border-line pt-3">
                      {isRunning ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-sm text-ink-2">
                            <Clock className="h-4 w-4 text-warn" />
                            <span>
                              Iniciada em <strong className="text-ink">{formatDateTime(os.inicio_execucao)}</strong>
                              {elapsed !== null && (
                                <span className="text-ink-3"> · há {formatDuration(elapsed)}</span>
                              )}
                            </span>
                          </div>
                          {canAct && (
                            <button
                              type="button"
                              onClick={() => setFinishing(os)}
                              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                              Finalizar {isRental ? 'entrega' : 'coleta'}
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="text-xs text-ink-3">Aberta em {os.data_abertura.split('-').reverse().join('/')}</span>
                          {canAct && (
                            <button
                              type="button"
                              onClick={() => handleStart(os)}
                              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                            >
                              <Play className="h-4 w-4" />
                              Iniciar {isRental ? 'entrega' : 'coleta'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'relatorio' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={reportDriver}
              onChange={(e) => setReportDriver(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}
              className={fieldClass}
            >
              <option value="ALL">Todos os motoristas</option>
              {db.funcionarios.map((f) => (
                <option key={f.idFuncionario} value={f.idFuncionario}>
                  {f.nomeCompleto}
                </option>
              ))}
            </select>
            <select value={period} onChange={(e) => setPeriod(e.target.value as '7' | '30' | 'ALL')} className={fieldClass}>
              <option value="7">Últimos 7 dias</option>
              <option value="30">Últimos 30 dias</option>
              <option value="ALL">Todo o período</option>
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="eco-dark p-5 text-ink">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">Ordens concluídas</span>
              <div className="mt-3 text-3xl font-bold text-ink tabular-nums">{report.rows.length}</div>
            </div>
            <div className="eco-dark p-5 text-ink">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">Tempo total</span>
              <div className="mt-3 text-3xl font-bold text-ink tabular-nums">{formatDuration(report.total)}</div>
            </div>
            <div className="eco-dark p-5 text-ink">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">Tempo médio por ordem</span>
              <div className="mt-3 text-3xl font-bold text-ink tabular-nums">
                {report.rows.length ? formatDuration(report.total / report.rows.length) : '—'}
              </div>
            </div>
          </div>

          <div className="eco-dark overflow-hidden text-ink">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-sm font-bold text-ink">Resumo por motorista</h2>
            </div>
            {report.byDriver.length === 0 ? (
              <p className="px-5 py-6 text-sm text-ink-3">Nenhuma ordem concluída com início e fim registrados neste filtro.</p>
            ) : (
              <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-ink-3">
                  <tr>
                    <th className="px-5 py-3">Motorista</th>
                    <th className="px-5 py-3 text-right">Ordens</th>
                    <th className="px-5 py-3 text-right">Tempo total</th>
                    <th className="px-5 py-3 text-right">Média</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {report.byDriver.map(([id, v]) => (
                    <tr key={id}>
                      <td className="px-5 py-3 font-semibold text-ink">{empName(id)}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{v.count}</td>
                      <td className="px-5 py-3 text-right font-semibold text-hi tabular-nums">{formatDuration(v.total)}</td>
                      <td className="px-5 py-3 text-right text-ink-2 tabular-nums">{formatDuration(v.total / v.count)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </div>

          <div className="eco-dark overflow-hidden text-ink">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-sm font-bold text-ink">Ordens concluídas — início até a finalização</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-ink-3">
                  <tr>
                    <th className="px-5 py-3">OS</th>
                    <th className="px-5 py-3">Tipo</th>
                    <th className="px-5 py-3">Cliente</th>
                    <th className="px-5 py-3">Motorista</th>
                    <th className="px-5 py-3">Início</th>
                    <th className="px-5 py-3">Fim</th>
                    <th className="px-5 py-3 text-right">Duração</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {report.rows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-5 py-6 text-center text-ink-3">
                        Sem registros no período.
                      </td>
                    </tr>
                  )}
                  {report.rows.map((o) => (
                    <tr key={o.id_os} className="hover:bg-surface">
                      <td className="px-5 py-3 font-mono text-xs text-ink-2">#{o.id_os}</td>
                      <td className="px-5 py-3 text-ink-2">{TIPO_OS_LABELS[o.tipo]}</td>
                      <td className="px-5 py-3 text-ink">{clientInfo(o).nome}</td>
                      <td className="px-5 py-3 text-ink">{empName(o.Funcionario_idFuncionario)}</td>
                      <td className="px-5 py-3 tabular-nums text-ink-2">{formatDateTime(o.inicio_execucao)}</td>
                      <td className="px-5 py-3 tabular-nums text-ink-2">
                        {formatDateTime(o.fim_execucao)}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-hi tabular-nums">
                        {formatDuration(durationMs(o) ?? 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(finishing)}
        title="Finalizar ordem"
        message={
          finishing
            ? `Confirma a finalização da OS #${finishing.id_os}? O horário de término (${formatTime(
                new Date().toISOString()
              )}) será registrado agora.`
            : ''
        }
        confirmLabel="Finalizar"
        onCancel={() => setFinishing(null)}
        onConfirm={handleFinish}
      />
    </div>
  );
};
