const lifecycle = require('../../lifecycle');

Page({
    onLoad() {
        this.__lifecyclePid = lifecycle.nextPid('pages/index/index');
        this.__lifecycleName = 'home';
    },
    onShow() {
        lifecycle.onPageShow(this);
        this.refreshLifecycle();
    },
    onHide() {
        lifecycle.onPageHide(this);
    },
    openDetail() {
        const targetPid = lifecycle.nextPid('pages/detail/index');
        lifecycle.navigate('navigateTo', {pid: this.__lifecyclePid, route: this.route, name: this.__lifecycleName}, {pid: targetPid, route: 'pages/detail/index', name: 'detail'});
        wx.navigateTo({url: `/pages/detail/index?lifecyclePid=${encodeURIComponent(targetPid)}&lifecycleName=detail`});
    },
    relaunch() {
        lifecycle.startSession();
        wx.reLaunch({url: '/pages/index/index'});
    },
    refreshLifecycle() {
        const snapshot = lifecycle.snapshot();
        this.setData({
            current: snapshot.current || {},
            historyText: snapshot.history.map((event) => `${event.page.name || event.page.route}:${event.reason}`).join(' → ')
        });
    }
});
