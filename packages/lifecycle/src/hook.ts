import {Lifecycle} from './lifecycle';
import {PageExtra} from './types';

export interface PageLifecycleHookOptions {
    /** 从页面实例提取 extra；未提供时接线不传 extra。 */
    getExtra?: (page: unknown) => PageExtra | undefined;
}

/** 返回可由宿主通过 `_Page.use(...)` 装配到 @mini-dev/hook 的 Page decoration，接入 onLoad / onShow / onHide / onUnload。 */
export function createPageLifecycleHook(lifecycle: Lifecycle, options: PageLifecycleHookOptions = {}) {
    const getExtra = (page: unknown) => options.getExtra?.(page);
    return {
        onLoad() {
            return {
                before(this: unknown) {
                    lifecycle.onPageLoad(this, getExtra(this));
                }
            };
        },
        onShow() {
            return {
                before(this: unknown) {
                    lifecycle.onPageShow(this, getExtra(this));
                }
            };
        },
        onHide() {
            return {
                before(this: unknown) {
                    lifecycle.onPageHide(this, getExtra(this));
                }
            };
        },
        onUnload() {
            return {
                before(this: unknown) {
                    lifecycle.onPageUnload(this);
                }
            };
        }
    };
}

/** 返回可由宿主通过 `_App.use(...)` 装配到 @mini-dev/hook 的 App decoration。 */
export function createAppLifecycleHook(lifecycle: Lifecycle) {
    return {
        onShow() {
            return {
                before() {
                    lifecycle.onAppShow();
                }
            };
        },
        onHide() {
            return {
                before() {
                    lifecycle.onAppHide();
                }
            };
        }
    };
}
