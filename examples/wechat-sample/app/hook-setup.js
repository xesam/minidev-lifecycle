const MiniHook = require('@mini-dev/hook');
const {createPageLifecycleHook} = require('@mini-dev/lifecycle');

module.exports = function installLifecycleHook(lifecycle) {
    // 宿主自行注册 decoration；需要全局生效时由宿主主动 mount Hook Page。
    const pageConstructor = MiniHook._Page.use(createPageLifecycleHook(lifecycle, {
        getPageInfo(page) {
            return {pid: page.__lifecyclePid, route: page.route, name: page.__lifecycleName};
        }
    }));
    return pageConstructor;
};
