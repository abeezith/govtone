// Made-up action lists for trying the agent. No real people or meetings.
// Dates are counted back from today, so the samples always contain overdue items.
(function (root) {
  'use strict';
  const A = typeof module !== 'undefined' && module.exports ? require('./actions.js') : root.GovToneActions;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const SAMPLES = [
    {
      id: 'camp', label: 'Screening camp review',
      question: "What's overdue, and who should I nudge first? Draft the message. Everyone here is in my team.",
      build: (d) => [
        `[ ] Ravi: Send the volunteer list for the Sonpur screening camp (due ${d(-9)}) · Screening camp review, ${d(-14)}`,
        `[ ] Meena: Confirm the X-ray van booking with the vendor (due ${d(-5)}) · Screening camp review, ${d(-14)}`,
        `[x] Ravi: Share the camp budget (due ${d(-10)}) · Screening camp review, ${d(-14)}`,
        `[ ] You: Prepare the one-page note for the district office (due ${d(-2)}) · Screening camp review, ${d(-14)}`,
        `[ ] Farah: Print the consent forms (due ${d(6)}) · Screening camp review, ${d(-14)}`,
        `[ ] Meena: Check the generator at the camp site · Screening camp review, ${d(-14)}`
      ]
    },
    {
      id: 'official', label: 'District data meeting (one meeting, relative dates)',
      question: 'How many working days late is Dr Sinha? Draft a polite follow-up; Dr Sinha is a senior government official. Remind me tomorrow at 10:00.',
      build: (d) => [
        `District data meeting (${d(-12)}, 11:00)`,
        '[ ] Dr Sinha: Approve access to the block-level data (tomorrow)',
        '[ ] Arjun: Correct the denominator in the immunisation sheet (next week)',
        '[ ] Arjun: Send the data dictionary (HMIS)',
        '[x] You: Share the meeting minutes (tomorrow)'
      ]
    },
    {
      id: 'hinglish', label: 'Hinglish notes',
      question: 'Sunita ke kaunse kaam late hain, aur kitne working days? Unke liye ek chhota sa message draft karo. Woh meri team mein hain.',
      build: (d) => [
        `[ ] Sunita: ASHA training ka attendance sheet bhejna hai (due ${d(-7)}) · Training follow-up, ${d(-10)}`,
        `[ ] Sunita: Venue ka payment clear karwana (due ${d(-3)}) · Training follow-up, ${d(-10)}`,
        `[ ] Imran: Training ke photos folder mein daalna (due ${d(-4)}) · Training follow-up, ${d(-10)}`,
        `[ ] You: Agle batch ki date final karni hai (due ${d(4)}) · Training follow-up, ${d(-10)}`
      ]
    }
  ];

  function text(sample, now = new Date()) {
    const today = A.day(now.getFullYear(), now.getMonth(), now.getDate());
    return sample.build((n) => { const x = A.addDays(today, n); return `${x.getDate()} ${MON[x.getMonth()]}`; }).join('\n');
  }

  const api = { SAMPLES, text };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GovToneSamples = api;
})(typeof self !== 'undefined' ? self : this);
