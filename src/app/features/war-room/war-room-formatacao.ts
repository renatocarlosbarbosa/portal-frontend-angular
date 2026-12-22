export function formatarNumeroWarRoom(valor: number | null | undefined, casas = 0): string {
  return valor === null || valor === undefined || !Number.isFinite(valor) ? '—'
    : valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function formatarMoedaWarRoom(valor: number | null | undefined): string {
  return valor === null || valor === undefined || !Number.isFinite(valor) ? '—'
    : valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatarDataWarRoom(data: string | null | undefined): string {
  if (!data) return '—';
  const dataLocal = new Date(data.length === 10 ? `${data}T12:00:00` : data);
  return Number.isNaN(dataLocal.getTime()) ? '—' : dataLocal.toLocaleDateString('pt-BR');
}

export function formatarDataHoraWarRoom(data: string | null | undefined): string {
  if (!data) return 'Não informada';
  const dataLocal = new Date(data);
  return Number.isNaN(dataLocal.getTime()) ? 'Não informada' : dataLocal.toLocaleString('pt-BR');
}
