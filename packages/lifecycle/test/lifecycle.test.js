const { createLifecycle, createPageConnector, createPageLifecycleHook } = require('../dist/cjs');

function page(pid, route, name) {
    return {pid, route, ...(name ? {name} : {})};
}

describe('Lifecycle', () => {
    test('records enter and return with page snapshots', () => {
        const lifecycle = createLifecycle();
        lifecycle.core.show(page('a1', 'pages/a/index', 'feed'), 'enter');
        lifecycle.core.show(page('b1', 'pages/b/index'), 'enter');
        lifecycle.core.hide(page('b1', 'pages/b/index'));
        lifecycle.core.show(page('a1', 'pages/a/index', 'feed'), 'return');

        const {current, history} = lifecycle.snapshot();
        expect(current.reason).toBe('return');
        expect(current.from.pid).toBe('b1');
        expect(history.map((event) => event.page.pid)).toEqual(['a1', 'b1', 'a1']);
        expect(history[2].page.name).toBe('feed');
    });

    test('keeps history bounded and excludes resume', () => {
        const lifecycle = createLifecycle({maxHistory: 2});
        lifecycle.core.show(page('a', 'a'), 'enter');
        lifecycle.core.show(page('b', 'b'), 'enter');
        lifecycle.core.show(page('a', 'a'), 'return');
        lifecycle.core.show(page('a', 'a'), 'resume');

        expect(lifecycle.getHistory().map((event) => event.page.pid)).toEqual(['b', 'a']);
        expect(lifecycle.getCurrent().reason).toBe('resume');
    });

    test('new session clears history and known page ids', () => {
        const lifecycle = createLifecycle();
        lifecycle.core.show(page(1, 'pages/a'), 'enter');
        lifecycle.startSession();
        const event = lifecycle.core.show(page(2, 'pages/b'));
        expect(event.reason).toBe('enter');
        expect(event.from).toBeUndefined();
        expect(lifecycle.getHistory()).toHaveLength(1);
    });

    test('N=0 keeps current event but no history', () => {
        const lifecycle = createLifecycle({maxHistory: 0});
        lifecycle.core.show(page(1, 'pages/a'), 'enter');
        expect(lifecycle.getCurrent()).toBeDefined();
        expect(lifecycle.getHistory()).toEqual([]);
    });

    test('requires pid and either route or name; warns and ignores invalid data', () => {
        const warnings = [];
        const lifecycle = createLifecycle({warn: (message) => warnings.push(message)});
        const connector = createPageConnector(lifecycle.core);
        expect(connector.onPageShow({}, {route: 'pages/a'})).toBeUndefined();
        expect(connector.onPageShow({}, {pid: 'a'})).toBeUndefined();
        expect(connector.onPageShow({}, {pid: Number.NaN, route: 'pages/a'})).toBeUndefined();
        expect(connector.onPageShow({}, {pid: 'b', route: 'pages/b', name: 42})).toBeUndefined();
        expect(warnings).toHaveLength(4);
        expect(lifecycle.getCurrent()).toBeUndefined();
    });

    test('resolves info from page object and does not retain it', () => {
        const lifecycle = createLifecycle();
        const connector = createPageConnector(lifecycle.core, {
            resolvePageInfo: (instance) => ({pid: instance.pid, route: instance.route})
        });
        const instance = {pid: 'a', route: 'pages/a'};
        connector.onPageShow(instance, undefined, 'enter');
        instance.route = 'changed';
        expect(lifecycle.getCurrent().page.route).toBe('pages/a');
    });

    test('history entries are snapshots and navigation hints carry source', () => {
        const lifecycle = createLifecycle();
        const source = page('a', 'pages/a', 'old-name');
        lifecycle.core.show(source, 'enter');
        source.name = 'mutated';
        lifecycle.navigate('navigateTo', page('a', 'pages/a', 'old-name'), page('b', 'pages/b'));
        const event = lifecycle.core.show(page('b', 'pages/b'), 'enter');
        expect(event.from.name).toBe('old-name');
        expect(lifecycle.getHistory()[0].page.name).toBe('old-name');
    });

    test('app restore is independent from page navigation return', () => {
        const lifecycle = createLifecycle();
        lifecycle.core.show(page('a', 'a'), 'enter');
        lifecycle.core.appHide();
        lifecycle.core.appShow();
        expect(lifecycle.core.show(page('a', 'a')).reason).toBe('resume');
        lifecycle.core.show(page('b', 'b'), 'enter');
        lifecycle.core.hide(page('b', 'b'));
        lifecycle.navigate('navigateBack', page('b', 'b'), page('a', 'a'));
        expect(lifecycle.core.show(page('a', 'a')).reason).toBe('return');
    });

    test('infers first visit and return from explicit page hide/show wiring without navigation interception', () => {
        const lifecycle = createLifecycle({resolvePageInfo: (instance) => instance.info});
        const a = {info: page('a', 'pages/a')};
        const b = {info: page('b', 'pages/b')};

        lifecycle.onPageShow(a);
        lifecycle.onPageHide(a);
        lifecycle.onPageShow(b);
        expect(lifecycle.getCurrent().reason).toBe('enter');
        expect(lifecycle.getCurrent().from.pid).toBe('a');
        lifecycle.onPageHide(b);
        lifecycle.onPageShow(a);
        expect(lifecycle.getCurrent().reason).toBe('return');
        expect(lifecycle.getCurrent().from.pid).toBe('b');
    });

    test('records redirect and tab navigation while keeping history separate from stack reachability', () => {
        const lifecycle = createLifecycle({maxHistory: 10});
        const a = page('a', 'pages/a', 'home');
        const b = page('b', 'pages/b', 'redirect-target');
        const tab = page('tab', 'pages/tab', 'tab-home');

        lifecycle.core.show(a, 'enter');
        lifecycle.core.hide(a);
        lifecycle.navigate('redirectTo', a, b);
        lifecycle.core.show(b);
        expect(lifecycle.getCurrent().reason).toBe('enter');
        expect(lifecycle.getCurrent().from.pid).toBe('a');
        expect(lifecycle.getHistory().map((event) => event.page.pid)).toEqual(['a', 'b']);

        lifecycle.core.hide(b);
        lifecycle.navigate('switchTab', b, tab);
        expect(lifecycle.core.show(tab).reason).toBe('enter');
        lifecycle.core.hide(tab);
        lifecycle.navigate('switchTab', tab, a);
        expect(lifecycle.core.show(a).reason).toBe('return');
        expect(lifecycle.getCurrent().from.pid).toBe('tab');
    });

    test('does not guess when navigation hint does not match the displayed page', () => {
        const lifecycle = createLifecycle();
        lifecycle.core.show(page('a', 'pages/a'), 'enter');
        lifecycle.core.hide(page('a', 'pages/a'));
        lifecycle.navigate('navigateTo', page('a', 'pages/a'), page('expected', 'pages/expected'));
        lifecycle.core.show(page('actual', 'pages/actual'));

        expect(lifecycle.getCurrent().reason).toBe('unknown');
        expect(lifecycle.getCurrent().from).toBeUndefined();
        expect(lifecycle.getHistory().map((event) => event.page.pid)).toEqual(['a']);
    });

    test('creates @mini-dev/hook-compatible lifecycle decoration', () => {
        const lifecycle = createLifecycle();
        const decoration = createPageLifecycleHook(lifecycle, {
            getPageInfo: (instance) => ({pid: instance.pid, route: instance.route})
        });
        const host = {pid: 'a', route: 'pages/a'};
        decoration.onShow(host).before.call(host);
        expect(lifecycle.getCurrent().page.pid).toBe('a');
    });
});
