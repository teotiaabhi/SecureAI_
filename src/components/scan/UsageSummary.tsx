'use client';

import React, { useEffect, useState } from 'react';
import { usageApi, type UsageSummary, type CostEstimate } from '@/api/usage';
import { BarChart3, Zap, HardDrive, AlertTriangle, CheckCircle } from 'lucide-react';

function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function UsageBar({ used, limit, label, color }: { used: number; limit: number; label: string; color: string }) {
    const pct = limit > 0 ? Math.min((used / limit) * 100, 100) : 0;
    const isNearLimit = pct >= 80;
    return (
        <div style={{ marginBottom: 12 }}>
            <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>{label}</span>
                <span style={{ fontSize: 11, fontWeight: 500, color: isNearLimit ? 'var(--severity-critical)' : 'var(--text-tertiary)' }}>
                    {used.toLocaleString()} / {limit.toLocaleString()}
                </span>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: 'var(--bg-tertiary)', overflow: 'hidden' }}>
                <div style={{
                    height: '100%', width: `${pct}%`, borderRadius: 3,
                    background: isNearLimit ? 'var(--severity-critical)' : color,
                    transition: 'width 0.3s ease',
                }} />
            </div>
        </div>
    );
}

/**
 * UsageSummaryCard — Shows current usage vs. limits for scans, tokens, storage.
 * Displays tier badge and warns when near limits.
 */
export function UsageSummaryCard() {
    const [usage, setUsage] = useState<UsageSummary | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        usageApi.getCurrent()
            .then(setUsage)
            .catch(() => setError(true));
    }, []);

    if (error || !usage) return null;

    const scansRemaining = Math.max(usage.scans_limit - usage.scans_used, 0);
    const isLow = scansRemaining <= 2 && usage.scans_limit > 0;

    return (
        <div className="card" style={{ padding: 16 }}>
            <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
                <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <BarChart3 style={{ width: 14, height: 14 }} /> Usage
                </h4>
                <span className="pill" style={{ fontSize: 10, padding: '2px 8px', textTransform: 'uppercase', fontWeight: 700 }}>
                    {usage.tier}
                </span>
            </div>

            <UsageBar used={usage.scans_used} limit={usage.scans_limit} label="Scans" color="#F5C842" />
            <UsageBar used={usage.ai_tokens_used} limit={usage.ai_tokens_limit} label="AI Tokens" color="#3B82F6" />
            <UsageBar used={usage.storage_used_bytes} limit={usage.storage_limit_bytes} label={`Storage (${formatBytes(usage.storage_used_bytes)})`} color="#8B5CF6" />

            {isLow && (
                <div style={{
                    marginTop: 8, padding: '8px 10px', borderRadius: 'var(--radius-sm)',
                    background: '#FFF8E1', border: '1px solid #F59E0B',
                    display: 'flex', alignItems: 'center', gap: 6,
                    fontSize: 11, color: '#92400E',
                }}>
                    <AlertTriangle style={{ width: 12, height: 12, flexShrink: 0 }} />
                    {scansRemaining === 0 ? 'Scan limit reached. Upgrade to continue.' : `${scansRemaining} scan${scansRemaining > 1 ? 's' : ''} remaining.`}
                </div>
            )}
        </div>
    );
}

/**
 * CostEstimateCard — Pre-scan cost/token estimate.
 * Shown after user selects files but before starting the scan.
 */
export function CostEstimateCard({ fileCount, totalSizeBytes, scanMode }: {
    fileCount: number;
    totalSizeBytes: number;
    scanMode: string;
}) {
    const [estimate, setEstimate] = useState<CostEstimate | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (fileCount <= 0) {
            setEstimate(null);
            return;
        }
        setLoading(true);
        usageApi.getCostEstimate({ file_count: fileCount, total_size_bytes: totalSizeBytes, scan_mode: scanMode })
            .then(setEstimate)
            .catch(() => setEstimate(null))
            .finally(() => setLoading(false));
    }, [fileCount, totalSizeBytes, scanMode]);

    if (!estimate && !loading) return null;

    if (loading) {
        return (
            <div className="card" style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 14, height: 14, border: '2px solid var(--border-light)', borderTopColor: 'var(--brand-primary)', borderRadius: '50%', animation: 'spin 0.6s linear infinite' }} />
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Estimating cost...</span>
            </div>
        );
    }

    if (!estimate) return null;

    return (
        <div className="card" style={{
            padding: 12,
            border: estimate.allowed ? '1px solid var(--border-light)' : '1px solid var(--severity-critical)',
            background: estimate.allowed ? undefined : 'var(--severity-critical-bg)',
        }}>
            <div className="flex items-center gap-6" style={{ fontSize: 12 }}>
                <div className="flex items-center gap-2">
                    <Zap style={{ width: 12, height: 12, color: '#F59E0B' }} />
                    <span style={{ color: 'var(--text-secondary)' }}>
                        ~{estimate.estimated_tokens.toLocaleString()} tokens
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <HardDrive style={{ width: 12, height: 12, color: '#8B5CF6' }} />
                    <span style={{ color: 'var(--text-secondary)' }}>
                        {estimate.tokens_remaining.toLocaleString()} remaining
                    </span>
                </div>
                <div className="flex items-center gap-2" style={{ marginLeft: 'auto' }}>
                    {estimate.allowed ? (
                        <>
                            <CheckCircle style={{ width: 12, height: 12, color: '#16A34A' }} />
                            <span style={{ color: '#16A34A', fontWeight: 600 }}>Allowed</span>
                        </>
                    ) : (
                        <>
                            <AlertTriangle style={{ width: 12, height: 12, color: 'var(--severity-critical)' }} />
                            <span style={{ color: 'var(--severity-critical)', fontWeight: 600 }}>Over limit</span>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
