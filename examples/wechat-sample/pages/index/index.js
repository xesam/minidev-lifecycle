const manualLifecycle = require('../../lifecycle/manual');
const {hookedLifecycle, HookedPage} = require('../../lifecycle/hooked');
const {maxHistory} = require('../../lifecycle/options');
const {buildLifecycleView} = require('../../utils/view');
const {trackPage} = require('../../utils/page-tracker');

// HookedPage 在 onLoad / onShow / onHide / onUnload 执行前接线 hookedLifecycle（extra 取自 lifecycleExtra）；
// 方法体内为 manualLifecycle 的手动接线。
HookedPage({
    lifecycleExtra: {name: 'home', title: '首页'},
    data: {
        maxHistory,
        consistent: true,
        manual: null,
        hooked: null,
        pageStates: []
    },
    onLoad() {
        manualLifecycle.onPageLoad(this, this.lifecycleExtra);
        trackPage(this);
    },
    onShow() {
        manualLifecycle.onPageShow(this, this.lifecycleExtra);
        this.refresh();
    },
    onHide() {
        manualLifecycle.onPageHide(this);
    },
    onUnload() {
        manualLifecycle.onPageUnload(this);
    },
    refresh() {
        this.setData(buildLifecycleView(manualLifecycle, hookedLifecycle));
    },
    openDetail() {
        wx.navigateTo({url: '/pages/detail/index?level=1'});
    },
    resetOnly() {
        // 只开启新会话，不重建页面：当前首页实例属于上一会话，再次显示时记为 unknown。
        manualLifecycle.reset();
        hookedLifecycle.reset();
        this.refresh();
        wx.showToast({title: '已开启新会话', icon: 'none'});
    },
    relaunch() {
        // reLaunch 不会触发 App.onLaunch，需显式 reset() 开启新会话；不调用时历史照常保留。
        manualLifecycle.reset();
        hookedLifecycle.reset();
        wx.reLaunch({url: '/pages/index/index'});
    }
});
