import { create } from 'zustand';
import { scanApi } from '@/api/scans';
import type {
  EnrichedVulnerability,
  EnrichedScanResult,
  ScanReportData,
  ExploitGraph,
  ExploitChain,
  RemediationFix,
  DeveloperExplanation,
} from '@/types/security';

export type ScanDepth = 'basic' | 'standard' | 'deep';
export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type VulnStatus = 'open' | 'fixed' | 'ignored';
export type ScanPhase = 'idle' | 'uploading' | 'queued' | 'cloning' | 'extracting' | 'classifying' | 'analyzing' | 'scanning' | 'ai_validating' | 'ai_reasoning' | 'reporting' | 'generating_report' | 'complete' | 'failed' | 'cancelled';

export interface InputFile {
    id: string;
    name: string;
    language: string;
    size: number;
    content: string;
    errors: string[];
}

export interface ScanConfig {
    depth: ScanDepth;
    categories: {
        backend: boolean;
        frontend: boolean;
        api: boolean;
        config: boolean;
        dependencies: boolean;
    };
    aiReasoning: boolean;
    exploitExamples: boolean;
    secureRewrite: boolean;
}

export interface Vulnerability {
    id: string;
    name: string;
    type: string;
    severity: SeverityLevel;
    file: string;
    line: number | null;
    confidence: number;
    status: VulnStatus;
    impact: string;
    exploitExample: string;
    securePatch: string;
    codeSnippet: string;
    fixedCode: string;
    owaspRef: string;
    cweRef: string;
    category: string;
    ruleId: string;
    detectionId: string;
    // Enrichment fields
    exploitChainName: string;
    chainRiskMultiplier: number;
    attackSurfaceType: string;
    detectionLayer: number;
    vulnerabilityFamily: string;
    exploitabilityScore: string;
    adjustedConfidence: number | null;
    intelligenceModifiers: string[];
    correlationFlags: string[];
    evidenceCount: number;
    clusteredRuleIds: string[];
    mergedRuleIds: string[];
}

export interface ScanResult {
    id: string;
    timestamp: string;
    totalFiles: number;
    totalVulnerabilities: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
    securityScore: number;
    grade: string;
    confidenceScore: number;
    vulnerabilities: Vulnerability[];
    duration: number;
    repoName: string;
}

// Report analytics (loaded separately)
export interface ReportData {
    securityScore: number;
    confidenceScore: number;
    grade: string;
    totalFiles: number;
    totalFindings: number;
    severityCounts: Record<string, number>;
    owaspDistribution: Record<string, number>;
    cweDistribution: Record<string, number>;
    categoryDistribution: Record<string, number>;
    fileRiskRanking: Array<{ file: string; riskScore: number; vulnCount: number; criticalCount?: number; highCount?: number }>;
    executiveSummary: string;
    postureSummary: string;
}

export interface ScanProgress {
    phase: ScanPhase;
    percent: number;
    currentFile: string;
    chunksProcessed: number;
    totalChunks: number;
    estimatedTimeRemaining: number;
    liveVulnCount: number;
}

interface ScanState {
    files: InputFile[];
    config: ScanConfig;
    progress: ScanProgress;
    result: ScanResult | null;
    activeScanId: string | null;
    error: string | null;
    _pollAbort: AbortController | null;
    // Enrichment state
    reportData: ReportData | null;
    enrichmentCache: Record<string, { remediationFix: RemediationFix | null; developerExplanation: DeveloperExplanation | null }>;
    exploitGraph: ExploitGraph | null;
    loadingReport: boolean;
    loadingGraph: boolean;
    // Base actions
    addFile: (file: InputFile) => void;
    removeFile: (id: string) => void;
    clearFiles: () => void;
    setConfig: (config: Partial<ScanConfig>) => void;
    setCategoryConfig: (key: string, value: boolean) => void;
    updateProgress: (progress: Partial<ScanProgress>) => void;
    setResult: (result: ScanResult | null) => void;
    setError: (error: string | null) => void;
    startPasteScan: (code: string, filename: string, language: string) => Promise<void>;
    startUploadScan: (files: File[]) => Promise<void>;
    startGitHubScan: (repoFullName: string, branch: string) => Promise<void>;
    pollScanStatus: (scanId: string) => Promise<void>;
    cancelScan: () => Promise<void>;
    fetchResult: (scanId: string) => Promise<void>;
    cleanup: () => void;
    // Enrichment actions
    fetchReport: (scanId: string) => Promise<void>;
    fetchExploitGraph: (scanId: string) => Promise<void>;
    fetchEnrichment: (scanId: string, vulnId: string) => Promise<{ remediationFix: RemediationFix | null; developerExplanation: DeveloperExplanation | null }>;
}

const defaultConfig: ScanConfig = {
    depth: 'standard',
    categories: { backend: true, frontend: true, api: true, config: true, dependencies: true },
    aiReasoning: true,
    exploitExamples: true,
    secureRewrite: true,
};

const defaultProgress: ScanProgress = {
    phase: 'idle',
    percent: 0,
    currentFile: '',
    chunksProcessed: 0,
    totalChunks: 0,
    estimatedTimeRemaining: 0,
    liveVulnCount: 0,
};

function mapBackendResult(data: Record<string, unknown>): ScanResult {
    const vulns = (data.vulnerabilities as Array<Record<string, unknown>>) || [];
    return {
        id: data.id as string,
        timestamp: data.created_at as string,
        totalFiles: data.total_files as number,
        totalVulnerabilities: data.total_vulnerabilities as number,
        critical: data.critical_count as number,
        high: data.high_count as number,
        medium: data.medium_count as number,
        low: data.low_count as number,
        info: data.info_count as number,
        securityScore: data.security_score as number,
        grade: data.grade as string,
        confidenceScore: data.confidence_score as number,
        duration: data.duration as number,
        repoName: data.repo_name as string,
        vulnerabilities: vulns.map((v) => ({
            id: v.id as string,
            name: v.vulnerability_type as string,
            type: v.vulnerability_type as string,
            severity: v.severity as SeverityLevel,
            file: v.file_name as string,
            line: v.line_reference as number | null,
            confidence: v.confidence as number,
            status: (v.status || 'open') as VulnStatus,
            impact: (v.impact || '') as string,
            exploitExample: (v.exploit_example || '') as string,
            securePatch: (v.remediation || '') as string,
            codeSnippet: v.code_snippet ? JSON.stringify(v.code_snippet) : '',
            fixedCode: (v.remediation || '') as string,
            owaspRef: (v.owasp_mapping || '') as string,
            cweRef: (v.cwe || '') as string,
            category: (v.category || '') as string,
            ruleId: (v.rule_id || '') as string,
            detectionId: (v.detection_id || v.id || '') as string,
            // Enrichment fields (may come from extended API)
            exploitChainName: (v.exploit_chain_name || '') as string,
            chainRiskMultiplier: (v.chain_risk_multiplier as number) || 1.0,
            attackSurfaceType: (v.attack_surface_type || 'web') as string,
            detectionLayer: (v.detection_layer as number) || 1,
            vulnerabilityFamily: (v.vulnerability_family || '') as string,
            exploitabilityScore: (v.exploitability_score || '') as string,
            adjustedConfidence: (v.adjusted_confidence as number) || null,
            intelligenceModifiers: (v.intelligence_modifiers as string[]) || [],
            correlationFlags: (v.correlation_flags as string[]) || [],
            evidenceCount: (v.evidence_count as number) || 1,
            clusteredRuleIds: (v.clustered_rule_ids as string[]) || [],
            mergedRuleIds: (v.merged_rule_ids as string[]) || [],
        })),
    };
}

function mapReportData(data: Record<string, unknown>): ReportData {
    const fileRanking = (data.file_risk_ranking as Array<Record<string, unknown>>) || [];
    return {
        securityScore: (data.security_score as number) || 0,
        confidenceScore: (data.confidence_score as number) || 0,
        grade: (data.grade as string) || '',
        totalFiles: (data.total_files as number) || 0,
        totalFindings: (data.total_findings as number) || 0,
        severityCounts: (data.severity_counts as Record<string, number>) || {},
        owaspDistribution: (data.owasp_distribution as Record<string, number>) || {},
        cweDistribution: (data.cwe_distribution as Record<string, number>) || {},
        categoryDistribution: (data.category_distribution as Record<string, number>) || {},
        fileRiskRanking: fileRanking.map((f) => ({
            file: (f.file as string) || '',
            riskScore: (f.risk_score as number) || 0,
            vulnCount: (f.vuln_count as number) || 0,
            criticalCount: f.critical_count as number | undefined,
            highCount: f.high_count as number | undefined,
        })),
        executiveSummary: (data.executive_summary as string) || '',
        postureSummary: (data.posture_summary as string) || '',
    };
}

export const useScanStore = create<ScanState>((set, get) => ({
    files: [],
    config: defaultConfig,
    progress: defaultProgress,
    result: null,
    activeScanId: null,
    error: null,
    _pollAbort: null,
    reportData: null,
    enrichmentCache: {},
    exploitGraph: null,
    loadingReport: false,
    loadingGraph: false,

    addFile: (file) => set((s) => ({ files: [...s.files, file] })),
    removeFile: (id) => set((s) => ({ files: s.files.filter((f) => f.id !== id) })),
    clearFiles: () => set({ files: [] }),
    setConfig: (cfg) => set((s) => ({ config: { ...s.config, ...cfg } })),
    setCategoryConfig: (key, value) =>
        set((s) => ({
            config: { ...s.config, categories: { ...s.config.categories, [key]: value } },
        })),
    updateProgress: (p) => set((s) => ({ progress: { ...s.progress, ...p } })),
    setResult: (result) => set({ result }),
    setError: (error) => set({ error }),

    startPasteScan: async (code, filename, language) => {
        const { config } = get();
        set({ progress: { ...defaultProgress, phase: 'uploading' }, error: null, result: null });
        try {
            const resp = await scanApi.start({
                source_type: 'paste',
                repo_name: filename,
                config: {
                    depth: config.depth,
                    categories: config.categories,
                    ai_reasoning: config.aiReasoning,
                    exploit_examples: config.exploitExamples,
                    secure_rewrite: config.secureRewrite,
                },
                code_paste: { code, language, filename },
            });
            set({ activeScanId: resp.scan_id });
            get().pollScanStatus(resp.scan_id);
        } catch (err: unknown) {
            const message = (err as Record<string, string>)?.message || 'Failed to start scan';
            set({ progress: { ...defaultProgress, phase: 'failed' }, error: message });
        }
    },

    startUploadScan: async (files) => {
        const { config } = get();
        set({ progress: { ...defaultProgress, phase: 'uploading' }, error: null, result: null });
        try {
            const resp = await scanApi.upload(files, {
                depth: config.depth,
                categories: config.categories,
                ai_reasoning: config.aiReasoning,
            });
            set({ activeScanId: resp.scan_id });
            get().pollScanStatus(resp.scan_id);
        } catch (err: unknown) {
            const message = (err as Record<string, string>)?.message || 'Upload failed';
            set({ progress: { ...defaultProgress, phase: 'failed' }, error: message });
        }
    },

    startGitHubScan: async (repoFullName, branch) => {
        const { config } = get();
        set({ progress: { ...defaultProgress, phase: 'uploading' }, error: null, result: null });
        try {
            const resp = await scanApi.start({
                source_type: 'github',
                repo_name: repoFullName,
                config: {
                    depth: config.depth,
                    categories: config.categories,
                    ai_reasoning: config.aiReasoning,
                    exploit_examples: config.exploitExamples,
                    secure_rewrite: config.secureRewrite,
                },
                github_repo: { repo_full_name: repoFullName, branch },
            });
            set({ activeScanId: resp.scan_id });
            get().pollScanStatus(resp.scan_id);
        } catch (err: unknown) {
            const message = (err as Record<string, string>)?.message || 'GitHub scan failed';
            set({ progress: { ...defaultProgress, phase: 'failed' }, error: message });
        }
    },

    pollScanStatus: async (scanId) => {
        // Abort previous poll if any
        get()._pollAbort?.abort();
        const abortCtrl = new AbortController();
        set({ _pollAbort: abortCtrl });

        let consecutiveErrors = 0;
        const MAX_CONSECUTIVE_ERRORS = 10;

        const poll = async () => {
            if (abortCtrl.signal.aborted) return;
            try {
                const status = await scanApi.getStatus(scanId);
                if (abortCtrl.signal.aborted) return;

                // Reset error counter on success
                consecutiveErrors = 0;

                // Use `phase` from the progress tracker for granular updates,
                // fall back to `status` (scan model) for terminal states.
                const phase = (status.phase || status.status) as ScanPhase;
                set({
                    progress: {
                        phase,
                        percent: status.progress_percent,
                        currentFile: status.current_file,
                        chunksProcessed: status.chunks_processed,
                        totalChunks: status.total_chunks,
                        estimatedTimeRemaining: status.estimated_time_remaining,
                        liveVulnCount: status.live_vuln_count,
                    },
                    error: null,
                });

                // Check terminal states using the authoritative status field
                const terminalStatus = status.status;
                if (terminalStatus === 'complete') {
                    get().fetchResult(scanId);
                    return;
                }
                if (terminalStatus === 'failed' || terminalStatus === 'cancelled') return;

                if (!abortCtrl.signal.aborted) {
                    setTimeout(poll, 2000);
                }
            } catch (err: unknown) {
                if (abortCtrl.signal.aborted) return;
                consecutiveErrors++;

                // Tolerate transient network errors — only give up after repeated failures.
                // Use exponential backoff with jitter to avoid thundering herd.
                if (consecutiveErrors < MAX_CONSECUTIVE_ERRORS) {
                    console.warn(
                        `[poll] Status poll error (${consecutiveErrors}/${MAX_CONSECUTIVE_ERRORS}), retrying...`,
                        err,
                    );
                    if (!abortCtrl.signal.aborted) {
                        const backoff = Math.min(2000 * Math.pow(1.5, consecutiveErrors - 1), 15000);
                        const jitter = Math.random() * 1000;
                        setTimeout(poll, backoff + jitter);
                    }
                    return;
                }

                const message = (err as Record<string, string>)?.message || 'Status polling failed';
                set({ progress: { ...defaultProgress, phase: 'failed' }, error: message });
            }
        };
        poll();
    },

    cancelScan: async () => {
        const { activeScanId, _pollAbort } = get();
        _pollAbort?.abort();
        if (!activeScanId) return;
        try {
            await scanApi.cancel(activeScanId);
            set({ progress: { ...defaultProgress, phase: 'cancelled' }, _pollAbort: null });
        } catch (err: unknown) {
            const message = (err as Record<string, string>)?.message || 'Cancel failed';
            set({ error: message });
        }
    },

    fetchResult: async (scanId) => {
        set({ error: null });
        try {
            const data = await scanApi.getResult(scanId);
            set({
                result: mapBackendResult(data as unknown as Record<string, unknown>),
                progress: { ...defaultProgress, phase: 'complete', percent: 100 },
            });
        } catch (err: unknown) {
            const message = (err as Record<string, string>)?.message || 'Failed to fetch results';
            set({ error: message });
        }
    },

    cleanup: () => {
        get()._pollAbort?.abort();
        set({ _pollAbort: null });
    },

    fetchReport: async (scanId) => {
        if (get().loadingReport) return;
        set({ loadingReport: true });
        try {
            const data = await scanApi.getReport(scanId);
            set({ reportData: mapReportData(data as unknown as Record<string, unknown>), loadingReport: false });
        } catch {
            set({ loadingReport: false });
        }
    },

    fetchExploitGraph: async (scanId) => {
        if (get().loadingGraph) return;
        set({ loadingGraph: true });
        try {
            const data = await scanApi.getExploitGraph(scanId);
            set({
                exploitGraph: {
                    nodes: (data.nodes || []).map((n) => ({
                        id: n.id,
                        type: n.type as import('@/types/security').AttackNodeType,
                        label: n.label,
                        file: n.file,
                        line: n.line,
                        severity: n.severity as import('@/types/security').SeverityLevel,
                        exposureLevel: n.exposure_level as import('@/types/security').ExposureLevel,
                    })),
                    edges: (data.edges || []).map((e) => ({
                        source: e.source,
                        target: e.target,
                        type: e.type as import('@/types/security').AttackEdgeType,
                        label: e.label,
                        weight: e.weight,
                    })),
                    paths: (data.paths || []).map((p) => ({
                        pathId: p.path_id,
                        nodes: p.nodes,
                        totalRisk: p.total_risk,
                        exposureLevel: p.exposure_level as import('@/types/security').ExposureLevel,
                        description: p.description,
                    })),
                    totalNodes: data.total_nodes,
                    totalEdges: data.total_edges,
                    maxExposureLevel: data.max_exposure_level as import('@/types/security').ExposureLevel,
                },
                loadingGraph: false,
            });
        } catch {
            set({ loadingGraph: false });
        }
    },

    fetchEnrichment: async (scanId, vulnId) => {
        const cached = get().enrichmentCache[vulnId];
        if (cached) return cached;

        try {
            const [remData, learnData] = await Promise.allSettled([
                scanApi.getRemediationFix(scanId, vulnId),
                scanApi.getLearning(scanId, vulnId),
            ]);

            const remediationFix = remData.status === 'fulfilled' ? {
                vulnerableCode: remData.value.vulnerable_code,
                secureFix: remData.value.secure_fix,
                fixExplanation: remData.value.fix_explanation,
                securityPrinciple: remData.value.security_principle,
                bestPractice: remData.value.best_practice,
                confidence: remData.value.confidence,
            } : null;

            const developerExplanation = learnData.status === 'fulfilled' ? {
                ruleId: learnData.value.rule_id,
                vulnerabilityType: learnData.value.vulnerability_type,
                severity: learnData.value.severity,
                whyDangerous: learnData.value.why_this_is_dangerous,
                realWorldExploit: learnData.value.real_world_exploit,
                attackerScenario: learnData.value.attacker_abuse_scenario,
                secureFix: learnData.value.secure_fix,
                secureCodeExample: learnData.value.secure_code_example,
                commonMistakes: learnData.value.common_mistakes || [],
                references: learnData.value.references || [],
                severityGuidance: learnData.value.severity_guidance,
                detectionLayerInfo: learnData.value.detection_layer_info,
            } : null;

            const result = { remediationFix, developerExplanation };
            set((s) => ({
                enrichmentCache: { ...s.enrichmentCache, [vulnId]: result },
            }));
            return result;
        } catch {
            return { remediationFix: null, developerExplanation: null };
        }
    },
}));
