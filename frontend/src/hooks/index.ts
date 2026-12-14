'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api, query } from '@/services/api';

export const useGet = <T>(path: string, enabled = true) =>
  useQuery({ queryKey: [path], queryFn: () => api.get<T>(path), enabled });

export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

/** Paginated, searchable list state. */
export function usePaged<T>(path: string, filters: Record<string, string | undefined> = {}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const term = useDebounced(search);
  const key = JSON.stringify(filters);
  useEffect(() => setPage(1), [term, key, scope]);
  const url = `${path}${query({ ...filters, search: term, scope, page, pageSize: 15 })}`;
  const result = useQuery({ queryKey: [url], queryFn: () => api.page<T>(url), placeholderData: keepPreviousData });
  return { ...result, search, setSearch, page, setPage, scope, setScope };
}

/**
 * Runs a change, then refetches everything: one write can move budgets, deadlines
 * and workloads across many screens.
 */
export function useAction() {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; success?: string }) => run(),
    onSuccess: async (_, { success }) => {
      if (success) toast.success(success);
      await client.invalidateQueries();
    },
  });
  return {
    pending: mutation.isPending,
    /** For forms: errors propagate so the form can show them. */
    submit: (run: () => Promise<unknown>, success = 'Saved') => mutation.mutateAsync({ run, success }),
    /** For buttons: errors become a toast. */
    act: (run: () => Promise<unknown>, success?: string) =>
      mutation.mutate({ run, success }, { onError: (e) => toast.error(e.message) }),
  };
}
