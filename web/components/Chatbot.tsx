'use client';
// Bulle 💬 en bas à droite : chatbot simple (sans IA) qui répond avec les données du wiki.
import { Fragment, useEffect, useRef, useState } from 'react';
import { repondre, exemples, accueil, type LienChat, type ContexteChat } from '../../shared/chatbot.js';
import { useLangue } from '@/lib/i18n';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
type Message = { de: 'moi' | 'bot'; texte: string; liens?: LienChat[] };

// **gras** et retours à la ligne, sans HTML
function Texte({ t }: { t: string }) {
  return <>{t.split('\n').map((ligne, i) => (
    <Fragment key={i}>{i > 0 && <br />}{ligne.split(/\*\*(.+?)\*\*/g).map((m, k) => (k % 2 ? <strong key={k}>{m}</strong> : m.split(/(?:^|(?<=\s))_(.+?)_(?=\s|$)/g).map((n, z) => (z % 2 ? <em key={z}>{n}</em> : n))))}</Fragment>
  ))}</>;
}

export default function Chatbot() {
  const { langue } = useLangue();
  const fr = langue === 'fr';
  const [ouvert, setOuvert] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [saisie, setSaisie] = useState('');
  const contexte = useRef<ContexteChat | null>(null); // dernier pet, pour « et en Gold ? »
  const fil = useRef<HTMLDivElement>(null);
  const champ = useRef<HTMLInputElement>(null);

  useEffect(() => { fil.current?.scrollTo({ top: fil.current.scrollHeight, behavior: 'smooth' }); }, [messages, ouvert]);
  useEffect(() => { if (ouvert) champ.current?.focus(); }, [ouvert]);
  useEffect(() => {
    if (!ouvert) return;
    const echap = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false); };
    addEventListener('keydown', echap);
    return () => removeEventListener('keydown', echap);
  }, [ouvert]);

  const envoyer = (q: string) => {
    q = q.trim().slice(0, 200);
    if (!q) return;
    const r = repondre(q, { langue, contexte: contexte.current, plateforme: 'site' });
    contexte.current = r.contexte;
    setMessages(m => [...m, { de: 'moi' as const, texte: q }, { de: 'bot' as const, texte: r.texte, liens: r.liens }].slice(-40));
    setSaisie('');
  };

  return (
    <>
      {ouvert && (
        <section className="chatbot" role="dialog" aria-label={fr ? 'Assistant du wiki' : 'Wiki assistant'}>
          <header className="cb-tete">
            <span className="cb-titre">🤖 {fr ? 'Assistant du wiki' : 'Wiki assistant'}</span>
            <button type="button" className="cb-fermer" onClick={() => setOuvert(false)} aria-label={fr ? 'Fermer' : 'Close'}>✕</button>
          </header>
          <div className="cb-fil" ref={fil} aria-live="polite">
            <div className="cb-msg bot"><Texte t={accueil(langue)} /></div>
            {messages.map((m, i) => (
              <div key={i} className={`cb-msg ${m.de}`}>
                <Texte t={m.texte} />
                {!!m.liens?.length && <div className="cb-liens">{m.liens.map(l => /^https?:/.test(l.chemin)
                  ? <a key={l.chemin} href={l.chemin} target="_blank" rel="noopener noreferrer">{l.texte} ↗</a>
                  : <a key={l.chemin} href={BASE + l.chemin} onClick={() => setOuvert(false)}>{l.texte} →</a>)}</div>}
              </div>
            ))}
            {!messages.length && (
              <div className="cb-exemples">{exemples(langue).map(e => <button key={e} type="button" onClick={() => envoyer(e)}>{e}</button>)}</div>
            )}
          </div>
          <form className="cb-saisie" onSubmit={e => { e.preventDefault(); envoyer(saisie); }}>
            <input ref={champ} value={saisie} onChange={e => setSaisie(e.target.value)} maxLength={200} placeholder={fr ? 'Pose ta question… (ex. Moose Gold)' : 'Ask a question… (e.g. Gold Moose)'} aria-label={fr ? 'Ta question' : 'Your question'} />
            <button type="submit" disabled={!saisie.trim()}>{fr ? 'Envoyer' : 'Send'}</button>
          </form>
        </section>
      )}
      <button type="button" className="bouton-chat" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert} title={fr ? 'Poser une question' : 'Ask a question'}>{ouvert ? '✕' : '💬'}</button>
    </>
  );
}
