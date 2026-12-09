const {createLifecycle} = require('@mini-dev/lifecycle');

let nextPid = 0;
const lifecycle = createLifecycle({
    maxHistory: 5,
    resolvePageInfo(page) {
        return {pid: page.__lifecyclePid, route: page.route, name: page.__lifecycleName};
    }
});
lifecycle.nextPid = (route) => `${route}#${++nextPid}`;

module.exports = lifecycle;
