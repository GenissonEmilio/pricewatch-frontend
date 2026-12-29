const dateTime = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// Exemplo: 05/12, 09:01
export function formatDateTime(value: string): string {
  return dateTime.format(new Date(value));
}
