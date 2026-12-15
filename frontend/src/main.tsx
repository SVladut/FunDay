import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/manrope';
import '@fontsource-variable/outfit';
import { APP_NAME, GAME, type CampaignId } from './content/game.ts';
import { navigation, storageMessages, type Route } from './content/strings.ts';
import { globalXp, levelProgress } from './domain/engine.ts';
import { enabled } from './domain/state.ts';
import { Companion } from './ui/art.tsx';
import { Campaigns } from './ui/campaigns.tsx';
import { Dialogs } from './ui/dialogs.tsx';
import { useGame } from './ui/game-context.tsx';
import { AccountGate } from './account/account-ui.tsx';
import { CharacterPicker, GuidedTour } from './ui/onboarding.tsx';
import { Icon, Meter } from './ui/primitives.tsx';
import { Collection, Rewards, StoryMap, Week } from './ui/progress.tsx';
import { UpdateNotice } from './ui/pwa.tsx';
import { SettingsPage } from './ui/settings.tsx';
import { Sprint } from './ui/sprint.tsx';
import { Today } from './ui/today.tsx';
import './styles.css';
import './ui/onboarding.css';

const primary = ['azi', 'sprint', 'campanii', 'harta', 'colectie', 'recompense', 'saptamana'];
const mobileTabs = ['azi', 'sprint', 'campanii', 'colectie'];

function Brand() {
  return <a href="#azi" className="brand" aria-label={`${APP_NAME} · Azi`}><span className="brand-icon"><Icon name="sparkle" size={22}/></span><strong>{APP_NAME}</strong></a>;
}

function NavLink({ id, compact = false }: { id: Route; compact?: boolean }) {
  const game = useGame();
  const link = navigation.find((item) => item.id === id);
  if (!link) return null;
  return <a className={`nav-link ${game.route === id ? 'active' : ''} ${compact ? 'compact' : ''}`} href={`#${id}`} aria-current={game.route === id ? 'page' : undefined}>
    <Icon name={link.icon} size={20}/><span>{link.name}</span>
  </a>;
}

function Shell() {
  const game = useGame();
  const { state, season } = game;
  const plain = state.settings.plain;
  const route = plain && game.route !== 'setari' ? 'azi' : game.route;
  const [mapRegion, setMapRegion] = useState<CampaignId | null>(null);
  const [editingCharacter, setEditingCharacter] = useState(false);
  const player = levelProgress(globalXp(state));
  const stage = GAME.evolutionLevels.filter((threshold) => threshold <= player.level).length;
  const active = season.active;
  const levelOn = enabled(state, 'xp');
  const asideRoutes = plain ? ['azi'] : primary.filter((item) => item !== 'harta' || enabled(state, 'story')).filter((item) => item !== 'colectie' || enabled(state, 'collection')).filter((item) => item !== 'recompense' || enabled(state, 'rewards') || enabled(state, 'scroll') || enabled(state, 'chests'));
  useEffect(() => {
    document.documentElement.dataset.theme = state.settings.theme;
    if (active) {
      document.documentElement.style.setProperty('--season-hero', active.palette.darkBackground);
      document.documentElement.style.setProperty('--season-gold', active.palette.accent);
      document.documentElement.style.setProperty('--season-ice', active.palette.primary);
      document.documentElement.style.setProperty('--season-light', active.palette.background);
    } else {
      for (const token of ['--season-hero', '--season-gold', '--season-ice', '--season-light']) document.documentElement.style.removeProperty(token);
    }
  }, [state.settings.theme, active]);

  return <>{!state.onboarding || editingCharacter ? <CharacterPicker onClose={editingCharacter ? () => {
    setEditingCharacter(false);
    game.go('setari', true);
  } : undefined}/> : <div className={`app-shell ${plain ? 'plain' : ''}`}>
    <a className="skip-link" href="#app-content">Sari la conținut</a>
    <aside className="rail">
      <Brand/>
      <nav className="main-nav" aria-label="Navigare principală">
        {asideRoutes.map((id) => <NavLink key={id} id={id as Route}/>)}
      </nav>
      <div className="rail-bottom">
        {levelOn && <section className="rail-level" aria-label="Nivelul Dianei">
          <div className="side-heading"><span className="level-icon"><Icon name="zap" size={16}/></span><div><strong>Nivel {player.level}</strong><p>{player.current} / {player.required} XP</p></div></div>
          <Meter value={player.current} max={player.required} label="Experiență globală"/>
        </section>}
        <nav aria-label="Preferințe"><NavLink id="setari"/></nav>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="mobile-brand"><Brand/></div>
        <div className="breadcrumb"><span>Aventura mea</span><Icon name="chevron" size={14}/><strong>{navigation.find((item) => item.id === route)?.name}</strong></div>
        <div className="top-actions">
          {enabled(state, 'chests') && state.pendingChests.length > 0 && <button className="button ghost icon-button" aria-label={`Cufere disponibile: ${state.pendingChests.length}`} onClick={() => game.setDialog({ kind: 'chests' })}><Icon name="gift" size={19}/></button>}
          {levelOn && <span className="player-pill"><Icon name="zap" size={15}/> Nivel {player.level}</span>}
          <button className="profile" aria-label="Deschide setările" onClick={() => game.go('setari')}>
            {enabled(state, 'companion') ? <Companion settings={state.settings} equipped={state.equipped} stage={stage}/> : 'D'}
          </button>
        </div>
      </header>
      <main className="content" id="app-content" tabIndex={-1}>
        {game.issue && <p className="storage-banner" role="status"><Icon name="help" size={18}/>{storageMessages[game.issue]}</p>}
        {route === 'azi' && <Today/>}
        {route === 'sprint' && <Sprint/>}
        {route === 'campanii' && <Campaigns initial={null} showMap={(region) => { setMapRegion(region); game.go('harta'); }}/>}
        {route === 'harta' && <StoryMap region={mapRegion}/>}
        {route === 'colectie' && <Collection/>}
        {route === 'recompense' && <Rewards/>}
        {route === 'saptamana' && <Week key={game.day}/>}
        {route === 'setari' && <SettingsPage onEditCharacter={() => { setEditingCharacter(true); window.scrollTo(0, 0); }}/>}
      </main>
    </div>
    <nav className="mobile-nav" aria-label="Navigare pe telefon">
      {(plain ? ['azi', 'setari'] : mobileTabs.filter((id) => id !== 'colectie' || enabled(state, 'collection'))).map((id) => <NavLink key={id} id={id as Route} compact/>)}
      {!plain && <button className="nav-link compact more-nav" aria-haspopup="dialog" onClick={() => game.setDialog({ kind: 'more' })}><Icon name="menu" size={21}/><span>Mai multe</span></button>}
    </nav>
    <div className="toast-region" aria-live="polite">{game.toast.text && <div className="toast panel" key={game.toast.id}><Icon name="sparkle" size={19}/>{game.toast.text}</div>}</div>
    <Dialogs/>
    {state.tourStep && <GuidedTour/>}
  </div>}
    <UpdateNotice/>
  </>;
}

createRoot(document.getElementById('root')!).render(<AccountGate><Shell/></AccountGate>);
