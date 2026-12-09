import {
    DisplayReason,
    LifecycleOptions,
    LifecycleSnapshot,
    PageDisplayEvent,
    PageExtra,
    PageId,
    PageInfo
} from './types';

declare const console: {warn?: (message: string) => void} | undefined;

/** 页面实例的内部记录；以页面对象为键存放在 WeakMap 中，不阻止页面对象回收。 */
interface PageRecord {
    pid: PageId;
    route?: string;
    extra?: PageExtra;
    hidden: boolean;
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

export class Lifecycle {
    private readonly maxHistory: number;
    private readonly now: () => number;
    private readonly warn: (message: string) => void;
    private readonly records = new WeakMap<object, PageRecord>();
    private nextPid = 0;
    private sequence = 0;
    private sessionId = 1;
    private history: PageDisplayEvent[] = [];
    private current?: PageDisplayEvent;
    /** 本会话中显示过的页面实例；独立于历史上限，用于区分新来到与回到。 */
    private seenPids = new Set<PageId>();
    /** 上次页面显示之后是否发生过 App onHide。 */
    private appHidden = false;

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

    /** 页面 onShow 接线：记录页面显示事件并返回该事件；页面实例无效时忽略并返回 undefined。 */
    onPageShow(page: unknown, extra?: PageExtra): PageDisplayEvent | undefined {
        if (!isObjectLike(page)) {
            this.warnInvalidPage('onPageShow');
            return undefined;
        }

        let record = this.records.get(page);
        const previous = this.current?.page;
        let reason: DisplayReason;
        let from: PageInfo | undefined;

        if (!record) {
            // 首次见到的页面实例：新来到页面。App 后台期间出现的新页面（如外部入口）不推测来源。
            record = this.createRecord(page);
            reason = 'enter';
            from = this.appHidden ? undefined : previous;
        } else if (!this.seenPids.has(record.pid)) {
            // reset() 之前创建的页面实例在新会话中再次显示，无法可靠判断原因。
            reason = 'unknown';
        } else if (this.appHidden && previous?.pid === record.pid) {
            reason = 'resume';
        } else if (!record.hidden) {
            // 同一页面实例未经 onHide 再次 onShow，不推测原因。
            reason = 'unknown';
        } else {
            reason = 'return';
            from = this.appHidden || previous?.pid === record.pid ? undefined : previous;
        }

        if (extra !== undefined) record.extra = {...extra};
        record.hidden = false;
        this.seenPids.add(record.pid);
        this.appHidden = false;

        const event: PageDisplayEvent = {
            sequence: ++this.sequence,
            timestamp: this.now(),
            page: clonePageInfo(record),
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
        if (!isObjectLike(page)) {
            this.warnInvalidPage('onPageHide');
            return;
        }
        const record = this.records.get(page);
        if (!record) return;
        if (extra !== undefined) record.extra = {...extra};
        record.hidden = true;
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
        this.seenPids.clear();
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

    private createRecord(page: object): PageRecord {
        const route = (page as {route?: unknown}).route;
        const record: PageRecord = {
            pid: ++this.nextPid,
            ...(typeof route === 'string' && route.length > 0 ? {route} : {}),
            hidden: false
        };
        this.records.set(page, record);
        return record;
    }

    private warnInvalidPage(method: string): void {
        this.warn(`[@mini-dev/lifecycle] ${method} 忽略本次接线：页面实例必须是对象。`);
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
