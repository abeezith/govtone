// Tracks the compose box you last typed in, so the side panel can read it and write the rewrite back.
// Reads only when the side panel asks. Never sends anything off the device.
(function () {
  'use strict';
  // After the extension is updated or reloaded, the old copy of this script stays in open tabs but can no longer
  // talk to the extension. Only skip loading if a *working* copy is already here.
  const alive = () => { try { return !!(chrome.runtime && chrome.runtime.id); } catch { return false; } };
  if (window.__govtone && window.__govtone.alive()) return;
  window.__govtone = { alive };
  let last = null;

  // Compose boxes we know, newest last. Used when you haven't clicked in one since the page loaded.
  const KNOWN = [
    'div[aria-label="Message Body"][contenteditable="true"]', // Gmail
    'div[aria-label="Message body"][contenteditable="true"]', // Outlook web
    'div[role="textbox"][contenteditable="true"]',
    '[contenteditable="true"]',
    'textarea'
  ];
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 50 && r.height > 20; };
  function findCompose() {
    const active = editableFrom(document.activeElement);
    if (active) return active;
    for (const sel of KNOWN) {
      const list = [...document.querySelectorAll(sel)].map(editableFrom).filter((el) => el && visible(el));
      if (list.length) return list[list.length - 1];
    }
    return null;
  }

  function editableFrom(node) {
    let el = node && node.nodeType === 1 ? node : node && node.parentElement;
    while (el) {
      if (el.tagName === 'TEXTAREA') return el;
      if (el.isContentEditable && (!el.parentElement || !el.parentElement.isContentEditable)) return el;
      el = el.parentElement;
    }
    return null;
  }

  document.addEventListener('focusin', (e) => {
    const el = editableFrom(e.target);
    if (el) last = el;
  }, true);

  function readText(el) {
    if (!el) return '';
    if (el.tagName === 'TEXTAREA') {
      const { selectionStart: s, selectionEnd: e } = el;
      return s !== e ? el.value.slice(s, e) : el.value;
    }
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && el.contains(sel.anchorNode)) return sel.toString();
    return el.innerText;
  }

  function writeText(el, text) {
    if (!el || !document.contains(el)) return false;
    el.focus();
    if (el.tagName === 'TEXTAREA') {
      const hasSel = el.selectionStart !== el.selectionEnd;
      if (!hasSel) el.select();
      // execCommand keeps the site's undo stack and change handlers working.
      if (!document.execCommand('insertText', false, text)) {
        el.setRangeText(text, el.selectionStart, el.selectionEnd, 'end');
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return true;
    }
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !el.contains(sel.anchorNode)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    // Gmail and Outlook handle synthetic paste better than insertText for multi-line text.
    const dt = new DataTransfer();
    dt.setData('text/plain', text);
    const ok = el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    if (ok) document.execCommand('insertText', false, text);
    return true;
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (last && !document.contains(last)) last = null; // compose window was closed
    const target = last || findCompose();
    if (msg.type === 'govtone-read') sendResponse({ text: readText(target), found: !!target, host: location.host });
    else if (msg.type === 'govtone-write') { const ok = writeText(target, msg.text); if (ok) last = target; sendResponse({ ok }); }
  });
})();
