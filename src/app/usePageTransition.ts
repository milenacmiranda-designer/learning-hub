/**
 * Troca de página com transição.
 *
 * As rotas são desenhadas com a localização devolvida aqui, que só muda dentro
 * de `startViewTransition`: o navegador fotografa a tela antiga, que sai empurrada
 * pela nova. O menu é uma trilha: avançar nele traz a página da direita, recuar
 * traz da esquerda. Ao abrir algo mais específico, ela vem de cima. Nada espera a animação terminar, e um
 * clique no meio dela vence.
 *
 * Sem suporte, ou com movimento reduzido, a troca é direta e fica só a entrada
 * em CSS (`.page-enter`).
 */

import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigationType, type Location } from 'react-router-dom';

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => {
    ready: Promise<void>;
    finished: Promise<void>;
  };
};

/** Profundidade: página do menu, o que se abre a partir dela, e a atividade. */
function depth(pathname: string): number {
  const [section, detail] = pathname.split('/').filter(Boolean);
  if (section === 'study') return 2;
  return detail || section === 'perfil' || section === 'relatorio' ? 1 : 0;
}

/** Ordem das páginas no menu (`NAV`, em Layout.tsx). */
const TRAIL = ['', 'roadmaps', 'calendar', 'library', 'progress', 'notes'];

function step(pathname: string): number {
  return TRAIL.indexOf(pathname.split('/')[1] ?? '');
}

/**
 * De cima ao entrar em algo mais específico; da direita ao avançar no menu; da
 * esquerda ao recuar nele ou ao sair de algo que se abriu por cima.
 */
export function pageEntrance(from: string, to: string): 'left' | 'right' | 'top' {
  if (depth(to) > 0 && depth(to) >= depth(from)) return 'top';
  return step(from) >= 0 && step(to) > step(from) ? 'right' : 'left';
}

export function usePageTransition(): Location {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [shown, setShown] = useState(location);
  const latest = useRef(location);
  const current = useRef<unknown>(null);

  useLayoutEffect(() => {
    if (latest.current === location) return;
    const from = latest.current.pathname;
    const samePage = from === location.pathname;
    latest.current = location;

    const update = () => {
      // Um clique mais novo pode ter chegado antes deste quadro.
      flushSync(() => setShown(latest.current));
      // No voltar, quem restaura a rolagem é o navegador.
      if (!samePage && navigationType !== 'POP') window.scrollTo(0, 0);
    };

    const doc = document as ViewTransitionDocument;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (samePage || reduced || document.hidden || !doc.startViewTransition) {
      // Fora do ciclo do React, porque `flushSync` não roda dentro de efeito.
      queueMicrotask(update);
      return;
    }
    const isBack = navigationType === 'POP';
    const root = document.documentElement;
    root.dataset.pageFrom = pageEntrance(from, location.pathname);
    // Fica para sempre: a página já chega deslizando, e a cascata de entrada por
    // cima disso a mostraria vazia. Tirar depois faria a cascata tocar de novo.
    root.classList.add('page-slides');
    root.style.setProperty('--page-scroll', `${isBack ? 0 : window.scrollY}px`);
    root.classList.add('page-changing');
    const transition = doc.startViewTransition(update);
    current.current = transition;
    // Uma transição interrompida pela seguinte rejeita; a página já trocou.
    transition.ready.catch(() => {});
    transition.finished
      .catch(() => {})
      .finally(() => {
        // Só a última limpa: a anterior termina quando a seguinte já começou.
        if (current.current === transition) root.classList.remove('page-changing');
      });
  }, [location, navigationType]);

  return shown;
}
