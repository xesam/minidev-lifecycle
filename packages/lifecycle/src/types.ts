/** 页面实例 ID，由库在首次见到页面实例时生成；同一实例在其存续期间保持不变。 */
export type PageId = number;

/** 宿主随生命周期接线传入的业务附加信息，事件中保存其浅拷贝快照。 */
export type PageExtra = Record<string, unknown>;

export interface PageInfo {
    pid: PageId;
    route?: string;
    extra?: PageExtra;
}

export type DisplayReason = 'enter' | 'return' | 'resume' | 'unknown';

/**
 * 页面实例的生命周期状态：
 * - `loaded`：已触发 onLoad，尚未显示；
 * - `shown`：最近一次为 onShow；
 * - `hidden`：最近一次为 onHide；
 * - `unloaded`：已触发 onUnload，为终止状态。
 */
export type PageState = 'loaded' | 'shown' | 'hidden' | 'unloaded';

export interface PageDisplayEvent {
    sequence: number;
    timestamp: number;
    page: PageInfo;
    reason: DisplayReason;
    from?: PageInfo;
}

export interface LifecycleSnapshot {
    sessionId: number;
    current?: PageDisplayEvent;
    history: PageDisplayEvent[];
}

export interface LifecycleOptions {
    /** 当前事件之前最多保留的历史访问事件数，默认 20。 */
    maxHistory?: number;
    now?: () => number;
    warn?: (message: string) => void;
}
