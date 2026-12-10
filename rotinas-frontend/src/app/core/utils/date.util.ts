export function formatarIsoLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function obterSegundaFeira(referencia: Date | string = new Date()): string {
  const date = typeof referencia === 'string'
    ? new Date(`${referencia}T00:00:00`)
    : new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate());

  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return formatarIsoLocal(date);
}

export function somarDias(isoDate: string, dias: number): string {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(date.getDate() + dias);
  return formatarIsoLocal(date);
}

export function formatarDataBr(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}
