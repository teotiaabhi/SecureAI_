import { create } from 'zustand';
import { authApi } from '@/api/auth';
import { apiGet } from '@/api/apiClient';

export type UserRole = 'user';

export interface AuthUser {
    id: string;
    email: string;
    name: string;
    provider: string;
    avatar_url: string | null;
    created_at: string;
    role: UserRole;
    tier: string;
    status: string;
}

export interface GitHubRepo {
    id: number;
    name: string;
    full_name: string;
    language: string | null;
    stargazers_count: number;
    updated_at: string;
    private: boolean;
    default_branch: string;
}

interface AuthState {
    isAuthenticated: boolean;
    user: AuthUser | null;
    repos: GitHubRepo[];
    selectedRepo: GitHubRepo | null;
    isLoading: boolean;
    authChecked: boolean;
    error: string | null;
    checkAuth: () => Promise<void>;
    updateUser: (data: { name: string }) => Promise<void>;
    logout: () => Promise<void>;
    setSelectedRepo: (repo: GitHubRepo | null) => void;
    fetchRepos: () => Promise<void>;
    clearError: () => void;
    // RBAC helpers
    hasRole: (role: UserRole | UserRole[]) => boolean;
    isAdmin: () => boolean;
    isAuditor: () => boolean;
    canManageUsers: () => boolean;
    canCreateScans: () => boolean;
    canDeleteScans: () => boolean;
    canReadAudit: () => boolean;
    canReadCompliance: () => boolean;
}

// Role → permission mapping (mirrors backend app/auth/permissions.py — single "user" role)
const ROLE_PERMISSIONS: Record<UserRole, Set<string>> = {
    user: new Set([
        'scan:create', 'scan:read', 'scan:delete',
        'audit:read', 'audit:export', 'user:manage',
        'compliance:read', 'data:export', 'data:delete',
    ]),
};

function hasPermission(role: UserRole, perm: string): boolean {
    return ROLE_PERMISSIONS[role]?.has(perm) ?? false;
}

// Prevent concurrent checkAuth calls
let _checkingAuth = false;

export const useAuthStore = create<AuthState>((set, get) => ({
    isAuthenticated: false,
    user: null,
    repos: [],
    selectedRepo: null,
    isLoading: false,
    authChecked: false,
    error: null,

    checkAuth: async () => {
        if (_checkingAuth) return;
        _checkingAuth = true;

        if (!get().authChecked) {
            set({ isLoading: true });
        }

        try {
            const user = await authApi.getMe();
            set({
                isAuthenticated: true,
                user: {
                    ...user,
                    role: (user.role as UserRole) || 'user',
                    tier: user.tier || 'free',
                    status: user.status || 'active',
                },
                isLoading: false,
                authChecked: true,
                error: null,
            });
        } catch {
            set({ isAuthenticated: false, user: null, isLoading: false, authChecked: true });
        } finally {
            _checkingAuth = false;
        }
    },

    updateUser: async (data: { name: string }) => {
        set({ isLoading: true, error: null });
        try {
            const updatedUser = await authApi.updateProfile(data);
            set({
                user: {
                    ...updatedUser,
                    role: (updatedUser.role as UserRole) || get().user?.role || 'user',
                    tier: updatedUser.tier || get().user?.tier || 'free',
                    status: updatedUser.status || get().user?.status || 'active',
                },
                isLoading: false,
            });
        } catch (err: unknown) {
            const message = (err as Record<string, string>)?.message || 'Failed to update profile';
            set({ isLoading: false, error: message });
            throw err;
        }
    },

    logout: async () => {
        try {
            await authApi.logout();
        } catch { /* always clear local state */ }
        set({ isAuthenticated: false, user: null, repos: [], selectedRepo: null, authChecked: true });
    },

    setSelectedRepo: (repo) => set({ selectedRepo: repo }),

    fetchRepos: async () => {
        set({ isLoading: true, error: null });
        try {
            const data = await apiGet<{ repos: GitHubRepo[] }>('/repos');
            set({ repos: data.repos, isLoading: false });
        } catch (err: unknown) {
            const message = (err as Record<string, string>)?.message || 'Failed to fetch repositories';
            set({ isLoading: false, error: message });
        }
    },

    clearError: () => set({ error: null }),

    // ── RBAC helpers ────────────────────────────────────────
    hasRole: (role) => {
        const userRole = get().user?.role || 'user';
        if (Array.isArray(role)) return role.includes(userRole);
        return userRole === role;
    },

    isAdmin: () => get().user?.role === 'admin',
    isAuditor: () => get().user?.role === 'auditor',

    canManageUsers: () => hasPermission(get().user?.role || 'user', 'user:manage'),
    canCreateScans: () => hasPermission(get().user?.role || 'user', 'scan:create'),
    canDeleteScans: () => hasPermission(get().user?.role || 'user', 'scan:delete'),
    canReadAudit: () => hasPermission(get().user?.role || 'user', 'audit:read'),
    canReadCompliance: () => hasPermission(get().user?.role || 'user', 'compliance:read'),
}));
