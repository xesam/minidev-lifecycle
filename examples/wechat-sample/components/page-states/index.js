/** 页面实例状态面板：逐行展示页面实例在两个 Lifecycle 实例中的 getPageState 结果。 */
Component({
    options: {
        styleIsolation: 'apply-shared'
    },
    properties: {
        /** 由 utils/view.js 的 buildLifecycleView 生成的 pageStates（最近加载的在前） */
        rows: {type: Array, value: []}
    }
});
