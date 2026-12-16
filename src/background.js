// Service worker: toolbar and context-menu wiring only.
// Rewrites run in the side panel (src/engine.js) so the reply can stream straight into the page.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  chrome.contextMenus.create({ id: 'govtone-check', title: 'Check tone with GovTone', contexts: ['editable', 'selection'] });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== 'govtone-check' || !tab) return;
  chrome.sidePanel.open({ tabId: tab.id }).catch(() => {});
  if (info.selectionText) chrome.storage.session.set({ pendingText: info.selectionText });
});
