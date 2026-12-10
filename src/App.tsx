import { useMemo, useState } from 'react';
import { analyzeTranscript, toMarkdown } from './lib/notes';
import { SAMPLE_TRANSCRIPT } from './lib/sample';
import './App.css';

function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [text, setText] = useState(SAMPLE_TRANSCRIPT);
  const [copied, setCopied] = useState(false);
  const analysis = useMemo(() => analyzeTranscript(text), [text]);
  const markdown = useMemo(() => toMarkdown(analysis, 'Meeting notes'), [analysis]);
  const empty = text.trim().length === 0;

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="app">
      <header className="hero">
        <div>
          <p className="eyebrow">Hinglish Meeting Notes</p>
          <h1>Action items from a call, in English or Hinglish, without sending it anywhere.</h1>
          <p className="lede">
            Paste a transcript. Everything runs in your browser: no upload, no account, no API key.
          </p>
        </div>
      </header>

      <main className="grid">
        <section className="panel input" aria-labelledby="input-title">
          <div className="panel-head">
            <h2 id="input-title">Transcript</h2>
            <div className="actions">
              <button type="button" className="ghost" onClick={() => setText(SAMPLE_TRANSCRIPT)}>
                Load sample
              </button>
              <button type="button" className="ghost" onClick={() => setText('')}>
                Clear
              </button>
            </div>
          </div>
          <label htmlFor="transcript" className="sr-only">
            Meeting transcript
          </label>
          <textarea
            id="transcript"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            placeholder={'Priya: Chalo, sprint review shuru karte hain...\nRahul: Main Thursday tak finish kar dunga.'}
          />
          <p className="hint">Use one line per turn. "Name: text" is read as the speaker.</p>
        </section>

        <section className="panel output" aria-live="polite" aria-labelledby="output-title">
          <div className="panel-head">
            <h2 id="output-title">Notes</h2>
            <div className="actions">
              <button type="button" className="ghost" onClick={copy} disabled={empty}>
                {copied ? 'Copied' : 'Copy Markdown'}
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => download('meeting-notes.md', markdown)}
                disabled={empty}
              >
                Download .md
              </button>
            </div>
          </div>

          {empty ? (
            <div className="state">Paste a transcript or load the sample to see action items.</div>
          ) : (
            <>
              <ul className="stats">
                <li>
                  <strong>{analysis.lines.length}</strong> turns
                </li>
                <li>
                  <strong>{analysis.speakers.length}</strong> speakers
                </li>
                <li>
                  <strong>{analysis.wordCount}</strong> words
                </li>
                <li className="lang">{analysis.language.label}</li>
              </ul>

              <h3>Action items ({analysis.actions.length})</h3>
              {analysis.actions.length === 0 ? (
                <div className="state">No commitments found. Try adding "kar dunga", "by Friday" or "will".</div>
              ) : (
                <ul className="actions-list">
                  {analysis.actions.map((item) => (
                    <li key={`${item.lineNo}-${item.text}`}>
                      <span className={`dot ${item.confidence}`} title={`${item.confidence} confidence`} />
                      <div>
                        <p>{item.text}</p>
                        <small>
                          <span className="tag owner">{item.owner ?? 'owner?'}</span>
                          {item.due && <span className="tag due">{item.due}</span>}
                          <span className="line">line {item.lineNo}</span>
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <h3>Decisions ({analysis.decisions.length})</h3>
              {analysis.decisions.length === 0 ? (
                <div className="state">No decisions detected.</div>
              ) : (
                <ul className="decisions">
                  {analysis.decisions.map((d) => (
                    <li key={`${d.lineNo}-${d.text}`}>
                      {d.text} <small>line {d.lineNo}</small>
                    </li>
                  ))}
                </ul>
              )}

              {analysis.topics.length > 0 && (
                <>
                  <h3>Topics</h3>
                  <ul className="topics">
                    {analysis.topics.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </section>
      </main>

      <footer>
        Rule-based and local. Check the list before you share it. Built by Akshaj V Nair ·{' '}
        <a href="https://akshajvnair-dev.vercel.app">akshajvnair-dev.vercel.app</a>
      </footer>
    </div>
  );
}
