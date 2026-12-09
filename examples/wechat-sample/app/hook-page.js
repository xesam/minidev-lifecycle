module.exports = function createLifecyclePageConstructor(lifecycle) {
    const pageConstructor = require('./hook-setup')(lifecycle);
    pageConstructor.mount('Page');
    return pageConstructor;
};
