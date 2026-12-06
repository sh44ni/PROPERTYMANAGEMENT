import { api } from './apiFetch';
import type { DirectoryPage } from '@/types/api';

export async function readDirectory<T extends { id: number }>(path: string, filters: URLSearchParams) {
  const query = new URLSearchParams(filters);
  query.set('page_size', '200');
  const records: T[] = [];
  const seen = new Set<number>();
  for (let page = 1;; page++) {
    query.set('page', String(page));
    const result = await api.get<DirectoryPage<T, unknown>>(path + '?' + query);
    for (const row of result.items) {
      if (!seen.has(row.id)) records.push(row);
      seen.add(row.id);
    }
    if (result.items.length < 200 || page * 200 >= result.total) return records;
  }
}
