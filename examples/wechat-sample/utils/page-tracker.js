/**
 * 示例专用：记录最近加载的页面实例，供页面状态面板逐个查询 getPageState。
 * 库内部使用 WeakMap，无法枚举页面实例；已卸载的页面也不在 getCurrentPages() 中，
 * 因此由示例自行保留引用。只保留最近 MAX_TRACKED 个，避免无限增长。
 */
const MAX_TRACKED = 8;
const tracked = [];
let nextSerial = 0;

/** 在页面 onLoad 中调用。 */
function trackPage(page) {
    if (tracked.some((item) => item.page === page)) return;
    tracked.push({page, serial: ++nextSerial});
    if (tracked.length > MAX_TRACKED) tracked.shift();
}

/** 按加载顺序返回已记录的页面实例。 */
function getTrackedPages() {
    return tracked.slice();
}

module.exports = {
    trackPage,
    getTrackedPages
};
