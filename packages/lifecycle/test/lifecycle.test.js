const {
    createLifecycle,
    Lifecycle,
    createPageLifecycleHook,
    createAppLifecycleHook,
    defaultGetPageId
} = require('../dist/cjs');

let mockPageId = 0;

/** 模拟页面实例：提供 route 与 getPageId()（微信 / 抖音形式），每个实例的页面 ID 唯一。 */
function page(route, extraProps = {}) {
    const id = `page-${++mockPageId}`;
    return {route, getPageId: () => id, ...extraProps};
}

function reasons(lifecycle) {
    return lifecycle.getHistory().map((event) => `${event.page.route}:${event.reason}`);
}

describe('Lifecycle', () => {
    test('navigateTo 后新页面为 enter，来源为前一页面', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const b = page('pages/b');

        expect(lifecycle.onPageShow(a).reason).toBe('enter');
        lifecycle.onPageHide(a);
        const event = lifecycle.onPageShow(b);

        expect(event.reason).toBe('enter');
        expect(event.from.route).toBe('pages/a');
        expect(event.page.pid).not.toBe(event.from.pid);
    });

    test('navigateBack 回到既有实例为 return，pid 保持不变（未接 onUnload 也不影响判断）', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const b = page('pages/b');

        const first = lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onPageShow(b);
        // navigateBack：b 触发 onUnload（此处未接线，不影响判断），a 再次 onShow
        const back = lifecycle.onPageShow(a);

        expect(back.reason).toBe('return');
        expect(back.page.pid).toBe(first.page.pid);
        expect(back.from.route).toBe('pages/b');
    });

    test('多级 navigateBack 的来源为返回前显示的页面', () => {
        const lifecycle = createLifecycle();
        const [a, b, c] = [page('pages/a'), page('pages/b'), page('pages/c')];
        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onPageShow(b);
        lifecycle.onPageHide(b);
        lifecycle.onPageShow(c);

        const back = lifecycle.onPageShow(a);
        expect(back.reason).toBe('return');
        expect(back.from.route).toBe('pages/c');
    });

    test('同一路由的不同实例分别识别为 enter', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const d1 = page('pages/detail');
        const d2 = page('pages/detail');

        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        const first = lifecycle.onPageShow(d1);
        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        const second = lifecycle.onPageShow(d2);

        expect(second.reason).toBe('enter');
        expect(second.page.pid).not.toBe(first.page.pid);
    });

    test('redirectTo 目标为 enter，被替换页面的历史事件保留', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const b = page('pages/b');
        lifecycle.onPageShow(a);
        // redirectTo：a 触发 onUnload（此处未接线，不影响判断），b 新建并显示
        const event = lifecycle.onPageShow(b);

        expect(event.reason).toBe('enter');
        expect(event.from.route).toBe('pages/a');
        expect(reasons(lifecycle)).toEqual(['pages/a:enter', 'pages/b:enter']);
    });

    test('switchTab：首次切换为 enter，切换到既有 Tab 为 return', () => {
        const lifecycle = createLifecycle();
        const tab1 = page('pages/tab1');
        const tab2 = page('pages/tab2');

        lifecycle.onPageShow(tab1);
        lifecycle.onPageHide(tab1);
        const switchEvent = lifecycle.onPageShow(tab2);
        expect(switchEvent.reason).toBe('enter');
        expect(switchEvent.from.route).toBe('pages/tab1');
        lifecycle.onPageHide(tab2);
        const event = lifecycle.onPageShow(tab1);
        expect(event.reason).toBe('return');
        expect(event.from.route).toBe('pages/tab2');
    });

    test('应用后台恢复为 resume，不追加历史，不带来源', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const first = lifecycle.onPageShow(a, {name: 'feed'});
        lifecycle.onPageHide(a);
        lifecycle.onAppHide();
        const event = lifecycle.onPageShow(a);

        expect(event.reason).toBe('resume');
        expect(event.page.pid).toBe(first.page.pid);
        expect(event.page.extra).toEqual({name: 'feed'});
        expect(event.from).toBeUndefined();
        expect(reasons(lifecycle)).toEqual(['pages/a:enter']);
    });

    test('App onShow 不影响判断：先于或晚于页面 onShow 触发均识别为 resume', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const b = page('pages/b');
        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onAppHide();
        lifecycle.onAppShow();
        expect(lifecycle.onPageShow(a).reason).toBe('resume');

        lifecycle.onPageHide(a);
        lifecycle.onAppHide();
        expect(lifecycle.onPageShow(a).reason).toBe('resume');
        lifecycle.onAppShow();

        lifecycle.onPageHide(a);
        lifecycle.onPageShow(b);
        const current = lifecycle.getCurrent();
        expect(current.reason).toBe('enter');
        expect(current.from.route).toBe('pages/a');
    });

    test('App onHide 先于页面 onHide 触发时同样识别为 resume', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageShow(a);
        lifecycle.onAppHide();
        lifecycle.onPageHide(a);
        expect(lifecycle.onPageShow(a).reason).toBe('resume');
    });

    test('应用后台期间出现的新页面为 enter，但不推测来源', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onAppHide();
        const event = lifecycle.onPageShow(page('pages/entry'));

        expect(event.reason).toBe('enter');
        expect(event.from).toBeUndefined();
        expect(reasons(lifecycle)).toEqual(['pages/a:enter', 'pages/entry:enter']);
    });

    test('App 后台标记未清除时，已见过的页面再次显示为 return 且不推测来源', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const b = page('pages/b');
        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onPageShow(b);
        lifecycle.onPageHide(b);
        lifecycle.onAppHide();
        const event = lifecycle.onPageShow(a);

        expect(event.reason).toBe('return');
        expect(event.from).toBeUndefined();
    });

    test('未经 onHide 的重复 onShow 标记为 unknown，不追加历史', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageShow(a);
        const event = lifecycle.onPageShow(a);

        expect(event.reason).toBe('unknown');
        expect(event.from).toBeUndefined();
        expect(reasons(lifecycle)).toEqual(['pages/a:enter']);
    });

    test('extra 绑定到页面实例：返回时沿用，事件保存浅拷贝快照', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const b = page('pages/b');
        const extra = {name: 'feed'};

        lifecycle.onPageShow(a, extra);
        extra.name = 'mutated';
        lifecycle.onPageHide(a);
        lifecycle.onPageShow(b);
        const back = lifecycle.onPageShow(a);

        expect(back.page.extra).toEqual({name: 'feed'});
        expect(back.from.extra).toBeUndefined();
        lifecycle.getHistory()[0].page.extra.name = 'changed-by-reader';
        expect(lifecycle.getHistory()[0].page.extra.name).toBe('feed');
    });

    test('onPageShow / onPageHide 传入新 extra 时更新绑定值', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageShow(a, {name: 'first'});
        lifecycle.onPageHide(a, {name: 'hidden'});
        const back = lifecycle.onPageShow(a);

        expect(back.reason).toBe('return');
        expect(back.page.extra).toEqual({name: 'hidden'});
        const again = lifecycle.onPageShow(a, {name: 'updated'});
        expect(again.page.extra).toEqual({name: 'updated'});
    });

    test('事件中不包含页面对象', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        a.marker = {};
        const event = lifecycle.onPageShow(a);
        expect(Object.values(event).includes(a)).toBe(false);
        expect(Object.values(event.page).includes(a)).toBe(false);
        expect(event.page).toEqual({pid: event.page.pid, route: 'pages/a'});
        expect(Object.keys(a).sort()).toEqual(['getPageId', 'marker', 'route']);
    });

    test('reset 清空历史，reLaunch 目标为 enter 且无来源', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageShow(a);
        lifecycle.reset();
        const event = lifecycle.onPageShow(page('pages/home'));

        expect(event.reason).toBe('enter');
        expect(event.from).toBeUndefined();
        expect(reasons(lifecycle)).toEqual(['pages/home:enter']);
        const snapshot = lifecycle.snapshot();
        expect(snapshot.sessionId).toBe(2);
        expect(snapshot.current).toEqual(event);
        expect(snapshot.history).toEqual([event]);
        snapshot.current.page.route = 'tampered';
        expect(lifecycle.getCurrent().page.route).toBe('pages/home');
    });

    test('reset 之前的页面实例在新会话中再次显示时标记为 unknown', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.reset();
        const event = lifecycle.onPageShow(a);

        expect(event.reason).toBe('unknown');
        expect(event.from).toBeUndefined();
        expect(lifecycle.getHistory()).toEqual([]);
    });

    test('未调用 reset 时 reLaunch 后历史照常保留', () => {
        const lifecycle = createLifecycle();
        lifecycle.onPageShow(page('pages/a'));
        lifecycle.onPageShow(page('pages/home'));

        expect(reasons(lifecycle)).toEqual(['pages/a:enter', 'pages/home:enter']);
        expect(lifecycle.snapshot().sessionId).toBe(1);
    });

    test('历史超过上限时移除最早事件，上限含当前事件', () => {
        const lifecycle = createLifecycle({maxHistory: 2});
        const [a, b, c] = [page('pages/a'), page('pages/b'), page('pages/c')];
        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onPageShow(b);
        lifecycle.onPageHide(b);
        lifecycle.onPageShow(c);

        expect(reasons(lifecycle)).toEqual(['pages/b:enter', 'pages/c:enter']);
        expect(lifecycle.getCurrent().page.route).toBe('pages/c');
    });

    test('N=0 不保留历史，且显示原因判断不受历史上限影响', () => {
        const lifecycle = createLifecycle({maxHistory: 0});
        const a = page('pages/a');
        const b = page('pages/b');
        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onPageShow(b);
        const back = lifecycle.onPageShow(a);

        expect(back.reason).toBe('return');
        expect(lifecycle.getCurrent().reason).toBe('return');
        expect(lifecycle.getHistory()).toEqual([]);
    });

    test('maxHistory 必须是非负整数', () => {
        expect(() => createLifecycle({maxHistory: -1})).toThrow(RangeError);
        expect(() => createLifecycle({maxHistory: 1.5})).toThrow(RangeError);
    });

    test('页面实例无效时忽略接线并警告', () => {
        const warnings = [];
        const lifecycle = createLifecycle({warn: (message) => warnings.push(message)});
        expect(lifecycle.onPageShow(undefined)).toBeUndefined();
        lifecycle.onPageHide(null);
        expect(warnings).toHaveLength(2);
        expect(lifecycle.getCurrent()).toBeUndefined();
    });

    test('未见过的页面实例触发 onHide 时忽略', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageHide(a);
        expect(lifecycle.getCurrent()).toBeUndefined();
        expect(lifecycle.getPageState(a)).toBeUndefined();
    });

    test('createLifecycle 返回 Lifecycle 实例', () => {
        expect(createLifecycle()).toBeInstanceOf(Lifecycle);
    });
});

describe('页面生命周期状态', () => {
    test('未接线的页面实例状态为 undefined', () => {
        const lifecycle = createLifecycle();
        expect(lifecycle.getPageState(page('pages/a'))).toBeUndefined();
        expect(lifecycle.getPageState(undefined)).toBeUndefined();
    });

    test('状态随 onLoad / onShow / onHide / onUnload 变化', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');

        lifecycle.onPageLoad(a);
        expect(lifecycle.getPageState(a)).toBe('loaded');
        lifecycle.onPageShow(a);
        expect(lifecycle.getPageState(a)).toBe('shown');
        lifecycle.onPageHide(a);
        expect(lifecycle.getPageState(a)).toBe('hidden');
        lifecycle.onPageShow(a);
        expect(lifecycle.getPageState(a)).toBe('shown');
        lifecycle.onPageUnload(a);
        expect(lifecycle.getPageState(a)).toBe('unloaded');
    });

    test('navigateBack / redirectTo 关闭的页面只触发 onUnload，状态为 unloaded', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const b = page('pages/b');
        lifecycle.onPageLoad(a);
        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onPageLoad(b);
        lifecycle.onPageShow(b);
        lifecycle.onPageUnload(b);
        const back = lifecycle.onPageShow(a);

        expect(lifecycle.getPageState(b)).toBe('unloaded');
        expect(lifecycle.getPageState(a)).toBe('shown');
        expect(back.reason).toBe('return');
        expect(back.from.route).toBe('pages/b');
    });

    test('onLoad 后首次 onShow 为 enter，onLoad 绑定的 extra 进入事件', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        const b = page('pages/b');
        lifecycle.onPageLoad(a, {name: 'a'});
        const first = lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onPageLoad(b);
        const event = lifecycle.onPageShow(b);

        expect(first.reason).toBe('enter');
        expect(first.page.extra).toEqual({name: 'a'});
        expect(event.reason).toBe('enter');
        expect(event.from.pid).toBe(first.page.pid);
    });

    test('reset 之前 onLoad、reset 之后首次显示的页面为 enter', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageLoad(a);
        lifecycle.reset();
        expect(lifecycle.onPageShow(a).reason).toBe('enter');
    });

    test('已卸载的页面实例再次显示时标记为 unknown，状态保持 unloaded', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageLoad(a);
        lifecycle.onPageShow(a);
        lifecycle.onPageUnload(a);
        const event = lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);

        expect(event.reason).toBe('unknown');
        expect(event.from).toBeUndefined();
        expect(lifecycle.getPageState(a)).toBe('unloaded');
    });

    test('重复 onLoad 不重新生成 pid、不改变状态，只更新 extra', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageLoad(a);
        const first = lifecycle.onPageShow(a);
        lifecycle.onPageLoad(a, {name: 'again'});

        expect(lifecycle.getPageState(a)).toBe('shown');
        lifecycle.onPageHide(a);
        lifecycle.onPageShow(page('pages/b'));
        const back = lifecycle.onPageShow(a);
        expect(back.page.pid).toBe(first.page.pid);
        expect(back.page.extra).toEqual({name: 'again'});
    });

    test('未接 onLoad 时首次 onShow 仍为 enter，之后可查询状态', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        expect(lifecycle.onPageShow(a).reason).toBe('enter');
        expect(lifecycle.getPageState(a)).toBe('shown');
    });

    test('未见过的页面实例触发 onUnload 时忽略', () => {
        const lifecycle = createLifecycle();
        const a = page('pages/a');
        lifecycle.onPageUnload(a);
        expect(lifecycle.getPageState(a)).toBeUndefined();
    });

    test('onLoad / onUnload 接线的页面实例无效时忽略并警告', () => {
        const warnings = [];
        const lifecycle = createLifecycle({warn: (message) => warnings.push(message)});
        lifecycle.onPageLoad(null);
        lifecycle.onPageUnload('x');
        expect(warnings).toHaveLength(2);
    });
});

describe('页面 ID', () => {
    test('默认读取页面实例的 getPageId()，作为事件中的 pid', () => {
        const lifecycle = createLifecycle();
        const a = {route: 'pages/a', getPageId: () => 'wx-1'};
        expect(lifecycle.onPageShow(a).page.pid).toBe('wx-1');
    });

    test('没有 getPageId() 时默认读取 $id', () => {
        const lifecycle = createLifecycle();
        const a = {route: 'pages/a', $id: 7};
        expect(lifecycle.onPageShow(a).page.pid).toBe(7);
    });

    test('defaultGetPageId 优先 getPageId()，其次 $id，都没有时返回 undefined', () => {
        expect(defaultGetPageId({getPageId: () => 'wx-1', $id: 7})).toBe('wx-1');
        expect(defaultGetPageId({$id: 7})).toBe(7);
        expect(defaultGetPageId({})).toBeUndefined();
    });

    test('支持自定义 getPageId', () => {
        const lifecycle = createLifecycle({getPageId: (instance) => instance.customId});
        const a = {route: 'pages/a', customId: 'custom-a'};
        lifecycle.onPageLoad(a);
        expect(lifecycle.onPageShow(a).page.pid).toBe('custom-a');
        expect(lifecycle.getPageState(a)).toBe('shown');
    });

    test('页面实例以 pid 识别：pid 相同的不同对象视为同一实例', () => {
        const lifecycle = createLifecycle();
        lifecycle.onPageShow({route: 'pages/a', $id: 1});
        lifecycle.onPageHide({route: 'pages/a', $id: 1});
        lifecycle.onPageShow({route: 'pages/b', $id: 2});
        const back = lifecycle.onPageShow({route: 'pages/a', $id: 1});

        expect(back.reason).toBe('return');
        expect(back.page.pid).toBe(1);
    });

    test('读取不到页面 ID 时忽略接线并警告', () => {
        const warnings = [];
        const lifecycle = createLifecycle({warn: (message) => warnings.push(message)});
        const a = {route: 'pages/a'};
        lifecycle.onPageLoad(a);
        expect(lifecycle.onPageShow(a)).toBeUndefined();
        lifecycle.onPageHide(a);
        lifecycle.onPageUnload(a);

        expect(warnings).toHaveLength(4);
        expect(lifecycle.getCurrent()).toBeUndefined();
        expect(lifecycle.getPageState(a)).toBeUndefined();
    });

    test('页面 ID 为空字符串、NaN、Infinity 时视为无效，忽略接线并警告', () => {
        [
            '',
            NaN,
            Infinity,
            -Infinity
        ].forEach((id) => {
            const warnings = [];
            const lifecycle = createLifecycle({
                getPageId: (instance) => instance.customId,
                warn: (message) => warnings.push(message)
            });
            const a = {route: 'pages/a', customId: id};

            expect(lifecycle.onPageShow(a)).toBeUndefined();
            expect(warnings).toHaveLength(1);
            expect(lifecycle.getPageState(a)).toBeUndefined();
        });
    });

    test('defaultGetPageId 跳过无效的 getPageId() 结果，回退到 $id', () => {
        expect(defaultGetPageId({getPageId: () => '', $id: 7})).toBe(7);
        expect(defaultGetPageId({getPageId: () => NaN, $id: 7})).toBe(7);
        expect(defaultGetPageId({getPageId: () => '', $id: ''})).toBeUndefined();
    });

    test('内部以 string 作为键：1 与 \'1\' 视为同一页面实例，事件中的 pid 为首次接线时的原始值', () => {
        const lifecycle = createLifecycle({getPageId: (instance) => instance.customId});
        const a = {route: 'pages/a', customId: 1};
        const b = {route: 'pages/b', customId: 2};
        const aAsString = {route: 'pages/a', customId: '1'};

        expect(lifecycle.onPageShow(a).page.pid).toBe(1);
        lifecycle.onPageHide(a);
        lifecycle.onPageShow(b);
        const back = lifecycle.onPageShow(aAsString);

        expect(back.reason).toBe('return');
        expect(back.page.pid).toBe(1);
        expect(lifecycle.getPageState(a)).toBe('shown');

        lifecycle.onPageUnload(aAsString);
        expect(lifecycle.getPageState(a)).toBe('unloaded');
    });

    test('只保留最近 50 个已卸载页面的状态', () => {
        const lifecycle = createLifecycle();
        const pages = Array.from({length: 51}, (_, i) => page(`pages/p${i}`));
        pages.forEach((p) => {
            lifecycle.onPageLoad(p);
            lifecycle.onPageUnload(p);
        });

        expect(lifecycle.getPageState(pages[0])).toBeUndefined();
        expect(lifecycle.getPageState(pages[1])).toBe('unloaded');
        expect(lifecycle.getPageState(pages[50])).toBe('unloaded');
    });

    test('存活页面记录超过 100 条时淘汰最早的记录并警告', () => {
        const warnings = [];
        const lifecycle = createLifecycle({warn: (message) => warnings.push(message)});
        const pages = Array.from({length: 101}, (_, i) => page(`pages/p${i}`));
        pages.forEach((p) => lifecycle.onPageLoad(p));

        expect(warnings).toHaveLength(1);
        expect(lifecycle.getPageState(pages[0])).toBeUndefined();
        expect(lifecycle.getPageState(pages[1])).toBe('loaded');
    });
});

describe('@mini-dev/hook decoration', () => {
    test('Page decoration 接入 onLoad / onUnload，并通过 getExtra 提取 extra', () => {
        const lifecycle = createLifecycle();
        const decoration = createPageLifecycleHook(lifecycle, {
            getExtra: (instance) => (instance.bizName !== undefined ? {name: instance.bizName} : undefined)
        });
        const a = page('pages/a', {bizName: 'home'});

        decoration.onLoad({}).before.call(a);
        expect(lifecycle.getPageState(a)).toBe('loaded');
        a.bizName = undefined;
        decoration.onShow({}).before.call(a);
        expect(lifecycle.getCurrent().page.extra).toEqual({name: 'home'});
        decoration.onUnload({}).before.call(a);
        expect(lifecycle.getPageState(a)).toBe('unloaded');
    });
    test('Page decoration 接入 onShow / onHide，并通过 getExtra 提取 extra', () => {
        const lifecycle = createLifecycle();
        const decoration = createPageLifecycleHook(lifecycle, {
            getExtra: (instance) => (instance.bizName !== undefined ? {name: instance.bizName} : undefined)
        });
        const a = page('pages/a', {bizName: 'home'});
        const b = page('pages/b', {bizName: 'detail'});

        decoration.onShow({}).before.call(a);
        decoration.onHide({}).before.call(a);
        decoration.onShow({}).before.call(b);
        a.bizName = 'hidden';
        decoration.onHide({}).before.call(a);
        a.bizName = undefined;
        decoration.onShow({}).before.call(a);

        const current = lifecycle.getCurrent();
        expect(current.reason).toBe('return');
        expect(current.page.extra).toEqual({name: 'hidden'});
        expect(current.from.extra).toEqual({name: 'detail'});
    });

    test('App decoration 接入 onShow / onHide', () => {
        const lifecycle = createLifecycle();
        const pageDecoration = createPageLifecycleHook(lifecycle);
        const appDecoration = createAppLifecycleHook(lifecycle);
        const a = page('pages/a');

        pageDecoration.onShow({}).before.call(a);
        pageDecoration.onHide({}).before.call(a);
        appDecoration.onHide({}).before.call({});
        appDecoration.onShow({}).before.call({});
        pageDecoration.onShow({}).before.call(a);
        expect(lifecycle.getCurrent().reason).toBe('resume');

        pageDecoration.onHide({}).before.call(a);
        appDecoration.onShow({}).before.call({});
        pageDecoration.onShow({}).before.call(a);
        expect(lifecycle.getCurrent().reason).toBe('return');
    });
});
