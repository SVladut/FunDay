import { useState, type FormEvent, type ReactNode } from 'react';
import { BODY_REFERENCE_KG, campaigns as builtInCampaigns, campaignIds, EXAM_TARGET, WEIGHT_NOTE, type CampaignId } from '../content/game.ts';
import { behaviorLabels } from '../content/strings.ts';
import { dailyPageTarget, dailyQuestions, levelProgress, monthlyBoss, tally } from '../domain/engine.ts';
import { activeCampaigns, identityTitle, type Campaign } from '../domain/campaigns.ts';
import { enabled, makeId, type State } from '../domain/state.ts';
import { formatDay } from '../domain/calendar.ts';
import { categoryLabels } from '../content/customization.ts';
import { CampaignEditor, CampaignGoals, newTask } from './campaign-editor.tsx';
import { useGame } from './game-context.tsx';
import { Empty, Field, Icon, IconTile, Meter, PageTitle, SectionTitle } from './primitives.tsx';

function NumberLog({ label, button, min = 1, max, step = 1, onValue }: { label: string; button: string; min?: number; max: number; step?: number; onValue: (n: number) => void }) {
  return <form className="inline-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(new FormData(event.currentTarget).get('amount'));
    if (value >= min && value <= max) {
      onValue(value);
      event.currentTarget.reset();
    }
  }}>
    <Field label={label}><input name="amount" type="number" min={min} max={max} step={step} required inputMode={step === 1 ? 'numeric' : 'decimal'}/></Field>
    <button className="button secondary">{button}</button>
  </form>;
}

function DetailCard({ title, children }: { title: string; children: ReactNode }) {
  return <section className="panel detail-card stack"><SectionTitle title={title}/>{children}</section>;
}

function ExamChart({ exams }: { exams: State['mockExams'] }) {
  const points = [...exams].sort((a, b) => a.date.localeCompare(b.date)).slice(-10);
  if (!points.length) return <Empty text="Graficul începe cu prima simulare înregistrată."/>;
  const x = (index: number) => points.length === 1 ? 180 : 28 + index * 304 / (points.length - 1);
  const y = (score: number) => 133 - score / 950 * 113;
  return <>
    <svg className="line-chart" viewBox="0 0 360 150" role="img" aria-label="Scorurile la ultimele simulări, cu ținta de 900 de puncte">
      <path d="M25 134h312M25 80h312" className="chart-grid"/><path d={`M25 ${y(EXAM_TARGET)}h312`} className="chart-target"/>
      <text x="286" y={y(EXAM_TARGET) - 6}>Țintă 900</text>
      <polyline points={points.map((point, index) => `${x(index)},${y(point.score)}`).join(' ')} className="chart-line"/>
      {points.map((point, index) => <circle key={point.id} cx={x(index)} cy={y(point.score)} r="5" className={point.demo ? 'chart-demo' : 'chart-point'}/>)}
    </svg>
    <ul className="history-list">{[...points].reverse().map((exam) => <li key={exam.id}><span>{formatDay(exam.date, { day: 'numeric', month: 'short' })}{exam.demo ? ' · Exemplu' : ''}</span><strong>{exam.score} puncte</strong></li>)}</ul>
  </>;
}

function Study() {
  const { state, day, record } = useGame();
  const questions = tally(state.events, { metric: 'questions' }, { start: day, end: day });
  const sprints = tally(state.events, { metric: 'sprint', campaign: 'study' }, { start: day, end: day });
  const required = dailyQuestions(state, day);
  const boss = monthlyBoss(state, day);
  return <div className="detail-grid">
    <DetailCard title="Grile și concentrare">
      <p className="stat-line"><strong>{questions}</strong> grile azi <span>·</span> <strong>{sprints}</strong> sprinturi</p>
      <p className="subtle">{required === null ? 'Poți seta data examenului și numărul total de grile în Setări.' : `Ritm orientativ · ${required} grile pe zi până la examen.`}</p>
      <NumberLog label="Grile rezolvate" button="Înregistrează" max={10000} onValue={(amount) => record({ metric: 'questions', campaign: 'study', amount }, 'Grile înregistrate.')}/>
    </DetailCard>
    {enabled(state, 'boss') && <DetailCard title="Boss de simulare">
      <p className="stat-line"><strong>{boss.best}</strong> / {EXAM_TARGET} puncte</p>
      <Meter max={EXAM_TARGET} value={boss.best} color="gold" label="Progres către ținta la simulare"/>
      <p className="subtle">{state.wonBosses.includes(boss.key) ? 'Ai ajuns la ținta lunii.' : 'Cel mai bun scor înregistrat luna aceasta.'}</p>
    </DetailCard>}
    <DetailCard title="Simulări">
      <NumberLog label="Punctajul simulării" button="Salvează scorul" min={0} max={950} onValue={(amount) => record(
        { metric: 'mock', campaign: 'study', amount }, 'Simulare înregistrată.',
        (previous) => ({ ...previous, mockExams: [...previous.mockExams, { id: makeId(), date: day, score: amount, demo: false }] }),
      )}/>
      <ExamChart exams={state.mockExams}/>
    </DetailCard>
  </div>;
}

function Reading() {
  const game = useGame();
  const [editing, setEditing] = useState(false);
  const { state, day } = game;
  const { book } = state;
  const pages = tally(state.events, { metric: 'pages' }, { start: day, end: day });
  const sprints = tally(state.events, { metric: 'sprint', campaign: 'reading' }, { start: day, end: day });
  return <div className="detail-grid"><DetailCard title={book.name}>
    <p className="stat-line"><strong>{book.page}</strong> / {book.total} pagini</p>
    <Meter value={book.page} max={book.total} color="rose" label="Progresul cărții"/>
    <p className="subtle">{book.page === book.total ? 'Ai ajuns la ultima pagină.' : `Ritm orientativ · ${dailyPageTarget(book, day)} pagini pe zi.`} Azi · {pages} pagini și {sprints} sprinturi.</p>
    {book.page < book.total && <NumberLog label="Pagini citite" button="Înregistrează" max={book.total - book.page} onValue={(amount) =>
      game.record({ metric: 'pages', campaign: 'reading', amount }, 'Pagini înregistrate.', (previous) => ({ ...previous, book: { ...previous.book, page: Math.min(previous.book.total, previous.book.page + amount) } }))}/>}
    <button className="button ghost" onClick={() => setEditing(!editing)}><Icon name="plus" size={17}/> Alege altă carte</button>
    {editing && <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const name = String(form.get('name') ?? '').trim();
      const total = Number(form.get('total'));
      if (!name || !Number.isInteger(total) || total < 1 || total > 10000) return;
      game.commit((previous) => ({ ...previous, bookHistory: [...previous.bookHistory, previous.book], book: { id: makeId(), name, total, page: 0, start: day } }));
      setEditing(false);
    }}>
      <Field label="Titlul cărții"><input name="name" required maxLength={200}/></Field>
      <Field label="Număr de pagini"><input name="total" type="number" min="1" max="10000" required inputMode="numeric"/></Field>
      <button className="button secondary">Salvează cartea</button>
    </form>}
  </DetailCard>{state.bookHistory.length > 0 && <DetailCard title="Cărțile tale"><ul className="history-list">{[...state.bookHistory].reverse().map((item) => <li key={item.id}>{item.name}<strong>{item.page}/{item.total} pagini</strong></li>)}</ul></DetailCard>}</div>;
}

function Body() {
  const game = useGame();
  const { state, day } = game;
  return <div className="detail-grid">
    <DetailCard title="Gesturi de grijă">
      <p className="subtle">Alegi ce ți-a prins bine azi.</p>
      <div className="behavior-grid">{Object.entries(behaviorLabels).map(([id, label]) => {
        const detail = id as keyof typeof behaviorLabels;
        const count = tally(state.events, { metric: detail }, { start: day, end: day });
        return <button className="button secondary" key={id} onClick={() => game.record({ metric: 'behavior', campaign: 'body', amount: 1, detail }, `${label} · înregistrat`)}><Icon name={id === 'water' ? 'water' : id === 'sleep' ? 'moon' : 'heart'} size={17}/>{label}{count > 0 && <span className="count-badge">{count}</span>}</button>;
      })}</div>
    </DetailCard>
    {state.settings.weight && <DetailCard title="Jurnal opțional de greutate">
      <p className="subtle">Reper personal · {BODY_REFERENCE_KG} kg. {WEIGHT_NOTE}</p>
      <NumberLog label="Greutate (kg)" button="Salvează" min={20} max={500} step={0.1} onValue={(kg) => {
        game.commit((previous) => ({ ...previous, weights: [...previous.weights.filter((entry) => entry.date !== day), { date: day, kg }] }));
        game.showToast('Am salvat nota în jurnal.');
      }}/>
      <ul className="history-list">{[...state.weights].reverse().map((entry) => <li key={entry.date}>{formatDay(entry.date, { day: 'numeric', month: 'short' })}<strong>{entry.kg.toLocaleString('ro-RO')} kg</strong></li>)}</ul>
    </DetailCard>}
  </div>;
}

function Home() {
  const game = useGame();
  const suggestions = [['Strânge rufele de pe un scaun', 'Ia o singură haină', 5], ['Pregătește ceva de gătit', 'Pune ingredientele pe blat', 10], ['Șterge o suprafață', 'Adu o lavetă', 5], ['Pornește o mașină de rufe', 'Alege doar un braț de haine', 10]] as const;
  return <DetailCard title="Idei de misiuni mici">
    {suggestions.map(([title, firstStep, durationMin]) => <div className="list-item" key={title}>
      <div><strong>{title}</strong><small>{firstStep} · {durationMin} min</small></div>
      <button className="button ghost small" onClick={() => {
        game.commit((state) => ({ ...state, tasks: [...state.tasks, { id: makeId(), title, firstStep, durationMin, campaignId: 'home', type: 'bonus', doneOn: null, skippedOn: null, skipCount: 0, recurring: false, split: false }] }));
        game.showToast('Misiunea e pe lista ta.');
      }}><Icon name="plus" size={17}/> Adaugă</button>
    </div>)}
  </DetailCard>;
}

function CustomCampaignDetail({ campaign }: { campaign: Campaign }) {
  const game = useGame();
  const tasks = game.state.tasks.filter((task) => task.campaignId === campaign.id);
  const taskProgress = tally(game.state.events, { metric: 'task', campaign: campaign.id }, { start: game.day, end: game.day });
  return <div className="detail-grid">
    <DetailCard title="Progresul de azi"><p className="stat-line"><strong>{taskProgress}</strong> misiuni bifate azi</p><p className="subtle">{campaign.why || 'Fiecare pas mic contează.'}</p>

    </DetailCard>
    <DetailCard title="Misiunile campaniei">
      {!tasks.length && <Empty text="Adaugă o misiune ca să începi."/>}
      {tasks.map((task) => <div className="list-item" key={task.id}><div><strong>{task.title}</strong><small>{task.durationMin} min</small></div><button className="button ghost small" onClick={() => game.setDialog({ kind: 'task', task })}>Editează</button></div>)}
    </DetailCard>
  </div>;
}

export function Campaigns({ initial, showMap }: { initial: CampaignId | null; showMap: (campaign: CampaignId) => void }) {
  const game = useGame();
  const [focus, setFocus] = useState<CampaignId | null>(initial);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [confirmDelete, setConfirmDelete] = useState('');
  const { state, day } = game;
  const selected = focus ? state.campaigns.find((item) => item.id === focus) : undefined;
  const changeStatus = (id: string, status: Campaign['status']) => game.commit((previous) => ({
    ...previous, campaigns: previous.campaigns.map((item) => item.id === id ? { ...item, status } : item),
    taskCampaignFilter: previous.taskCampaignFilter === id && status !== 'active' ? null : previous.taskCampaignFilter,
  }));
  const removeCampaign = (id: string) => game.commit((previous) => {
    return {
      ...previous, campaigns: previous.campaigns.filter((item) => item.id !== id),
      tasks: previous.tasks.filter((task) => task.campaignId !== id),
      taskCampaignFilter: previous.taskCampaignFilter === id ? null : previous.taskCampaignFilter,
      activeSprint: previous.activeSprint?.campaign === id ? null : previous.activeSprint,
    };
  });
  const moveCampaign = (id: string, direction: -1 | 1) => game.commit((previous) => {
    const index = previous.campaigns.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= previous.campaigns.length) return previous;
    const campaigns = [...previous.campaigns];
    [campaigns[index], campaigns[target]] = [campaigns[target], campaigns[index]];
    return { ...previous, campaigns };
  });
  if (creating || editing) return <CampaignEditor key={editing?.id ?? 'new'} campaign={editing ?? undefined} close={(id) => { setCreating(false); setEditing(null); if (id) setFocus(id); }}/>;
  if (selected) {
    const builtinId = campaignIds.find((id) => id === selected.id);
    const builtin = builtinId ? builtInCampaigns[builtinId] : undefined;
    return <><PageTitle title={selected.name} description={selected.why || categoryLabels[selected.category]}><button className="button ghost" onClick={() => setFocus(null)}><Icon name="back" size={17}/> Campanii</button></PageTitle>
      <div className="group page-actions">
        {selected.status === 'active' && <button className="button primary" onClick={() => game.setDialog({ kind: 'task', task: newTask(selected.id) })}><Icon name="plus" size={18}/> Adaugă o misiune</button>}
        <button className="button secondary" onClick={() => setEditing(selected)}>Editează campania</button>
        {enabled(state, 'story') && <button className="button secondary" onClick={() => showMap(selected.id)}><Icon name="map" size={18}/> {builtin?.region ?? 'Deschide harta'}</button>}
      </div>
      {selected.status !== 'active' && <p className="mini-note">Campania este {selected.status === 'paused' ? 'în pauză' : 'arhivată'}; sarcinile ei nu apar pe lista de azi.</p>}
      {builtinId === 'study' ? <Study/> : builtinId === 'reading' ? <Reading/> : builtinId === 'body' ? <Body/> : builtinId === 'home' ? <Home/> : <CustomCampaignDetail campaign={selected}/>}
      <CampaignGoals campaign={selected}/>
    </>;
  }
  const list = state.campaigns;
  const available = activeCampaigns(state);
  return <><PageTitle title="Campanii" description="Creează-ți propriile direcții pentru lucrurile care contează.">
    <button className="button primary" onClick={() => { setCreating(true); setEditing(null); }}><Icon name="plus" size={17}/> Creează campanie</button>
  </PageTitle>
  {!list.length ? <Empty text="Nu ai campanii încă. Creează una nouă sau alege un model de pornire."/> : <div className="campaign-grid">
    {list.map((item, index) => {
      const level = levelProgress(state.campaignXp[item.id] ?? 0);
      const tasks = state.tasks.filter((task) => task.campaignId === item.id);
      const completed = tally(state.events, { metric: 'task', campaign: item.id }, { start: day, end: day });
      return <article className="panel campaign-card" key={item.id}>
        <button className="region-heading" type="button" onClick={() => setFocus(item.id)}>
          <IconTile name={item.icon} color={item.color}/><span><strong>{item.name}</strong><small>{item.why || categoryLabels[item.category]}</small></span><Icon name="chevron"/>
        </button>
        <p className="campaign-progress">{completed} misiuni azi · {tasks.length} în total · {categoryLabels[item.category]}{item.deadline ? ` · termen ${formatDay(item.deadline)}` : ''}</p>
        {enabled(state, 'xp') && <><div className="meter-label"><span>Nivel {level.level} · {identityTitle(item, level.level)}</span><strong>{level.current}/{level.required} XP</strong></div><Meter value={level.current} max={level.required} label={`Experiență ${item.name}`} color={item.color}/></>}
        <div className="group page-actions">
          <button className="button ghost small" onClick={() => setEditing(item)}>Editează</button>
          {item.status === 'active' ? <button className="button ghost small" onClick={() => changeStatus(item.id, 'paused')}>Pune pe pauză</button>
            : <button className="button ghost small" onClick={() => changeStatus(item.id, 'active')}>Reactivează</button>}
          {item.status === 'archived' ? <button className="button ghost small" onClick={() => changeStatus(item.id, 'active')}>Scoate din arhivă</button>
            : <button className="button ghost small" onClick={() => changeStatus(item.id, 'archived')}>Arhivează</button>}
          <button className="button ghost small" aria-label="Mută campania mai sus" disabled={index === 0} onClick={() => moveCampaign(item.id, -1)}>↑</button>
          <button className="button ghost small" aria-label="Mută campania mai jos" disabled={index === list.length - 1} onClick={() => moveCampaign(item.id, 1)}>↓</button>
          <button className="button ghost small" disabled={state.activeSprint?.campaign === item.id} onClick={() => {
            if (confirmDelete === item.id) { removeCampaign(item.id); setConfirmDelete(''); }
            else setConfirmDelete(item.id);
          }}>{confirmDelete === item.id ? 'Confirmă ștergerea' : 'Șterge'}</button>
        </div>
        {confirmDelete === item.id && <p className="mini-note" role="alert">Ștergerea elimină campania și sarcinile ei. Progresul vechi rămâne în istoricul de activități.</p>}
      </article>;
    })}
  </div>}
  {!available.length && <p className="mini-note">Toate campaniile sunt în pauză sau arhivate. Reactivează una ca să adaugi misiuni.</p>}
  </>;
}
