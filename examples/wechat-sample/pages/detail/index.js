const lifecycle = require('../../lifecycle');

Page({
    lifecycleExtra: {name: 'detail'},
    onShow() { lifecycle.onPageShow(this, this.lifecycleExtra); },
    onHide() { lifecycle.onPageHide(this); },
    goBack() {
        wx.navigateBack();
    }
});
