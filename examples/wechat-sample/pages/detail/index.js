const lifecycle = require('../../lifecycle');
Page({
    onLoad(query) {
        this.__lifecyclePid = query.lifecyclePid || lifecycle.nextPid('pages/detail/index');
        this.__lifecycleName = query.lifecycleName || 'detail';
    },
    onShow() { lifecycle.onPageShow(this); },
    onHide() { lifecycle.onPageHide(this); },
    goBack() {
        const pages = getCurrentPages();
        const target = pages.length > 1 ? pages[pages.length - 2] : undefined;
        lifecycle.navigate('navigateBack', {pid: this.__lifecyclePid, route: this.route, name: this.__lifecycleName}, target ? {pid: target.__lifecyclePid, route: target.route, name: target.__lifecycleName} : undefined);
        wx.navigateBack();
    }
});
