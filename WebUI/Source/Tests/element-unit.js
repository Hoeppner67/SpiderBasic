// Isolated checks of compiled WebUI logic; native MobileUI is replaced by test doubles.
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const acorn = require('acorn');
const source = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', '..', 'spiderbasic.js'), 'utf8');
const program = acorn.parse(source, { ecmaVersion: 'latest' });
function indexFunctions(tree) {
  return new Map(tree.body
    .filter(node => node.type === 'FunctionDeclaration' && node.id)
    .map(node => [node.id.name, node]));
}
const functions = indexFunctions(program);
globalThis.document ||= { querySelectorAll: () => [] };

for (const line of source.split(/\r?\n/)) {
  if (/^var _S\d+="(?:\\.|[^"\\])*";$/.test(line)) vm.runInThisContext(line);
}

function extract(name, text = source, declarations = functions) {
  const node = declarations.get(name);
  if (!node) throw Error('Missing compiled function: ' + name);
  vm.runInThisContext(text.slice(node.start, node.end));
}

[
  'spider_Str', 'spider_FindString', 'spider_FindMapElement', 'spider_AddMapElement',
  'spider_GetMapElement', 'spider_DeleteMapElement', 'spider_ResetMap',
  'spider_NextMapElement', 'spider_MapKey', 'spider_RGB', 'spider_Red',
  'spider_Green', 'spider_Blue', 'spider_Int', 'spider_Pow',
  'spider_Abs', 'spider_BankerRound'
].forEach(name => extract(name));
for (const name of functions.keys()) {
  if (name.startsWith('webui$f_')) extract(name);
}

function map() {
  return { map: {}, type: function () { this._i = 0; }, current: null, currentKey: null };
}
for (const declaration of program.body.filter(node => node.type === 'VariableDeclaration')) {
  for (const variable of declaration.declarations) {
    if (variable.id.type === 'Identifier' && variable.id.name.startsWith('webui$m_')) {
      globalThis[variable.id.name] = map();
    }
  }
}
globalThis.webui$g_lastmenusource = -1;
globalThis.webui$g_activetheme = 0;
globalThis.webui$g_effectivethememode = 0;
globalThis.webui$g_pageisopen = 1;
globalThis.webui$g_currentpage = 0;
globalThis.webui$g_navigation = { _ID: 0 };
globalThis.webui$g_elementserial = 0;
globalThis.webui$t_OpenContainers = {};
globalThis.s_integer = 0;
globalThis.s_string = 0;

const themeColor = Object.freeze({
  primary: 6, accent: 7, surface: 8, back: 9, text: 10, border: 12, inputText: 136
});

const mobile = new Set();
let next = 100000;
let updates = 0;
let lastFlags;
let failAutomatic = false;
let failExplicitZero = false;
const attributes = {};
globalThis.spider_IsMobile = id => mobile.has(id) ? 1 : 0;
globalThis.spider_ListSize = () => 0;
globalThis.spider_NewList = () => ({ current: 0, first: 0, last: 0, nbElements: 0 });
globalThis.spider_ResetList = list => { list.current = 0; };
globalThis.spider_NextElement = () => 0;
globalThis.spider_PreviousElement = () => 0;
globalThis.spider_LastElement = list => { list.current = list.last; return list.current ? 1 : 0; };
globalThis.spider_ContainerMobile = id => { if (id === -1) id = next++; mobile.add(id); return id; };
globalThis.spider_HtmlMobile = () => {};
globalThis.spider_CloseMobileContainer = () => {};
globalThis.spider_FreeMobile = id => mobile.delete(id);
globalThis.spider_SetMobileAttribute = (id, name, value) => { attributes[id + ':' + name] = value; };
globalThis.webui$f_updateelementpage = () => updates++;
globalThis.webui$f_registerlayout = () => {};
globalThis.webui$f_updatelayoutpage = () => {};
globalThis.webui$f_findlayout = () => 0;
globalThis.webui$f_finddialog = () => 0;
globalThis.webui$f_applycardcolors = () => {};
globalThis.webui$f_applypagelogo = () => {};
globalThis.webui$f_applypagemenuicon = () => {};
globalThis.webui$f_applynotificationcolors = () => {};
globalThis.webui$f_applytooltiptheme = () => {};
globalThis.webui$f_applypagemenuposition = () => {};
function createNative(id, ...args) {
  const automatic = id === -1;
  if (automatic) id = next++;
  if (id === 9999 || (id === 0 && failExplicitZero) || (automatic && failAutomatic)) return 0;
  lastFlags = args.at(-1);
  mobile.add(id);
  return id;
}
for (const name of ['Button', 'Text', 'Input', 'Switch', 'CheckBox', 'Option']) {
  globalThis['spider_' + name + 'Mobile'] = createNative;
}
let checks = 0;
function check(condition, message) {
  checks++;
  if (!condition) throw Error(message);
}
const extractionFixture = 'function extractionFixture(){const s="}"; /* } */ return s + /[{}]/.test("{");}';
extract('extractionFixture', extractionFixture, indexFunctions(acorn.parse(extractionFixture, { ecmaVersion: 'latest' })));
check(globalThis.extractionFixture() === '}true', 'function extraction handles braces in strings, comments and regex');
function create(id, kind, flags = 0, group = '') {
  return webui$f_createelement(id, kind, 'hello', 'placeholder', group, flags);
}

webui$f_initializethemes();
for (const [type, expected] of [
  [themeColor.primary, 0x333333], [themeColor.accent, 0x555555],
  [themeColor.back, 0xf5f5f5], [themeColor.surface, 0xe8e8e8],
  [themeColor.text, 0x222222], [themeColor.border, 0xb8b8b8]
]) {
  check(webui$f_resolvethemecolor(0, type) === expected, 'default theme color role ' + type);
}
check(webui$f_createtheme(2, 0x333333, -1, -1, -1, -1, -1) === 1 &&
  webui$f_resolvethemecolor(2, themeColor.primary) === 0x333333, 'created theme default primary');
check(webui$f_createtheme(3, 0, -1, -1, -1, -1, -1) === 1 &&
  webui$f_resolvethemecolor(3, themeColor.primary) === 0 &&
  webui$f_resolvethemecolor(3, themeColor.accent) === 0x555555,
  'explicit black primary remains distinct from default');
check(create(0x7fffffff, 1) === 0x7fffffff, 'explicit ID must not collide with internal IDs');
check(webui$m_Elements.map['2147483647']._Anchor !== 0x7fffffff, 'anchor must not use requested ID');
check(webui$f_freeelement(0x7fffffff) === 1, 'free high explicit ID');
mobile.add(998);
check(webui$f_freeelement(998) === 0 && mobile.has(998), 'unregistered native element is not freed');
mobile.delete(998);
const beforeFailedCreation = mobile.size;
check(create(9999, 1) === 0 && !webui$m_Elements.map['9999'] && mobile.size === beforeFailedCreation,
  'failed native creation removes internal objects');
create(0, 1, 1048576 | 4);
check(mobile.has(0) && lastFlags === 4, 'ID 0 or native flags');
const zeroBeforeAutoFailure = JSON.stringify(webui$m_Elements.map['0']);
const mobileBeforeAutoFailure = mobile.size;
failAutomatic = true;
check(create(-1, 1) === 0 && JSON.stringify(webui$m_Elements.map['0']) === zeroBeforeAutoFailure &&
  mobile.has(0) && mobile.size === mobileBeforeAutoFailure, '#PB_Any failure must not reuse an existing ID 0');
failAutomatic = false;
let snapshot = JSON.stringify(webui$m_Elements.map['0']);
let before = updates;
check(create(0, 1) === 0 && snapshot === JSON.stringify(webui$m_Elements.map['0']) && updates === before, 'duplicate');
for (const [id, kind, flags, group] of [
  [901, 1, 1048576 | 8388608, ''], [902, 3, 16 | 32, ''],
  [903, 5, 8, ''], [904, 6, 0, 'bad"group'], [905, 1, 16384, '']
]) {
  before = updates;
  check(create(id, kind, flags, group) === 0 && !mobile.has(id) && updates === before, 'invalid creation ' + id);
}
for (let kind = 2; kind <= 6; kind++) {
  const id = 100 + kind;
  check(create(id, kind, 0, 'group') === id && mobile.has(id), 'create kind ' + kind);
}
webui$f_setcolor(103, themeColor.border, 0x123456);
check(webui$m_Elements.map['103']._Border === 0x123456, 'individual input border');
snapshot = JSON.stringify(webui$m_Elements.map['103']);
before = updates;
webui$f_setcolor(103, 100, 123);
check(snapshot === JSON.stringify(webui$m_Elements.map['103']) && before === updates, 'invalid color type');
check(webui$f_resetcolor(103, 100) === 0 && snapshot === JSON.stringify(webui$m_Elements.map['103']), 'invalid reset');
check(webui$f_elementstyle(103).includes('--webui-element-border:rgb(86,52,18);'), 'explicit RGB preserved');
check(webui$f_resetcolor(103, themeColor.border) === 1 && webui$m_Elements.map['103']._Border === -1, 'single reset');
webui$f_setcolor(103, themeColor.back, 0);
check(webui$m_Elements.map['103']._Back === 0, 'black accepted');
check(webui$f_resetcolor(103, -1) === 1 && webui$m_Elements.map['103']._Back === -1, 'reset all');
for (let iteration = 0; iteration < 50; iteration++) {
  for (const id of [0, 102, 103, 104, 105, 106]) {
    check(webui$f_elementstyle(id).includes('--webui-element-'), 'style kind ' + id);
  }
}
check(webui$f_freeelement(0) === 1 && !mobile.has(0) && !webui$m_Elements.map['0'], 'free ID 0');
create(0, 2);
check(mobile.has(0) && webui$m_Elements.map['0']._Kind === 2 && webui$m_Elements.map['0']._Text === -1, 'reuse ID 0');
check(webui$f_freeelement(0) === 1, 'free reused ID 0 before failed card test');
failExplicitZero = true;
check(webui$f_card(0, 'failed', '', -1) === 0 && !mobile.has(0) && !webui$m_Cards.map['0'],
  'failed card creation with ID 0 must not register');
failExplicitZero = false;
create(0, 2);
globalThis.webui$m_MenuItems = map();
globalThis.spider_ListSize = () => 1;
globalThis.spider_LastElement = list => { list.current = { _Kind$: 'menu' }; return 1; };
globalThis.webui$f_menubuttonstyle = () => '';
webui$t_OpenContainers.current = { _Kind$: 'menu' };
webui$f_freeelement(0);
failExplicitZero = true;
check(webui$f_addmenuitem(0, 1, 'failed', -1) === 0 && !mobile.has(0) && !webui$m_MenuItems.map['0'],
  'failed menu item creation with ID 0 must not register');
failExplicitZero = false;
check(webui$f_addmenuitem(0, 1, 'ID 0', -1) === 0 && mobile.has(0) && webui$m_MenuItems.map['0']._Page === 1,
  'menu item ID 0 succeeds when the native item exists');
spider_FreeMobile(0);
spider_DeleteMapElement(webui$m_MenuItems, '0');
globalThis.spider_ListSize = () => 0;
create(0, 2);
const mobileCount = mobile.size;
for (let iteration = 0; iteration < 50; iteration++) {
  check(create(700, iteration % 2 ? 1 : 2) === 700, 'cycle create');
  const { _Anchor: anchor, _Wrapper: wrapper } = webui$m_Elements.map['700'];
  check(mobile.has(anchor) && mobile.has(wrapper), 'cycle internal objects created');
  check(webui$f_freeelement(700) === 1, 'cycle free');
  check(!mobile.has(anchor) && !mobile.has(wrapper) && mobile.size === mobileCount, 'cycle internal objects freed');
}
check(webui$f_freeelement(700) === 0, 'double free rejected');

globalThis.webui$m_Pages = map();
webui$m_Pages.map['0'] = { _ToolbarID: 10 };
webui$m_Pages.map['1'] = { _ToolbarID: 11 };
webui$m_Elements.map['102']._Page = 1;
globalThis.spider_Val = value => Number(value);
extract('webui$f_updateelementpage');
webui$f_updateelementpage(0);
webui$f_updateelementpage(1);
const serial0 = webui$m_Elements.map['0']._Serial;
const serial1 = webui$m_Elements.map['102']._Serial;
check(attributes['10:data-webui-elements'].includes(serial0 + '='), 'page 0 style');
check(!attributes['10:data-webui-elements'].includes(serial1 + '='), 'page isolation');
check(attributes['11:data-webui-elements'].includes(serial1 + '='), 'page 1 style');

check(webui$f_createtheme(1, spider_RGB(64, 126, 1), -1, -1, -1, -1, -1) === 1, 'create theme');
webui$f_setcolor(103, themeColor.border, spider_RGB(180, 60, 60));
for (let iteration = 0; iteration < 50; iteration++) {
  check(webui$f_settheme(1) === 1, 'activate custom theme');
  check(attributes['10:data-webui-elements'].includes('--webui-element-border:rgb(180,60,60);'), 'override survives custom theme');
  check(webui$f_settheme(0) === 1, 'activate default theme');
  check(attributes['10:data-webui-elements'].includes('--webui-element-border:rgb(180,60,60);'), 'override survives default theme');
}
check(webui$f_resetcolor(103, themeColor.border) === 1 &&
  webui$m_Elements.map['103']._Border === -1, 'reset after theme switches');

create(200, 1);
create(201, 1, 2097152);
create(202, 1, 4194304);
function variables(id) {
  const result = {};
  for (const part of webui$f_elementstyle(id).split(';')) {
    const split = part.indexOf(':');
    if (split > 0) result[part.slice(0, split)] = part.slice(split + 1);
  }
  return result;
}
function channels(value) {
  const found = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(value);
  if (!found) throw Error('Expected RGB value, got ' + value);
  return found.slice(1).map(Number);
}
function luminance(rgb) {
  const c = rgb.map(value => {
    const x = value / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
}
function contrast(first, second, minimum, label) {
  const a = luminance(channels(first));
  const b = luminance(channels(second));
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  check(ratio + 1e-10 >= minimum, label + ': ' + ratio);
}
let seed = 123456789;
function nextColor() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed & 0xffffff;
}
for (let sample = 0; sample < 100; sample++) {
  webui$f_storethemecolor(1, themeColor.primary, nextColor());
  webui$f_storethemecolor(1, themeColor.back, nextColor());
  webui$f_storethemecolor(1, themeColor.surface, nextColor());
  webui$f_settheme(1);
  const background = webui$f_colorcss(webui$f_resolvethemecolor(1, themeColor.back));
  for (const id of [200, 201, 202]) {
    const v = variables(id);
    const back = v['--webui-element-back'] === 'transparent' ? background : v['--webui-element-back'];
    contrast(v['--webui-element-text'], back, 4.5, 'button text');
    contrast(v['--webui-element-hover-text'], v['--webui-element-hover'], 4.5, 'button hover text');
  }
  const text = variables(102);
  contrast(text['--webui-element-text'], background, 4.5, 'text');
  const input = variables(103);
  for (const [role, minimum] of [['text', 4.5], ['placeholder', 4.5], ['border', 3], ['focus', 3]]) {
    contrast(input['--webui-element-' + role], input['--webui-element-back'], minimum, 'input ' + role);
  }
  const toggle = variables(104);
  contrast(toggle['--webui-element-active'], background, 3, 'switch active');
  contrast(toggle['--webui-element-inactive'], background, 3, 'switch inactive');
  contrast(toggle['--webui-element-thumb'], toggle['--webui-element-active'], 3, 'switch thumb on');
  contrast(toggle['--webui-element-off-thumb'], toggle['--webui-element-inactive'], 3, 'switch thumb off');
  for (const id of [105, 106]) {
    const v = variables(id);
    contrast(v['--webui-element-text'], background, 4.5, 'choice text');
    contrast(v['--webui-element-active'], background, 3, 'choice active');
    contrast(v['--webui-element-border'], background, 3, 'choice border');
  }
}
webui$f_storethemecolor(1, themeColor.inputText, spider_RGB(123, 123, 123));
webui$f_settheme(1);
check(variables(103)['--webui-element-text'] === 'rgb(123,123,123)', 'explicit theme text must not be changed');

function marker(serial) {
  const parent = {
    removed: false,
    setAttribute(name, value) { this[name] = value; },
    querySelector() { return null; },
    remove() { this.removed = true; }
  };
  return { parentElement: parent, getAttribute: name => name === 'data-webui-kind' ? '2' : String(serial), closest() { return this.page; } };
}
function page(markers) {
  const anchors = markers.map(item => ({
    nextElementSibling: null,
    getAttribute: () => item.getAttribute(),
    closest() { return this.page; },
    after(wrapper) { this.nextElementSibling = wrapper; }
  }));
  const result = {
    style: { setProperty(name, value) { this[name] = value; } },
    setAttribute(name, value) { this[name] = value; },
    querySelectorAll(selector) {
      return selector === '[data-webui-anchor]' ? anchors : markers.filter(item => !item.parentElement.removed);
    }
  };
  for (const item of [...markers, ...anchors]) item.page = result;
  result.anchors = anchors;
  return result;
}
const first = marker(serial0);
const second = marker(serial1);
const pages = [page([first]), page([second])];
const toolbars = pages.map((item, index) => ({
  closest: () => item,
  setAttribute(name, value) { this[name] = value; },
  getAttribute(name) {
    return name === 'data-webui-theme' ? '--webui-page-back:rgb(1,2,3);' : attributes[(10 + index) + ':' + name];
  }
}));
let observer;
const timers = [];
const bridge = webui$f_themebridge().replace(/^<script>/, '').replace(/<\/script>$/, '');
vm.runInNewContext(bridge, {
  window: { addEventListener() {} },
  document: {
    documentElement: {},
    addEventListener() {},
    querySelector: () => null,
    querySelectorAll: selector => selector === 'ons-toolbar[data-webui-theme]' ? toolbars : []
  },
  MutationObserver: function (callback) { observer = callback; this.observe = () => {}; },
  setTimeout(callback) { timers.push(callback); }
});
check(first.parentElement.style.includes('--webui-element-'), 'bridge applies first style');
check(second.parentElement.style.includes('--webui-element-'), 'bridge applies second style');
check(pages[0].anchors[0].nextElementSibling === first.parentElement, 'bridge places wrapper after its native anchor');
check(pages[0].style['--webui-page-back'] === 'rgb(1,2,3)', 'bridge applies theme');
attributes['10:data-webui-elements'] = '';
observer();
observer();
check(timers.length === 1 && !first.parentElement.removed, 'bridge coalesces observer updates');
timers.shift()();
check(first.parentElement.removed && !second.parentElement.removed, 'bridge removes only the freed page element');
console.log(`PASS ${checks} isolated checks of compiled element logic; native MobileUI is stubbed, not a browser test.`);
