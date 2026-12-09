export type PageId = string | number;

export interface PageInfo {
    pid: PageId;
    route?: string;
    name?: string;
}

export type DisplayReason = 'enter' | 'return' | 'resume' | 'unknown';

export interface PageDisplayEvent {
    sequence: number;
    timestamp: number;
    page: PageInfo;
    reason: DisplayReason;
    from?: PageInfo;
}

export type NavigationKind = 'navigateTo' | 'navigateBack' | 'redirectTo' | 'switchTab' | 'reLaunch';

export interface LifecycleSnapshot {
    sessionId: number;
    current?: PageDisplayEvent;
    history: PageDisplayEvent[];
}

export interface LifecycleOptions {
    maxHistory?: number;
    now?: () => number;
    warn?: (message: string) => void;
    resolvePageInfo?: PageInfoResolver;
}

export interface PageInfoResolver {
    (pageThis: unknown): PageInfo | undefined;
}
