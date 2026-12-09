const lifecycle = require('./lifecycle');

App({
    onLaunch(options) {
        this.lifecycle = lifecycle;
        // 新进程会创建新的 lifecycle 实例；启动场景由宿主明确交给业务处理。
        if (options && options.scene) this.launchScene = options.scene;
        // Hook 集成示例：宿主可取消下一行注释，由自己 mount Hook Page。
        // require('./app/hook-page')(lifecycle);
    },
    onHide() {
        lifecycle.onAppHide();
    },
    onShow() {
        lifecycle.onAppShow();
    }
});
