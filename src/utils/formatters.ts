import { onlyDigits } from './validators';
import { StatusMaterial, StatusOs, TipoOs } from '../types/database';

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const kgFormatter = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

export function formatCurrency(value: number): string {
  return brlFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatWeight(kg: number): string {
  return `${kgFormatter.format(Number.isFinite(kg) ? kg : 0)} kg`;
}

export function formatCPF(cpf: string): string {
  const d = onlyDigits(cpf).slice(0, 11);
  if (d.length !== 11) return cpf;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function formatCNPJ(cnpj: string): string {
  const d = onlyDigits(cnpj).slice(0, 14);
  if (d.length !== 14) return cnpj;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

export function formatCEP(cep: string): string {
  const d = onlyDigits(cep).slice(0, 8);
  if (d.length !== 8) return cep;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

export function formatPhone(phone: string): string {
  const d = onlyDigits(phone);
  if (d.length === 11) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  }
  if (d.length === 10) {
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  }
  return phone;
}

export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export const TIPO_OS_LABELS: Record<TipoOs, string> = {
  COLETA_CLIENTE: 'Coleta de Cliente',
  LOCACAO_CACAMBA: 'Locação de Caçamba (PJ)',
  RECEBIMENTO_TERCEIRO: 'Recebimento de Terceiro',
  VENDA_MATERIAL: 'Venda de Material',
};

export const STATUS_OS_LABELS: Record<StatusOs, string> = {
  ABERTA: 'Aberta',
  EM_ANDAMENTO: 'Em Andamento',
  CONCLUIDA: 'Concluída',
  FINALIZADA: 'Finalizada',
  CANCELADA: 'Cancelada',
};

export const STATUS_MATERIAL_LABELS: Record<StatusMaterial, string> = {
  BRUTO_RECEBIDO: 'Bruto Recebido',
  TRIADO: 'Triado',
  TRATADO: 'Tratado / Enfardado',
  VENDIDO: 'Vendido',
  PERDIDO: 'Perdido / Descartado',
};
