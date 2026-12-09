const manualLifecycle = require('../../lifecycle/manual');
const {hookedLifecycle, HookedPage} = require('../../lifecycle/hooked');
const {buildLifecycleView} = require('../../utils/view');
const {trackPage} = require('../../utils/page-tracker');

// HookedPage 在 onLoad / onShow / onHide / onUnload 执行前接线 hookedLifecycle（extra 取自 lifecycleExtra）；
// 方法体内为 manualLifecycle 的手动接线。
HookedPage({
    data: {
        level: 1,
        consistent: true,
        manual: null,
        hooked: null,
        pageStates: []
    },
    onLoad(query) {
        const level = Number(query.level) || 1;
        // 在 onShow 之前设置，两种接线方式都会读取到该 extra。
        this.lifecycleExtra = {name: 'detail', title: `详情 ${level}`};
        manualLifecycle.onPageLoad(this, this.lifecycleExtra);
        trackPage(this);
        this.setData({level});
        wx.setNavigationBarTitle({title: `详情 ${level}`});
    },
    onShow() {
        manualLifecycle.onPageShow(this, this.lifecycleExtra);
        this.setData(buildLifecycleView(manualLifecycle, hookedLifecycle));
    },
    onHide() {
        manualLifecycle.onPageHide(this);
    },
    onUnload() {
        manualLifecycle.onPageUnload(this);
    },
    openNext() {
        wx.navigateTo({url: `/pages/detail/index?level=${this.data.level + 1}`});
    },
    goBack() {
        wx.navigateBack();
    },
    goHome() {
        wx.navigateBack({delta: getCurrentPages().length - 1});
    }
});
