// Browser DOM regression for Source/Tests/Slots.html; uses no SpiderBasic internals.
(function () {
  window.webuiSlotDOMTest = function () {
    const checks = [];
    function check(condition, name) {
      checks.push({ name, pass: Boolean(condition) });
    }
    const page = [...document.querySelectorAll('ons-page')]
      .find(element => element.textContent.includes('Native Slot-Tests'));
    if (!page) return { passed: 0, total: 1, failures: ['test page missing'] };
    const wrappers = [...page.querySelectorAll('section:has(>[data-webui-element])')];
    function byText(text) {
      return wrappers.find(wrapper => wrapper.textContent.trim() === text);
    }
    function rowSlot(wrapper, index, name) {
      const slot = wrapper && wrapper.parentElement;
      const row = slot && slot.parentElement;
      const anchor = wrapper && wrapper.previousElementSibling;
      check(Boolean(row && [...row.children].indexOf(slot) === index &&
        anchor && anchor.hasAttribute('data-webui-anchor') &&
        getComputedStyle(anchor).display === 'none'), name);
    }
    rowSlot(byText('WebUI links'), 0, 'row left');
    rowSlot(byText('WebUI Mitte'), 1, 'row center');
    rowSlot(byText('WebUI rechts'), 2, 'row right');
    rowSlot(page.querySelector('input[placeholder="Eingabe"]')?.closest('section'), 0, 'input left');
    rowSlot(page.querySelector('ons-switch')?.closest('section'), 1, 'switch center');
    rowSlot(byText('Prüfen'), 2, 'checkbox right');
    rowSlot(byText('Erste'), 0, 'option left');
    rowSlot(byText('Zweite'), 2, 'option right');
    rowSlot(byText('Verschachtelt links'), 0, 'nested left');
    rowSlot(byText('Mitte'), 1, 'nested center');
    rowSlot(byText('Rechts'), 2, 'nested right');
    for (const [text, slot] of [['Liste links', 'left'], ['Liste Mitte', 'center'], ['Liste rechts', 'right']]) {
      const wrapper = byText(text);
      check(wrapper?.parentElement.classList.contains(slot) &&
        wrapper.previousElementSibling?.hasAttribute('data-webui-anchor'), 'list ' + slot);
    }
    const left = byText('WebUI links')?.parentElement;
    const order = left && [...left.children]
      .filter(element => !element.hasAttribute('data-webui-anchor'))
      .map(element => element.textContent.trim());
    check(order?.join('|') === 'Native vor WebUI|WebUI links|Native nach WebUI', 'native and WebUI order');
    check(!page.textContent.includes('Temporär'), 'no orphaned cycle wrappers');
    check(wrappers.length === page.querySelectorAll('[data-webui-anchor]').length, 'one anchor per wrapper');
    const buttons = wrappers.filter(wrapper => wrapper.querySelector(':scope>[data-webui-kind="1"]'));
    check(buttons.every(wrapper => {
      const host = wrapper.querySelector('ons-button,ons-back-button');
      const keys = host?.querySelectorAll(':scope>[data-webui-key-button]');
      return keys?.length === 1 && keys[0].tagName === 'BUTTON' &&
        keys[0].getAttribute('aria-label') === host.textContent.trim() &&
        keys[0].disabled === host.hasAttribute('disabled') && host.tabIndex === -1;
    }), 'native keyboard targets match their hosts');
    const failures = checks.filter(item => !item.pass).map(item => item.name);
    return { passed: checks.length - failures.length, total: checks.length, failures };
  };
})();
