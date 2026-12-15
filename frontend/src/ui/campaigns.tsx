import { useState, type FormEvent, type ReactNode } from 'react';
import { BODY_REFERENCE_KG, campaigns, campaignIds, EXAM_TARGET, WEIGHT_NOTE, type CampaignId } from '../content/game.ts';
import { behaviorLabels } from '../content/strings.ts';
import { dailyPageTarget, dailyQuestions, levelProgress, campaignTitle, monthlyBoss, tally } from '../domain/engine.ts';
import { enabled, makeId, type State } from '../domain/state.ts';
import { formatDay } from '../domain/calendar.ts';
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

export function Campaigns({ initial, showMap }: { initial: CampaignId | null; showMap: (campaign: CampaignId) => void }) {
  const game = useGame();
  const [focus, setFocus] = useState<CampaignId | null>(initial);
  const { state, day } = game;
  if (focus) {
    const campaign = campaigns[focus];
    return <><PageTitle title={campaign.name} description={campaign.goal}><button className="button ghost" onClick={() => setFocus(null)}><Icon name="back" size={17}/> Campanii</button></PageTitle>
      <div className="group page-actions">
        <button className="button primary" onClick={() => game.setDialog({ kind: 'task', task: { id: '', title: '', firstStep: '', campaignId: focus, durationMin: focus === 'home' ? 5 : 10, type: 'main', recurring: false, doneOn: null, skippedOn: null, skipCount: 0, split: false } })}><Icon name="plus" size={18}/> Adaugă o misiune</button>
        {enabled(state, 'story') && <button className="button secondary" onClick={() => showMap(focus)}><Icon name="map" size={18}/> {campaign.region}</button>}
      </div>
      {focus === 'study' ? <Study/> : focus === 'reading' ? <Reading/> : focus === 'body' ? <Body/> : <Home/>}
    </>;
  }
  const progress = {
    study: `${tally(state.events, { metric: 'questions' }, { start: day, end: day })} grile azi`,
    reading: `${state.book.page} / ${state.book.total} pagini · ${state.book.name}`,
    body: `${tally(state.events, { metric: 'behavior' }, { start: day, end: day })} gesturi de grijă azi`,
    home: `${tally(state.events, { metric: 'task', campaign: 'home' }, { start: day, end: day })} micro-misiuni azi`,
  };
  return <><PageTitle title="Campanii" description="Patru direcții pentru lucrurile care contează."/><div className="campaign-grid">
    {campaignIds.map((id) => {
      const item = campaigns[id];
      const level = levelProgress(state.campaignXp[id]);
      return <button className="panel campaign-card" key={id} data-tour-target={id === 'study' ? 'campaigns' : undefined} onClick={() => setFocus(id)}>
        <div className="side-heading"><IconTile name={item.icon} color={item.color}/><div><h2>{item.name}</h2><p>{item.goal}</p></div><Icon name="chevron"/></div>
        {enabled(state, 'xp') && <><div className="meter-label"><span>Nivel {level.level} · {campaignTitle(id, level.level)}</span><strong>{level.current}/{level.required} XP</strong></div><Meter value={level.current} max={level.required} label={`Experiență ${item.name}`} color={item.color}/></>}
        <p className="campaign-progress">{progress[id]}</p>
      </button>;
    })}
  </div></>;
}
