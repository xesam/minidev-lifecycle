import { ConnectOptions, createPageConnector, Lifecycle } from './lifecycle';
import { PageInfo } from './types';

export interface HookPageLifecycleOptions extends ConnectOptions {
    getPageInfo?: (pageThis: unknown) => PageInfo | undefined;
}

type LifecycleLike = Lifecycle | {core: Lifecycle};

/** Return an @mini-dev/hook-compatible Page decoration. */
export function createPageLifecycleHook(source: LifecycleLike, options: HookPageLifecycleOptions = {}) {
    const lifecycle = source instanceof Lifecycle ? source : source.core;
    const connector = createPageConnector(lifecycle, {
        resolvePageInfo: options.resolvePageInfo || options.getPageInfo,
        resolveReason: options.resolveReason
    });
    return {
        onShow() {
            return {
                before() {
                    connector.onPageShow(this);
                }
            };
        },
        onHide() {
            return {
                before() {
                    connector.onPageHide(this);
                }
            };
        }
    };
}
