import { describe, expect, it } from 'vitest';
import {
  analyzeTranscript,
  detectLanguage,
  detectOwner,
  extractActions,
  parseTranscript,
  splitSentences,
  toMarkdown,
} from './notes';
import { SAMPLE_TRANSCRIPT } from './sample';

describe('parseTranscript', () => {
  it('reads speaker labels and keeps line numbers', () => {
    const lines = parseTranscript('Priya: Hello team\n\nRahul: Haan, theek hai');
    expect(lines).toEqual([
      { lineNo: 1, speaker: 'Priya', text: 'Hello team' },
      { lineNo: 3, speaker: 'Rahul', text: 'Haan, theek hai' },
    ]);
  });

  it('does not treat labels such as "Decision:" as speakers', () => {
    const [line] = parseTranscript('Decision: ship on Monday');
    expect(line.speaker).toBeNull();
  });

  it('accepts timestamps before the speaker', () => {
    const [line] = parseTranscript('[00:12] Sneha: demo kal dungi');
    expect(line.speaker).toBe('Sneha');
  });
});

describe('splitSentences', () => {
  it('splits on sentence punctuation and drops fragments', () => {
    expect(splitSentences('Pehla kaam karna hai. Ok. Doosra bhi karna hai!')).toEqual([
      'Pehla kaam karna hai.',
      'Doosra bhi karna hai!',
    ]);
  });
});

describe('detectOwner', () => {
  it('prefers an @mention', () => {
    expect(detectOwner('@meera ko deck bhejni hai', 'Rahul')).toBe('meera');
  });

  it('reads a named owner before "ko" or "will"', () => {
    expect(detectOwner('Ankit ko IT se request karni hai', 'Priya')).toBe('Ankit');
  });

  it('falls back to the speaker for first-person statements', () => {
    expect(detectOwner('Main Thursday tak finish kar dunga', 'Rahul')).toBe('Rahul');
  });

  it('reads a name addressed at the start of a sentence', () => {
    expect(detectOwner('Okay, Sneha, release notes draft karke share kar dena', 'Priya')).toBe('Sneha');
  });

  it('returns null when nobody is clearly responsible', () => {
    expect(detectOwner('staging server slow chal raha hai', null)).toBeNull();
  });
});

describe('extractActions', () => {
  it('finds Hinglish commitments with owner and due date', () => {
    const items = extractActions(parseTranscript('Rahul: Main Thursday tak finish kar dunga.'));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ owner: 'Rahul', due: 'Thursday', lineNo: 1 });
  });

  it('ignores small talk and status lines', () => {
    const items = extractActions(parseTranscript('Priya: Stripe ke liye test keys abhi tak nahi aaye.'));
    expect(items).toEqual([]);
  });

  it('does not report decisions as action items', () => {
    const items = extractActions(parseTranscript('Priya: Final decision: hum Stripe use karenge.'));
    expect(items).toEqual([]);
  });
});

describe('detectLanguage', () => {
  it('labels Hinglish text', () => {
    const lang = detectLanguage('Main kal tak bhej dunga, theek hai na? Aap bhi check karo.');
    expect(lang.label).toBe('Hinglish');
    expect(lang.hindiShare).toBeGreaterThan(0.2);
  });

  it('labels plain English', () => {
    expect(detectLanguage('We will ship the release on Friday after QA signs off.').label).toBe('English');
  });
});

describe('analyzeTranscript on the sample call', () => {
  const analysis = analyzeTranscript(SAMPLE_TRANSCRIPT);

  it('finds the speakers', () => {
    expect(analysis.speakers).toEqual(['Priya', 'Rahul', 'Ankit', 'Sneha']);
  });

  it('extracts the expected action owners', () => {
    const owners = analysis.actions.map((a) => a.owner);
    expect(owners).toContain('Rahul');
    expect(owners).toContain('Ankit');
    expect(owners).toContain('Sneha');
  });

  it('keeps speaker names and filler out of topics', () => {
    const lower = analysis.topics.map((t) => t.toLowerCase());
    for (const s of analysis.speakers) expect(lower).not.toContain(s.toLowerCase());
    expect(lower).not.toContain('dunga');
  });

  it('records the one real decision, not the trailing "Approved."', () => {
    expect(analysis.decisions).toHaveLength(1);
    expect(analysis.decisions[0].text).toContain('Stripe');
  });

  it('classifies the call as Hinglish', () => {
    expect(analysis.language.label).toBe('Hinglish');
  });
});

describe('toMarkdown', () => {
  it('renders checkboxes for actions and a decisions section', () => {
    const md = toMarkdown(analyzeTranscript(SAMPLE_TRANSCRIPT), 'Sprint review');
    expect(md).toMatch(/^# Sprint review/);
    expect(md).toContain('- [ ] ');
    expect(md).toContain('## Decisions');
  });

  it('says so when nothing was detected', () => {
    const md = toMarkdown(analyzeTranscript('Priya: Hello.'));
    expect(md).toContain('_None detected._');
  });
});
