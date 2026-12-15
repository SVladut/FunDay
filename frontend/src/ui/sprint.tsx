import { useState } from 'react';
import { GAME } from '../content/game.ts';
import { activeCampaigns } from '../domain/campaigns.ts';
import { done, dueTasks, recommendedSprint } from '../domain/engine.ts';
import { extendSprint, minuteMs, sprintDuration, sprintReadout, toggleSprint } from '../domain/sprint.ts';
import { enabled, makeId, type State } from '../domain/state.ts';
import { Companion } from './art.tsx';
import { useGame } from './game-context.tsx';
import { Field, Icon, PageTitle } from './primitives.tsx';

export function Sprint() {
  const game = useGame();
  const { state, day } = game;
  const [picked, setPicked] = useState<string>();
  const [stopwatch, setStopwatch] = useState(false);
  const [freeCampaign, setFreeCampaign] = useState('');
  const [cancel, setCancel] = useState(false);
  const campaigns = activeCampaigns(state);
  const campaign = campaigns.find((item) => item.id === freeCampaign) ?? campaigns[0];
  const candidates = dueTasks(state, day).filter((task) => !done(task, day));
  const task = candidates.find((item) => item.id === game.selectedTask);
  const sprint = state.activeSprint;
  const suggested = task?.durationMin ?? recommendedSprint(state, day);
  const duration = Number(picked ?? suggested);
  const valid = sprintDuration(duration);
  const readout = sprint ? sprintReadout(sprint, game.now) : null;
  const elapsed = Math.floor((readout?.elapsed ?? 0) / minuteMs);
  const countUp = sprint ? sprint.duration === null : stopwatch;
  const seconds = countUp ? Math.floor((readout?.elapsed ?? 0) / 1000)
    : Math.ceil((readout?.remaining ?? (valid ? duration * minuteMs : 0)) / 1000);
  const time = [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
  const progress = sprint?.duration ? seconds / (sprint.duration * 60) * 100 : countUp ? Math.min(100, elapsed * 4) : 100;

  function start() {
    if (!stopwatch && !valid) return;
    game.commit((previous) => previous.activeSprint ? previous : ({
      ...previous, activeSprint: {
        id: makeId(), taskId: task?.id ?? '', campaign: task?.campaignId ?? campaign?.id ?? 'free', title: task?.title ?? 'Sprint liber',
        duration: stopwatch ? null : duration, elapsedMs: 0, startedAt: Date.now(),
      },
      settings: stopwatch ? previous.settings : { ...previous.settings, recentDurations: [duration, ...previous.settings.recentDurations.filter((item) => item !== duration)].slice(0, 4) },
    }));
    game.showToast(state.settings.messages === 'off' || !enabled(state, 'companion') ? 'Sprint început.' : game.message('sprintStart'));
  }

  function toggle() {
    const now = Date.now();
    game.commit((previous) => {
      if (!previous.activeSprint) return previous;
      const activeSprint = toggleSprint(previous.activeSprint, now);
      if (activeSprint === previous.activeSprint) return previous;
      const { pausedAt, lastAt } = previous.combo;
      return { ...previous, activeSprint, combo: { ...previous.combo, pausedAt: activeSprint.startedAt === null ? now : null,
        lastAt: activeSprint.startedAt !== null && pausedAt !== null ? lastAt + now - pausedAt : lastAt } };
    });
  }

  function clear(previous: State): State {
    const { pausedAt, lastAt } = previous.combo;
    return { ...previous, activeSprint: null, combo: { ...previous.combo, pausedAt: null, lastAt: pausedAt === null ? lastAt : lastAt + Date.now() - pausedAt } };
  }

  function finish() {
    if (!sprint) return;
    const current = sprintReadout(sprint, Date.now());
    const minutes = Math.floor(current.elapsed / minuteMs);
    if (minutes < 1) return;
    game.record({ id: sprint.id, taskId: sprint.taskId || undefined, metric: 'sprint', amount: minutes, campaign: sprint.campaign },
      current.ended ? 'Ai încheiat sprintul!' : 'Am salvat timpul de concentrare.', clear, 'sprintEnd');
    setCancel(false);
  }

  const adjust = (delta: number) => setPicked(String(Math.max(1, Math.min(240, (valid ? duration : suggested) + delta))));
  return <div>
    <PageTitle title="Sprint" description="Un lucru pe rând, în ritmul tău.">
      <button className="button ghost" onClick={() => game.go('azi')}><Icon name="back" size={17}/> Înapoi la Azi</button>
    </PageTitle>
    <div className="sprint-layout">
      <section className="panel sprint-panel">
        <div className="sprint-title"><Icon name="timer" size={20}/><h2>{sprint?.title ?? task?.title ?? 'Sprint liber'}</h2></div>
        <div className="countdown" role="timer" aria-label={countUp ? 'Timp lucrat' : 'Timp rămas'} data-tour-target="timer">
          <svg viewBox="0 0 230 230" aria-hidden="true"><circle className="timer-track" cx="115" cy="115" r="104"/><circle className="timer-progress" cx="115" cy="115" r="104" pathLength="100" strokeDasharray={`${progress} 100`} transform="rotate(-90 115 115)"/></svg>
          <strong>{time}</strong><span>{readout?.ended ? 'GATA' : readout?.running ? 'CONCENTRARE' : sprint ? 'PAUZĂ' : countUp ? 'CRONOMETRU' : 'MINUTE'}</span>
        </div>
        {!sprint && <>
          <div className="segmented" aria-label="Tipul cronometrului">
            <button type="button" aria-pressed={!stopwatch} onClick={() => setStopwatch(false)}>Numărătoare inversă</button>
            <button type="button" aria-pressed={stopwatch} onClick={() => setStopwatch(true)}>Cronometru liber</button>
          </div>
          {!stopwatch && <>
            <div className="segmented" aria-label="Durate prestabilite">{GAME.sprintLengths.map((length) => <button key={length} type="button" aria-pressed={duration === length} onClick={() => setPicked(String(length))}>{length} min</button>)}</div>
            {state.settings.recentDurations.length > 0 && <div className="group" aria-label="Durate recente">{state.settings.recentDurations.map((length) => <button className="button ghost small" key={length} onClick={() => setPicked(String(length))}>{length} min recente</button>)}</div>}
            <div className="group duration-stepper">
              <button className="button secondary small" aria-label="Scade un minut" onClick={() => adjust(-1)}>−</button>
              <Field label="Durată în minute"><input type="number" inputMode="numeric" min="1" max="240" value={picked ?? suggested} onChange={(event) => setPicked(event.target.value)}/></Field>
              <button className="button secondary small" aria-label="Adaugă un minut" onClick={() => adjust(1)}>+</button>
            </div>
            <p className="subtle tight">{task ? 'Durata misiunii' : 'Sugestie pentru azi'} · {suggested} min</p>
          </>}
        </>}
        <div className="group sprint-controls">
          {!sprint && <button className="button primary" disabled={!stopwatch && !valid} onClick={start}><Icon name="timer" size={18}/> Pornește sprintul</button>}
          {sprint && !readout?.ended && <button className="button secondary" onClick={toggle}>{readout?.running ? 'Pauză' : 'Continuă'}</button>}
          {sprint && <button className="button primary" disabled={elapsed < 1} onClick={finish}>{readout?.ended ? 'Încheie sprintul' : 'Salvează și încheie'}</button>}
        </div>
        {sprint && sprint.duration !== null && <div className="group" aria-label="Prelungește sprintul">
          {[1, 5].map((minutes) => <button key={minutes} className="button ghost small" disabled={sprint.duration! + minutes > 240} onClick={() => game.commit((previous) => previous.activeSprint ? { ...previous, activeSprint: extendSprint(previous.activeSprint, minutes, Date.now()) } : previous)}>+{minutes} min</button>)}
        </div>}
        {sprint && <div className="cancel-sprint">
          {cancel ? <><span>Închizi sprintul fără să salvezi minutele?</span><button className="button ghost small" onClick={() => { game.commit(clear); setCancel(false); }}>Închide</button><button className="button ghost small" onClick={() => setCancel(false)}>Înapoi</button></>
            : <button className="button ghost small" onClick={() => setCancel(true)}>Renunță la sprint</button>}
        </div>}
        {sprint && elapsed < 1 && <p className="subtle tight">Poți salva timpul după primul minut.</p>}
        {readout?.ended && <p className="subtle" role="status">Cronometrul s-a oprit. Încheie sprintul când ești gata.</p>}
      </section>
      <aside className="sprint-sidebar">
        {enabled(state, 'companion') && <section className="panel sidebar-card sprint-friend">
          <Companion settings={state.settings} equipped={state.equipped} mood={readout?.ended ? 'excited' : 'sleepy'} className={readout?.running ? 'breathe' : ''}/>
          <h2>{state.settings.name} stă cu tine</h2>
        </section>}
        {!sprint && <section className="panel sidebar-card stack">
          <Field label="Pentru ce faci sprintul?"><select value={task?.id ?? ''} onChange={(event) => { game.setSelectedTask(event.target.value); setPicked(undefined); }}><option value="">Sprint liber</option>{candidates.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></Field>
          {!task && campaigns.length > 0 && <Field label="Campanie"><select value={campaign?.id} onChange={(event) => setFreeCampaign(event.target.value)}>{campaigns.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>}
          {task?.firstStep && <p className="mini-note"><Icon name="sparkle" size={16}/> {task.firstStep}</p>}
        </section>}
      </aside>
    </div>
  </div>;
}
