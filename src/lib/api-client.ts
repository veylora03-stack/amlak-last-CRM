import { useCRMStore } from '@/lib/store';

/**
 * Authenticated fetch wrapper — relies primarily on the HttpOnly session cookie
 * sent automatically by the browser. Also sends a Bearer header if the in-memory
 * store has a token (e.g. right after login, before the cookie is fully established).
 * This dual approach ensures seamless auth during the brief window after login
 * while keeping the token out of localStorage for XSS protection.
 */

// ── Base authenticated fetch ──
export async function apiFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  // The HttpOnly cookie is sent automatically by the browser on every request.
  // The in-memory token is only available briefly after login (before page refresh).
  const token = useCRMStore.getState().session?.token;

  const headers: Record<string, string> = {
    // ── CSRF-safety marker for ALL browser requests ──
    // Bodyless requests (DELETE without payload) have no Content-Type, and the
    // Bearer token is usually absent after a page refresh. Behind the gateway,
    // the browser Origin may not match the server's Host header, so the proxy's
    // CSRF check would reject those deletes with 403. This custom header cannot
    // be attached by cross-site forms and unconditionally marks the request as
    // same-origin browser-initiated.
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers as Record<string, string> || {}),
  };

  // Send Bearer header as a fallback if the in-memory token exists.
  // This covers the initial requests right after login before the cookie is
  // fully established. Once the cookie is set, this header is redundant but harmless.
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Add Content-Type for JSON bodies (unless FormData)
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  return fetch(url, {
    ...options,
    headers,
  });
}

// ── Convenience methods ──

export async function apiGet(url: string): Promise<Response> {
  return apiFetch(url, { method: 'GET' });
}

export async function apiPost(url: string, body: unknown): Promise<Response> {
  return apiFetch(url, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function apiPut(url: string, body: unknown): Promise<Response> {
  return apiFetch(url, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export async function apiPatch(url: string, body: unknown): Promise<Response> {
  return apiFetch(url, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function apiDelete(url: string, body?: unknown): Promise<Response> {
  return apiFetch(url, {
    method: 'DELETE',
    body: body ? JSON.stringify(body) : undefined,
  });
}

// ── FormData upload with auth ──
export async function apiUpload(url: string, formData: FormData): Promise<Response> {
  return apiFetch(url, {
    method: 'POST',
    body: formData,
    // Don't set Content-Type — browser sets it automatically with boundary for FormData
  });
}

// ── Helper: check if response is auth error ──
export function isAuthError(response: Response): boolean {
  return response.status === 401;
}

// ── Helper: detect session-expiry errors thrown by handleApiResponse ──
// Used by catch blocks to stay silent (logout already redirects to login)
// or to show the accurate "session expired" message instead of a generic one.
export function isSessionExpiredError(err: unknown): boolean {
  return err instanceof Error && err.message.includes('منقضی');
}

// ── Helper: check if response is permission error ──
export function isPermissionError(response: Response): boolean {
  return response.status === 403;
}

// ── Helper: handle auth/permission errors globally ──
// ── M7 FIX: Safe JSON parsing — catches SyntaxError on non-JSON response body ──
export async function handleApiResponse<T = Record<string, any>>(response: Response): Promise<T> {
  if (isAuthError(response)) {
    // Session expired — logout user
    useCRMStore.getState().logout();
    throw new Error('نشست شما منقضی شده است. لطفاً مجدداً وارد سیستم شوید');
  }

  if (isPermissionError(response)) {
    try {
      const data = await response.json();
      throw new Error(data.error || 'شما دسترسی لازم برای این عملیات را ندارید');
    } catch {
      throw new Error('شما دسترسی لازم برای این عملیات را ندارید');
    }
  }

  if (!response.ok) {
    // Try to read the response body safely
    let errorBody = '';
    try {
      errorBody = await response.text();
    } catch {
      // Can't read body at all
    }

    // Try to parse as JSON first
    try {
      const data = JSON.parse(errorBody);
      throw new Error(data.error || 'خطا در اجرای عملیات');
    } catch (e) {
      // If it's our own parsed error, re-throw it
      if (e instanceof Error && e.message !== 'خطا در اجرای عملیات' && !e.message.startsWith('خطای سرور')) {
        throw e;
      }
      // If JSON parse failed, provide a meaningful error based on status code
      const statusMessages: Record<number, string> = {
        400: 'درخواست نامعتبر',
        401: 'نشست شما منقضی شده است',
        403: 'دسترسی غیرمجاز',
        404: 'منبع مورد نظر یافت نشد',
        405: 'عملیات مجاز نیست',
        500: 'خطای داخلی سرور',
        502: 'سرور در دسترس نیست',
        503: 'سرویس موقتاً در دسترس نیست',
      };
      throw new Error(statusMessages[response.status] || `خطای سرور (کد ${response.status})`);
    }
  }

  // Check content-type before parsing
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json') && !contentType.includes('text/json')) {
    // Response is not JSON — could be HTML from proxy or empty
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      throw new Error('پاسخ سرور نامعتبر است — ساختار JSON صحیح نیست');
    }
  }

  try {
    return await response.json();
  } catch {
    throw new Error('پاسخ سرور نامعتبر است — ساختار JSON صحیح نیست');
  }
}
