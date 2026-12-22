/**
 * Menu do topo: a barra branca se abre em volta da página atual, que se solta
 * como uma gota verde, e os vizinhos da anterior se juntam de novo.
 *
 * O fundo é uma segunda fileira, com as mesmas medidas, atrás dos links. Cada
 * item tem ali uma célula que só muda de recorte; o filtro funde as que se
 * encostam. Os textos ficam fora do filtro e nunca saem do lugar.
 */

import { NavLink, useLocation } from 'react-router-dom';
import { cx } from '@/components/ui';

export interface NavEntry {
  to: string;
  label: string;
  end: boolean;
}

const ROW = 'flex items-center gap-0.5 p-1.5 xl:gap-1';
const ITEM = 'relative whitespace-nowrap px-3 py-2.5 text-[13px] font-medium xl:px-5 xl:text-[14px]';

export default function MainNav({ items }: { items: NavEntry[] }) {
  const { pathname } = useLocation();
  const active = items.findIndex((item) =>
    item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
  /** Como termina cada lado da célula: ponta da barra, junto do vizinho ou solto. */
  const side = (index: number, neighbour: number) => {
    if (index === active) return 'drop';
    if (neighbour < 0 || neighbour >= items.length) return 'end';
    return neighbour === active ? 'apart' : 'joined';
  };

  return (
    <nav aria-label="Navegação principal" className="nav-bar relative hidden lg:block">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <filter id="nav-goo" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
          <feColorMatrix
            in="blur"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"
            result="goo"
          />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </svg>

      <div aria-hidden="true" className={cx(ROW, 'nav-goo absolute inset-0')}>
        {items.map((item, index) => (
          <span key={item.to} data-label={item.label} className={cx(ITEM, 'nav-ghost')}>
            <span
              className="nav-cell"
              data-active={index === active}
              data-left={side(index, index - 1)}
              data-right={side(index, index + 1)}
            />
          </span>
        ))}
      </div>

      <div className={cx(ROW, 'relative')}>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cx(
                ITEM,
                'nav-link rounded-full',
                isActive ? 'text-white' : 'is-idle text-ink/75 hover:text-ink',
              )
            }
          >
            <span className="relative">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
