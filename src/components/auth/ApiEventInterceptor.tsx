'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { onApiEvent } from '@/api/apiClient';
import { useAuthStore } from '@/store/authStore';
import type { AppError } from '@/lib/errors';
import { AlertTriangle, ShieldAlert, Clock, X } from 'lucide-react';

interface Toast {
    id: string;
    message: string;
    type: 'error' | 'warning' | 'info';
    icon: React.ReactNode;
}

/**
 * ApiEventInterceptor — global listener for cross-cutting API events.
 *
 * - 401 (auth_expired)  → auto-logout + redirect to login
 * - 403 (forbidden)     → toast notification
 * - 429 (rate_limited)  → rate-limit warning toast
 * - 402 (tier_exceeded) → tier upgrade toast
 * - 5xx (server_error)  → server error toast
 *
 * Mount once in the root layout. Render is invisible except for toasts.
 */
export function ApiEventInterceptor() {
    const router = useRouter();
    const pathname = usePathname();
    const pathnameRef = useRef(pathname);
    const logoutRef = useRef(useAuthStore.getState().logout);
    const [toasts, setToasts] = useState<Toast[]>([]);
    const timerRefs = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

    // Keep refs current
    useEffect(() => { pathnameRef.current = pathname; }, [pathname]);
    useEffect(() => {
        return useAuthStore.subscribe((state) => {
            logoutRef.current = state.logout;
        });
    }, []);

    // Cleanup all pending timers on unmount
    useEffect(() => {
        return () => {
            timerRefs.current.forEach((timer) => clearTimeout(timer));
            timerRefs.current.clear();
        };
    }, []);

    const addToast = useCallback((message: string, type: Toast['type'], icon: React.ReactNode) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setToasts((prev) => [...prev.slice(-4), { id, message, type, icon }]);
        const timer = setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id));
            timerRefs.current.delete(id);
        }, 6000);
        timerRefs.current.set(id, timer);
    }, []);

    const removeToast = useCallback((id: string) => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    useEffect(() => {
        const unsubs: (() => void)[] = [];

        // 401 → logout + redirect (only if user was previously authenticated and not already on login)
        unsubs.push(
            onApiEvent('auth_expired', () => {
                const wasAuthenticated = useAuthStore.getState().isAuthenticated;
                const currentPath = pathnameRef.current;

                // Skip if already on login/landing or if this is just an initial auth check (not logged in)
                if (currentPath === '/login' || currentPath === '/' || !wasAuthenticated) return;

                logoutRef.current();
                router.replace('/login?error=auth_failed');
            })
        );

        // 403 → permission denied toast
        unsubs.push(
            onApiEvent('forbidden', (err: AppError) => {
                addToast(
                    err.message || 'Access denied. You do not have permission for this action.',
                    'error',
                    <ShieldAlert style={{ width: 16, height: 16 }} />
                );
            })
        );

        // 429 → rate limit toast
        unsubs.push(
            onApiEvent('rate_limited', (err: AppError) => {
                addToast(
                    err.message || 'Too many requests. Please wait a moment.',
                    'warning',
                    <Clock style={{ width: 16, height: 16 }} />
                );
            })
        );

        // 402 → tier exceeded
        unsubs.push(
            onApiEvent('tier_exceeded', (err: AppError) => {
                addToast(
                    err.message || 'Usage limit reached. Please upgrade your plan.',
                    'warning',
                    <AlertTriangle style={{ width: 16, height: 16 }} />
                );
            })
        );

        // 5xx → server error
        unsubs.push(
            onApiEvent('server_error', (err: AppError) => {
                addToast(
                    err.message || 'Server error. Please try again later.',
                    'error',
                    <AlertTriangle style={{ width: 16, height: 16 }} />
                );
            })
        );

        return () => unsubs.forEach((fn) => fn());
    }, [router, addToast]);

    if (toasts.length === 0) return null;

    const colorMap = {
        error: { bg: 'var(--severity-critical-bg)', border: 'var(--severity-critical)', text: 'var(--severity-critical)' },
        warning: { bg: '#FFF8E1', border: '#F59E0B', text: '#92400E' },
        info: { bg: '#EFF6FF', border: '#3B82F6', text: '#1E40AF' },
    };

    return (
        <div
            style={{
                position: 'fixed',
                top: 16,
                right: 16,
                zIndex: 9999,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                maxWidth: 380,
            }}
        >
            {toasts.map((toast) => {
                const colors = colorMap[toast.type];
                return (
                    <div
                        key={toast.id}
                        style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 10,
                            padding: '12px 16px',
                            borderRadius: 'var(--radius-md)',
                            background: colors.bg,
                            border: `1px solid ${colors.border}`,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                            animation: 'fadeInUp 0.2s ease-out',
                        }}
                    >
                        <span style={{ color: colors.text, flexShrink: 0, marginTop: 1 }}>{toast.icon}</span>
                        <p style={{ fontSize: 13, color: colors.text, flex: 1, lineHeight: 1.5 }}>{toast.message}</p>
                        <button
                            onClick={() => removeToast(toast.id)}
                            style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                color: colors.text,
                                opacity: 0.6,
                                flexShrink: 0,
                                padding: 0,
                            }}
                        >
                            <X style={{ width: 14, height: 14 }} />
                        </button>
                    </div>
                );
            })}
        </div>
    );
}
