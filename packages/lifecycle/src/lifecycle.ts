import {
    DisplayReason,
    LifecycleOptions,
    LifecycleSnapshot,
    PageDisplayEvent,
    PageExtra,
    PageId,
    PageInfo,
    PageState
} from './types';

declare const console: {warn?: (message: string) => void} | undefined;

/** 已卸载页面 pid 的保留数量，用于 getPageState 返回 unloaded 与识别已卸载页面再次显示。 */
const MAX_UNLOADED = 50;
/** 存活页面记录上限；正常接入 onUnload 时记录数不超过页面栈层数加 Tab 页数。 */
const MAX_ALIVE = 100;

/** 存活页面实例的内部记录，以 pid 为键保存；不保存页面对象引用。 */
interface PageRecord {
    pid: PageId;
    route?: string;
    extra?: PageExtra;
    state: Exclude<PageState, 'unloaded'>;
    /** 最近一次显示时的会话 ID；未显示过时为 undefined。 */
    shownSessionId?: number;
}

function clonePageInfo(info: PageInfo): PageInfo {
    return {
        pid: info.pid,
        ...(info.route !== undefined ? {route: info.route} : {}),
        ...(info.extra !== undefined ? {extra: {...info.extra}} : {})
    };
}

function isObjectLike(value: unknown): value is object {
    return (typeof value === 'object' || typeof value === 'function') && value !== null;
}

/** 页面 ID 必须是非空字符串或有限数字。 */
function isPageId(value: unknown): value is PageId {
    return typeof value === 'string' ? value.length > 0 : typeof value === 'number' && Number.isFinite(value);
}

/** 内部统一使用 string 作为 Map / Set 的键，避免 1 与 '1' 被当成不同页面。 */
function toKey(pid: PageId): string {
    return String(pid);
}

function readRoute(page: object): string | undefined {
    const route = (page as {route?: unknown}).route;
    return typeof route === 'string' && route.length > 0 ? route : undefined;
}

/** 默认页面 ID 读取：优先调用页面实例的 getPageId()（微信、抖音），其次读取 $id（支付宝）。 */
export function defaultGetPageId(page: object): PageId | undefined {
    const instance = page as {getPageId?: unknown; $id?: unknown};
    if (typeof instance.getPageId === 'function') {
        const id: unknown = (instance.getPageId as () => unknown).call(page);
        if (isPageId(id)) return id;
    }
    return isPageId(instance.$id) ? instance.$id : undefined;
}

export class Lifecycle {
    private readonly maxHistory: number;
    private readonly getPageId: (page: object) => PageId | undefined;
    private readonly now: () => number;
    private readonly warn: (message: string) => void;
    /** 存活页面记录；Map 按插入顺序迭代，超出上限时淘汰最早的记录。 */
    private readonly records = new Map<string, PageRecord>();
    /** 最近卸载的 pid（string 表示），按卸载顺序保存。 */
    private readonly unloaded = new Set<string>();
    private sequence = 0;
    private sessionId = 1;
    private history: PageDisplayEvent[] = [];
    private current?: PageDisplayEvent;
    /** 上次页面显示之后是否发生过 App onHide。 */
    private appHidden = false;

    constructor(options: LifecycleOptions = {}) {
        const maxHistory = options.maxHistory === undefined ? 20 : options.maxHistory;
        if (!Number.isInteger(maxHistory) || maxHistory < 0) {
            throw new RangeError('maxHistory must be a non-negative integer');
        }
        this.maxHistory = maxHistory;
        this.getPageId = options.getPageId || defaultGetPageId;
        this.now = options.now || Date.now;
        this.warn = options.warn || ((message) => {
            if (typeof console !== 'undefined' && console.warn) console.warn(message);
        });
    }

    /** 页面 onLoad 接线：生成页面实例记录，状态为 loaded；重复调用只更新 extra。 */
    onPageLoad(page: unknown, extra?: PageExtra): void {
        const pid = this.resolvePid(page, 'onPageLoad');
        if (pid === undefined || this.unloaded.has(toKey(pid))) return;
        const record = this.records.get(toKey(pid)) || this.createRecord(pid, page as object);
        if (extra !== undefined) record.extra = {...extra};
    }

    /** 页面 onShow 接线：记录页面显示事件并返回该事件；页面实例无效时忽略并返回 undefined。 */
    onPageShow(page: unknown, extra?: PageExtra): PageDisplayEvent | undefined {
        const pid = this.resolvePid(page, 'onPageShow');
        if (pid === undefined) return undefined;

        const previous = this.current?.page;
        let record = this.records.get(toKey(pid));
        let info: PageInfo;
        let reason: DisplayReason;
        let from: PageInfo | undefined;

        if (this.unloaded.has(toKey(pid))) {
            // 已卸载的页面实例再次显示，不符合生命周期顺序，不推测原因，也不恢复记录。
            reason = 'unknown';
            const route = readRoute(page as object);
            info = {pid, ...(route !== undefined ? {route} : {}), ...(extra !== undefined ? {extra} : {})};
        } else {
            if (!record) record = this.createRecord(pid, page as object);
            if (record.shownSessionId === undefined) {
                // 首次显示的页面实例：新来到页面。App 后台期间出现的新页面（如外部入口）不推测来源。
                reason = 'enter';
                from = this.appHidden ? undefined : previous;
            } else if (record.shownSessionId !== this.sessionId) {
                // reset() 之前显示过的页面实例在新会话中再次显示，无法可靠判断原因。
                reason = 'unknown';
            } else if (this.appHidden && previous?.pid === pid) {
                reason = 'resume';
            } else if (record.state === 'shown') {
                // 同一页面实例未经 onHide 再次 onShow，不推测原因。
                reason = 'unknown';
            } else {
                reason = 'return';
                from = this.appHidden || previous?.pid === pid ? undefined : previous;
            }
            if (extra !== undefined) record.extra = {...extra};
            record.state = 'shown';
            record.shownSessionId = this.sessionId;
            info = record;
        }
        this.appHidden = false;

        const event: PageDisplayEvent = {
            sequence: ++this.sequence,
            timestamp: this.now(),
            page: clonePageInfo(info),
            reason,
            ...(from ? {from: clonePageInfo(from)} : {})
        };
        this.current = event;
        if (reason === 'enter' || reason === 'return') {
            this.history.push(event);
            if (this.history.length > this.maxHistory) {
                this.history.splice(0, this.history.length - this.maxHistory);
            }
        }
        return this.cloneEvent(event);
    }

    /** 页面 onHide 接线。 */
    onPageHide(page: unknown, extra?: PageExtra): void {
        const pid = this.resolvePid(page, 'onPageHide');
        if (pid === undefined) return;
        const record = this.records.get(toKey(pid));
        if (!record) return;
        if (extra !== undefined) record.extra = {...extra};
        record.state = 'hidden';
    }

    /** 页面 onUnload 接线：释放页面记录，pid 记入已卸载集合。navigateBack / redirectTo 关闭页面时只触发 onUnload。 */
    onPageUnload(page: unknown): void {
        const pid = this.resolvePid(page, 'onPageUnload');
        if (pid === undefined || !this.records.delete(toKey(pid))) return;
        this.unloaded.add(toKey(pid));
        if (this.unloaded.size > MAX_UNLOADED) {
            this.unloaded.delete(this.unloaded.values().next().value as string);
        }
    }

    /** 查询页面实例的生命周期状态；未接线、记录已淘汰或页面实例无效时返回 undefined。 */
    getPageState(page: unknown): PageState | undefined {
        if (!isObjectLike(page)) return undefined;
        const pid = this.getPageId(page);
        if (!isPageId(pid)) return undefined;
        if (this.unloaded.has(toKey(pid))) return 'unloaded';
        return this.records.get(toKey(pid))?.state;
    }

    /**
     * App onShow 接线。为与 onAppHide 对称而提供，当前不参与判断：
     * 显示原因依赖 onAppHide 设置的后台标记，因其与页面 onShow 之间隔着整个后台期，
     * 不受各平台 App onShow 与页面 onShow 先后顺序的影响。
     */
    onAppShow(): void {
        // 当前无操作
    }

    /** App onHide 接线：标记小程序进入后台，用于识别应用恢复。 */
    onAppHide(): void {
        this.appHidden = true;
    }

    /**
     * 重置为新会话：清空历史访问事件与当前事件。
     * reLaunch 不会触发 App.onLaunch，需由宿主在 reLaunch 前调用；未调用时历史照常保留。
     */
    reset(): void {
        this.sessionId += 1;
        this.history = [];
        this.current = undefined;
        this.appHidden = false;
    }

    snapshot(): LifecycleSnapshot {
        return {
            sessionId: this.sessionId,
            ...(this.current ? {current: this.cloneEvent(this.current)} : {}),
            history: this.getHistory()
        };
    }

    getCurrent(): PageDisplayEvent | undefined {
        return this.current ? this.cloneEvent(this.current) : undefined;
    }

    getHistory(): PageDisplayEvent[] {
        return this.history.map((event) => this.cloneEvent(event));
    }

    /** 读取页面 ID；页面实例不是对象或读取不到 ID 时警告并返回 undefined。 */
    private resolvePid(page: unknown, method: string): PageId | undefined {
        if (!isObjectLike(page)) {
            this.warn(`[@mini-dev/lifecycle] ${method} 忽略本次接线：页面实例必须是对象。`);
            return undefined;
        }
        const pid = this.getPageId(page);
        if (!isPageId(pid)) {
            this.warn(`[@mini-dev/lifecycle] ${method} 忽略本次接线：无法读取页面 ID，请检查 getPageId 配置。`);
            return undefined;
        }
        return pid;
    }

    private createRecord(pid: PageId, page: object): PageRecord {
        const route = readRoute(page);
        const record: PageRecord = {pid, ...(route !== undefined ? {route} : {}), state: 'loaded'};
        this.records.set(toKey(pid), record);
        if (this.records.size > MAX_ALIVE) {
            const oldest = this.records.keys().next().value as string;
            this.records.delete(oldest);
            this.warn(`[@mini-dev/lifecycle] 存活页面记录超过 ${MAX_ALIVE} 条，已淘汰最早的记录，请检查页面是否接入 onUnload。`);
        }
        return record;
    }

    private cloneEvent(event: PageDisplayEvent): PageDisplayEvent {
        return {
            ...event,
            page: clonePageInfo(event.page),
            ...(event.from ? {from: clonePageInfo(event.from)} : {})
        };
    }
}

export function createLifecycle(options?: LifecycleOptions): Lifecycle {
    return new Lifecycle(options);
}
