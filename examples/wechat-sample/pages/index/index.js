const lifecycle = require('../../lifecycle');

Page({
    lifecycleExtra: {name: 'home'},
    onShow() {
        lifecycle.onPageShow(this, this.lifecycleExtra);
        this.refreshLifecycle();
    },
    onHide() {
        lifecycle.onPageHide(this);
    },
    openDetail() {
        wx.navigateTo({url: '/pages/detail/index'});
    },
    relaunch() {
        // reLaunch 不会触发 App.onLaunch，需显式 reset() 开启新会话；不调用时历史照常保留。
        lifecycle.reset();
        wx.reLaunch({url: '/pages/index/index'});
    },
    refreshLifecycle() {
        const snapshot = lifecycle.snapshot();
        const label = (info) => (info.extra && info.extra.name) || info.route;
        this.setData({
            current: snapshot.current || {},
            currentFrom: snapshot.current && snapshot.current.from ? label(snapshot.current.from) : '无',
            historyText: snapshot.history.map((event) => `${label(event.page)}#${event.page.pid}:${event.reason}`).join(' → ')
        });
    }
});
