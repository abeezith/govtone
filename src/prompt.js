// Builds the rewrite request. Shared by the service worker and tests.
(function (root) {
  'use strict';

  const READER_GUIDE = {
    official:
      'The reader is a senior Indian government official (for example an IAS officer, Mission Director or Secretary). ' +
      'Use respectful Indian official register: "Respected Sir/Ma\'am," or "Dear <title> <surname>,". ' +
      'Make requests, never demands: "may I request", "it would be helpful if". No deadlines phrased as orders; give the reason a date matters. ' +
      'One "kindly" at most. Close with "With warm regards," or "Regards,".',
    partner:
      'The reader is a peer at a partner organisation in India. Warm, collegial and professional. "Dear <first name>," is fine. Close with "Regards,".',
    donor:
      'The reader is a donor or CSR funder. Respectful and confident; lead with the outcome or ask, back it with one concrete figure if the draft has one. ' +
      'Never invent figures. Close with "With warm regards,".',
    team:
      'The reader is the writer\'s own team. Clear, friendly and direct. Short sentences. A plain greeting and sign-off are enough.'
  };

  const LENGTH_WORDS = { short: 120, medium: 200, long: 350 };

  const SYSTEM =
    'You rewrite emails and messages for an Indian professional who writes to government officials, partners, donors and their team. ' +
    'Keep every fact, name, number, date and request from the draft. Do not add facts, promises or figures. ' +
    'Write the way a thoughtful, senior Indian professional writes by hand: plain words, short sentences, Indian English spelling (organisation, programme). ' +
    'Avoid phrases that read as AI-written, such as "I hope this email finds you well", "delve", "leverage", "seamless", "robust", "furthermore", "moreover", ' +
    '"it is worth noting", "rest assured", "do not hesitate", and avoid em dashes. ' +
    'Return only the rewritten email text, with no preface, notes or subject line unless the draft had one.';

  function buildRequest({ text, reader = 'official', length = 'short', issues = [], model }) {
    const guide = READER_GUIDE[reader] || READER_GUIDE.official;
    const limit = LENGTH_WORDS[length] || LENGTH_WORDS.short;
    const flagged = issues
      .filter((i) => i.match || i.rule === 'length' || i.rule === 'register')
      .slice(0, 15)
      .map((i) => `- ${i.message}${i.match ? `: "${i.match}"` : ''}. ${i.fix || ''}`.trim())
      .join('\n');

    const user =
      `${guide}\n\nKeep it under ${limit} words.\n\n` +
      (flagged ? `A local check flagged these points; fix them:\n${flagged}\n\n` : '') +
      `<draft>\n${text}\n</draft>`;

    return {
      model,
      max_tokens: 2000,
      system: SYSTEM,
      messages: [{ role: 'user', content: user }]
    };
  }

  const api = { buildRequest, READER_GUIDE, LENGTH_WORDS, SYSTEM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovTonePrompt = api;
})(typeof self !== 'undefined' ? self : this);
