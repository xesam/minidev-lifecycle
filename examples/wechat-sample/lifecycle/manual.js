const {createLifecycle} = require('@mini-dev/lifecycle');
const options = require('./options');

/**
 * 手动接线实例：由 App 在 onShow / onHide 中显式调用 onAppShow / onAppHide，
 * 由各页面在 onLoad / onShow / onHide / onUnload 中显式调用对应的页面接线方法。
 */
module.exports = createLifecycle(options);
