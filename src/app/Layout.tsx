/**
 * Shell da aplicação: header com logo, navegação central, sino e avatar.
 *
 * O logo é a imagem original fornecida, sem redesenho — só o recorte da
 * margem branca via object-fit, acompanhado do texto LEARNING HUB.
 */

import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu as MenuIcon, Settings, X } from 'lucide-react';
import logoUrl from '@/assets/logo-original.jpg';
import { useStore } from '@/app/store';
import MainNav from '@/app/MainNav';
import QuickActions from '@/app/QuickActions';
import { cx, NoticeBar, Button } from '@/components/ui';
import SettingsDialog from '@/features/settings/SettingsDialog';
import { ProfileAvatar, initialsOf } from '@/features/profile/ProfilePage';
import FocusWatcher from '@/features/timer/FocusWatcher';
import RewardWatcher from '@/features/profile/RewardWatcher';
import NotificationsPanel from '@/features/notifications/NotificationsPanel';
import { useReminders } from '@/features/notifications/useReminders';

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/roadmaps', label: 'Roadmaps', end: false },
  { to: '/calendar', label: 'Calendário', end: false },
  { to: '/library', label: 'Biblioteca', end: false },
  { to: '/progress', label: 'Progresso', end: false },
  { to: '/notes', label: 'Notas', end: false },
];

/** Cinco botões precisam caber ao lado do logo até em 320px. */
const ROUND =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-[var(--shadow-float)] max-[359px]:h-10 max-[359px]:w-10 sm:h-[46px] sm:w-[46px]';

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const profile = useStore((s) => s.profile);
  const accountName = useStore((s) => s.settings.name);
  const demoMode = useStore((s) => s.settings.demoMode);
  const disableDemo = useStore((s) => s.disableDemo);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const reminders = useReminders();

  useEffect(() => {
    setMobileOpen(false);
    setBellOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>

      <div className="mx-auto w-full max-w-[var(--shell-max)] px-5 py-6 md:px-10 md:py-8 lg:px-12">
        <header className="no-print mb-7 flex items-center justify-between gap-1 sm:gap-4">
          {/* Logo original dentro de pill com borda fina. Entre 1024 e 1099 o nome
              sai para o menu e os botões caberem na mesma linha. */}
          <NavLink
            to="/"
            className="flex h-[52px] shrink-0 items-center gap-2.5 rounded-full border border-border bg-white/90 px-[6px] shadow-[var(--shadow-float)] transition-colors hover:border-ink/20 sm:pl-2 sm:pr-5 lg:max-[1099px]:px-[6px]"
          >
            <img
              src={logoUrl}
              alt=""
              width={38}
              height={38}
              className="h-[38px] w-[38px] rounded-full object-cover"
            />
            <span className="hidden text-[14px] font-semibold tracking-[0.08em] text-ink sm:inline lg:max-[1099px]:hidden">
              LEARNING HUB
            </span>
            <span className="sr-only">Learning Hub — ir para o dashboard</span>
          </NavLink>

          {/* Navegação central. Aparece a partir de 1024px: entre 1024 e 1280
              ela cabe com espaçamento mais curto, e esconder o menu inteiro
              nessa faixa deixava a tela sem navegação sem necessidade. */}
          <MainNav items={NAV} />

          <div className="relative flex shrink-0 items-center gap-1 sm:gap-2.5">
            <QuickActions buttonClass={ROUND} />
            <div className="relative">
              <button
                type="button"
                aria-label={
                  reminders.length
                    ? `Lembretes: ${reminders.length} pendente${reminders.length > 1 ? 's' : ''}`
                    : 'Lembretes'
                }
                aria-expanded={bellOpen}
                onClick={() => setBellOpen((v) => !v)}
                className={cx(
                  ROUND,
                  'relative border border-border bg-white text-ink transition-colors hover:border-ink/25',
                )}
              >
                <Bell
                  size={19}
                  strokeWidth={1.8}
                  aria-hidden="true"
                  className={cx('hover-swing', reminders.length > 0 && 'bell-ring')}
                />
                {reminders.length > 0 ? (
                  <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-pink ring-2 ring-white" />
                ) : null}
              </button>
              {bellOpen ? (
                <NotificationsPanel reminders={reminders} onClose={() => setBellOpen(false)} />
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Configurações da conta"
              className={cx(
                ROUND,
                'border border-border bg-white text-ink transition-colors hover:border-ink/25',
              )}
            >
              <Settings size={19} strokeWidth={1.8} aria-hidden="true" className="hover-turn" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/perfil')}
              aria-label="Meu perfil"
              className={cx(ROUND, 'overflow-hidden bg-sage-soft text-[13px] transition-colors hover:bg-sage')}
            >
              <ProfileAvatar
                id={profile.avatarId}
                initials={initialsOf(profile.displayName.trim() || accountName)}
              />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileOpen}
              className={cx(ROUND, 'border border-border bg-white text-ink lg:hidden')}
            >
              {mobileOpen ? (
                <X size={19} aria-hidden="true" />
              ) : (
                <MenuIcon size={19} aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Navegação mobile/tablet */}
        {mobileOpen ? (
          <nav
            aria-label="Navegação principal"
            className="pop-in mb-6 grid grid-cols-2 gap-2 rounded-[20px] border border-border-soft bg-surface p-3 shadow-[var(--shadow-card)] sm:grid-cols-3 lg:hidden"
          >
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cx(
                    'rounded-full px-4 py-3 text-center text-[14px] font-medium transition-colors',
                    isActive ? 'bg-green-deep text-white' : 'bg-white text-ink/80 hover:text-ink',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        ) : null}

        {demoMode ? (
          <div className="mb-5">
            <NoticeBar
              action={
                <Button size="sm" variant="secondary" onClick={disableDemo}>
                  <X size={14} aria-hidden="true" /> Sair da demonstração
                </Button>
              }
            >
              <strong className="font-medium">Modo demonstração.</strong> Os números desta tela são
              ilustrativos e não refletem seu estudo real.
            </NoticeBar>
          </div>
        ) : null}

        <main id="conteudo">
          {/* A chave refaz a página a cada rota, para a entrada tocar também de
              uma atividade para a outra, que usam o mesmo componente. */}
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>

        <footer className="no-print mt-12 pb-4 text-center text-[12px] text-faint">
          Conteúdo importado de roadmaps/figma.md e roadmaps/english.md. Dados salvos apenas neste
          navegador.
        </footer>
      </div>

      <FocusWatcher />
      <RewardWatcher />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
