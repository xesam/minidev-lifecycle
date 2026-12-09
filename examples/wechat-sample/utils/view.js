const {getTrackedPages} = require('./page-tracker');

const STATES = {
    loaded: '已加载',
    shown: '显示中',
    hidden: '已隐藏',
    unloaded: '已卸载'
};

const REASONS = {
    enter: {text: '新来到', desc: '页面实例首次显示'},
    return: {text: '回到', desc: '从其他页面返回'},
    resume: {text: '应用恢复', desc: '从后台切回前台'},
    unknown: {text: '无法判断', desc: '不推测原因'}
};

function pad(value) {
    return value < 10 ? `0${value}` : `${value}`;
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function pageLabel(info) {
    const extra = info.extra || {};
    return extra.title || extra.name || info.route || '未知页面';
}

function toEventView(event) {
    if (!event) return null;
    const reason = REASONS[event.reason] || REASONS.unknown;
    return {
        sequence: event.sequence,
        time: formatTime(event.timestamp),
        reason: event.reason,
        reasonText: reason.text,
        reasonDesc: reason.desc,
        page: pageLabel(event.page),
        pid: event.page.pid,
        from: event.from ? `${pageLabel(event.from)} #${event.from.pid}` : ''
    };
}

/** 比较用的事件摘要：时间戳与序号不参与比较。 */
function fingerprint(event) {
    if (!event) return '';
    return [event.reason, event.page.route, event.page.pid, event.from ? event.from.pid : ''].join('|');
}

function snapshotFingerprint(snapshot) {
    return [snapshot.sessionId, fingerprint(snapshot.current)].concat(snapshot.history.map(fingerprint)).join(',');
}

function toInstanceView(snapshot) {
    return {
        sessionId: snapshot.sessionId,
        current: toEventView(snapshot.current),
        // 最新的记录排在最前
        history: snapshot.history.map(toEventView).reverse()
    };
}

function toStateView(state) {
    return {state: state || 'none', text: state ? STATES[state] : '未接线'};
}

/** 逐个查询示例记录的页面实例在两个实例中的生命周期状态，最近加载的排在最前。 */
function buildPageStates(manualLifecycle, hookedLifecycle) {
    return getTrackedPages().reverse().map(({page, serial}) => {
        const manualState = manualLifecycle.getPageState(page);
        const hookedState = hookedLifecycle.getPageState(page);
        return {
            serial,
            label: pageLabel({route: page.route, extra: page.lifecycleExtra}),
            manual: toStateView(manualState),
            hooked: toStateView(hookedState),
            same: manualState === hookedState
        };
    });
}

/** 读取两个实例的快照与页面状态，转换为页面展示数据，并判断两者记录是否一致。 */
function buildLifecycleView(manualLifecycle, hookedLifecycle) {
    const manual = manualLifecycle.snapshot();
    const hooked = hookedLifecycle.snapshot();
    const pageStates = buildPageStates(manualLifecycle, hookedLifecycle);
    return {
        manual: toInstanceView(manual),
        hooked: toInstanceView(hooked),
        pageStates,
        consistent: snapshotFingerprint(manual) === snapshotFingerprint(hooked)
            && pageStates.every((row) => row.same)
    };
}

module.exports = {
    buildLifecycleView
};
