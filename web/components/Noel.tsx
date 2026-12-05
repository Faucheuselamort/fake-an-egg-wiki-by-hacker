'use client';
// Thème de Noël : actif automatiquement du 1er décembre au 6 janvier.
// Neige qui tombe (canvas léger), guirlande lumineuse sous l'en-tête, bonnet sur le logo.
// Un bouton ❄️ permet de couper la neige (choix gardé dans le navigateur).
import { useEffect, useRef, useState } from 'react';

export const estNoel = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
const CLE = 'fae-neige';

export function useNoel() {
  const [noel, setNoel] = useState(false);
  useEffect(() => {
    const actif = estNoel();
    setNoel(actif);
    document.documentElement.classList.toggle('noel', actif);
  }, []);
  return noel;
}

export function Neige() {
  const noel = useNoel();
  const [active, setActive] = useState(true);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { try { setActive(localStorage.getItem(CLE) !== 'non'); } catch { } }, []);

  useEffect(() => {
    if (!noel || !active) return;
    const c = ref.current!, ctx = c.getContext('2d')!;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0, dernier = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const taille = () => { w = c.width = innerWidth * dpr; h = c.height = innerHeight * dpr; c.style.width = innerWidth + 'px'; c.style.height = innerHeight + 'px'; };
    taille();
    const n = Math.round(Math.min(140, innerWidth / 9));
    const flocons = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 2.2 + .6) * dpr, v: (Math.random() * .6 + .35) * dpr, o: Math.random() * Math.PI * 2, a: Math.random() * .5 + .4 }));
    const dessiner = (t: number) => {
      raf = requestAnimationFrame(dessiner);
      if (t - dernier < 33) return; // ~30 images/s : léger pour les téléphones
      dernier = t;
      ctx.clearRect(0, 0, w, h);
      for (const f of flocons) {
        f.y += f.v * 1.6; f.o += .02; f.x += Math.sin(f.o) * .5 * dpr;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(235,255,240,${f.a})`; ctx.fill();
      }
    };
    if (reduit) { dessiner(1000); cancelAnimationFrame(raf); } else raf = requestAnimationFrame(dessiner);
    const cache = () => { if (document.hidden) cancelAnimationFrame(raf); else if (!reduit) raf = requestAnimationFrame(dessiner); };
    addEventListener('resize', taille); document.addEventListener('visibilitychange', cache);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', taille); document.removeEventListener('visibilitychange', cache); };
  }, [noel, active]);

  if (!noel) return null;
  const basculer = () => { const v = !active; setActive(v); try { localStorage.setItem(CLE, v ? 'oui' : 'non'); } catch { } };
  return (
    <>
      {active && <canvas ref={ref} className="neige" aria-hidden="true" />}
      <button type="button" className="bouton-neige" onClick={basculer} aria-pressed={active} title={active ? 'Snow: on' : 'Snow: off'}>{active ? '❄️' : '🌙'}</button>
    </>
  );
}

// Guirlande lumineuse sous l'en-tête
export function Guirlande() {
  const noel = useNoel();
  if (!noel) return null;
  return <div className="guirlande" aria-hidden="true">{Array.from({ length: 40 }, (_, k) => <i key={k} />)}</div>;
}

// Bonnet de Père Noël posé sur l'œuf du logo
export function Bonnet() {
  const noel = useNoel();
  if (!noel) return null;
  return (
    <svg className="bonnet" viewBox="0 0 40 30" aria-hidden="true">
      <path d="M4 24C8 10 18 3 30 6c4 1 6 5 5 9-3-3-7-4-10-2C18 17 12 22 4 24z" fill="#e5484d" />
      <rect x="1" y="21" width="27" height="7" rx="3.5" fill="#fff" />
      <circle cx="35" cy="16" r="4" fill="#fff" />
    </svg>
  );
}
