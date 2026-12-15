import { useState } from 'react';
import { GAME, campaignIds, campaigns } from '../content/game.ts';
import { comboMultiplier, currentCombo, globalXp, levelProgress, recommendedSprint, visibleTasks } from '../domain/engine.ts';
import { enabled, makeId, type SprintLength, type State } from '../domain/state.ts';
import { Companion } from './art.tsx';
import { useGame } from './game-context.tsx';
import { Field, Icon, Meter, PageTitle } from './primitives.tsx';

const secondsLeft = (sprint: State['activeSprint'], now: number) => !sprint ? 0 : sprint.endAt === null
  ? sprint.remaining : Math.max(0, Math.ceil((sprint.endAt - now) / 1000));

export function Sprint() {
  const game = useGame();
  const { state, day } = game;
  const recommended = recommendedSprint(state, day);
  const [picked, setPicked] = useState<SprintLength | null>(null);
  const [freeCampaign, setFreeCampaign] = useState<typeof campaignIds[number]>('study');
  const [cancel, setCancel] = useState(false);
  const tasks = visibleTasks(state, day);
  const candidates = [...tasks.main, ...tasks.bonus].filter((task) => task.doneOn !== day);
  const task = candidates.find((item) => item.id === game.selectedTask);
  const sprint = state.activeSprint;
  const duration = sprint?.duration ?? picked ?? recommended;
  const left = sprint ? secondsLeft(sprint, game.now) : duration * 60;
  const elapsed = duration * 60 - left;
  const ended = Boolean(sprint && left === 0);
  const running = Boolean(sprint?.endAt && !ended);
  const stage = GAME.evolutionLevels.filter((threshold) => threshold <= levelProgress(globalXp(state)).level).length;
  const combo = comboMultiplier(currentCombo(state, game.now));
  const text = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;

  function start() {
    const now = Date.now();
    game.commit((previous) => previous.activeSprint ? previous : ({
      ...previous, activeSprint: {
        id: makeId(), taskId: task?.id ?? '', campaign: task?.campaignId ?? freeCampaign, title: task?.title ?? 'Sprint liber',
        duration, remaining: duration * 60, endAt: now + duration * 60_000,
      },
    }));
    game.showToast(state.settings.messages === 'off' || !enabled(state, 'companion') ? 'Sprint început.' : game.message('sprintStart'));
  }

  function toggle() {
    const now = Date.now();
    game.commit((previous) => {
      if (!previous.activeSprint) return previous;
      const active = previous.activeSprint;
      const remaining = secondsLeft(active, now);
      if (!remaining) return previous;
      const onPause = active.endAt === null;
      const pausedAt = previous.combo.pausedAt;
      return {
        ...previous, activeSprint: { ...active, remaining, endAt: onPause ? now + remaining * 1000 : null },
        combo: { ...previous.combo, pausedAt: onPause ? null : now, lastAt: onPause && pausedAt ? previous.combo.lastAt + now - pausedAt : previous.combo.lastAt },
      };
    });
  }

  function clear(previous: State): State {
    const pausedAt = previous.combo.pausedAt;
    return {
      ...previous, activeSprint: null, combo: {
        ...previous.combo, pausedAt: null, lastAt: pausedAt ? previous.combo.lastAt + Date.now() - pausedAt : previous.combo.lastAt,
      },
    };
  }

  function finish() {
    if (!sprint || elapsed < 60) return;
    game.record({
      id: sprint.id, metric: 'sprint', amount: Math.floor(elapsed / 60), campaign: sprint.campaign, fullSprint: ended,
    }, ended ? 'Ai încheiat sprintul!' : 'Am salvat timpul de concentrare.', clear, 'sprintEnd');
    setCancel(false);
  }

  return <div>
    <PageTitle title="Sprint" description={game.season.phase === 'preseason' ? 'Un sprint de probă pentru expediție.' : 'Un lucru pe rând, pentru câteva minute.'}>
      <button className="button ghost" onClick={() => game.go('azi')}><Icon name="back" size={17}/> Înapoi la Azi</button>
    </PageTitle>
    <div className="sprint-layout">
      <section className="panel sprint-panel">
        <div className="sprint-title"><Icon name="timer" size={20}/><h2>{sprint?.title ?? task?.title ?? 'Sprint liber'}</h2></div>
        <div className="countdown" role="timer" aria-label="Timp rămas" data-tour-target="timer">
          <svg viewBox="0 0 230 230" aria-hidden="true"><circle className="timer-track" cx="115" cy="115" r="104"/><circle className="timer-progress" cx="115" cy="115" r="104" pathLength="100" strokeDasharray={`${left / (duration * 60) * 100} 100`} transform="rotate(-90 115 115)"/></svg>
          <strong>{text}</strong><span>{ended ? 'GATA' : running ? 'CONCENTRARE' : sprint ? 'PAUZĂ' : 'MINUTE'}</span>
        </div>
        {!sprint && <>
          <div className="segmented" aria-label="Durata sprintului">{GAME.sprintLengths.map((length) => <button key={length} type="button" aria-pressed={duration === length} onClick={() => setPicked(length)}>{length} min</button>)}</div>
          <p className="subtle tight">Sugestie pentru azi · {recommended} min</p>
        </>}
        <div className="group sprint-controls">
          {!sprint && <button className="button primary" onClick={start}><Icon name="timer" size={18}/> Pornește sprintul</button>}
          {sprint && !ended && <button className="button secondary" onClick={toggle}>{running ? 'Pauză' : 'Continuă'}</button>}
          {sprint && <button className="button primary" disabled={elapsed < 60} onClick={finish}>{ended ? 'Încheie sprintul' : 'Salvează și încheie'}</button>}
        </div>
        {sprint && !ended && <div className="cancel-sprint">
          {cancel ? <><span>Închizi sprintul fără să salvezi minutele?</span><button className="button ghost small" onClick={() => { game.commit(clear); setCancel(false); }}>Închide</button><button className="button ghost small" onClick={() => setCancel(false)}>Înapoi</button></>
            : <button className="button ghost small" onClick={() => setCancel(true)}>Renunță la sprint</button>}
        </div>}
        {sprint && !ended && elapsed < 60 && <p className="subtle tight">Poți salva timpul după primul minut.</p>}
        {ended && <p className="subtle" role="status">Cronometrul s-a oprit. Încheie sprintul când ești gata.</p>}
      </section>
      <aside className="sprint-sidebar">
        {enabled(state, 'companion') && <section className="panel sidebar-card sprint-friend">
          <Companion settings={state.settings} equipped={state.equipped} stage={stage} mood={ended ? 'excited' : 'sleepy'} className={running ? 'breathe' : ''}/>
          <h2>{state.settings.name} stă cu tine</h2>
          {state.settings.messages !== 'off' && <p>{game.message(game.evening ? 'windDown' : ended ? 'sprintEnd' : 'sprintStart')}</p>}
        </section>}
        {!sprint && <section className="panel sidebar-card stack">
          <Field label="Pentru ce faci sprintul?"><select value={task?.id ?? ''} onChange={(event) => game.setSelectedTask(event.target.value)}><option value="">Sprint liber</option>{candidates.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></Field>
          {!task && <Field label="Campanie"><select value={freeCampaign} onChange={(event) => setFreeCampaign(event.target.value as typeof freeCampaign)}>{campaignIds.map((id) => <option key={id} value={id}>{campaigns[id].name}</option>)}</select></Field>}
          {task?.firstStep && <p className="mini-note"><Icon name="sparkle" size={16}/> {task.firstStep}</p>}
        </section>}
        {enabled(state, 'combo') && <section className="panel sidebar-card">
          <div className="meter-label"><h2>Flux</h2><strong>×{combo.toFixed(2).replace('.', ',')}</strong></div>
          <Meter value={combo - 1} max={GAME.comboMax - 1} label="Multiplicator de flux"/>
          <p className="subtle tight">{state.combo.pausedAt ? 'Fluxul e în pauză cu tine.' : 'Misiunile și sprinturile legate îți dau avânt.'}</p>
        </section>}
      </aside>
    </div>
  </div>;
}
