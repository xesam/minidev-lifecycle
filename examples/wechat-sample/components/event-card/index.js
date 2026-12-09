/** 展示单个 Lifecycle 实例的当前页面显示事件，以及可选的历史访问记录。 */
Component({
    options: {
        styleIsolation: 'apply-shared'
    },
    properties: {
        /** 实例名称，如「手动接线」 */
        title: {type: String, value: ''},
        /** 接线方式说明 */
        desc: {type: String, value: ''},
        /** 由 utils/view.js 生成的事件展示数据；为 null 时显示空状态 */
        event: {type: Object, value: null},
        /** 历史访问展示数据（最新在前）；为 null 时不显示历史区域 */
        history: {type: Array, value: null}
    }
});
