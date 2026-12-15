import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { rarityLabels } from '../content/game.ts';
import { navigation } from '../content/strings.ts';
import { weekDays, weekDayNames } from '../content/customization.ts';
import { formatDay } from '../domain/calendar.ts';
import { activeCampaigns, campaignFor, repeatSchema, taskPattern, type RepeatRule } from '../domain/campaigns.ts';
import { catalog, done, shouldSplit, visibleTasks } from '../domain/engine.ts';
import { enabled, makeId, type Task } from '../domain/state.ts';
import { allSeasons } from '../domain/seasons.ts';
import { Companion } from './art.tsx';
import { useGame, type DialogState } from './game-context.tsx';
import { Empty, Field, Icon, IconTile } from './primitives.tsx';
import { Recap } from './progress.tsx';

export function Modal({ title, children }: { title: string; children: ReactNode }) {
  const game = useGame();
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const active = document.activeElement;
    const dialog = element.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (active instanceof HTMLElement && document.contains(active)) active.focus({ preventScroll: true });
    };
  }, []);
  function close() { game.setDialog(null); }
  return <dialog className="modal panel" ref={element} aria-labelledby="modal-title" onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="modal-inner">
      <header className="modal-heading"><h2 id="modal-title">{title}</h2><button className="button ghost icon-button" aria-label="Închide" onClick={close}><Icon name="close"/></button></header>
      {children}
    </div>
  </dialog>;
}

function TaskForm({ task }: { task?: Task }) {
  const game = useGame();
  const [repeat, setRepeat] = useState<RepeatRule['type']>(task ? taskPattern(task).type : 'once');
  const [weekdays, setWeekdays] = useState(task?.repeat?.type === 'weekdays' ? task.repeat.days : [1, 3, 5]);
  const [error, setError] = useState('');
  const choices = activeCampaigns(game.state);
  const current = task ? campaignFor(game.state, task.campaignId) : undefined;
  const start = task?.repeat && 'start' in task.repeat ? task.repeat.start : game.day;
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    if (!title) return;
    const rule = repeatSchema.safeParse({
      type: repeat, days: repeat === 'weekdays' ? weekdays : Number(form.get('interval')), times: Number(form.get('times')),
      start: form.get('start') || game.day,
    });
    if (!rule.success) { setError('Alege zilele și intervalul pentru repetare.'); return; }
    const campaignId = String(form.get('campaign') ?? '');
    if (!campaignId) return;
    const item: Task = {
      id: task?.id || makeId(), title, firstStep: String(form.get('step') ?? '').trim(), campaignId,
      durationMin: Number(form.get('duration')), type: form.get('type') === 'bonus' ? 'bonus' : 'main',
      recurring: repeat !== 'once', repeat: rule.data,
      doneOn: task?.doneOn ?? null, skippedOn: task?.skippedOn ?? null, skipCount: task?.skipCount ?? 0, split: task?.split ?? false,
    };
    game.commit((previous) => ({ ...previous, tasks: task?.id ? previous.tasks.map((entry) => entry.id === task.id ? item : entry) : [...previous.tasks, item] }));
    game.setDialog(null);
    game.showToast(task?.id ? 'Misiunea a fost actualizată.' : 'Misiunea a fost adăugată.');
  }
  return <Modal title={task?.id ? 'Editează misiunea' : 'Adaugă o misiune'}>
    {!choices.length && !task?.id && <Empty text="Creează sau reactivează o campanie pentru a adăuga misiuni."/>}
    <form className="stack" onSubmit={save}>
      <Field label="Ce vrei să faci?"><input name="title" defaultValue={task?.title} required maxLength={200} placeholder="De exemplu, citește 10 pagini"/></Field>
      <Field label="Primul pas (opțional)"><input name="step" defaultValue={task?.firstStep} maxLength={200} placeholder="Deschide cartea"/></Field>
      <div className="field-grid">
        <Field label="Campanie"><select name="campaign" defaultValue={task?.campaignId ?? choices[0]?.id ?? ''} required>
          {current && !choices.some((item) => item.id === current.id) && <option value={current.id}>{current.name}</option>}
          {choices.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Minute estimate"><input name="duration" type="number" min="1" max="240" defaultValue={task?.durationMin ?? 10} required/></Field>
      </div>
      <Field label="Loc pe listă"><select name="type" defaultValue={task?.type ?? 'main'}><option value="main">Principală</option><option value="bonus">Bonus</option></select></Field>
      <Field label="Repetare"><select value={repeat} onChange={(event) => { setRepeat(event.target.value as RepeatRule['type']); setError(''); }}>
        <option value="once">O singură dată</option><option value="daily">Zilnic</option><option value="weekdays">În anumite zile</option>
        <option value="interval">La un interval de zile</option><option value="weekly">De câteva ori pe săptămână</option>
      </select></Field>
      {repeat === 'weekdays' && <div className="segmented" aria-label="Zilele de repetare">{weekDays.map((name, index) =>
        <button type="button" aria-label={weekDayNames[index]} aria-pressed={weekdays.includes(index + 1)} key={name}
          onClick={() => setWeekdays(weekdays.includes(index + 1) ? weekdays.filter((day) => day !== index + 1) : [...weekdays, index + 1])}>{name}</button>)}</div>}
      {repeat === 'interval' && <Field label="Din câte în câte zile?"><input name="interval" type="number" min="2" max="365" defaultValue={task?.repeat?.type === 'interval' ? task.repeat.days : 2} required/></Field>}
      {repeat === 'weekly' && <Field label="De câte ori pe săptămână?"><input name="times" type="number" min="1" max="7" defaultValue={task?.repeat?.type === 'weekly' ? task.repeat.times : 3} required/></Field>}
      {['weekdays', 'interval', 'weekly'].includes(repeat) && <Field label="Prima zi"><input name="start" type="date" defaultValue={start} required/></Field>}
      {error && <p className="mini-note" role="alert">{error}</p>}
      <button className="button primary wide" disabled={!choices.length && !task?.id}>Salvează misiunea</button>
    </form>
  </Modal>;
}

function TaskManager() {
  const game = useGame();
  const [remove, setRemove] = useState('');
  return <Modal title="Toate sarcinile"><div className="stack">
    <button className="button primary" onClick={() => game.setDialog({ kind: 'task' })}><Icon name="plus" size={17}/> Adaugă o misiune</button>
    {!game.state.tasks.length && <Empty text="Lista e la început."/>}
    {game.state.tasks.map((task) => <div className="list-item stack-item" key={task.id}>
      <div><strong>{task.title}</strong><small>{campaignFor(game.state, task.campaignId).name}{done(task, game.day) ? ' · Bifată' : task.skippedOn === game.day ? ' · Pusă deoparte azi' : ''}</small></div>
      <div className="group">
        {enabled(game.state, 'adaptive') && shouldSplit(task) && <button className="button secondary small" onClick={() => game.splitTask(task)}>Creează un pas mic</button>}
        {task.skippedOn === game.day && <button className="button ghost small" onClick={() => game.commit((previous) => ({ ...previous, tasks: previous.tasks.map((entry) => entry.id === task.id ? { ...entry, skippedOn: null } : entry) }))}>Adu înapoi</button>}
        <button className="button ghost small" onClick={() => game.setDialog({ kind: 'task', task })}>Editează</button>
        <button className="button ghost small" onClick={() => {
          if (remove !== task.id) { setRemove(task.id); return; }
          game.commit((previous) => ({ ...previous, tasks: previous.tasks.filter((entry) => entry.id !== task.id) }));
          setRemove('');
        }}>{remove === task.id ? 'Confirmă ștergerea' : 'Șterge'}</button>
      </div>
    </div>)}
  </div></Modal>;
}

function SeasonDialog() {
  const game = useGame();
  const { season } = game;
  const preseason = season.phase === 'preseason';
  const first = allSeasons[0];
  const featured = season.active ?? season.past ?? first;
  return <Modal title={preseason ? 'Pre-sezon' : season.active?.name ?? 'Între sezoane'}><div className="stack">
    {preseason && first && <>
      <p><strong>Sezonul 1 începe pe {formatDay(first.startDate, { day: 'numeric', month: 'long' })}.</strong> Mai sunt {season.remaining} zile.</p>
      <p>Pregătește companionul, alege-ți misiunile și încearcă un sprint. Experiența de antrenament vine cu tine în expediție.</p>
      <div className="group"><button className="button primary" onClick={() => game.startTour()}>Reia turul</button><button className="button secondary" onClick={() => game.startSprint()}>Sprint de probă</button></div>
    </>}
    {season.active && <><p>{season.active.tagline}</p><p className="mini-note"><Icon name="snow" size={17}/> Ziua {season.day} din 21 · {season.remaining} zile în sezon.</p></>}
    {!preseason && featured && featured.startDate <= game.day && <>
      <h3>{season.active ? 'Expediția de până acum' : `Recapitulare · ${featured.name}`}</h3>
      <Recap start={featured.startDate} end={season.active ? game.day : featured.endDate}/>
      <p>Recompensele câștigate rămân ale tale și după încheierea expediției.</p>
      <div className="group">
        {enabled(game.state, 'collection') && <button className="button secondary" onClick={() => game.go('colectie')}>Vezi colecția</button>}
        {enabled(game.state, 'story') && <button className="button secondary" onClick={() => game.go('harta')}>Mergi la hartă</button>}
      </div>
    </>}
    {season.next && !preseason && <p className="mini-note"><Icon name="clock" size={17}/>{season.remaining > 0 ? `Următoarea expediție · peste ${season.remaining} zile.` : 'Următoarea expediție își pregătește harta.'}</p>}
  </div></Modal>;
}

function ScrollDialog() {
  const game = useGame();
  const [started, setStarted] = useState<{ name: string; end: number } | null>(null);
  const [continuing, setContinuing] = useState(false);
  const [minutes, setMinutes] = useState(Math.min(10, game.state.scrollCredit));
  const remaining = started ? Math.max(0, Math.ceil((started.end - game.now) / 1000)) : 0;
  return <Modal title="Vreau să dau scroll"><div className="stack">
    <p>{game.state.settings.messages !== 'off' && enabled(game.state, 'companion') ? game.message('scrollAlternative') : 'Poți încerca o alternativă de două minute sau poți continua.'}</p>
    {!continuing && !started && game.state.alternatives.slice(0, 3).map((item) => <button key={item.id} className="button secondary choice" onClick={() => setStarted({ name: item.name, end: Date.now() + 120_000 })}><Icon name="sparkle" size={17}/>{item.name}<small>2 min</small></button>)}
    {!continuing && started && <div className="scroll-break"><strong>{started.name}</strong><p role="timer">{remaining ? `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : 'Ai încheiat popasul.'}</p><button className="button ghost small" onClick={() => setStarted(null)}>Alege alt popas</button></div>}
    {continuing && game.state.scrollCredit > 0 && <>
      <Field label={`Minute de folosit · ${game.state.scrollCredit} disponibile`}><input type="number" min="1" max={game.state.scrollCredit} value={minutes} onChange={(event) => setMinutes(Math.min(game.state.scrollCredit, Math.max(1, Math.round(Number(event.target.value)))))}/></Field>
      <button className="button primary" onClick={() => {
        game.commit((previous) => ({ ...previous, scrollCredit: Math.max(0, previous.scrollCredit - minutes) }));
        game.showToast(`Ai pus deoparte ${minutes} min pentru scroll.`);
        game.setDialog(null);
      }}>Folosește creditul</button>
    </>}
    <button className="button ghost" onClick={() => {
      if (!continuing && game.state.scrollCredit > 0) setContinuing(true);
      else game.setDialog(null);
    }}>{continuing ? 'Continuă fără să folosești credit' : 'Vreau să continui'}</button>
  </div></Modal>;
}

function RewardPicker() {
  const game = useGame();
  const [picked, setPicked] = useState('');
  const { main, bonus } = visibleTasks(game.state, game.day);
  const next = [...main, ...bonus].find((item) => !done(item, game.day));
  return <Modal title={picked ? 'Recompensa ta' : 'Un popas pentru tine'}><div className="stack">
    {picked ? <div className="loot-result"><IconTile name="gift" color="gold"/><strong>{picked}</strong></div> : <>
      {!game.state.rewards.length && <Empty text="Poți adăuga idei în meniul de recompense."/>}
      {game.state.rewards.map((item) => <button className="button secondary choice" key={item.id} onClick={() => setPicked(item.name)}><Icon name="heart" size={16}/> {item.name}</button>)}
      {!!game.state.rewards.length && <button className="button primary" onClick={() => setPicked(game.state.rewards[Math.floor(Math.random() * game.state.rewards.length)].name)}><Icon name="dice" size={18}/> Alege la întâmplare</button>}
    </>}
    {next && <p className="mini-note"><Icon name="sparkle" size={16}/> Când ai chef, următorul pas poate fi „{next.firstStep || next.title}”.</p>}
    <button className="button ghost" onClick={() => game.setDialog(null)}>{picked ? 'Gata' : 'Mai târziu'}</button>
  </div></Modal>;
}

function Chests() {
  const game = useGame();
  return <Modal title="Cuferele tale"><div className="stack">
    {game.evening && !game.state.settings.dev && <p className="mini-note"><Icon name="moon" size={17}/> Cuferele dorm. Te așteaptă și mâine.</p>}
    {!game.state.pendingChests.length && <Empty text="Cuferele apar după misiuni și sprinturi."/>}
    {game.state.pendingChests.map((item) => <button key={item.id} disabled={game.evening || !enabled(game.state, 'chests')} className="button secondary choice" onClick={() => {
      const chest = game.claimChest(item.id);
      if (!chest) return;
      const cosmetic = catalog.find((entry) => entry.id === chest.value);
      const text = cosmetic?.name ?? (chest.kind === 'xp' ? `+${chest.value} XP` : chest.kind === 'scroll' ? `+${chest.value} minute de scroll` : chest.kind === 'reward' ? 'Alege ceva din meniul tău.' : 'O surpriză pentru timpul pe care ți l-ai oferit.');
      game.setDialog({ kind: 'loot', title: `Cufăr · ${rarityLabels[chest.rarity]}`, text, pick: chest.kind === 'reward' });
    }}><Icon name="gift" size={20}/>{item.name}<small>{rarityLabels[item.rarity]}</small></button>)}
    <button className="button ghost" onClick={() => game.setDialog(null)}>Mai târziu</button>
  </div></Modal>;
}

export function Dialogs() {
  const game = useGame();
  const dialog: DialogState | null = game.dialog;
  if (!dialog) return null;
  switch (dialog.kind) {
    case 'task': return <TaskForm key={dialog.task?.id ?? 'new'} task={dialog.task}/>;
    case 'tasks': return <TaskManager/>;
    case 'season': return <SeasonDialog/>;
    case 'scroll': return <ScrollDialog/>;
    case 'reward': return <RewardPicker/>;
    case 'chests': return <Chests/>;
    case 'loot': return <Modal title={dialog.title}><div className="stack"><div className="loot-result"><IconTile name="gift" color="gold"/><strong>{dialog.text}</strong></div>
      {dialog.pick && <button className="button primary" onClick={() => game.setDialog({ kind: 'reward' })}>Alege recompensa</button>}
      {game.state.pendingChests.length > 0 && <button className="button secondary" onClick={() => game.setDialog({ kind: 'chests' })}>Înapoi la cufere</button>}
      <button className="button ghost" onClick={() => game.setDialog(enabled(game.state, 'rewards') && game.state.rewards.length && !dialog.pick ? { kind: 'reward' } : null)}>Continuă</button>
    </div></Modal>;
    case 'scene': return <Modal title={dialog.title}><div className="stack">
      {enabled(game.state, 'companion') && <Companion settings={game.state.settings} equipped={game.state.equipped} className="modal-companion"/>}
      <p>{dialog.text}</p>
      <div className="group"><button className="button primary" onClick={() => {
        game.commit((previous) => ({ ...previous, openedScenes: [...new Set([...previous.openedScenes, dialog.id])] }));
        game.setDialog(null);
      }}>Gata</button><button className="button ghost" onClick={() => game.setDialog(null)}>Sari peste</button></div>
    </div></Modal>;
    case 'reset': return <Modal title="Resetezi datele?"><div className="stack"><p>Progresul, sarcinile și preferințele din acest browser vor fi șterse. Poți salva mai întâi o copie JSON.</p><div className="group"><button className="button secondary" onClick={game.exportData}>Exportă o copie</button><button className="button danger" onClick={game.reset}>Resetează datele</button><button className="button ghost" onClick={() => game.setDialog(null)}>Anulează</button></div></div></Modal>;
    case 'more': return <Modal title="Mai multe"><div className="stack">
      {navigation.filter((item) => ['harta', 'colectie', 'recompense', 'saptamana', 'setari'].includes(item.id)).map((item) => <button className="button secondary choice" key={item.id} onClick={() => game.go(item.id)}><Icon name={item.icon} size={19}/>{item.name}<Icon name="chevron" size={17}/></button>)}
    </div></Modal>;
  }
}
