export function formatarValorDecimal(valor: number): string {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function converterValorMonetario(valor: string): number | null {
  const texto = valor.trim().replace(/^R\$\s*/, '').replace(/\s/g, '');
  if (texto === '') {
    return 0;
  }
  let normalizado: string;
  if (/^\d{1,3}(?:\.\d{3})+,\d{0,2}$/.test(texto)) {
    normalizado = texto.replace(/\./g, '').replace(',', '.');
  } else if (/^(?:\d+(?:[.,]\d{0,2})?|[.,]\d{1,2})$/.test(texto)) {
    normalizado = texto.replace(',', '.');
  } else {
    return null;
  }
  const convertido = Number(normalizado);
  return Number.isFinite(convertido) ? convertido : null;
}
