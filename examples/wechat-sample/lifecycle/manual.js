const {createLifecycle} = require('@mini-dev/lifecycle');
const options = require('./options');

/**
 * 手动接线实例：由 App 与各页面在 onShow / onHide 中显式调用
 * onAppShow / onAppHide / onPageShow / onPageHide。
 */
module.exports = createLifecycle(options);
