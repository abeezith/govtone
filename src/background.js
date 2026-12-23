/* global GovToneReminders */
// Service worker: toolbar and context-menu wiring, and the agent's reminders.
// Rewrites run in the side panel (src/engine.js) so the reply can stream straight into the page.
importScripts('reminders.js');
chrome.alarms.onAlarm.addListener((a) => { if (a.name.startsWith(GovToneReminders.PREFIX)) return GovToneReminders.fire(a.name); });
chrome.runtime.onStartup.addListener(() => GovToneReminders.restore());

chrome.runtime.onInstalled.addListener(() => {
  GovToneReminders.restore();
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  chrome.contextMenus.create({ id: 'govtone-check', title: 'Check tone with GovTone', contexts: ['editable', 'selection'] });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'govtone-check' || !tab) return;
  chrome.sidePanel.open({ tabId: tab.id }).catch(() => {});
  if (info.selectionText) chrome.storage.session.set({ pendingText: info.selectionText });
});

// Wide view: put the mail window on the left and GovTone in a window on the right. Undo when GovTone's window closes.
let wide = null; // { panelWindowId, mailWindowId, mailState }
chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'govtone-wide') return;
  (async () => {
    if (wide) { try { await chrome.windows.update(wide.panelWindowId, { focused: true }); return; } catch { wide = null; } }
    let mailState = null;
    if (msg.mailWindowId) {
      const w = await chrome.windows.get(msg.mailWindowId);
      mailState = { state: w.state, left: w.left, top: w.top, width: w.width, height: w.height };
      await chrome.windows.update(msg.mailWindowId, { state: 'normal' });
      await chrome.windows.update(msg.mailWindowId, msg.mailBox);
    }
    const win = await chrome.windows.create({ url: chrome.runtime.getURL('sidepanel/sidepanel.html?demo'), type: 'popup', ...msg.panelBox });
    wide = { panelWindowId: win.id, mailWindowId: msg.mailWindowId, mailState };
  })().catch(() => {});
});
chrome.windows.onRemoved.addListener(async (id) => {
  if (!wide || id !== wide.panelWindowId) return;
  const { mailWindowId, mailState } = wide;
  wide = null;
  if (!mailWindowId || !mailState) return;
  try {
    if (mailState.state === 'maximized' || mailState.state === 'fullscreen') await chrome.windows.update(mailWindowId, { state: mailState.state });
    else await chrome.windows.update(mailWindowId, { left: mailState.left, top: mailState.top, width: mailState.width, height: mailState.height });
  } catch {
    try { await chrome.windows.update(mailWindowId, { state: 'maximized' }); } catch { /* window already closed */ }
  }
});
