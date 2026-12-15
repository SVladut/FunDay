import { useState } from 'react';
import { GAME } from '../content/game.ts';
import { activeCampaigns, campaignFor } from '../domain/campaigns.ts';
import { formatDay } from '../domain/calendar.ts';
import { bossStatus, consistentWeeks, getQuests, globalXp, levelProgress, shouldSplit, visibleTasks, weeklyConsistency } from '../domain/engine.ts';
import { done } from '../domain/engine.ts';
import { enabled, type Task } from '../domain/state.ts';
import { allSeasons } from '../domain/seasons.ts';
import { BossArt, Companion, WinterArt } from './art.tsx';
import { useGame } from './game-context.tsx';
import { Empty, Field, Icon, IconTile, Meter, PageTitle, SectionTitle } from './primitives.tsx';

type TodayTask = Task & { tinyStep?: true };

function TaskRow({ task, plain }: { task: TodayTask; plain: boolean }) {
  const game = useGame();
  const [menu, setMenu] = useState(false);
  const campaign = campaignFor(game.state, task.campaignId);
  const finished = task.tinyStep ? game.state.events.some((event) => event.id === `tiny-${task.id}-${game.day}`) : done(task, game.day);
  return <article className={`task-row ${finished ? 'completed' : ''} ${game.highlight === task.id ? 'chosen' : ''}`} id={`task-${task.id}`} tabIndex={-1}>
    <div className="task-main">
      <IconTile name={campaign.icon} color={campaign.color}/>
      <div className="task-text"><h3>{task.title}</h3>{task.firstStep && <p>{task.firstStep}</p>}
        <div className="task-meta"><span className={`campaign-label ${campaign.color}`}>{campaign.name}</span><span className="task-dot"/> <span><Icon name="clock" size={13}/> {task.durationMin} min</span></div>
      </div>
      <button className="task-check" type="button" aria-label={finished ? `Bifată: ${task.title}` : `Bifează: ${task.title}`} disabled={finished} onClick={() => game.completeTask(task, task.tinyStep)}><Icon name="check" size={18}/></button>
      {!finished && !task.tinyStep && <button className="text-icon task-menu-button" type="button" aria-label={`Opțiuni pentru ${task.title}`} aria-expanded={menu} onClick={() => setMenu(!menu)}>⋯</button>}
    </div>
    {menu && !finished && <div className="task-options">
      <button className="button small ghost" onClick={() => { setMenu(false); game.setDialog({ kind: 'task', task }); }}>Editează</button>
      <button className="button small ghost" onClick={() => { setMenu(false); game.startSprint(task.id); }}>Sprint</button>
      <button className="button small ghost" onClick={() => {
        game.commit((previous) => ({ ...previous, tasks: previous.tasks.map((item) => item.id === task.id ? { ...item, skipCount: item.skipCount + (item.skippedOn === game.day ? 0 : 1), skippedOn: game.day } : item) }));
        game.showToast('Am pus misiunea deoparte pentru azi.');
      }}>Mai târziu</button>
    </div>}
    {!plain && enabled(game.state, 'adaptive') && shouldSplit(task) && !finished && <div className="split-line"><span>Facem doar primul pas?</span><button className="button small ghost" onClick={() => game.splitTask(task)}>Creează un pas mic</button></div>}
  </article>;
}

export function SeasonHero() {
  const game = useGame();
  const { state, season } = game;
  const active = season.active;
  const isPre = season.phase === 'preseason';
  const stage = GAME.evolutionLevels.filter((threshold) => threshold <= levelProgress(globalXp(state)).level).length;
  const companion = enabled(state, 'companion');
  const seasonName = active?.name ?? (isPre ? allSeasons[0]?.name ?? 'Pregătim expediția' : 'Între sezoane');
  const message = game.evening ? 'Un popas liniștit înainte de somn.' : enabled(state, 'comeback') && state.comeback === game.day && companion && state.settings.messages !== 'off'
    ? game.message('comeback') : active?.tagline ?? (isPre ? 'O aventură de iarnă, cu pași mici și recompense pe bune.' : 'Un popas între aventuri. Colecția te așteaptă.');
  return <section className="season-hero" aria-label="Sezon">
    <WinterArt>{companion && <Companion settings={state.settings} equipped={state.equipped} stage={stage} mood={game.evening ? 'sleepy' : game.reaction ? 'excited' : 'happy'} className="hero-companion"/>}</WinterArt>
    <div className="hero-content">
      <span className="hero-badge"><Icon name="snow" size={15}/>{isPre ? 'PRE-SEZON' : active ? `ZIUA ${season.day} DIN 21` : 'ÎNTRE SEZOANE'}</span>
      <h2>{seasonName}</h2>
      <p>{message}</p>
      <div className="hero-actions">
        <button className="button hero-button" onClick={() => game.setDialog({ kind: 'season' })}>{isPre ? 'Descoperă sezonul' : active ? 'Vezi expediția' : 'Vezi recapitularea'} <Icon name="arrow" size={16}/></button>
        {(active || season.next) && <span className="hero-date"><Icon name="clock" size={15}/>{active ? `${season.remaining} zile în sezon` : isPre && season.next ? `Începe pe ${formatDay(season.next.startDate, { day: 'numeric', month: 'long' })}` : season.remaining > 0 ? `Peste ${season.remaining} zile` : 'Urmează un sezon nou'}</span>}
      </div>
    </div>
  </section>;
}

export function ScrollCard() {
  const game = useGame();
  return <section className="panel sidebar-card scroll-card" data-tour-target="scroll">
    <div className="side-heading"><IconTile name="scroll" color="violet"/><div><h2>Credit de scroll</h2><p>Tu alegi când îl folosești.</p></div></div>
    <div className="scroll-balance"><strong>{game.state.scrollCredit}</strong> <span>min disponibile</span></div>
    <button className="button secondary wide" onClick={() => game.setDialog({ kind: 'scroll' })}>Vreau să dau scroll <Icon name="arrow" size={16}/></button>
  </section>;
}

function BossCard() {
  const game = useGame();
  const boss = bossStatus(game.state, game.day);
  const practice = game.season.phase === 'preseason';
  return <section className="panel sidebar-card boss-card">
    <div className="side-heading"><BossArt variant={boss.art}/><div><h2>{practice ? 'Scrollzilla' : boss.name}</h2><p>{practice ? 'Adversarul din expediție' : 'Adversarul săptămânii'}</p></div></div>
    <div className="meter-label"><span>{practice ? 'Se trezește în Sezonul 1' : boss.won ? 'Se odihnește după întâlnire' : 'Energie'}</span><strong>{boss.remaining} / {boss.max}</strong></div>
    <Meter value={boss.remaining} max={boss.max} color="rose" label="Energia lui Scrollzilla"/>
    {!practice && <p className="subtle tight">Minutele de concentrare îi topesc gheața.</p>}
  </section>;
}

function QuestCard() {
  const game = useGame();
  const quests = getQuests(game.state, game.day);
  const practice = game.season.phase === 'preseason';
  return <section className="panel sidebar-card quest-card">
    <SectionTitle title={practice ? 'Primii pași' : 'Misiunile de azi'} icon="target"><span className="count-badge">{quests.daily.filter((item) => item.complete).length}/{quests.daily.length}</span></SectionTitle>
    {quests.daily.map(({ quest, key, progress, complete }) => <div className="quest-line" key={key}>
      <span className={`quest-check ${complete ? 'checked' : ''}`}><Icon name={complete ? 'check' : 'sparkle'} size={15}/></span>
      <span><strong>{quest.name}</strong><small>{quest.detail}</small></span><span className="quest-count">{Math.min(progress, quest.target)}/{quest.target}</span>
    </div>)}
    {game.evening && <p className="mini-note"><Icon name="moon" size={14}/> Misiunile se odihnesc până dimineață.</p>}
    {!practice && !game.evening && <div className="daily-challenge"><Icon name="zap" size={16}/><div><strong>Provocarea zilei</strong><p>{quests.challenge.quest.detail}</p></div><span className="count-badge">{quests.challenge.complete ? 'Gata' : enabled(game.state, 'xp') ? `+${GAME.xp.challenge} XP` : `${Math.min(quests.challenge.progress, quests.challenge.quest.target)}/${quests.challenge.quest.target}`}</span></div>}
  </section>;
}

export function Today() {
  const game = useGame();
  const { state, day } = game;
  const tasks = visibleTasks(state, day);
  const availableCampaigns = activeCampaigns(state);
  const gentle = state.badDays.includes(day);
  const plain = state.settings.plain;
  const consistency = weeklyConsistency(state, day);
  const date = formatDay(day);
  const finished = tasks.main.filter((task) => done(task, day) || ('tinyStep' in task && state.events.some((item) => item.id === `tiny-${task.id}-${day}`))).length;
  const companionMessage = game.evening ? 'windDown' : gentle ? 'badDay' : game.reaction ?? (enabled(state, 'comeback') && state.comeback === day ? 'comeback' : 'morning');
  return <div className="today">
    <PageTitle title={plain ? 'Lista de azi' : 'Bună, Diana!'} description={date.charAt(0).toUpperCase() + date.slice(1)}>
      {!plain && <button className={`button ghost gentle-button ${gentle ? 'selected' : ''}`} data-tour-target="gentle" aria-pressed={gentle} onClick={() => {
        game.commit((previous) => ({ ...previous, badDays: gentle ? previous.badDays.filter((item) => item !== day) : [...previous.badDays, day] }));
        game.showToast(gentle ? 'Ai revenit la lista obișnuită.' : game.message('badDay'));
      }}><Icon name="heart" size={17}/> {gentle ? 'Zi blândă activă' : 'Zi mai grea?'}</button>}
    </PageTitle>
    {!plain && <SeasonHero/>}
    <div className={`today-grid ${plain ? 'plain-grid' : ''}`}>
      <div className="today-main">
        <SectionTitle title={plain ? 'Sarcini' : 'Misiunile tale'}>
          <div className="group">
            {enabled(state, 'dice') && <button className="button ghost small dice-button" onClick={game.randomTask}><Icon name="dice" size={17}/> Dă cu zarul</button>}
            <button className="button ghost small" onClick={() => game.setDialog({ kind: 'task' })}><Icon name="plus" size={17}/> Adaugă</button>
          </div>
        </SectionTitle>
        {availableCampaigns.length > 1 && <div className="task-filter"><Field label="Filtrează după campanie">
          <select value={availableCampaigns.some((item) => item.id === state.taskCampaignFilter) ? state.taskCampaignFilter ?? '' : ''} onChange={(event) => {
            game.setSelectedTask('');
            game.commit((previous) => ({ ...previous, taskCampaignFilter: event.target.value || null }));
          }}><option value="">Toate campaniile</option>{availableCampaigns.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        </Field></div>}
        {!plain && <div className="task-section-meta"><span>{gentle ? 'Pași mici' : 'PRINCIPALE'}</span><span>{finished} din {tasks.main.length} gata</span></div>}
        <div className="task-list" data-tour-target="tasks">{tasks.main.map((task) => <TaskRow key={task.id} task={task} plain={plain}/>)}</div>
        {!tasks.main.length && <Empty text="Ai loc pentru o misiune când îți vine o idee."/>}
        {tasks.bonus.length > 0 && <><div className="task-section-meta bonus-meta"><span>{plain ? 'Opționale' : gentle ? 'Un popas' : 'BONUS'}</span><span>{!gentle && !plain && 'Doar dacă ai chef'}</span></div>
          <div className="task-list">{tasks.bonus.map((task) => <TaskRow key={task.id} task={task} plain={plain}/>)}</div></>}
        <div className="task-footer">
          {!plain && <button className="button primary sprint-button" onClick={() => game.startSprint(game.selectedTask)}><Icon name="timer" size={19}/> Start sprint <Icon name="arrow" size={18}/></button>}
          <button className="button ghost small" onClick={() => game.setDialog({ kind: 'tasks' })}>Toate sarcinile <Icon name="chevron" size={16}/></button>
        </div>
      </div>
      {!plain && <aside className="today-aside" aria-label="Progresul zilei">
        {enabled(state, 'companion') && state.settings.messages !== 'off' && (state.settings.messages === 'all' || game.reaction) && <section className="panel side-note">
          <span className="note-icon"><Icon name={game.evening ? 'moon' : 'sparkle'} size={21}/></span>
          <div><h2>{state.settings.name} îți ține companie</h2><p key={companionMessage}>{game.message(companionMessage)}</p></div>
        </section>}
        {enabled(state, 'scroll') && <ScrollCard/>}
        {enabled(state, 'boss') && <BossCard/>}
        {enabled(state, 'quests') && <QuestCard/>}
        {game.evening && enabled(state, 'scroll') && <button className="button ghost wide" onClick={() => game.go('saptamana')}><Icon name="moon" size={16}/> Cât ai scrollat azi?</button>}
        {enabled(state, 'consistency') && <section className="panel sidebar-card">
          <div className="side-heading"><IconTile name="zap" color="gold"/><div><h2>Ritmul săptămânii</h2><p>{consistency.days} / {GAME.weeklyGoal} zile cu câte un pas</p></div></div>
          <Meter value={consistency.days} max={GAME.weeklyGoal} label="Ritm săptămânal" color="gold"/>
          <p className="subtle tight">Săptămâni în ritmul tău · {consistentWeeks(state, day)}</p>
          {consistency.freeze && <p className="subtle tight">Pauza de rezervă îți păstrează ritmul.</p>}
        </section>}
      </aside>}
    </div>
  </div>;
}
