/**
 * Rule-based meeting-notes engine for mixed English + Hindi (Hinglish) transcripts.
 * Pure functions only: no network, no model, no storage. Everything runs in the browser.
 */

export interface TranscriptLine {
  /** 1-based line number in the pasted text. */
  lineNo: number;
  speaker: string | null;
  text: string;
}

export interface ActionItem {
  text: string;
  owner: string | null;
  due: string | null;
  lineNo: number;
  confidence: 'high' | 'medium';
}

export interface Decision {
  text: string;
  lineNo: number;
}

export interface LanguageInfo {
  /** Share of word tokens that are common Hindi function words, 0..1. */
  hindiShare: number;
  devanagariChars: number;
  label: 'English' | 'Hinglish' | 'English + a little Hindi';
}

export interface Analysis {
  lines: TranscriptLine[];
  speakers: string[];
  actions: ActionItem[];
  decisions: Decision[];
  topics: string[];
  language: LanguageInfo;
  wordCount: number;
}

/** Words that look like names but are discourse words. */
const NON_NAMES = new Set([
  'okay', 'ok', 'chalo', 'theek', 'haan', 'ha', 'aur', 'shayad', 'ab', 'bas', 'please',
  'main', 'mai', 'hum', 'we', 'team', 'sab', 'kal', 'aaj', 'abhi', 'yeh', 'ye', 'woh',
  'wo', 'kya', 'accha', 'sir', 'madam', 'bhai', 'yaar', 'note', 'so', 'and', 'but', 'i',
]);

/** Labels that are not speakers, e.g. "Decision: ..." or "Action: ...". */
const NOT_SPEAKER = new Set(['note', 'action', 'todo', 'decision', 'agenda', 'topic', 'link', 'update', 'summary']);

const HINDI_MARKERS = new Set([
  'hai', 'hain', 'nahi', 'nahin', 'kar', 'karna', 'karni', 'karunga', 'karungi', 'karenge',
  'karega', 'karegi', 'ko', 'ki', 'ka', 'ke', 'se', 'mein', 'main', 'mai', 'aap', 'kal',
  'bhi', 'toh', 'par', 'abhi', 'bhej', 'bhejo', 'bhejna', 'ek', 'yeh', 'ye', 'woh', 'kya',
  'kaise', 'theek', 'accha', 'hoga', 'hogi', 'tha', 'thi', 'wala', 'wali', 'sab', 'bhai',
  'yaar', 'lo', 'dena', 'chahiye', 'padega', 'padegi', 'padenge', 'aaj', 'raha', 'rahi',
  'hum', 'mujhe', 'tak', 'sakti', 'sakta', 'hoon', 'chal', 'khatam', 'pehla', 'karte',
  'dunga', 'dungi', 'denge', 'karke', 'kiya', 'kiye', 'karunga', 'karungi', 'milega', 'milegi',
]);

const STOPWORDS = new Set([
  'about', 'after', 'again', 'there', 'their', 'these', 'those', 'which', 'would', 'should',
  'could', 'going', 'think', 'thing', 'things', 'really', 'great', 'right', 'maybe', 'still',
  'today', 'tomorrow', 'meeting', 'hoon', 'hain', 'karna', 'karenge', 'hogi', 'hoga',
  'please', 'thanks', 'going', 'where', 'while', 'being', 'people', 'looks', 'lagta',
  'lagta', 'bhi', 'kuch', 'bahut', 'thoda', 'phir', 'agar', 'lekin', 'matlab', 'wahi',
  'aisa', 'waisa', 'kaisa', 'kaise', 'accha', 'theek', 'kyunki', 'isliye', 'woh', 'yeh',
]);

const OBLIGATION_RE =
  /\b(?:kar ?(?:na|ni|unga|ungi|enge|ega|egi|dunga|dungi|dena|do|lo)|bhej ?(?:na|dena|dunga|dungi|do|unga|ungi|enge|ega|egi|o)|le lo|bata ?(?:na|dena|dunga|dungi|do)|lena hai|dekh ?(?:lena|lunga|lungi|lenge)|padega|padegi|padenge|hona chahiye|chahiye)\b/i;

const ENGLISH_MODAL_RE =
  /\b(?:will|i'll|we'll|need to|needs to|has to|have to|must|action item|follow[- ]up|todo|to-do|please)\b/i;

const FIRST_PERSON_RE = /\b(?:main|mai|mujhe|i'll|i will)\b/i;

const NAMED_OWNER_RE = /\b([A-Z][a-z]{2,})\s+(?:ko|ne|will|to)\b/g;

const ADDRESSED_RE = /(?<=^|[.!?,]\s+)([A-Z][a-z]{2,}),\s/g;

const DUE_RE =
  /\b(?:aaj raat|aaj|today|tonight|kal|tomorrow|parso|eod|end of (?:the )?day|monday|tuesday|wednesday|thursday|friday|saturday|sunday|somvar|mangalvar|budhvar|guruvar|shukravar|shanivar|ravivar|next week|agle hafte|agle mahine|next month|this week|is hafte|\d{1,2}(?:st|nd|rd|th)? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*)\b/i;

const DECISION_RE =
  /\b(?:decided|decision|decide karte|finali[sz]ed?|agreed|approved|locked|go with|confirmed|pakka|final hai|final ho gaya)\b/i;

const SPEAKER_RE = /^\s*(?:\[?\d{1,2}:\d{2}(?::\d{2})?\]?\s*[-–]?\s*)?([A-Za-z][A-Za-z .'-]{0,29}?)\s*:\s*(.+)$/;

const MIN_SENTENCE_LENGTH = 10;

/** Split pasted text into speaker-tagged lines, skipping blank lines. */
export function parseTranscript(raw: string): TranscriptLine[] {
  const out: TranscriptLine[] = [];
  raw.split(/\r?\n/).forEach((rawLine, i) => {
    const line = rawLine.trim();
    if (!line) return;
    const m = SPEAKER_RE.exec(line);
    if (m) {
      const name = m[1].trim();
      const isSpeaker = name.split(/\s+/).length <= 3 && !NOT_SPEAKER.has(name.toLowerCase());
      if (isSpeaker) {
        out.push({ lineNo: i + 1, speaker: name, text: m[2].trim() });
        return;
      }
    }
    out.push({ lineNo: i + 1, speaker: null, text: line });
  });
  return out;
}

/** Split a line into sentences, keeping only ones long enough to be meaningful. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= MIN_SENTENCE_LENGTH);
}

export function detectOwner(sentence: string, speaker: string | null): string | null {
  for (const m of sentence.matchAll(/@([A-Za-z][\w]+)/g)) return m[1];
  for (const m of sentence.matchAll(NAMED_OWNER_RE)) {
    if (!NON_NAMES.has(m[1].toLowerCase())) return m[1];
  }
  for (const m of sentence.matchAll(ADDRESSED_RE)) {
    if (!NON_NAMES.has(m[1].toLowerCase())) return m[1];
  }
  if (FIRST_PERSON_RE.test(sentence) && speaker) return speaker;
  return null;
}

export function detectDue(sentence: string): string | null {
  const m = DUE_RE.exec(sentence);
  return m ? m[0] : null;
}

/** Score a sentence as an action item. Returns null when it is not one. */
export function scoreAction(
  sentence: string,
  speaker: string | null,
): { owner: string | null; due: string | null; score: number } | null {
  if (DECISION_RE.test(sentence)) return null;
  const obligation = OBLIGATION_RE.test(sentence) ? 2 : 0;
  const english = ENGLISH_MODAL_RE.test(sentence) ? 1 : 0;
  const owner = detectOwner(sentence, speaker);
  const due = detectDue(sentence);
  const score = obligation + english + (due ? 1 : 0) + (owner ? 1 : 0);
  if (score < 2) return null;
  return { owner, due, score };
}

export function extractActions(lines: TranscriptLine[]): ActionItem[] {
  const items: ActionItem[] = [];
  for (const line of lines) {
    for (const sentence of splitSentences(line.text)) {
      const hit = scoreAction(sentence, line.speaker);
      if (!hit) continue;
      items.push({
        text: sentence,
        owner: hit.owner,
        due: hit.due,
        lineNo: line.lineNo,
        confidence: hit.score >= 3 ? 'high' : 'medium',
      });
    }
  }
  return items;
}

export function extractDecisions(lines: TranscriptLine[]): Decision[] {
  const out: Decision[] = [];
  for (const line of lines) {
    for (const sentence of splitSentences(line.text)) {
      if (DECISION_RE.test(sentence)) out.push({ text: sentence, lineNo: line.lineNo });
    }
  }
  return out;
}

export function detectLanguage(raw: string): LanguageInfo {
  const tokens = raw.toLowerCase().match(/(?:[a-z]|\p{Script=Devanagari})+/gu) ?? [];
  const hindi = tokens.filter((t) => HINDI_MARKERS.has(t)).length;
  const devanagariChars = (raw.match(/[ऀ-ॿ]/g) ?? []).length;
  const hindiShare = tokens.length === 0 ? 0 : hindi / tokens.length;
  let label: LanguageInfo['label'] = 'English';
  if (hindiShare >= 0.2) label = 'Hinglish';
  else if (hindiShare >= 0.06 || devanagariChars > 0) label = 'English + a little Hindi';
  return { hindiShare, devanagariChars, label };
}

/** Most frequent content words, ignoring stopwords and Hindi function words. */
export function extractTopics(raw: string, limit = 5, exclude: ReadonlySet<string> = new Set()): string[] {
  const counts = new Map<string, number>();
  for (const t of raw.toLowerCase().match(/[a-z]+/g) ?? []) {
    if (t.length < 4 || STOPWORDS.has(t) || HINDI_MARKERS.has(t) || exclude.has(t)) continue;
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

export function analyzeTranscript(raw: string): Analysis {
  const lines = parseTranscript(raw);
  const speakers = [...new Set(lines.flatMap((l) => (l.speaker ? [l.speaker] : [])))];
  const wordCount = (raw.match(/\S+/g) ?? []).length;
  const speakerWords = new Set(speakers.flatMap((s) => s.toLowerCase().split(/\s+/)));
  return {
    lines,
    speakers,
    actions: extractActions(lines),
    decisions: extractDecisions(lines),
    topics: extractTopics(raw, 5, speakerWords),
    language: detectLanguage(raw),
    wordCount,
  };
}

/** Render the analysis as Markdown that can be pasted into Notion, Slack or a doc. */
export function toMarkdown(a: Analysis, title = 'Meeting notes'): string {
  const out: string[] = [`# ${title}`, ''];
  out.push(`**Speakers:** ${a.speakers.length ? a.speakers.join(', ') : 'not detected'}  `);
  out.push(`**Language:** ${a.language.label}  `);
  out.push(`**Words:** ${a.wordCount}`, '');
  out.push('## Action items', '');
  if (a.actions.length === 0) out.push('_None detected._');
  for (const item of a.actions) {
    const meta = [item.owner ? `owner: ${item.owner}` : 'owner: ?', item.due ? `due: ${item.due}` : null]
      .filter(Boolean)
      .join(', ');
    out.push(`- [ ] ${item.text} (${meta}, line ${item.lineNo})`);
  }
  out.push('', '## Decisions', '');
  if (a.decisions.length === 0) out.push('_None detected._');
  for (const d of a.decisions) out.push(`- ${d.text} (line ${d.lineNo})`);
  if (a.topics.length) out.push('', `## Topics`, '', a.topics.join(', '));
  return out.join('\n') + '\n';
}
