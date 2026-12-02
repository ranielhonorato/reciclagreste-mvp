import { Material, ReciclAgresteDatabase, StatusMaterial, StatusOs, TipoOs } from '../types/database';

export type PeriodPreset = '7d' | '30d' | '90d' | 'ALL' | 'CUSTOM';

export interface FinancialFilters {
  period: PeriodPreset;
  startDate?: string;
  endDate?: string;
  materialTipo: string; // 'ALL' or specific tipo
  tipoOs: TipoOs | 'ALL';
  statusOs: StatusOs | 'ALL';
}

export interface MaterialSalesRankItem {
  tipo: string;
  pesoVendidoKg: number;
  receitaTotal: number;
  custoTotal: number;
  lucroBruto: number;
  lotesVendidos: number;
}

export interface StockStageBreakdown {
  status: Extract<StatusMaterial, 'BRUTO_RECEBIDO' | 'TRIADO' | 'TRATADO'>;
  label: string;
  pesoKg: number;
  valorEstoque: number;
  lotesCount: number;
}

export interface MonthlyFlowPoint {
  monthKey: string;
  monthLabel: string;
  receita: number;
  custoPerdas: number;
  pesoVendidoKg: number;
}

export interface FinancialDashboardMetrics {
  receitaVendas: number;
  custoAquisicaoVendas: number;
  valorEmEstoque: number;
  pesoEmEstoqueKg: number;
  custoItensPerdidos: number;
  pesoPerdidoKg: number;
  taxaPerdaPercent: number;
  resultadoOperacional: number;
  totalOsFiltradas: number;
  osAbertasOuAndamento: number;
  rankingCompleto: MaterialSalesRankItem[];
  maisVendidos: MaterialSalesRankItem[];
  menosVendidos: MaterialSalesRankItem[];
  estoquePorEstagio: StockStageBreakdown[];
  serieMensal: MonthlyFlowPoint[];
  materiaisFiltrados: Material[];
}

function getDateWindow(filters: FinancialFilters, referenceDate = new Date()): { start: string | null; end: string | null } {
  if (filters.period === 'ALL') {
    return { start: null, end: null };
  }
  if (filters.period === 'CUSTOM') {
    return {
      start: filters.startDate || null,
      end: filters.endDate || null,
    };
  }

  const days = filters.period === '7d' ? 7 : filters.period === '30d' ? 30 : 90;
  const end = referenceDate.toISOString().slice(0, 10);
  const startDt = new Date(referenceDate);
  startDt.setDate(startDt.getDate() - days);
  return { start: startDt.toISOString().slice(0, 10), end };
}

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const idx = Number(m) - 1;
  return `${months[idx] ?? m}/${y.slice(2)}`;
}

export function computeFinancialMetrics(
  db: ReciclAgresteDatabase,
  filters: FinancialFilters,
  referenceDate = new Date()
): FinancialDashboardMetrics {
  const { start, end } = getDateWindow(filters, referenceDate);

  const ordensFiltradas = db.ordensServico.filter((os) => {
    if (filters.tipoOs !== 'ALL' && os.tipo !== filters.tipoOs) return false;
    if (filters.statusOs !== 'ALL' && os.status !== filters.statusOs) return false;
    if (start && os.data_abertura < start) return false;
    if (end && os.data_abertura > end) return false;
    return true;
  });

  const hasOsFilter = filters.tipoOs !== 'ALL' || filters.statusOs !== 'ALL';
  const materialIdsPermitidosPorOs = new Set<number>();
  if (hasOsFilter) {
    const osIds = new Set(ordensFiltradas.map((o) => o.id_os));
    for (const link of db.ordemServicoMateriais) {
      if (osIds.has(link.ordem_servico_id_os)) {
        materialIdsPermitidosPorOs.add(link.material_id_material);
      }
    }
  }

  const materiaisFiltrados = db.materiais.filter((mat) => {
    if (hasOsFilter && !materialIdsPermitidosPorOs.has(mat.id_material)) return false;
    if (filters.materialTipo !== 'ALL' && mat.tipo !== filters.materialTipo) return false;
    if (start && mat.data_movimentacao < start) return false;
    if (end && mat.data_movimentacao > end) return false;
    return true;
  });

  let receitaVendas = 0;
  let custoAquisicaoVendas = 0;
  let valorEmEstoque = 0;
  let pesoEmEstoqueKg = 0;
  let custoItensPerdidos = 0;
  let pesoPerdidoKg = 0;
  let pesoAproveitadoKg = 0;

  const salesByType = new Map<string, MaterialSalesRankItem>();
  const stageMap = new Map<
    Extract<StatusMaterial, 'BRUTO_RECEBIDO' | 'TRIADO' | 'TRATADO'>,
    StockStageBreakdown
  >([
    ['BRUTO_RECEBIDO', { status: 'BRUTO_RECEBIDO', label: 'Bruto Recebido', pesoKg: 0, valorEstoque: 0, lotesCount: 0 }],
    ['TRIADO', { status: 'TRIADO', label: 'Triado', pesoKg: 0, valorEstoque: 0, lotesCount: 0 }],
    ['TRATADO', { status: 'TRATADO', label: 'Tratado / Enfardado', pesoKg: 0, valorEstoque: 0, lotesCount: 0 }],
  ]);

  const monthMap = new Map<string, MonthlyFlowPoint>();

  const ensureMonth = (dateStr: string) => {
    const key = dateStr.slice(0, 7);
    let item = monthMap.get(key);
    if (!item) {
      item = {
        monthKey: key,
        monthLabel: formatMonthLabel(key),
        receita: 0,
        custoPerdas: 0,
        pesoVendidoKg: 0,
      };
      monthMap.set(key, item);
    }
    return item;
  };

  for (const mat of materiaisFiltrados) {
    const monthEntry = ensureMonth(mat.data_movimentacao);

    if (mat.status === 'VENDIDO') {
      const receita = mat.peso_kg * mat.valor_venda_kg;
      const custo = mat.peso_kg * mat.valor_custo_kg;
      const perdaTriagemCusto = mat.peso_perdido_kg * mat.valor_custo_kg;

      receitaVendas += receita;
      custoAquisicaoVendas += custo;
      custoItensPerdidos += perdaTriagemCusto;
      pesoPerdidoKg += mat.peso_perdido_kg;
      pesoAproveitadoKg += mat.peso_kg;

      monthEntry.receita += receita;
      monthEntry.custoPerdas += perdaTriagemCusto;
      monthEntry.pesoVendidoKg += mat.peso_kg;

      const current = salesByType.get(mat.tipo) ?? {
        tipo: mat.tipo,
        pesoVendidoKg: 0,
        receitaTotal: 0,
        custoTotal: 0,
        lucroBruto: 0,
        lotesVendidos: 0,
      };
      current.pesoVendidoKg += mat.peso_kg;
      current.receitaTotal += receita;
      current.custoTotal += custo;
      current.lucroBruto += receita - custo;
      current.lotesVendidos += 1;
      salesByType.set(mat.tipo, current);
    } else if (mat.status === 'PERDIDO') {
      const perdaTotal = mat.peso_kg * mat.valor_custo_kg;
      custoItensPerdidos += perdaTotal;
      pesoPerdidoKg += mat.peso_kg;
      monthEntry.custoPerdas += perdaTotal;
    } else {
      // Estoque ativo (BRUTO_RECEBIDO, TRIADO, TRATADO)
      const valorLote = mat.peso_kg * mat.valor_venda_kg;
      const perdaTriagemCusto = mat.peso_perdido_kg * mat.valor_custo_kg;

      valorEmEstoque += valorLote;
      pesoEmEstoqueKg += mat.peso_kg;
      pesoAproveitadoKg += mat.peso_kg;
      custoItensPerdidos += perdaTriagemCusto;
      pesoPerdidoKg += mat.peso_perdido_kg;
      monthEntry.custoPerdas += perdaTriagemCusto;

      const stg = stageMap.get(mat.status);
      if (stg) {
        stg.pesoKg += mat.peso_kg;
        stg.valorEstoque += valorLote;
        stg.lotesCount += 1;
      }
    }
  }

  const rankingCompleto = Array.from(salesByType.values()).sort(
    (a, b) => b.receitaTotal - a.receitaTotal || b.pesoVendidoKg - a.pesoVendidoKg
  );

  const maisVendidos = rankingCompleto.slice(0, 3);
  const menosVendidos = [...rankingCompleto]
    .sort((a, b) => a.receitaTotal - b.receitaTotal || a.pesoVendidoKg - b.pesoVendidoKg)
    .slice(0, 3);

  const totalMovimentadoKg = pesoAproveitadoKg + pesoPerdidoKg;
  const taxaPerdaPercent = totalMovimentadoKg > 0 ? (pesoPerdidoKg / totalMovimentadoKg) * 100 : 0;

  const resultadoOperacional = receitaVendas - custoAquisicaoVendas - custoItensPerdidos;

  const serieMensal = Array.from(monthMap.values()).sort((a, b) =>
    a.monthKey.localeCompare(b.monthKey)
  );

  return {
    receitaVendas,
    custoAquisicaoVendas,
    valorEmEstoque,
    pesoEmEstoqueKg,
    custoItensPerdidos,
    pesoPerdidoKg,
    taxaPerdaPercent,
    resultadoOperacional,
    totalOsFiltradas: ordensFiltradas.length,
    osAbertasOuAndamento: ordensFiltradas.filter(
      (o) => o.status === 'ABERTA' || o.status === 'EM_ANDAMENTO'
    ).length,
    rankingCompleto,
    maisVendidos,
    menosVendidos,
    estoquePorEstagio: Array.from(stageMap.values()),
    serieMensal,
    materiaisFiltrados,
  };
}
