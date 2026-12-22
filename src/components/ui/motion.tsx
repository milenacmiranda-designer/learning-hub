/**
 * Peças de movimento reaproveitadas pelas telas. O desenho de cada uma está em
 * styles/global.css; aqui fica só o que o CSS não sabe: se o elemento já foi
 * visto, se o valor mudou, se algo está fechando.
 */

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

const COLLAPSE_MS = 280;

/**
 * Vira `true` quando o elemento aparece na tela, e não volta. Na troca de página
 * o navegador só avisa depois que ela termina de deslizar.
 */
export function useSeen<T extends Element>(): [RefObject<T>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !ref.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setSeen(true);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [seen]);
  return [ref, seen];
}

function Digit({ char, roll }: { char: string; roll: boolean }) {
  // Decidido ao nascer: quem já estava na tela não rola de novo.
  const [rolls] = useState(roll);
  return <span className={rolls ? 'digit-roll' : 'inline-block'}>{char}</span>;
}

/**
 * Número que rola só nos algarismos que mudaram. Não conta a partir do zero ao
 * abrir: movimento aqui quer dizer "isto acabou de mudar".
 */
export function RollingValue({ value }: { value: string }) {
  const first = useRef(value);
  const changed = useRef(false);
  if (value !== first.current) changed.current = true;
  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">
        {value.split('').map((char, i) => (
          <Digit key={`${i}-${char}`} char={char} roll={changed.current} />
        ))}
      </span>
    </>
  );
}

/** Texto que é riscado da esquerda para a direita quando a tarefa é concluída. */
export function Strike({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <span className="strike" data-done={done}>
      {children}
    </span>
  );
}

/** Frase que chega palavra por palavra. */
export function RisingWords({ text }: { text: string }) {
  return (
    <span>
      {text.split(' ').map((word, i) => (
        <span key={`${i}-${word}`}>
          {i > 0 ? ' ' : null}
          <span className="word-rise" style={{ '--i': i } as React.CSSProperties}>
            {word}
          </span>
        </span>
      ))}
    </span>
  );
}

/** Abre e fecha em altura. Fechado, o conteúdo sai do DOM. */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(open);
  const [expanded, setExpanded] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      // Dois quadros, para o navegador conhecer a altura zero antes de abrir.
      let second = 0;
      const first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => setExpanded(true));
      });
      return () => {
        cancelAnimationFrame(first);
        cancelAnimationFrame(second);
      };
    }
    setExpanded(false);
    const timer = setTimeout(() => setMounted(false), COLLAPSE_MS);
    return () => clearTimeout(timer);
  }, [open]);

  if (!mounted) return null;
  return (
    <div className="collapse-rows" data-open={expanded}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
