const lifecycle = require('./lifecycle');

// Hook 集成示例：需在 App() 调用前装配，取消下一行注释即可（页面会改由 Hook 接线）。
// require('./app/hook-setup')(lifecycle);

App({
    onHide() {
        lifecycle.onAppHide();
    }
});
