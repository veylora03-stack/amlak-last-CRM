import { create } from 'zustand';

interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  relatedId?: string;
  isRead: boolean;
  deletedAt?: string;
  createdAt: string;
}

interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
  mustChangePassword?: boolean;
  createdAt: string;
}

interface SessionData {
  userId: string;
  role: string;
  token: string;
}

interface SearchFilter {
  key: string;
  label: string;
  value: string | number;
}

export type ThemeMode = 'dark' | 'light';

interface CRMStore {
  activeTab: string;
  currentUser: CurrentUser | null;
  session: SessionData | null;
  sidebarOpen: boolean;
  notifications: NotificationItem[];
  searchQuery: string;
  searchFilters: SearchFilter[];
  isLoading: boolean;
  selectedItems: string[];
  activeDialog: string | null;
  breadcrumb: string[];
  theme: ThemeMode;
  _hydrated: boolean;

  setActiveTab: (tab: string) => void;
  setCurrentUser: (user: CurrentUser | null) => void;
  setSession: (session: SessionData | null) => void;
  getToken: () => string | null;
  setSidebarOpen: (open: boolean) => void;
  setNotifications: (notifications: NotificationItem[] | ((prev: NotificationItem[]) => NotificationItem[])) => void;
  setSearchQuery: (query: string) => void;
  setSearchFilters: (filters: SearchFilter[]) => void;
  addSearchFilter: (filter: SearchFilter) => void;
  removeSearchFilter: (key: string) => void;
  clearSearchFilters: () => void;
  setIsLoading: (loading: boolean) => void;
  logout: () => void;
  addSelected: (id: string) => void;
  removeSelected: (id: string) => void;
  clearSelected: () => void;
  toggleSelected: (id: string) => void;
  setActiveDialog: (dialog: string | null) => void;
  setBreadcrumb: (breadcrumb: string[]) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  rehydrate: () => void;
}

export const useCRMStore = create<CRMStore>((set) => ({
  activeTab: 'dashboard',
  // Always start with server-safe defaults to prevent hydration mismatch
  // localStorage values are restored via rehydrate() after client mount
  currentUser: null,
  session: null,
  sidebarOpen: true,
  notifications: [],
  searchQuery: '',
  searchFilters: [],
  isLoading: false,
  selectedItems: [],
  activeDialog: null,
  breadcrumb: ['داشبورد'],
  // Always start 'dark' to match SSR; rehydrate() restores the saved theme
  theme: 'dark',
  _hydrated: false,

  rehydrate: () => {
    if (typeof window === 'undefined') return;
    try {
      const savedUser = localStorage.getItem('crm_user');
      const loggedInFlag = localStorage.getItem('crm_logged_in');
      const savedTheme = localStorage.getItem('crm_theme') as ThemeMode | null;
      // Restore the last active tab (per browser tab — sessionStorage survives
      // reloads/HMR full-reloads but a fresh tab still starts on the dashboard)
      const savedTab = sessionStorage.getItem('crm_active_tab');
      const activeTab = savedTab || 'dashboard';
      let user: CurrentUser | null = null;
      try {
        user = savedUser ? JSON.parse(savedUser) : null;
      } catch {
        // Corrupted JSON in localStorage — clear it
        localStorage.removeItem('crm_user');
        localStorage.removeItem('crm_logged_in');
      }
      // If the user was previously logged in, set a minimal session placeholder
      // The actual token lives in the HttpOnly cookie (not localStorage) for XSS protection
      const session: SessionData | null = (loggedInFlag === 'true' && user && user.id && user.role)
        ? { userId: user.id, role: user.role, token: '' }
        : null;
      const theme = savedTheme || 'dark';
      // Apply theme class immediately so CSS matches React state
      try {
        const root = document.documentElement;
        root.classList.remove('dark', 'light');
        root.classList.add(theme);
      } catch {}
      set({ currentUser: user, session, theme, activeTab, _hydrated: true });
    } catch (err) {
      console.error('[Store] Rehydrate error:', err);
      set({ _hydrated: true });
    }
  },

  setActiveTab: (tab) => {
    // Persist per-tab so a dev-server HMR reload / F5 doesn't throw the user
    // back to the dashboard while working in a module
    if (typeof window !== 'undefined') {
      try { sessionStorage.setItem('crm_active_tab', tab); } catch {}
    }
    set({ activeTab: tab, selectedItems: [], activeDialog: null });
  },
  setCurrentUser: (user) => {
    // Persist to localStorage for session survival across page refreshes
    if (typeof window !== 'undefined') {
      if (user) {
        localStorage.setItem('crm_user', JSON.stringify(user));
      } else {
        localStorage.removeItem('crm_user');
      }
    }
    set({ currentUser: user });
  },
  setSession: (session) => {
    if (typeof window !== 'undefined') {
      if (session) {
        // Only store a login flag in localStorage — the token is kept in HttpOnly cookie
        localStorage.setItem('crm_logged_in', 'true');
      } else {
        localStorage.removeItem('crm_logged_in');
      }
    }
    set({ session });
  },
  getToken: (): string | null => {
    // Get token from in-memory state only — never read from localStorage
    // The token is set in-memory after login response and cleared on page refresh
    // The HttpOnly cookie (sent automatically) is the primary auth mechanism
    const state: CRMStore = useCRMStore.getState();
    if (state.session?.token) return state.session.token;
    return null;
  },
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setNotifications: (notifications) => set((state) => ({
    notifications: typeof notifications === 'function' ? notifications(state.notifications) : notifications
  })),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setSearchFilters: (filters) => set({ searchFilters: filters }),
  addSearchFilter: (filter) => set((state) => ({ searchFilters: [...state.searchFilters.filter((f) => f.key !== filter.key), filter] })),
  removeSearchFilter: (key) => set((state) => ({ searchFilters: state.searchFilters.filter((f) => f.key !== key) })),
  clearSearchFilters: () => set({ searchFilters: [], searchQuery: '' }),
  setIsLoading: (loading) => set({ isLoading: loading }),
  logout: () => {
    // Clear localStorage flags and call logout API to clear HttpOnly cookie
    if (typeof window !== 'undefined') {
      localStorage.removeItem('crm_user');
      localStorage.removeItem('crm_logged_in');
      try { sessionStorage.removeItem('crm_active_tab'); } catch {}
      // Call logout API to clear the HttpOnly cookie on the server
      fetch('/api/auth', { method: 'DELETE' }).catch(() => {});
    }
    set({ currentUser: null, session: null, activeTab: 'dashboard', notifications: [], searchQuery: '', searchFilters: [], selectedItems: [], activeDialog: null });
  },
  addSelected: (id) => set((state) => ({ selectedItems: [...state.selectedItems, id] })),
  removeSelected: (id) => set((state) => ({ selectedItems: state.selectedItems.filter((i) => i !== id) })),
  clearSelected: () => set({ selectedItems: [] }),
  toggleSelected: (id) => set((state) => ({
    selectedItems: state.selectedItems.includes(id)
      ? state.selectedItems.filter((i) => i !== id)
      : [...state.selectedItems, id]
  })),
  setActiveDialog: (dialog) => set({ activeDialog: dialog }),
  setBreadcrumb: (breadcrumb) => set({ breadcrumb }),
  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('crm_theme', theme);
      const root = document.documentElement;
      root.classList.remove('dark', 'light');
      root.classList.add(theme);
    }
    set({ theme });
  },
  toggleTheme: () => set((state) => {
    const newTheme = state.theme === 'dark' ? 'light' : 'dark';
    if (typeof window !== 'undefined') {
      localStorage.setItem('crm_theme', newTheme);
      const root = document.documentElement;
      root.classList.remove('dark', 'light');
      root.classList.add(newTheme);
    }
    return { theme: newTheme };
  }),
}));
