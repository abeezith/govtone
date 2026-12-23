// Follow-up reminders: kept in this browser, fired by Chrome alarms as notifications. Used by the panel and the service worker.
(function (root) {
  'use strict';
  const KEY = 'agentReminders';
  const PREFIX = 'govtone-reminder-';

  async function list() { return (await chrome.storage.local.get(KEY))[KEY] || []; }

  /** reminder: { when (ms), note, task, owner } */
  async function add(reminder) {
    const r = { id: PREFIX + crypto.randomUUID(), ...reminder };
    await chrome.storage.local.set({ [KEY]: [...await list(), r] });
    await chrome.alarms.create(r.id, { when: r.when });
    return r;
  }

  async function remove(id) {
    await chrome.alarms.clear(id);
    await chrome.storage.local.set({ [KEY]: (await list()).filter((r) => r.id !== id) });
  }

  async function fire(id) {
    const r = (await list()).find((x) => x.id === id);
    if (!r) return;
    await chrome.notifications.create(id, {
      type: 'basic', iconUrl: chrome.runtime.getURL('icons/128.png'), title: 'GovTone follow-up', message: r.note,
      contextMessage: `${r.owner}: ${r.task}`.slice(0, 120), requireInteraction: true
    });
    await remove(id);
  }

  /** Chrome may drop alarms when it restarts: set them again. One that is already due fires straight away. */
  async function restore() {
    for (const r of await list()) if (!await chrome.alarms.get(r.id)) await chrome.alarms.create(r.id, { when: r.when });
  }

  root.GovToneReminders = { KEY, PREFIX, list, add, remove, fire, restore };
})(self);
