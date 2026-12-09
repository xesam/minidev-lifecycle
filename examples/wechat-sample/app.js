const manualLifecycle = require('./lifecycle/manual');
const {HookedApp} = require('./lifecycle/hooked');

// HookedApp 由 @mini-dev/hook 在 onShow / onHide 执行前接线 hookedLifecycle；
// 下方方法体内为 manualLifecycle 的手动接线。两种方式互不干扰。
HookedApp({
    onShow() {
        manualLifecycle.onAppShow();
    },
    onHide() {
        manualLifecycle.onAppHide();
    }
});
