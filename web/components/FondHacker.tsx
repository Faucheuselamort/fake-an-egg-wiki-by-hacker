'use client';
// Fond animé façon terminal : pluie de caractères verts (légère) + grille néon en perspective.
// Économe : ~24 images/s, s'arrête quand l'onglet est caché, image fixe si l'utilisateur préfère moins d'animations.
import { useEffect, useRef } from 'react';

const SIGNES = '01アイウエオカキクケコサシスセソタチツテト0123456789ABCDEF$#@%&<>/\\=+*'.split('');

export default function FondHacker() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext('2d'); if (!ctx) return;
    const calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const T = 16; // taille d'un caractère
    let l = 0, h = 0, colonnes: number[] = [], vitesses: number[] = [], raf = 0, dernier = 0;

    const taille = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      l = window.innerWidth; h = window.innerHeight;
      c.width = l * dpr; c.height = h * dpr; c.style.width = `${l}px`; c.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.ceil(l / T);
      colonnes = Array.from({ length: n }, () => Math.random() * -h / T);
      vitesses = Array.from({ length: n }, () => 0.35 + Math.random() * 0.75);
      ctx.fillStyle = '#030603'; ctx.fillRect(0, 0, l, h);
    };

    const dessiner = (t: number) => {
      raf = requestAnimationFrame(dessiner);
      if (t - dernier < 42) return; // ~24 i/s
      dernier = t;
      ctx.fillStyle = 'rgba(3, 6, 3, 0.12)'; // traînée qui s'efface
      ctx.fillRect(0, 0, l, h);
      ctx.font = `600 ${T - 2}px "JetBrains Mono Variable", monospace`;
      for (let i = 0; i < colonnes.length; i++) {
        if (i % 2 === 1 && l > 900) continue; // une colonne sur deux sur grand écran : plus aéré
        const y = colonnes[i] * T;
        if (y > 0) {
          const s = SIGNES[(Math.random() * SIGNES.length) | 0];
          ctx.fillStyle = Math.random() < 0.06 ? 'rgba(200, 255, 215, 0.9)' : 'rgba(57, 255, 106, 0.55)';
          ctx.fillText(s, i * T, y);
        }
        colonnes[i] += vitesses[i];
        if (y > h && Math.random() > 0.975) colonnes[i] = Math.random() * -20;
      }
    };

    taille();
    if (calme) {
      // Une seule image : quelques colonnes figées
      for (let k = 0; k < 60; k++) dessiner(k * 50);
      cancelAnimationFrame(raf);
    } else raf = requestAnimationFrame(dessiner);

    const visibilite = () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (!calme) raf = requestAnimationFrame(dessiner);
    };
    window.addEventListener('resize', taille);
    document.addEventListener('visibilitychange', visibilite);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', taille); document.removeEventListener('visibilitychange', visibilite); };
  }, []);

  return (
    <div className="fond-hacker" aria-hidden="true">
      <canvas ref={ref} className="fond-pluie" />
      <div className="fond-halo" />
      <div className="fond-sol"><div className="fond-sol-grille" /></div>
      <div className="fond-vignette" />
    </div>
  );
}
