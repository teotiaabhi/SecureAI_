import { create } from 'zustand';
import { scanApi } from '@/api/scans';

interface HistoryItem {
    id: string;
    repoName: string;
    status: string;
    totalVulnerabilities: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    securityScore: number;
    grade: string;
    duration: number;
    timestamp: string;
}

interface HistoryState {
    scans: HistoryItem[];
    isLoading: boolean;
    error: string | null;
    fetchHistory: () => Promise<void>;
    removeScan: (id: string) => Promise<void>;
    clearError: () => void;
}

export const useHistoryStore = create<HistoryState>((set) => ({
    scans: [],
    isLoading: false,
    error: null,

    fetchHistory: async () => {
        set({ isLoading: true, error: null });
        try {
            const data = await scanApi.getHistory();
            const scans: HistoryItem[] = data.map((s) => ({
                id: s.id,
                repoName: s.repo_name,
                status: s.status,
                totalVulnerabilities: s.total_vulnerabilities,
                critical: s.critical_count,
                high: s.high_count,
                medium: s.medium_count,
                low: s.low_count,
                securityScore: s.security_score,
                grade: s.grade,
                duration: s.duration,
                timestamp: s.created_at,
            }));
            set({ scans, isLoading: false });
        } catch (err: unknown) {
            const message = (err as Record<string, string>)?.message || 'Failed to fetch scan history';
            set({ isLoading: false, error: message });
        }
    },

    removeScan: async (id) => {
        try {
            await scanApi.delete(id);
            set((s) => ({ scans: s.scans.filter((scan) => scan.id !== id) }));
        } catch (err: unknown) {
            const message = (err as Record<string, string>)?.message || 'Failed to delete scan';
            set({ error: message });
        }
    },

    clearError: () => set({ error: null }),
}));
