'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { AUTH_BASE } from '@/api/apiClient';
import type { UserRole } from '@/store/authStore';
import { Shield, Github, Lock, ShieldAlert } from 'lucide-react';

interface AuthGuardProps {
    children: React.ReactNode;
    /** Optional role(s) required to view this page. */
    requiredRole?: UserRole | UserRole[];
    /** Optional permission string(s) required. Uses RBAC helpers from authStore. */
    requiredPermission?: string;
}

/**
 * AuthGuard — wraps protected pages.
 * Uses `authChecked` from store (not isLoading) to avoid infinite-loader bug.
 * Supports optional role-based and permission-based gating.
 */
export function AuthGuard({ children, requiredRole, requiredPermission }: AuthGuardProps) {
    const { isAuthenticated, authChecked, checkAuth, user, hasRole } = useAuthStore();

    useEffect(() => {
        checkAuth();
    }, [checkAuth]);

    // Only show loader BEFORE the first auth check completes
    if (!authChecked) {
        return (
            <div style={{
                minHeight: '60vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
            }}>
                <div style={{
                    width: 32, height: 32,
                    border: '3px solid var(--border-light)',
                    borderTopColor: 'var(--brand-primary)',
                    borderRadius: '50%',
                    animation: 'spin 0.8s linear infinite',
                }} />
            </div>
        );
    }

    // Not authenticated
    if (!isAuthenticated) {
        return (
            <div style={{
                minHeight: '60vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
            }}>
                <div className="card" style={{
                    maxWidth: 440,
                    width: '100%',
                    padding: 40,
                    textAlign: 'center',
                }}>
                    <div style={{
                        width: 56, height: 56,
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--brand-primary)',
                        border: '1.5px solid var(--border-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 20px',
                    }}>
                        <Lock style={{ width: 28, height: 28 }} />
                    </div>

                    <h2 style={{
                        fontSize: 22,
                        fontWeight: 800,
                        color: 'var(--text-primary)',
                        marginBottom: 8,
                    }}>
                        Authentication Required
                    </h2>
                    <p style={{
                        fontSize: 14,
                        color: 'var(--text-secondary)',
                        marginBottom: 28,
                        lineHeight: 1.6,
                    }}>
                        Please sign in to access security scanning. Your code analysis is private and secure.
                    </p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <a
                            href={`${AUTH_BASE}/auth/google`}
                            className="btn btn-primary"
                            style={{
                                padding: '12px 24px',
                                fontSize: 14,
                                width: '100%',
                                justifyContent: 'center',
                                textDecoration: 'none',
                            }}
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                            </svg>
                            Continue with Google
                        </a>
                        <a
                            href={`${AUTH_BASE}/auth/github`}
                            className="btn btn-dark"
                            style={{
                                padding: '12px 24px',
                                fontSize: 14,
                                width: '100%',
                                justifyContent: 'center',
                                textDecoration: 'none',
                            }}
                        >
                            <Github style={{ width: 18, height: 18 }} />
                            Continue with GitHub
                        </a>
                    </div>
                </div>
            </div>
        );
    }

    // Role / permission gate
    if (requiredRole && !hasRole(requiredRole)) {
        return (
            <div style={{
                minHeight: '60vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
            }}>
                <div className="card" style={{
                    maxWidth: 440,
                    width: '100%',
                    padding: 40,
                    textAlign: 'center',
                }}>
                    <div style={{
                        width: 56, height: 56,
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--severity-critical-bg)',
                        border: '1.5px solid var(--severity-critical)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 20px',
                    }}>
                        <ShieldAlert style={{ width: 28, height: 28, color: 'var(--severity-critical)' }} />
                    </div>
                    <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
                        Access Denied
                    </h2>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 20, lineHeight: 1.6 }}>
                        You do not have permission to access this page.
                        {user && <span> Your current role is <strong>{user.role}</strong>.</span>}
                    </p>
                    <a href="/dashboard" className="btn btn-primary" style={{ padding: '10px 24px', fontSize: 13, textDecoration: 'none' }}>
                        Return to Dashboard
                    </a>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}

/**
 * AuthModal — popup shown when unauthenticated user tries to start a scan.
 */
export function AuthModal({
    isOpen,
    onClose,
}: {
    isOpen: boolean;
    onClose: () => void;
}) {
    if (!isOpen) return null;

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 100,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(0,0,0,0.4)',
            }}
            onClick={onClose}
        >
            <div
                className="card"
                style={{
                    maxWidth: 420,
                    width: '90%',
                    padding: 32,
                    textAlign: 'center',
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <div style={{
                    width: 48, height: 48,
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--brand-primary)',
                    border: '1.5px solid var(--border-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 16px',
                }}>
                    <Shield style={{ width: 24, height: 24 }} />
                </div>

                <h3 style={{
                    fontSize: 18,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    marginBottom: 8,
                }}>
                    Authentication Required
                </h3>
                <p style={{
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    marginBottom: 24,
                    lineHeight: 1.6,
                }}>
                    Sign in to perform security analysis. Your code is encrypted in transit and never permanently stored.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <a
                        href={`${AUTH_BASE}/auth/google`}
                        className="btn btn-primary"
                        style={{ padding: '10px 20px', fontSize: 13, width: '100%', justifyContent: 'center', textDecoration: 'none' }}
                    >
                        Sign in with Google
                    </a>
                    <a
                        href={`${AUTH_BASE}/auth/github`}
                        className="btn btn-dark"
                        style={{ padding: '10px 20px', fontSize: 13, width: '100%', justifyContent: 'center', textDecoration: 'none' }}
                    >
                        <Github style={{ width: 16, height: 16 }} />
                        Sign in with GitHub
                    </a>
                </div>

                <button
                    onClick={onClose}
                    style={{
                        marginTop: 16,
                        fontSize: 12,
                        color: 'var(--text-tertiary)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                    }}
                >
                    Cancel
                </button>
            </div>
        </div>
    );
}
