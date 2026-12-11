# GovTone privacy policy

GovTone is a free, open-source browser extension.

- **The tone check runs on your device.** It reads the text you choose (the compose box you clicked in, or text you paste into the side panel) only when you press "Get text from page" or type in the panel.
- **Rewrite is optional.** When you press "Rewrite with Claude", the draft and your chosen reader and length are sent to Anthropic's API (api.anthropic.com) using **your own API key**. Nothing is sent otherwise. Anthropic's handling of API data is covered by its own terms and privacy policy.
- **Storage.** Your API key, model choice and last reader/length are kept in this browser profile (`chrome.storage.local`). Drafts are not stored.
- **No analytics, no tracking, no servers of ours.** The extension has no backend.
- **Permissions:** `storage` (settings), `sidePanel` (the panel), `activeTab` and `scripting` (read/write the compose box on the page you are on, only after you click the GovTone icon), `contextMenus` (right-click "Check tone"), host access to `api.anthropic.com` (rewrite), and content scripts on Gmail and Outlook web (to remember which compose box you last clicked).

Contact: open an issue on the GitHub repository.
