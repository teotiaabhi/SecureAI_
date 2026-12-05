'use client';

import React, { Suspense, useEffect } from 'react';
import { useAuthStore } from '@/store/authStore';
import { useRouter, useSearchParams } from 'next/navigation';
import { Github, Shield, Terminal, AlertCircle, ArrowRight } from 'lucide-react';
import { AUTH_BASE } from '@/api/apiClient';

function LoginContent() {
    const { checkAuth, isLoading, error, isAuthenticated, clearError } = useAuthStore();
    const router = useRouter();
    const searchParams = useSearchParams();

    // Check for OAuth errors from backend redirect
    useEffect(() => {
        const oauthError = searchParams.get('error');
        if (oauthError) {
            const errorMessages: Record<string, string> = {
                google_denied: 'Google login was cancelled.',
                github_denied: 'GitHub login was cancelled.',
                missing_code: 'Authentication failed — missing code.',
                auth_failed: 'Authentication failed. Please try again.',
                server_error: 'Server error during authentication. Please try again.',
            };
            if (!error) {
                useAuthStore.setState({ error: errorMessages[oauthError] || 'Authentication error.' });
            }
        }
    }, [searchParams, error]);

    // Check auth on mount (handles cookie-based auth after Google redirect)
    useEffect(() => {
        checkAuth();
    }, [checkAuth]);

    // Redirect if already authenticated
    useEffect(() => {
        if (isAuthenticated) {
            router.replace('/dashboard');
        }
    }, [isAuthenticated, router]);

    const handleGitHubLogin = () => {
        // Redirect to backend — it builds the GitHub consent URL with server-side secrets
        window.location.href = `${AUTH_BASE}/auth/github`;
    };

    const handleGoogleLogin = () => {
        // Redirect to backend — it builds the Google consent URL with server-side secrets
        window.location.href = `${AUTH_BASE}/auth/google`;
    };

    return (
        <div style={{ minHeight: '100vh', background: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column' }}>
            {/* Header */}
            <header>
                <div style={{ height: 4, background: 'var(--brand-primary)' }} />
                <div style={{ borderBottom: '1.5px solid var(--border-primary)', background: 'var(--bg-primary)' }}>
                    <div className="max-w-7xl mx-auto px-6 h-14 flex items-center">
                        <a href="/" className="flex items-center gap-3" style={{ textDecoration: 'none' }}>
                            <div
                                style={{
                                    width: 36, height: 36,
                                    background: 'var(--brand-primary)',
                                    border: '1.5px solid var(--border-primary)',
                                    borderRadius: 'var(--radius-md)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                }}
                            >
                                <Terminal style={{ width: 18, height: 18 }} />
                            </div>
                            <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>SecureAI</span>
                        </a>
                    </div>
                </div>
            </header>

            {/* Login Card */}
            <div className="flex-1 flex items-center justify-center" style={{ padding: 24 }}>
                <div
                    className="card animate-fade-in-up"
                    style={{ width: '100%', maxWidth: 420, padding: 40 }}
                >
                    {/* Logo + Title */}
                    <div style={{ textAlign: 'center', marginBottom: 32 }}>
                        <div
                            style={{
                                width: 56, height: 56,
                                background: 'var(--brand-primary)',
                                border: '1.5px solid var(--border-primary)',
                                borderRadius: 'var(--radius-lg)',
                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                marginBottom: 16,
                            }}
                        >
                            <Shield style={{ width: 28, height: 28 }} />
                        </div>
                        <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>
                            Welcome back
                        </h2>
                        <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>
                            Sign in to start scanning your code
                        </p>
                    </div>

                    {/* Error Banner */}
                    {error && (
                        <div
                            style={{
                                marginBottom: 20,
                                display: 'flex', alignItems: 'center', gap: 10,
                                padding: '12px 16px',
                                borderRadius: 'var(--radius-md)',
                                background: 'var(--severity-critical-bg)',
                                border: '1px solid var(--severity-critical)',
                            }}
                        >
                            <AlertCircle style={{ width: 16, height: 16, color: 'var(--severity-critical)', flexShrink: 0 }} />
                            <p style={{ fontSize: 13, color: 'var(--severity-critical)', flex: 1 }}>{error}</p>
                            <button
                                onClick={clearError}
                                style={{ fontSize: 12, textDecoration: 'underline', color: 'var(--text-tertiary)', background: 'none', border: 'none', cursor: 'pointer' }}
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    {/* GitHub Login */}
                    <button
                        onClick={handleGitHubLogin}
                        disabled={isLoading}
                        className="btn btn-dark"
                        style={{ width: '100%', padding: '14px 20px', fontSize: 14, marginBottom: 12 }}
                    >
                        {isLoading ? (
                            <div style={{ width: 20, height: 20, border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid white', borderRadius: '50%', animation: 'spin 0.6s linear infinite' }} />
                        ) : (
                            <Github style={{ width: 20, height: 20 }} />
                        )}
                        {isLoading ? 'Connecting...' : 'Continue with GitHub'}
                    </button>

                    {/* Divider */}
                    <div style={{ display: 'flex', alignItems: 'center', margin: '20px 0' }}>
                        <div style={{ flex: 1, height: 1, background: 'var(--border-light)' }} />
                        <span style={{ padding: '0 16px', fontSize: 12, color: 'var(--text-tertiary)' }}>or</span>
                        <div style={{ flex: 1, height: 1, background: 'var(--border-light)' }} />
                    </div>

                    {/* Google Login */}
                    <button
                        onClick={handleGoogleLogin}
                        disabled={isLoading}
                        className="btn btn-secondary"
                        style={{ width: '100%', padding: '14px 20px', fontSize: 14 }}
                    >
                        <svg style={{ width: 20, height: 20 }} viewBox="0 0 24 24">
                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                        </svg>
                        Continue with Google
                    </button>

                    {/* T&C */}
                    <p style={{ fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'center', marginTop: 24, lineHeight: 1.6 }}>
                        By signing in, you agree to our Terms of Service and Privacy Policy.<br />
                        Your code is never stored on our servers.
                    </p>
                </div>
            </div>
        </div>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading...</div>}>
            <LoginContent />
        </Suspense>
    );
}
