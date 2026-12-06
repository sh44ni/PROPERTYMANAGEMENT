import { api } from './apiFetch';
import type { Transaction } from '@/types';

export function transactionPeriod(from?: string, until?: string) {
  const params = new URLSearchParams();
  if (from) params.set('from', new Date(from + 'T00:00:00').toISOString());
  if (until) {
    const end = new Date(until + 'T00:00:00');
    end.setDate(end.getDate() + 1);
    params.set('until', end.toISOString());
  }
  return params;
}

export async function readTransactions(params = new URLSearchParams(), signal?: AbortSignal) {
  if (process.env.NEXT_PUBLIC_TELAL_SERVERLESS !== 'true') return api.get<Transaction[]>('/transactions');
  const query = new URLSearchParams(params);
  query.set('export', '1');
  query.set('page_size', '200');
  const transactions: Transaction[] = [];
  let cursor: number | null;
  do {
    const result = await api.get<{ items: Transaction[]; nextCursor: number | null }>('/transactions/ledger?' + query, { signal });
    transactions.push(...result.items);
    cursor = result.nextCursor;
    if (cursor !== null) query.set('before', String(cursor));
  } while (cursor !== null);
  return transactions;
}

export function readStatementTransactions(period: string, signal?: AbortSignal) {
  const rows = readTransactions(new URLSearchParams(period), signal);
  return rows.then((transactions) =>
    transactions.sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || b.id - a.id));
}
