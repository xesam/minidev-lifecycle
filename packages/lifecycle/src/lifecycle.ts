import {
    DisplayReason,
    LifecycleOptions,
    LifecycleSnapshot,
    NavigationKind,
    PageDisplayEvent,
    PageInfo,
    PageInfoResolver
} from './types';

declare const console: {warn?: (message: string) => void} | undefined;

function clonePageInfo(info: PageInfo): PageInfo {
    return {
        pid: info.pid,
        ...(info.route !== undefined ? { route: info.route } : {}),
        ...(info.name !== undefined ? { name: info.name } : {})
    };
}

function isValidPageInfo(value: unknown): value is PageInfo {
    if (!value || typeof value !== 'object') return false;
    const info = value as Partial<PageInfo>;
    const validPid = typeof info.pid === 'string'
        ? info.pid.length > 0
        : typeof info.pid === 'number' && Number.isFinite(info.pid);
    const validRoute = info.route === undefined || (typeof info.route === 'string' && info.route.length > 0);
    const validName = info.name === undefined || (typeof info.name === 'string' && info.name.length > 0);
    return validPid && validRoute && validName && Boolean(info.route || info.name);
}

export class Lifecycle {
    private readonly maxHistory: number;
    private readonly now: () => number;
    private readonly warn: (message: string) => void;
    private sequence = 0;
    private sessionId = 1;
    private history: PageDisplayEvent[] = [];
    private current?: PageDisplayEvent;
    private previous?: PageInfo;
    private hiddenSinceLastShow = false;
    private active = true;
    private resumePending = false;
    private knownPids = new Set<string | number>();
    private pendingNavigation?: { kind: NavigationKind; from?: PageInfo; to?: PageInfo };

    constructor(options: LifecycleOptions = {}) {
        const maxHistory = options.maxHistory === undefined ? 20 : options.maxHistory;
        if (!Number.isInteger(maxHistory) || maxHistory < 0) {
            throw new RangeError('maxHistory must be a non-negative integer');
        }
        this.maxHistory = maxHistory;
        this.now = options.now || Date.now;
        this.warn = options.warn || ((message) => {
            if (typeof console !== 'undefined' && console.warn) console.warn(message);
        });
    }

    warnMissingInfo(): void {
        this.warn('[@mini-dev/lifecycle] 忽略页面接线：pid 必须提供，且 route / name 至少提供一个。');
    }

    /** Record that a page became visible. */
    show(pageInfo: PageInfo, reason?: DisplayReason): PageDisplayEvent | undefined {
        if (!isValidPageInfo(pageInfo)) {
            this.warnMissingInfo();
            return undefined;
        }

        const page = clonePageInfo(pageInfo);
        const pending = this.pendingNavigation;
        let resolvedReason: DisplayReason = reason || 'unknown';
        let from: PageInfo | undefined;
        const navigationMatches = !pending?.to || pending.to.pid === page.pid;

        if (!reason) {
            if (!this.active || this.resumePending) {
                resolvedReason = 'resume';
            } else if (pending && navigationMatches) {
                resolvedReason = pending.kind === 'navigateBack' ||
                    (pending.kind === 'switchTab' && this.knownPids.has(page.pid)) ? 'return' : 'enter';
                from = pending.from;
            } else if (pending && !navigationMatches) {
                resolvedReason = 'unknown';
            } else if (!this.knownPids.has(page.pid)) {
                resolvedReason = 'enter';
                from = undefined;
                if (this.hiddenSinceLastShow) from = this.current?.page || this.previous;
            } else if (this.hiddenSinceLastShow) {
                resolvedReason = 'return';
                from = this.previous || this.current?.page;
            } else {
                resolvedReason = 'unknown';
            }
        } else if (pending) {
            from = pending.from;
        }
        if (!from && resolvedReason !== 'resume' && pending?.kind !== 'reLaunch' &&
            (!pending || navigationMatches) && this.hiddenSinceLastShow) {
            from = this.current?.page || this.previous;
        }
        if (pending && navigationMatches && resolvedReason !== 'resume') {
            from = pending.from || (pending.kind !== 'reLaunch' ? this.current?.page || this.previous : undefined);
        }
        this.pendingNavigation = undefined;
        this.active = true;
        this.resumePending = false;

        const event: PageDisplayEvent = {
            sequence: ++this.sequence,
            timestamp: this.now(),
            page,
            reason: resolvedReason,
            ...(from ? { from: clonePageInfo(from) } : {})
        };
        this.current = event;
        this.hiddenSinceLastShow = false;
        this.knownPids.add(page.pid);
        if (resolvedReason === 'enter' || resolvedReason === 'return') {
            this.history.push(event);
            if (this.history.length > this.maxHistory) {
                this.history.splice(0, this.history.length - this.maxHistory);
            }
        }
        this.previous = page;
        return event;
    }

    /** Record that a page became hidden. */
    hide(pageInfo?: PageInfo): void {
        if (pageInfo && isValidPageInfo(pageInfo)) this.previous = clonePageInfo(pageInfo);
        else if (this.current) this.previous = clonePageInfo(this.current.page);
        this.hiddenSinceLastShow = true;
    }

    /** Mark the application background/foreground state. */
    appHide(): void {
        this.active = false;
        this.resumePending = false;
    }

    appShow(): void {
        if (!this.active) this.resumePending = true;
    }

    /** Supply a one-shot navigation hint so the next page show can be classified. */
    navigate(kind: NavigationKind, from?: PageInfo, to?: PageInfo): void {
        if (kind === 'reLaunch') {
            this.startSession();
        }
        this.pendingNavigation = {
            kind,
            ...(kind !== 'reLaunch' && from && isValidPageInfo(from) ? { from: clonePageInfo(from) } : {}),
            ...(to && isValidPageInfo(to) ? { to: clonePageInfo(to) } : {})
        };
    }

    /** Start a new session and clear the previous session's history. */
    startSession(): void {
        this.sessionId += 1;
        this.history = [];
        this.current = undefined;
        this.previous = undefined;
        this.hiddenSinceLastShow = false;
        this.knownPids.clear();
        this.pendingNavigation = undefined;
        this.active = true;
        this.resumePending = false;
    }

    snapshot(): LifecycleSnapshot {
        return {
            sessionId: this.sessionId,
            ...(this.current ? { current: this.cloneEvent(this.current) } : {}),
            history: this.history.map((event) => this.cloneEvent(event))
        };
    }

    getCurrent(): PageDisplayEvent | undefined {
        return this.current ? this.cloneEvent(this.current) : undefined;
    }

    getHistory(): PageDisplayEvent[] {
        return this.history.map((event) => this.cloneEvent(event));
    }

    private cloneEvent(event: PageDisplayEvent): PageDisplayEvent {
        return {
            ...event,
            page: clonePageInfo(event.page),
            ...(event.from ? { from: clonePageInfo(event.from) } : {})
        };
    }
}

export function createLifecycle(options?: LifecycleOptions) {
    const lifecycle = new Lifecycle(options);
    const api = createLifecycleApi(lifecycle, {resolvePageInfo: options?.resolvePageInfo});
    return {
        ...api,
        core: lifecycle
    };
}

export interface ConnectOptions {
    resolvePageInfo?: PageInfoResolver;
    resolveReason?: (pageThis: unknown) => DisplayReason | undefined;
}

export function createPageConnector(lifecycle: Lifecycle, options: ConnectOptions = {}) {
    const resolveInfo = (pageThis: unknown, explicit?: PageInfo): PageInfo | undefined => {
        const candidate = explicit || options.resolvePageInfo?.call(pageThis, pageThis);
        if (!isValidPageInfo(candidate)) {
            lifecycle.warnMissingInfo();
            return undefined;
        }
        return candidate;
    };
    return {
        onPageShow(pageThis: unknown, info?: PageInfo, reason?: DisplayReason) {
            const page = resolveInfo(pageThis, info);
            if (!page) return undefined;
            return lifecycle.show(page, reason || options.resolveReason?.(pageThis));
        },
        onPageHide(pageThis: unknown, info?: PageInfo) {
            const page = resolveInfo(pageThis, info);
            lifecycle.hide(page);
        },
        onAppShow() { lifecycle.appShow(); },
        onAppHide() { lifecycle.appHide(); },
        startSession() { lifecycle.startSession(); }
    };
}

export function createLifecycleApi(lifecycle: Lifecycle, options: ConnectOptions = {}) {
    const connector = createPageConnector(lifecycle, options);
    return {
        onPageShow(pageThis: unknown, info?: PageInfo, reason?: DisplayReason) {
            return connector.onPageShow(pageThis, info, reason);
        },
        onPageHide(pageThis: unknown, info?: PageInfo) {
            return connector.onPageHide(pageThis, info);
        },
        onAppShow() { lifecycle.appShow(); },
        onAppHide() { lifecycle.appHide(); },
        navigate(kind: NavigationKind, from?: PageInfo, to?: PageInfo) { lifecycle.navigate(kind, from, to); },
        startSession() { lifecycle.startSession(); },
        getCurrent() { return lifecycle.getCurrent(); },
        getHistory() { return lifecycle.getHistory(); },
        snapshot() { return lifecycle.snapshot(); }
    };
}
