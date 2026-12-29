import { useAppSession } from '@/hooks/useAppSession';
import { isDemoMode } from '@/lib/demo/isDemo';
import { demoFetch } from '@/lib/demo/api';

const domain = process.env.EXPO_PUBLIC_DOMAIN;
// With no API domain (the web build served next to the API), call /api on the same site.
export const apiBase = domain ? `https://${domain}/api` : '/api';

// Discriminated union: check `result.ok` to narrow data/error
export type ApiResult<T> =
  | { ok: true; data: T; status: number }
  | { ok: false; error: string; status: number };

/**
 * Live builds call Clerk + /api. Demo builds (EXPO_PUBLIC_DEMO_MODE=1) stay
 * entirely in-memory and never touch Clerk or the network.
 */
export function useApi() {
  const { getToken, demo } = useAppSession();

  async function apiFetch<T = unknown>(
    path: string,
    options: RequestInit = {},
  ): Promise<ApiResult<T>> {
    if (isDemoMode) {
      const result = await demoFetch<T>(path, options);
      // Joining as Alex changes the store identity; keep the navbar/banner in step.
      if (result.ok && path.split('?')[0] === '/invites/accept') demo?.syncFromStore();
      return result;
    }

    const token = await getToken();
    const url = `${apiBase}${path}`;
    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...((options.headers as Record<string, string>) ?? {}),
        },
      });
      const json = await res.json();
      if (!res.ok) {
        return { ok: false, error: json.error ?? 'Something went wrong', status: res.status };
      }
      return { ok: true, data: json as T, status: res.status };
    } catch {
      return { ok: false, error: 'Network error. Please check your connection.', status: 0 };
    }
  }

  return { apiFetch };
}
