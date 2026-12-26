# GovTone privacy policy

GovTone is a free, open-source browser extension.

- **The tone check runs on your device.** It reads the text you choose (the compose box you clicked in, or text you paste into the side panel) only when you press "Get text from page" or type in the panel.
- **Rewrite is optional.** When you press "Rewrite", the draft and your chosen reader and length are sent to the provider you picked in Settings, Anthropic (api.anthropic.com) or Google (generativelanguage.googleapis.com), using **your own API key**. If fallback is on and the first provider fails, the draft is also sent to the other provider. Nothing is sent otherwise. Each provider's handling of API data is covered by its own terms; Google's free Gemini tier may use prompts to improve its products.
- **Agentic Flow.** When you press "Run agent", your question and the action items the agent looks up are sent to the model picked in the panel, using your own key. Phone numbers, email addresses, Aadhaar and PAN are always replaced with tokens first; names and task text are not. The pasted list and the log are not stored; they are gone when you close the panel, unless you download the log.
- **Personal data.** Before sending, GovTone looks for Aadhaar, PAN, mobile numbers and email addresses. By default it asks you first and can replace them with tokens (PII_1, ...) that are restored only in your browser.
- **Storage.** Your API keys, settings and last reader/length are kept in this browser profile (`chrome.storage.local`). Drafts are not stored. A usage log of numbers only (time, model, whether the reply was valid, retries, latency; never text) and the last benchmark results (synthetic emails only) are kept locally and can be cleared in Settings.
- **Reminders** you confirm are kept in this browser until they fire or you delete them.
- **TB review tools are optional.** If you connect them, the agent also talks to a server on your own computer (127.0.0.1), and what its tools return goes to the model you picked. The access key stays in your browser. If you press a "Draft the email" button, the decision's text and state-level figures go to the same model for the rewrite. The study search sends only the search words to Europe PMC.
- **No analytics, no tracking, no servers of ours.** The extension has no backend.
- **Permissions:** `storage` (settings), `sidePanel` (the panel), `activeTab` and `scripting` (read/write the compose box on the page you are on, only after you click the GovTone icon), `alarms` and `notifications` (reminders you confirm in the Follow-up section), `contextMenus` (right-click "Check tone"), host access to `api.anthropic.com` and `generativelanguage.googleapis.com` (rewrite), and content scripts on Gmail and Outlook web (to remember which compose box you last clicked).

Contact: open an issue on the GitHub repository.
