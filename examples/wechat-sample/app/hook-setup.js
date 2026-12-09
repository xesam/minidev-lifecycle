const MiniHook = require('@mini-dev/hook');
const {createPageLifecycleHook, createAppLifecycleHook} = require('@mini-dev/lifecycle');

/**
 * 宿主自行装配 Hook：把 lifecycle 的 decoration 注册到 @mini-dev/hook，并 mount 到全局 App / Page。
 * 启用后页面与 App 无需再显式调用 onPageShow / onPageHide / onAppHide，否则会重复记录。
 */
module.exports = function installLifecycleHook(lifecycle) {
    MiniHook._App.use(createAppLifecycleHook(lifecycle)).mount('App');
    MiniHook._Page.use(createPageLifecycleHook(lifecycle, {
        getExtra(page) {
            return page.lifecycleExtra;
        }
    })).mount('Page');
};
