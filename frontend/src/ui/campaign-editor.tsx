import { useState, type FormEvent } from 'react';
import { campaignColorLabels, campaignIconLabels, campaignTemplates, categoryLabels, goalLabels } from '../content/customization.ts';
import { WEIGHT_NOTE } from '../content/game.ts';
import { campaignColors, campaignIcons, campaignSchema, categories, goalProgress, goalTypes, isBodyCampaign, titlesFor, usesBodyNumbers, type Campaign, type CampaignGoal } from '../domain/campaigns.ts';
import { makeId, type Task } from '../domain/state.ts';
import { formatDay } from '../domain/calendar.ts';
import { useGame } from './game-context.tsx';
import { Empty, Field, Icon, Meter, PageTitle, SectionTitle } from './primitives.tsx';

type StarterTask = { id: string; title: string; firstStep: string };
const freshGoal = (type: CampaignGoal['type']): CampaignGoal => ({
  id: makeId(), type, name: '', unit: '', start: 0, target: type === 'habit' ? 3 : type === 'time' ? 30 : 10,
  milestones: type === 'milestones' ? [{ id: makeId(), name: '', due: null }] : [],
});

export function newTask(campaignId: string, durationMin = 10): Task {
  return { id: '', title: '', firstStep: '', campaignId, durationMin, type: 'main', recurring: false, repeat: { type: 'once' },
    doneOn: null, skippedOn: null, skipCount: 0, split: false };
}

export function CampaignEditor({ campaign, close }: { campaign?: Campaign; close: (id?: string) => void }) {
  const game = useGame();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Campaign>(campaign ?? {
    id: makeId(), name: '', why: '', category: 'CUSTOM', icon: 'flag', color: 'violet', deadline: null, status: 'active', titles: ['', '', ''], goals: [],
  });
  const [tasks, setTasks] = useState<StarterTask[]>([]);
  const [error, setError] = useState('');
  const body = isBodyCampaign(draft);
  const availableTypes = body ? goalTypes.filter((type) => ['habit', 'milestones', 'time'].includes(type)) : goalTypes;
  const patch = (change: Partial<Campaign>) => { setDraft((previous) => ({ ...previous, ...change })); setError(''); };

  function chooseTemplate(index: number) {
    const template = campaignTemplates[index];
    if (!template) return;
    patch({
      name: index ? template.label : '', why: template.why, category: template.category, color: template.color, icon: template.icon,
      goals: template.goal ? [{ ...freshGoal(template.goal.type), ...template.goal }] : [], titles: ['', '', ''],
    });
  }

  function updateGoal(id: string, change: Partial<CampaignGoal>) {
    patch({ goals: draft.goals.map((goal) => goal.id === id ? { ...goal, ...change } : goal) });
  }

  function propose() {
    const names = body ? ['Alege un gest de grijă pe care vrei să-l încerci', 'Pregătește ce ai nevoie', 'Notează cum ți-a fost']
      : ['Alege primul rezultat pe care vrei să-l vezi', 'Pregătește materialele pentru primul pas', 'Fă o primă încercare și notează ce ai aflat'];
    const goal = { ...freshGoal('milestones'), name: 'Primii pași', milestones: names.map((name) => ({ id: makeId(), name, due: null })) };
    if (draft.goals.length < 16 && !draft.goals.some((item) => item.name === goal.name)) patch({ goals: [...draft.goals, goal] });
    if (!tasks.length) setTasks(names.slice(0, 2).map((title, index) => ({ id: makeId(), title, firstStep: index === 0 ? 'Scrie o singură idee' : 'Alege un singur lucru' })));
  }

  function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 0) {
      if (!draft.name.trim()) { setError('Scrie un nume pentru campanie.'); return; }
      if (body && draft.goals.some((goal) => !availableTypes.includes(goal.type))) {
        patch({ goals: draft.goals.filter((goal) => availableTypes.includes(goal.type)) });
      }
      setStep(1);
      return;
    }
    const candidate = {
      ...draft, titles: draft.titles.map((title, index) => title.trim() || titlesFor(draft.name.trim())[index]),
      goals: draft.goals.map((goal) => ({ ...goal, unit: body ? '' : goal.unit })),
    };
    const parsed = campaignSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(body ? 'Folosește nume și etape care descriu gesturi de grijă.' : 'Verifică numele, țintele și etapele obiectivelor.');
      return;
    }
    if (step === 1) { setStep(2); return; }
    if (body && tasks.some((task) => usesBodyNumbers(task.title, task.firstStep))) {
      setError('Scrie misiunile ca gesturi de grijă.'); return;
    }
    game.commit((previous) => ({
      ...previous,
      campaigns: campaign ? previous.campaigns.map((item) => item.id === campaign.id ? parsed.data : item) : [...previous.campaigns, parsed.data],
      tasks: [...previous.tasks, ...tasks.filter((item) => item.title.trim()).map((item) => ({ ...newTask(draft.id, 5), ...item, title: item.title.trim(), firstStep: item.firstStep.trim() }))],
    }));
    game.showToast(campaign ? 'Campania a fost actualizată.' : 'Campania ta e pregătită.');
    close(draft.id);
  }

  return <><PageTitle title={campaign ? 'Editează campania' : 'Campanie nouă'}>
    <button className="button ghost" onClick={() => close()}><Icon name="back" size={17}/> Înapoi</button>
  </PageTitle>
  <form className="panel detail-card stack campaign-editor" onSubmit={advance}>
    <SectionTitle title={['Ce contează pentru tine?', 'Cum urmărești progresul?', 'Pregătește primii pași'][step]}><span className="count-badge">Pasul {step + 1} din 3</span></SectionTitle>
    <Meter value={step + 1} max={3} label="Pași configurați"/>
    {step === 0 && <>
      {!campaign && <Field label="Pornește de la un model"><select onChange={(event) => chooseTemplate(Number(event.target.value))} defaultValue="0">{campaignTemplates.map((template, index) => <option value={index} key={template.label}>{template.label}</option>)}</select></Field>}
      <Field label="Numele campaniei"><input value={draft.name} maxLength={100} required onChange={(event) => patch({ name: event.target.value })}/></Field>
      <Field label="De ce e importantă?"><textarea value={draft.why} rows={2} maxLength={400} onChange={(event) => patch({ why: event.target.value })}/></Field>
      <div className="field-grid">
        <Field label="Categorie"><select value={draft.category} onChange={(event) => patch({ category: event.target.value as Campaign['category'] })}>{categories.map((category) => <option value={category} key={category}>{categoryLabels[category]}</option>)}</select></Field>
        <Field label="Dată dorită"><input type="date" value={draft.deadline ?? ''} onChange={(event) => patch({ deadline: event.target.value || null })}/></Field>
        <Field label="Simbol"><select value={draft.icon} onChange={(event) => patch({ icon: event.target.value as Campaign['icon'] })}>{campaignIcons.map((icon) => <option value={icon} key={icon}>{campaignIconLabels[icon]}</option>)}</select></Field>
        <Field label="Culoare"><select value={draft.color} onChange={(event) => patch({ color: event.target.value as Campaign['color'] })}>{campaignColors.map((color) => <option value={color} key={color}>{campaignColorLabels[color]}</option>)}</select></Field>
      </div>
      {body && <p className="mini-note"><Icon name="heart" size={16}/> Obiectivele de corp urmăresc gesturi de grijă. {WEIGHT_NOTE}</p>}
    </>}
    {step === 1 && <>
      {body && <p className="mini-note"><Icon name="heart" size={16}/> {WEIGHT_NOTE}</p>}
      {draft.goals.map((goal, index) => <fieldset className="goal-editor stack" key={goal.id}>
        <legend>Obiectivul {index + 1}</legend>
        <Field label="Tipul obiectivului"><select value={goal.type} onChange={(event) => {
          const next = freshGoal(event.target.value as CampaignGoal['type']);
          updateGoal(goal.id, { ...next, id: goal.id, name: goal.name });
        }}>{availableTypes.map((type) => <option value={type} key={type}>{goalLabels[type]}</option>)}</select></Field>
        <Field label="Ce urmărești?"><input value={goal.name} required maxLength={100} onChange={(event) => updateGoal(goal.id, { name: event.target.value })}/></Field>
        {goal.type === 'milestones' ? <>
          {goal.milestones.map((milestone, number) => <div className="field-grid" key={milestone.id}>
            <Field label={`Etapa ${number + 1}`}><input value={milestone.name} required maxLength={100} onChange={(event) => updateGoal(goal.id, { milestones: goal.milestones.map((item) => item.id === milestone.id ? { ...item, name: event.target.value } : item) })}/></Field>
            <Field label="Dată opțională"><input type="date" value={milestone.due ?? ''} onChange={(event) => updateGoal(goal.id, { milestones: goal.milestones.map((item) => item.id === milestone.id ? { ...item, due: event.target.value || null } : item) })}/></Field>
            {goal.milestones.length > 1 && <button className="button ghost small" type="button" onClick={() => updateGoal(goal.id, { milestones: goal.milestones.filter((item) => item.id !== milestone.id) })}>Elimină etapa</button>}
          </div>)}
          <button type="button" className="button ghost small" disabled={goal.milestones.length >= 30} onClick={() => updateGoal(goal.id, { milestones: [...goal.milestones, { id: makeId(), name: '', due: null }] })}><Icon name="plus" size={15}/> Adaugă etapă</button>
        </> : <div className="field-grid">
          {['target', 'cumulative', 'score'].includes(goal.type) && <Field label="Unitate"><input maxLength={24} value={goal.unit} placeholder="pagini, lei sau puncte" onChange={(event) => updateGoal(goal.id, { unit: event.target.value })}/></Field>}
          {['target', 'score'].includes(goal.type) && <Field label="Valoarea de pornire"><input type="number" step="any" value={goal.start} required onChange={(event) => updateGoal(goal.id, { start: Number(event.target.value) })}/></Field>}
          <Field label={goal.type === 'habit' ? 'Zile pe săptămână' : goal.type === 'time' ? 'Minute țintă' : 'Valoarea țintă'}>
            <input type="number" min={goal.type === 'habit' || goal.type === 'time' ? 1 : goal.type === 'cumulative' ? 0.01 : undefined}
              max={goal.type === 'habit' ? 7 : 10000000} step={goal.type === 'habit' || goal.type === 'time' ? 1 : 'any'} required value={goal.target} onChange={(event) => updateGoal(goal.id, { target: Number(event.target.value) })}/>
          </Field>
        </div>}
        <button type="button" className="button ghost small" onClick={() => patch({ goals: draft.goals.filter((item) => item.id !== goal.id) })}>Elimină obiectivul</button>
      </fieldset>)}
      <button type="button" className="button secondary" disabled={draft.goals.length >= 16} onClick={() => patch({ goals: [...draft.goals, freshGoal(body ? 'habit' : 'cumulative')] })}><Icon name="plus" size={17}/> Adaugă obiectiv</button>
    </>}
    {step === 2 && <>
      <button className="button secondary" type="button" onClick={propose}><Icon name="sparkle" size={16}/> Ajută-mă să sparg obiectivul în pași</button>
      {draft.goals.some((goal) => goal.name === 'Primii pași') && <p className="subtle">Etapele propuse se pot edita la pasul anterior.</p>}
      {tasks.map((task, index) => <div key={task.id} className="field-grid">
        <Field label={`Misiunea ${index + 1}`}><input value={task.title} maxLength={200} onChange={(event) => setTasks(tasks.map((item) => item.id === task.id ? { ...item, title: event.target.value } : item))}/></Field>
        <Field label="Primul pas"><input value={task.firstStep} maxLength={200} onChange={(event) => setTasks(tasks.map((item) => item.id === task.id ? { ...item, firstStep: event.target.value } : item))}/></Field>
        <button type="button" className="button ghost small" onClick={() => setTasks(tasks.filter((item) => item.id !== task.id))}>Elimină misiunea</button>
      </div>)}
      <button type="button" className="button ghost small" onClick={() => setTasks([...tasks, { id: makeId(), title: '', firstStep: '' }])}><Icon name="plus" size={16}/> Adaugă o misiune de început</button>
      <details><summary>Titlurile câștigate pe parcurs</summary>
        {draft.titles.map((title, index) => <Field label={`Titlul ${index + 1}`} key={index}><input value={title} maxLength={100} placeholder={titlesFor(draft.name)[index]} onChange={(event) => {
          const titles = [...draft.titles] as Campaign['titles'];
          titles[index] = event.target.value;
          patch({ titles });
        }}/></Field>)}
      </details>
    </>}
    {error && <p className="mini-note" role="alert">{error}</p>}
    <div className="group">
      {step > 0 && <button type="button" className="button ghost" onClick={() => { setStep(step - 1); setError(''); }}>Pasul anterior</button>}
      <button className="button primary">{step === 2 ? 'Salvează campania' : 'Continuă'}<Icon name="arrow" size={16}/></button>
    </div>
  </form></>;
}

export function CampaignGoals({ campaign }: { campaign: Campaign }) {
  const game = useGame();
  const editable = campaign.status === 'active';
  return <section className="panel detail-card stack"><SectionTitle title="Obiectivele tale" icon="target"/>
    {!campaign.goals.length && <Empty text="Adaugă obiective din editorul campaniei când ai o idee."/>}
    {campaign.goals.map((goal) => {
      const progress = goalProgress(game.state, campaign, goal, game.day);
      const label = goal.type === 'time' ? 'min' : goal.type === 'habit' ? 'zile' : goal.type === 'milestones' ? 'etape' : goal.unit;
      const logValue = (value: number, milestoneId?: string) => game.record({
        id: goal.type === 'habit' ? `${goal.id}-${game.day}` : milestoneId ? `${goal.id}-${milestoneId}` : undefined,
        metric: 'progress', campaign: campaign.id, goalId: goal.id, milestoneId, amount: 1, value,
      }, 'Progres înregistrat.');
      return <article className="goal-editor stack" key={goal.id}>
        <div className="meter-label"><h3>{goal.name}</h3><span>{goalLabels[goal.type]}</span></div>
        <p><strong>{progress.amount.toLocaleString('ro-RO')} / {progress.target.toLocaleString('ro-RO')}</strong> {label}</p>
        <Meter value={progress.percent} max={100} label={`Progres pentru ${goal.name}`} color={campaign.color}/>
        {progress.daily !== null && progress.remaining > 0 && <p className="subtle">Ritm orientativ · {progress.daily.toLocaleString('ro-RO')} {label} pe zi.</p>}
        {progress.average > 0 && goal.type !== 'milestones' && <p className="subtle">Ritm mediu · {progress.average.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} {label} pe zi.</p>}
        {goal.type === 'milestones' && goal.milestones.map((item) => <div className="list-item" key={item.id}>
          <div><strong>{item.name}</strong>{item.due && <small>{formatDay(item.due, { day: 'numeric', month: 'long' })}</small>}</div>
          <button className="button ghost small" disabled={!editable || progress.done.has(item.id)} onClick={() => logValue(1, item.id)}>{progress.done.has(item.id) ? 'Bifată' : 'Bifează'}</button>
        </div>)}
        {goal.type === 'habit' && <button className="button secondary" disabled={!editable || progress.values.some((entry) => entry.date === game.day)} onClick={() => logValue(1)}>Bifează pentru azi</button>}
        {['target', 'cumulative', 'score'].includes(goal.type) && <form className="inline-form" onSubmit={(event) => {
          event.preventDefault();
          logValue(Number(new FormData(event.currentTarget).get('value')));
          event.currentTarget.reset();
        }}>
          <Field label={goal.type === 'score' ? 'Scor obținut' : goal.type === 'target' ? 'Valoarea actuală' : 'Cât ai adăugat?'}>
            <input name="value" type="number" min={goal.type === 'score' ? 0 : goal.type === 'cumulative' ? 0.01 : -10000000} max="10000000" step="any" required disabled={!editable}/>
          </Field><button className="button secondary" disabled={!editable}>Înregistrează</button>
        </form>}
        {['score', 'target', 'cumulative'].includes(goal.type) && progress.values.length > 0 && <GoalChart goal={goal} logs={progress.values} />}
      </article>;
    })}
  </section>;
}

function GoalChart({ goal, logs }: { goal: CampaignGoal; logs: { date: string; value?: number }[] }) {
  const points = logs.slice(-10);
  const initial = goal.type === 'cumulative' ? logs.slice(0, -10).reduce((total, entry) => total + (entry.value ?? 0), 0) : 0;
  let running = initial;
  const data = points.map((entry) => {
    running += entry.value ?? 0;
    return goal.type === 'cumulative' ? running : entry.value ?? 0;
  });
  const min = Math.min(goal.type === 'cumulative' ? 0 : goal.start, goal.target, ...data);
  const max = Math.max(goal.target, goal.start, ...data);
  const y = (value: number) => 112 - (value - min) / (max - min || 1) * 92;
  const x = (index: number) => data.length === 1 ? 180 : 22 + index * 316 / (data.length - 1);
  return <><svg className="line-chart" viewBox="0 0 360 128" role="img" aria-label="Evoluția obiectivului și ținta">
    <path d="M22 112h316" className="chart-grid"/><path d={`M22 ${y(goal.target)}h316`} className="chart-target"/>
    <polyline points={data.map((value, index) => `${x(index)},${y(value)}`).join(' ')} className="chart-line"/>
    {data.map((value, index) => <circle key={index} cx={x(index)} cy={y(value)} r="4" className="chart-point"/>)}
  </svg><ul className="history-list">{points.map((entry, index) => <li key={index}>{formatDay(entry.date, { day: 'numeric', month: 'short' })}<strong>{data[index].toLocaleString('ro-RO')} {goal.unit}</strong></li>)}</ul></>;
}
