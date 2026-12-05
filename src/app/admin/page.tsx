'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { metricsApi, type SystemHealth } from '@/api/metrics';
import { usageApi, type UsageSummary } from '@/api/usage';
import {
    Activity, Server, Database, Cpu, HardDrive, Users,
    CheckCircle, AlertTriangle, XCircle, Loader2, RefreshCw,
} from 'lucide-react';

export default function AdminPage() {
    return (
        <AuthGuard requiredRole="admin">
            <AdminContent />
        </AuthGuard>
    );
}

function HealthBadge({ status }: { status: string }) {
    if (status === 'healthy' || status === 'ok') {
        return <CheckCircle style={{ width: 16, height: 16, color: '#16A34A' }} />;
    }
    if (status === 'degraded') {
        return <AlertTriangle style={{ width: 16, height: 16, color: '#F59E0B' }} />;
    }
    return <XCircle style={{ width: 16, height: 16, color: '#DC2626' }} />;
}

function AdminContent() {
    const [health, setHealth] = useState<SystemHealth | null>(null);
    const [usage, setUsage] = useState<UsageSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const [h, u] = await Promise.allSettled([
                metricsApi.getSystemHealth(),
                usageApi.getCurrent(),
            ]);
            if (h.status === 'fulfilled') setHealth(h.value);
            if (u.status === 'fulfilled') setUsage(u.value);
        } catch (err: unknown) {
            setError((err as Record<string, string>)?.message || 'Failed to load admin data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const formatUptime = (seconds: number) => {
        const d = Math.floor(seconds / 86400);
        const h = Math.floor((seconds % 86400) / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        return `${d}d ${h}h ${m}m`;
    };

    return (
        <AppShell>
            <div style={{ maxWidth: 1100, margin: '0 auto' }}>
                {/* Header */}
                <div className="flex items-center justify-between animate-fade-in" style={{ marginBottom: 24 }}>
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="highlight-box" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                                <Server style={{ width: 14, height: 14 }} /> Admin
                            </div>
                        </div>
                        <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
                            System Administration
                        </h1>
                        <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginTop: 4 }}>
                            System health, metrics, and platform overview.
                        </p>
                    </div>
                    <button onClick={fetchData} className="btn btn-secondary" style={{ fontSize: 13, padding: '8px 16px' }}>
                        <RefreshCw style={{ width: 14, height: 14 }} /> Refresh
                    </button>
                </div>

                {error && (
                    <div style={{
                        marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10,
                        padding: '12px 16px', borderRadius: 'var(--radius-md)',
                        background: 'var(--severity-critical-bg)', border: '1px solid var(--severity-critical)',
                    }}>
                        <AlertTriangle style={{ width: 16, height: 16, color: 'var(--severity-critical)' }} />
                        <p style={{ fontSize: 13, color: 'var(--severity-critical)' }}>{error}</p>
                    </div>
                )}

                {loading ? (
                    <div style={{ textAlign: 'center', padding: 60 }}>
                        <Loader2 style={{ width: 24, height: 24, animation: 'spin 0.6s linear infinite', margin: '0 auto' }} />
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        {/* System Health Cards */}
                        {health && (
                            <>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                                    <div className="card" style={{ padding: 16, textAlign: 'center' }}>
                                        <div className="flex items-center justify-center gap-2" style={{ marginBottom: 8 }}>
                                            <Activity style={{ width: 18, height: 18, color: 'var(--text-tertiary)' }} />
                                            <HealthBadge status={health.liveness.status} />
                                        </div>
                                        <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Liveness</p>
                                        <p style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4, textTransform: 'capitalize' }}>
                                            {health.liveness.status}
                                        </p>
                                    </div>

                                    <div className="card" style={{ padding: 16, textAlign: 'center' }}>
                                        <div className="flex items-center justify-center gap-2" style={{ marginBottom: 8 }}>
                                            <Database style={{ width: 18, height: 18, color: 'var(--text-tertiary)' }} />
                                            <HealthBadge status={health.readiness.status} />
                                        </div>
                                        <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Readiness</p>
                                        <p style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4, textTransform: 'capitalize' }}>
                                            {health.readiness.status}
                                        </p>
                                    </div>

                                    {health.deep && (
                                        <div className="card" style={{ padding: 16, textAlign: 'center' }}>
                                            <div className="flex items-center justify-center gap-2" style={{ marginBottom: 8 }}>
                                                <Cpu style={{ width: 18, height: 18, color: 'var(--text-tertiary)' }} />
                                                <HealthBadge status={health.deep.status} />
                                            </div>
                                            <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Deep Check</p>
                                            <p style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4, textTransform: 'capitalize' }}>
                                                {health.deep.status}
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {/* Readiness checks detail */}
                                {health.readiness.checks && (
                                    <div className="card" style={{ padding: 20 }}>
                                        <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>Readiness Checks</h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            {Object.entries(health.readiness.checks).map(([name, ok]) => (
                                                <div key={name} className="flex items-center gap-2">
                                                    {ok ? <CheckCircle style={{ width: 14, height: 14, color: '#16A34A' }} /> : <XCircle style={{ width: 14, height: 14, color: '#DC2626' }} />}
                                                    <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', textTransform: 'capitalize' }}>
                                                        {name.replace(/_/g, ' ')}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Timing details */}
                                {health.deep?.timings && (
                                    <div className="card" style={{ padding: 20 }}>
                                        <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12 }}>Response Timings</h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            {Object.entries(health.deep.timings).map(([name, ms]) => (
                                                <div key={name}>
                                                    <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>{name.replace(/_/g, ' ')}</p>
                                                    <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2, fontFamily: 'monospace' }}>{ms.toFixed(1)}ms</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}

                        {/* Usage Overview */}
                        {usage && (
                            <div className="card" style={{ padding: 20 }}>
                                <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <Users style={{ width: 14, height: 14 }} /> Usage Overview
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Scans Used</p>
                                        <p style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                                            {usage.scans_used} / {usage.scans_limit}
                                        </p>
                                    </div>
                                    <div>
                                        <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>AI Tokens Used</p>
                                        <p style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2 }}>
                                            {usage.ai_tokens_used.toLocaleString()} / {usage.ai_tokens_limit.toLocaleString()}
                                        </p>
                                    </div>
                                    <div>
                                        <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Tier</p>
                                        <p style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginTop: 2, textTransform: 'capitalize' }}>
                                            {usage.tier}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AppShell>
    );
}
