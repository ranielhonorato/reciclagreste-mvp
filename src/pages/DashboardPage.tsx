import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  DollarSign,
  Filter,
  Leaf,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import { useDatabase } from '../store/databaseStore';
import { computeFinancialMetrics, FinancialFilters, PeriodPreset } from '../utils/financialMetrics';
import { formatCurrency, formatWeight, TIPO_OS_LABELS } from '../utils/formatters';
import { StatusOs, TipoOs } from '../types/database';

const DEFAULT_FILTERS: FinancialFilters = {
  period: '90d',
  startDate: '',
  endDate: '',
  materialTipo: 'ALL',
  tipoOs: 'ALL',
  statusOs: 'ALL',
};

const STAGE_COLORS: Record<string, { stroke: string; dot: string }> = {
  BRUTO_RECEBIDO: { stroke: '#a8b3a0', dot: 'bg-[#a8b3a0]' },
  TRIADO: { stroke: '#4fd1b5', dot: 'bg-[#4fd1b5]' },
  TRATADO: { stroke: '#a3e04f', dot: 'bg-[#a3e04f]' },
};

export const DashboardPage: React.FC = () => {
  const { db } = useDatabase();
  const [filters, setFilters] = useState<FinancialFilters>(DEFAULT_FILTERS);

  const materialTypes = useMemo(() => {
    const set = new Set(db.materiais.map((m) => m.tipo));
    return Array.from(set).sort();
  }, [db.materiais]);

  const metrics = useMemo(() => computeFinancialMetrics(db, filters), [db, filters]);

  const maxRankRevenue = useMemo(
    () => Math.max(1, ...metrics.rankingCompleto.map((r) => r.receitaTotal)),
    [metrics.rankingCompleto]
  );

  const maxMonthlyValue = useMemo(
    () =>
      Math.max(
        1,
        ...metrics.serieMensal.map((m) => Math.max(m.receita, m.custoPerdas))
      ),
    [metrics.serieMensal]
  );

  const desviadoKg = useMemo(
    () => metrics.materiaisFiltrados.filter((m) => m.status !== 'PERDIDO').reduce((sum, m) => sum + m.peso_kg, 0),
    [metrics.materiaisFiltrados]
  );
  const aproveitamentoPercent = metrics.pesoPerdidoKg + desviadoKg > 0 ? 100 - metrics.taxaPerdaPercent : 0;

  // SVG Donut geometry for Stock Composition
  const donutSegments = useMemo(() => {
    const total = metrics.estoquePorEstagio.reduce((sum, s) => sum + s.valorEstoque, 0);
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    let accumulated = 0;

    return metrics.estoquePorEstagio.map((stg) => {
      const fraction = total > 0 ? stg.valorEstoque / total : 0;
      const dashLength = fraction * circumference;
      const offset = -accumulated;
      accumulated += dashLength;
      return {
        ...stg,
        percent: total > 0 ? fraction * 100 : 0,
        dashArray: `${dashLength} ${circumference - dashLength}`,
        dashOffset: offset,
      };
    });
  }, [metrics.estoquePorEstagio]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="nature-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white">Dashboard Financeiro</h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
              <Leaf className="h-3 w-3" /> Eco-Agreste
            </span>
          </div>
          <p className="text-sm text-emerald-100/85">
            Controle executivo de receitas, valor em estoque, perdas operacionais e desempenho de materiais.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFilters(DEFAULT_FILTERS)}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-emerald-50 shadow-2xs hover:bg-white/5"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Limpar Filtros
        </button>
      </div>

      {/* Clean Filter Bar */}
      <div className="eco-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-200">
            <Filter className="h-3.5 w-3.5 text-emerald-300" />
            Filtros
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl bg-black/25 p-1">
            {[
              { key: '7d', label: '7 dias' },
              { key: '30d', label: '30 dias' },
              { key: '90d', label: '90 dias' },
              { key: 'ALL', label: 'Tudo' },
              { key: 'CUSTOM', label: 'Personalizado' },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() =>
                  setFilters((f) => ({ ...f, period: p.key as PeriodPreset }))
                }
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  filters.period === p.key
                    ? 'bg-white/5 text-white shadow-2xs'
                    : 'text-emerald-100/85 hover:text-emerald-50'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {filters.period === 'CUSTOM' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={filters.startDate ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
                className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs"
              />
              <span className="text-xs text-emerald-200/60">até</span>
              <input
                type="date"
                value={filters.endDate ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
                className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs"
              />
            </div>
          )}

          <select
            value={filters.materialTipo}
            onChange={(e) => setFilters((f) => ({ ...f, materialTipo: e.target.value }))}
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-emerald-50 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">Todos os Materiais</option>
            {materialTypes.map((tipo) => (
              <option key={tipo} value={tipo}>
                {tipo}
              </option>
            ))}
          </select>

          <select
            value={filters.tipoOs}
            onChange={(e) => setFilters((f) => ({ ...f, tipoOs: e.target.value as TipoOs | 'ALL' }))}
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-emerald-50 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">Todos os Tipos de OS</option>
            {(Object.keys(TIPO_OS_LABELS) as TipoOs[]).map((t) => (
              <option key={t} value={t}>
                {TIPO_OS_LABELS[t]}
              </option>
            ))}
          </select>

          <select
            value={filters.statusOs}
            onChange={(e) =>
              setFilters((f) => ({ ...f, statusOs: e.target.value as StatusOs | 'ALL' }))
            }
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-emerald-50 focus:border-emerald-500 focus:outline-none"
          >
            <option value="ALL">Todos Status de OS</option>
            <option value="CONCLUIDA">Concluída</option>
            <option value="EM_ANDAMENTO">Em Andamento</option>
            <option value="ABERTA">Aberta</option>
            <option value="CANCELADA">Cancelada</option>
          </select>
        </div>
      </div>

      {/* Impacto Ambiental */}
      <section className="eco-impact relative overflow-hidden rounded-3xl p-6 text-white shadow-lg shadow-emerald-950/20 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-md">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-lime-eco">
              <Leaf className="h-3.5 w-3.5" /> Impacto ambiental
            </span>
            <h2 className="mt-3 text-2xl font-bold leading-tight sm:text-3xl">
              Material que voltou para a cadeia produtiva
            </h2>
            <p className="mt-1.5 text-sm text-emerald-100/75">
              Peso dos lotes que não foram descartados, dentro dos filtros selecionados.
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:gap-x-12">
            <div>
              <dt className="text-xs font-medium text-emerald-200/80">Desviado do aterro</dt>
              <dd className="mt-1 text-3xl font-bold tabular-nums text-lime-eco sm:text-4xl">
                {formatWeight(desviadoKg)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-emerald-200/80">Taxa de aproveitamento</dt>
              <dd className="mt-1 text-3xl font-bold tabular-nums text-lime-eco sm:text-4xl">
                {aproveitamentoPercent.toFixed(1).replace('.', ',')}%
              </dd>
            </div>
          </dl>
        </div>
        <div className="mt-6">
          <div className="h-2 overflow-hidden rounded-full bg-white/10" role="img" aria-label={`Aproveitamento de ${aproveitamentoPercent.toFixed(1)} por cento`}>
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-eco" style={{ width: `${aproveitamentoPercent}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs text-emerald-200/70">
            <span>Aproveitado</span>
            <span>{formatWeight(metrics.pesoPerdidoKg)} perdidos</span>
          </div>
        </div>
      </section>

      {/* 4 Clean KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="eco-dark p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
              Receita de Vendas
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-white tabular-nums">
            {formatCurrency(metrics.receitaVendas)}
          </div>
          <p className="mt-1 text-xs text-emerald-200/80 tabular-nums">
            Custo dos lotes vendidos: {formatCurrency(metrics.custoAquisicaoVendas)}
          </p>
        </div>

        <div className="eco-dark p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
              Valor em Estoque
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
              <Boxes className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-white tabular-nums">
            {formatCurrency(metrics.valorEmEstoque)}
          </div>
          <p className="mt-1 text-xs text-emerald-200/80 tabular-nums">
            Volume disponível: {formatWeight(metrics.pesoEmEstoqueKg)}
          </p>
        </div>

        <div className="eco-dark p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
              Custo de Itens Perdidos
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-rose-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-rose-200 tabular-nums">
            {formatCurrency(metrics.custoItensPerdidos)}
          </div>
          <p className="mt-1 text-xs text-emerald-200/80 tabular-nums">
            {formatWeight(metrics.pesoPerdidoKg)} perdidos ({metrics.taxaPerdaPercent.toFixed(1)}% de quebra)
          </p>
        </div>

        <div className="eco-dark p-5 text-white">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
              Resultado Operacional
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-emerald-300">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-white tabular-nums">
            {formatCurrency(metrics.resultadoOperacional)}
          </div>
          <p className="mt-1 text-xs text-emerald-200/80 tabular-nums">
            {metrics.totalOsFiltradas} OS no filtro · {metrics.osAbertasOuAndamento} em aberto
          </p>
        </div>
      </div>

      {/* Central Analytics */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Mais Vendidos vs Menos Vendidos */}
        <div className="eco-dark p-6 text-white lg:col-span-6">
          <h2 className="text-base font-bold text-white">
            Itens Mais Vendidos vs. Menos Vendidos
          </h2>
          <p className="mt-0.5 text-xs text-emerald-200/80">
            Comparativo por receita faturada e volume (kg) dentro do filtro selecionado.
          </p>

          {metrics.rankingCompleto.length === 0 ? (
            <div className="mt-8 rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-emerald-200/60">
              Nenhuma venda registrada para os filtros atuais.
            </div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-lime-eco">
                  <ArrowUpRight className="h-4 w-4" />
                  Mais Vendidos
                </div>
                {metrics.maisVendidos.map((item) => (
                  <div
                    key={`top-${item.tipo}`}
                    className="space-y-1.5 rounded-xl border border-white/10 bg-white/5 p-3"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span className="truncate">{item.tipo}</span>
                      <span className="text-lime-eco tabular-nums">
                        {formatCurrency(item.receitaTotal)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-eco"
                        style={{
                          width: `${Math.max(8, (item.receitaTotal / maxRankRevenue) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-emerald-200/80 tabular-nums">
                      <span>{formatWeight(item.pesoVendidoKg)}</span>
                      <span>Margem: {formatCurrency(item.lucroBruto)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <ArrowDownRight className="h-4 w-4" />
                  Menos Vendidos
                </div>
                {metrics.menosVendidos.map((item) => (
                  <div
                    key={`low-${item.tipo}`}
                    className="space-y-1.5 rounded-xl border border-white/10 bg-white/5 p-3"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span className="truncate">{item.tipo}</span>
                      <span className="text-amber-200 tabular-nums">
                        {formatCurrency(item.receitaTotal)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-amber-300"
                        style={{
                          width: `${Math.max(8, (item.receitaTotal / maxRankRevenue) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-emerald-200/80 tabular-nums">
                      <span>{formatWeight(item.pesoVendidoKg)}</span>
                      <span>Margem: {formatCurrency(item.lucroBruto)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Monthly Revenue vs Losses + SVG Donut Stock Composition */}
        <div className="flex flex-col justify-between gap-6 eco-dark p-6 text-white lg:col-span-6">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">
                  Receita vs. Custo de Perdas
                </h2>
                <p className="text-xs text-emerald-200/80">Evolução mensal no período filtrado</p>
              </div>
              <div className="flex items-center gap-3 text-xs font-medium">
                <span className="flex items-center gap-1 text-emerald-100/85">
                  <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400" /> Receita
                </span>
                <span className="flex items-center gap-1 text-emerald-100/85">
                  <span className="h-2.5 w-2.5 rounded-xs bg-rose-400" /> Perdas
                </span>
              </div>
            </div>

            {metrics.serieMensal.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-emerald-200/60">
                Sem movimentações no período selecionado.
              </div>
            ) : (
              <div className="mt-5 flex h-36 items-end gap-4 border-b border-white/10 pb-2">
                {metrics.serieMensal.map((point) => (
                  <div key={point.monthKey} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="flex h-28 w-full items-end justify-center gap-1.5">
                      <div
                        className="w-6 rounded-t-md bg-gradient-to-t from-emerald-400 to-lime-eco transition-all"
                        style={{
                          height: `${Math.max(6, (point.receita / maxMonthlyValue) * 100)}%`,
                        }}
                        title={`Receita: ${formatCurrency(point.receita)}`}
                      />
                      <div
                        className="w-6 rounded-t-md bg-rose-400 transition-all"
                        style={{
                          height: `${Math.max(
                            point.custoPerdas > 0 ? 6 : 0,
                            (point.custoPerdas / maxMonthlyValue) * 100
                          )}%`,
                        }}
                        title={`Perdas: ${formatCurrency(point.custoPerdas)}`}
                      />
                    </div>
                    <span className="text-xs font-medium text-emerald-200/80">
                      {point.monthLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SVG Donut + Breakdown */}
          <div className="border-t border-white/10 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">
              Composição do Valor em Estoque por Estágio
            </h3>
            <div className="mt-3 flex flex-col items-center gap-5 sm:flex-row">
              <div className="relative h-28 w-28 shrink-0">
                <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
                  <circle
                    cx="55"
                    cy="55"
                    r="44"
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="14"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.status}
                      cx="55"
                      cy="55"
                      r="44"
                      fill="none"
                      stroke={STAGE_COLORS[seg.status].stroke}
                      strokeWidth="14"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] font-medium text-emerald-200/60">Estoque</span>
                  <span className="text-xs font-bold text-white tabular-nums">
                    {formatWeight(metrics.pesoEmEstoqueKg)}
                  </span>
                </div>
              </div>

              <div className="grid flex-1 gap-2.5 sm:grid-cols-3">
                {donutSegments.map((stg) => (
                  <div key={stg.status} className="rounded-xl bg-white/5 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-100/85">
                      <span className={`h-2 w-2 rounded-full ${STAGE_COLORS[stg.status].dot}`} />
                      <span className="truncate">{stg.label}</span>
                    </div>
                    <div className="mt-1 text-sm font-bold text-white tabular-nums">
                      {formatCurrency(stg.valorEstoque)}
                    </div>
                    <div className="text-xs text-emerald-200/80 tabular-nums">
                      {formatWeight(stg.pesoKg)} ({stg.percent.toFixed(0)}%)
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full Sales Ranking Table */}
      <div className="overflow-hidden eco-dark text-white">
        <div className="border-b border-white/10 bg-white/5 px-6 py-4">
          <h2 className="text-sm font-bold text-white">
            Detalhamento Completo por Tipo de Material Vendido
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 bg-white/5 text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
              <tr>
                <th className="px-6 py-3">Posição</th>
                <th className="px-6 py-3">Material</th>
                <th className="px-6 py-3 text-right">Peso Vendido</th>
                <th className="px-6 py-3 text-right">Custo Aquisição</th>
                <th className="px-6 py-3 text-right">Receita Total</th>
                <th className="px-6 py-3 text-right">Lucro Bruto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 tabular-nums">
              {metrics.rankingCompleto.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-emerald-200/70">
                    Nenhum item vendido encontrado para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                metrics.rankingCompleto.map((item, idx) => (
                  <tr key={item.tipo} className="hover:bg-white/5">
                    <td className="px-6 py-3 font-mono text-xs text-emerald-300/70">#{idx + 1}</td>
                    <td className="px-6 py-3 font-semibold text-white">{item.tipo}</td>
                    <td className="px-6 py-3 text-right text-emerald-50">
                      {formatWeight(item.pesoVendidoKg)}
                    </td>
                    <td className="px-6 py-3 text-right text-emerald-100/80">
                      {formatCurrency(item.custoTotal)}
                    </td>
                    <td className="px-6 py-3 text-right font-semibold text-white">
                      {formatCurrency(item.receitaTotal)}
                    </td>
                    <td className="px-6 py-3 text-right font-semibold text-lime-eco">
                      {formatCurrency(item.lucroBruto)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
