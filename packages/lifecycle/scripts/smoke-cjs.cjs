const {createLifecycle} = require('../dist/cjs/index.js');

const lifecycle = createLifecycle();
const page = {getPageId: () => 'p1', route: 'pages/a'};

lifecycle.onPageLoad(page, {name: 'a'});
let event = lifecycle.onPageShow(page);
if (!event || event.reason !== 'enter' || event.page.pid !== 'p1') {
    console.error('CJS smoke failed');
    process.exit(1);
}

lifecycle.onPageHide(page);
event = lifecycle.onPageShow(page);
if (!event || event.reason !== 'return' || lifecycle.getPageState(page) !== 'shown') {
    console.error('CJS smoke failed');
    process.exit(1);
}

console.log('CJS smoke ok');
