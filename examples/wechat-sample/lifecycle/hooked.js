const {create} = require('@mini-dev/hook');
const {createLifecycle, createAppLifecycleHook, createPageLifecycleHook} = require('@mini-dev/lifecycle');
const options = require('./options');

/** Hook 接线实例：由 @mini-dev/hook 在 App 的 onShow / onHide 与页面的 onLoad / onShow / onHide / onUnload 执行前自动接线。 */
const hookedLifecycle = createLifecycle(options);

/**
 * 以原生 App / Page 为基础创建包装构造器并装配 decoration。
 * 不调用 mount 覆盖全局 App / Page，只有使用 HookedApp / HookedPage 注册的 App 与页面会被接线。
 */
const HookedApp = create(App);
const HookedPage = create(Page);


HookedApp.use(createAppLifecycleHook(hookedLifecycle));
HookedPage.use(createPageLifecycleHook(hookedLifecycle, {
    getExtra(page) {
        return page.lifecycleExtra;
    }
}));

module.exports = {
    hookedLifecycle,
    HookedApp,
    HookedPage
};
