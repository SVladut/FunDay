import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { campaignIds, campaigns, rarityLabels, type CampaignId } from '../content/game.ts';
import { colorLabels, navigation, styleLabels } from '../content/strings.ts';
import { formatDay } from '../domain/calendar.ts';
import { catalog, done, shouldSplit, visibleTasks } from '../domain/engine.ts';
import { companionColors, companionStyles, enabled, makeId, type Settings, type Task } from '../domain/state.ts';
import { allSeasons } from '../domain/seasons.ts';
import { Companion } from './art.tsx';
import { useGame, type DialogState } from './game-context.tsx';
import { Empty, Field, Icon, IconTile, Toggle } from './primitives.tsx';
import { Recap } from './progress.tsx';

function Modal({ title, children }: { title: string; children: ReactNode }) {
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
  const [recurring, setRecurring] = useState(task?.recurring ?? false);
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    if (!title) return;
    const item: Task = {
      id: task?.id || makeId(), title, firstStep: String(form.get('step') ?? '').trim(), campaignId: form.get('campaign') as CampaignId,
      durationMin: Number(form.get('duration')), type: form.get('type') === 'bonus' ? 'bonus' : 'main', recurring,
      doneOn: task?.doneOn ?? null, skippedOn: task?.skippedOn ?? null, skipCount: task?.skipCount ?? 0, split: task?.split ?? false,
    };
    game.commit((previous) => ({ ...previous, tasks: task?.id ? previous.tasks.map((entry) => entry.id === task.id ? item : entry) : [...previous.tasks, item] }));
    game.setDialog(null);
    game.showToast(task?.id ? 'Misiunea a fost actualizată.' : 'Misiunea a fost adăugată.');
  }
  return <Modal title={task?.id ? 'Editează misiunea' : 'Adaugă o misiune'}>
    <form className="stack" onSubmit={save}>
      <Field label="Ce vrei să faci?"><input name="title" defaultValue={task?.title} required maxLength={200} placeholder="De exemplu, citește 10 pagini"/></Field>
      <Field label="Primul pas (opțional)"><input name="step" defaultValue={task?.firstStep} maxLength={200} placeholder="Deschide cartea"/></Field>
      <div className="field-grid">
        <Field label="Campanie"><select name="campaign" defaultValue={task?.campaignId ?? 'study'}>{campaignIds.map((id) => <option value={id} key={id}>{campaigns[id].name}</option>)}</select></Field>
        <Field label="Minute estimate"><input name="duration" type="number" min="1" max="180" defaultValue={task?.durationMin ?? 10} required/></Field>
      </div>
      <Field label="Loc pe listă"><select name="type" defaultValue={task?.type ?? 'main'}><option value="main">Principală</option><option value="bonus">Bonus</option></select></Field>
      <Toggle label="Repetă zilnic" checked={recurring} onChange={setRecurring}/>
      <button className="button primary wide">Salvează misiunea</button>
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
      <div><strong>{task.title}</strong><small>{campaigns[task.campaignId].name}{done(task, game.day) ? ' · Bifată' : task.skippedOn === game.day ? ' · Pusă deoparte azi' : ''}</small></div>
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

function Onboarding() {
  const game = useGame();
  const [name, setName] = useState(game.state.settings.name);
  const [style, setStyle] = useState<Settings['style']>(game.state.settings.style);
  const [color, setColor] = useState<Settings['color']>(game.state.settings.color);
  const [step, setStep] = useState(0);
  return <Modal title={['Alege-ți companionul', 'Pregătește expediția', 'Primul pas'][step]}>
    {step === 0 && <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      if (!name.trim()) return;
      game.settings({ name: name.trim(), style, color });
      setStep(1);
    }}>
      <Companion settings={{ style, color }} className="modal-companion"/>
      <Field label="Cum îl cheamă?"><input value={name} maxLength={24} required onChange={(event) => setName(event.target.value)}/></Field>
      <div className="field-grid">
        <Field label="Stil"><select value={style} onChange={(event) => setStyle(event.target.value as Settings['style'])}>{companionStyles.map((item) => <option key={item} value={item}>{styleLabels[item]}</option>)}</select></Field>
        <Field label="Culoare"><select value={color} onChange={(event) => setColor(event.target.value as Settings['color'])}>{companionColors.map((item) => <option key={item} value={item}>{colorLabels[item]}</option>)}</select></Field>
      </div><button className="button primary">Continuă <Icon name="arrow" size={17}/></button>
    </form>}
    {step === 1 && <div className="stack">
      <p>Ai câteva misiuni și recompense de probă. Le poți schimba când vrei.</p>
      <div className="group">{campaignIds.map((item) => <span className={`campaign-label ${campaigns[item].color}`} key={item}>{campaigns[item].name}</span>)}</div>
      <button className="button primary" onClick={() => setStep(2)}>Continuă <Icon name="arrow" size={17}/></button>
    </div>}
    {step === 2 && <div className="stack"><p>Alege o misiune, fă primul pas și bifează ce ai făcut. Un sprint scurt îți poate ține loc de cronometru și de popas.</p>
      <div className="group"><button className="button primary" onClick={() => { game.commit((previous) => ({ ...previous, onboarding: true })); game.setDialog({ kind: 'task' }); }}>Adaugă o misiune</button>
        <button className="button secondary" onClick={() => { game.commit((previous) => ({ ...previous, onboarding: true })); game.go('recompense'); }}>Alege recompense</button></div>
      <button className="button ghost" onClick={() => { game.commit((previous) => ({ ...previous, onboarding: true })); game.setDialog(null); }}>Încep cu lista de azi</button>
    </div>}
  </Modal>;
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
      <div className="group"><button className="button primary" onClick={() => game.setDialog({ kind: 'onboarding' })}>Pregătește expediția</button><button className="button secondary" onClick={() => game.startSprint()}>Sprint de probă</button></div>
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
    case 'onboarding': return <Onboarding/>;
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
