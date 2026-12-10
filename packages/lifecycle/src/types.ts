/**
 * 页面实例 ID，取自平台提供的页面 ID（微信 / 抖音 `getPageId()`，支付宝 `$id`）。
 * 同一实例存续期间不变，不同实例互不相同，卸载后不复用。
 * 必须是非空字符串或有限数字；库内部统一转换为 string 识别页面实例（`1` 与 `'1'` 视为同一页面），事件中的 `pid` 保持首次接线时的原始值。
 */
export type PageId = string | number;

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
    /** 最多保留的历史访问事件数（含当前事件），默认 20；必须为非负整数，否则抛出 RangeError。 */
    maxHistory?: number;
    /** 从页面实例读取页面 ID；返回 undefined 时视为无效页面实例。默认为 defaultGetPageId。 */
    getPageId?: (page: object) => PageId | undefined;
    now?: () => number;
    warn?: (message: string) => void;
}
