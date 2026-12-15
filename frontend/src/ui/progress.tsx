import { useState } from 'react';
import { GAME, rarityLabels, type CampaignId } from '../content/game.ts';
import { slotLabels } from '../content/strings.ts';
import { stickers } from '../content/stickers.ts';
import { addDays, formatDay, weekStart } from '../domain/calendar.ts';
import { allAchievements, bossStatus, catalog, endedUnlocked, getQuests, levelProgress, scrollLog, tally, weeklyConsistency } from '../domain/engine.ts';
import { allSeasons } from '../domain/seasons.ts';
import { activeCampaigns, campaignFor } from '../domain/campaigns.ts';
import { enabled, makeId } from '../domain/state.ts';
import { assetStyle, CosmeticArt } from './art.tsx';
import { useGame } from './game-context.tsx';
import { Empty, Field, Icon, IconTile, Meter, PageTitle, SectionTitle } from './primitives.tsx';
import type { SeasonDefinition } from '../content/seasons/schema.ts';

export function StoryMap({ region }: { region: CampaignId | null }) {
  const game = useGame();
  const { state, season } = game;
  const [selected, setSelected] = useState<CampaignId | null>(region);
  const [definition, setDefinition] = useState<SeasonDefinition | undefined>(season.active ?? season.past);
  const chapterSeason = definition ?? season.active ?? season.past;
  if (!enabled(state, 'story')) return <><PageTitle title="Hartă"/><Empty text="Poveștile sunt puse deoparte. Le poți porni din Setări."/></>;
  return <><PageTitle title="Harta poveștii" description={chapterSeason?.name ?? 'Pregătim potecile pentru prima expediție.'}/>
    {allSeasons.length > 1 && <div className="page-actions"><Field label="Sezon"><select value={chapterSeason?.id ?? ''} onChange={(event) => setDefinition(allSeasons.find((item) => item.id === event.target.value))}>{allSeasons.filter((item) => item.startDate <= game.day).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field></div>}
    {!activeCampaigns(state).length && <Empty text="Creează sau reactivează o campanie ca să-ți vezi regiunile aici."/>}
    <div className="region-grid">{activeCampaigns(state).map((campaign) => {
      const id = campaign.id;
      const level = levelProgress(state.campaignXp[id] ?? 0).level;
      const chapters = chapterSeason?.chapters.filter((item) => item.campaign === id) ?? [];
      return <section className={`panel region-card ${selected === id ? 'chosen' : ''}`} data-tour-target={id === 'study' ? 'story' : undefined} key={id}>
        <button className="region-heading" type="button" aria-expanded={selected === id} onClick={() => setSelected(selected === id ? null : id)}>
          <IconTile name={campaign.icon} color={campaign.color}/><span><strong>{campaign.name}</strong><small>{campaign.why || 'Regiunea ta de poveste'}</small></span><Icon name="chevron" size={18}/>
        </button>
        {selected === id && <div className="chapter-list">
          {!chapters.length && <Empty text="Capitolele se deschid odată cu sezonul."/>}
          {chapters.map((chapter) => <button key={chapter.id} className="button ghost chapter" disabled={level < chapter.level} onClick={() => game.setDialog({ kind: 'scene', title: chapter.name, text: chapter.scene, id: chapter.id })}>
            <Icon name={state.openedScenes.includes(chapter.id) ? 'check' : 'book'} size={17}/><span>{chapter.name}</span><small>Nivel {chapter.level}</small>
          </button>)}
        </div>}
      </section>;
    })}</div>
    {chapterSeason && <section className="panel detail-card stack page-actions">
      <SectionTitle title={chapterSeason.ending.name} icon="sparkle"/>
      {endedUnlocked(state, chapterSeason) ? <button className="button primary" onClick={() => game.setDialog({ kind: 'scene', title: chapterSeason.ending.name, text: chapterSeason.ending.scene, id: `${chapterSeason.id}-ending` })}>Privește finalul <Icon name="arrow" size={17}/></button>
        : <><p className="subtle">Mai multe poteci duc la finalul poveștii.</p><ul className="ending-paths">{chapterSeason.ending.paths.map((path) => <li key={path.metric}><strong>{tally(state.events, path, { start: chapterSeason.startDate, end: chapterSeason.endDate }, true)}/{path.target}</strong> {path.metric === 'boss' ? 'victorii cu Scrollzilla' : path.metric === 'day' ? 'zile cu câte un pas' : path.metric === 'focus' ? 'minute de concentrare' : 'pași în expediție'}</li>)}</ul></>}
    </section>}
  </>;
}

export function Collection() {
  const game = useGame();
  const { state } = game;
  const [tab, setTab] = useState<'cosmetics' | 'stickers' | 'achievements' | 'titles'>('cosmetics');
  const available = catalog.filter((item) => state.inventory.includes(item.id) || allSeasons.some((season) => season.startDate <= game.day && season.cosmetics.includes(item)));
  const achievements = allAchievements.filter((item) => state.achievements.includes(item.id) || !item.hidden && (item.id.startsWith('base-') || allSeasons.some((season) => season.startDate <= game.day && season.achievements.includes(item))));
  const total = available.length + stickers.length + allAchievements.filter((item) => item.id.startsWith('base-') || allSeasons.some((season) => season.startDate <= game.day && season.achievements.includes(item))).length;
  const owned = state.inventory.filter((item) => available.some((cosmetic) => cosmetic.id === item) || stickers.some((sticker) => sticker.id === item)).length + state.achievements.length;
  if (!enabled(state, 'collection')) return <><PageTitle title="Colecție"/><Empty text="Colecția poate fi activată din Setări."/></>;
  return <><PageTitle title="Colecție" description="Lucrurile câștigate rămân ale tale, sezon după sezon."/>
    <section className="panel detail-card collection-overview" data-tour-target="collection">
      <IconTile name="collection" color="gold"/><div><h2>Albumul tău</h2><p>{owned} / {Math.max(total, owned)} piese și realizări</p></div>
      <div className="collection-meter"><strong>{total ? Math.min(100, Math.round(owned / total * 100)) : 0}%</strong><Meter value={owned} max={Math.max(total, owned)} label="Album completat" color="gold"/></div>
    </section>
    <div className="segmented page-actions" aria-label="Secțiunea colecției">
      {([['cosmetics', 'Cosmetice'], ['stickers', 'Abțibilduri'], ['achievements', 'Realizări'], ['titles', 'Titluri și evoluții']] as const).map(([id, label]) => <button key={id} onClick={() => setTab(id)} aria-pressed={tab === id}>{label}</button>)}
    </div>
    {tab === 'cosmetics' && <>{!available.length && <Empty text="Primele cosmetice ajung odată cu expediția."/>}<div className="collection-grid">
      {available.map((item) => {
        const has = state.inventory.includes(item.id);
        const worn = state.equipped[item.slot] === item.id;
        return <article className={`panel collection-item ${has ? '' : 'unowned'}`} style={assetStyle(item)} key={item.id}>
          <CosmeticArt item={item}/><h3>{item.name}</h3><p>{rarityLabels[item.rarity]} · {slotLabels[item.slot]}</p>
          {has && <button className="button ghost small" aria-pressed={worn} onClick={() => game.commit((previous) => {
            const equipped = { ...previous.equipped };
            if (worn) delete equipped[item.slot];
            else equipped[item.slot] = item.id;
            return { ...previous, equipped };
          })}>{worn ? 'Scoate' : 'Echipează'}</button>}
        </article>;
      })}
    </div></>}
    {tab === 'stickers' && <div className="collection-grid">{stickers.map((item) => {
      const campaign = campaignFor(state, item.campaign);
      return <article className="panel collection-item" key={item.id}>
        <IconTile name={campaign.icon} color={campaign.color}/><h3>{item.name}</h3><p>{campaign.name}</p>
        <span className="count-badge">{state.inventory.includes(item.id) ? 'În album' : 'De descoperit'}</span>
      </article>;
    })}</div>}
    {tab === 'achievements' && <div className="collection-grid">{achievements.map((item) => <article className="panel collection-item" key={item.id}>
      <IconTile name={state.achievements.includes(item.id) ? 'trophy' : 'target'} color={state.achievements.includes(item.id) ? 'gold' : 'violet'}/>
      <h3>{item.name}</h3><p>{item.detail}</p>{state.achievements.includes(item.id) && <span className="count-badge">Câștigată</span>}
    </article>)}</div>}
    {tab === 'titles' && <div className="detail-grid"><section className="panel detail-card stack">
      <SectionTitle title="Titluri câștigate" icon="trophy"/>
      {state.titles.length ? <ul className="history-list">{state.titles.map((title) => <li key={title}>{title}</li>)}</ul> : <Empty text="Titlurile de expediție se adună pe potecă."/>}
      {state.inventory.includes('keepsake-boss') && <p className="count-badge">Insigna lui Scrollzilla</p>}
      {state.inventory.includes('keepsake-mock') && <p className="count-badge">Insigna simulării</p>}
    </section><section className="panel detail-card stack"><SectionTitle title={`Evoluțiile lui ${state.settings.name}`} icon="sparkle"/>
      {GAME.evolutionLevels.map((level, index) => <div className="list-item" key={level}><span>{['Micul companion', 'Călătorul cu stea', 'Ghidul constelațiilor'][index]}</span><span className="count-badge">Nivel {level}</span></div>)}
    </section></div>}
  </>;
}

function NamedEditor({ kind }: { kind: 'rewards' | 'alternatives' }) {
  const game = useGame();
  const [editing, setEditing] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const rewards = kind === 'rewards';
  return <section className="panel detail-card stack" data-tour-target={rewards ? 'rewards' : undefined}>
    <SectionTitle title={rewards ? 'Meniul tău' : 'Alternative de 2 minute'} icon={rewards ? 'gift' : 'sparkle'}/>
    {game.state[kind].map((item) => <div className="list-item" key={item.id}>
      {editing === item.id ? <form className="inline-form flex-grow" onSubmit={(event) => {
        event.preventDefault();
        const name = value.trim();
        if (!name) return;
        game.commit((previous) => ({ ...previous, [kind]: previous[kind].map((entry) => entry.id === item.id ? { ...entry, name } : entry) }));
        setEditing(null);
      }}><input aria-label="Denumire" value={value} onChange={(event) => setValue(event.target.value)} required maxLength={200}/><button className="button secondary small">Salvează</button><button type="button" className="button ghost small" onClick={() => setEditing(null)}>Anulează</button></form>
        : <><span>{item.name}</span><div className="group"><button className="button ghost small" aria-label={`Editează ${item.name}`} onClick={() => { setEditing(item.id); setValue(item.name); }}>Editează</button><button className="button ghost icon-button" aria-label={`Elimină ${item.name}`} onClick={() => game.commit((previous) => ({ ...previous, [kind]: previous[kind].filter((entry) => entry.id !== item.id) }))}><Icon name="close" size={16}/></button></div></>}
    </div>)}
    <form className="inline-form" onSubmit={(event) => {
      event.preventDefault();
      const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
      if (!name) return;
      game.commit((previous) => ({ ...previous, [kind]: [...previous[kind], { id: makeId(), name }] }));
      event.currentTarget.reset();
    }}>
      <Field label={rewards ? 'Recompensă nouă' : 'Alternativă nouă'}><input name="name" required maxLength={200}/></Field>
      <button className="button secondary"><Icon name="plus" size={16}/> Adaugă</button>
    </form>
    {rewards && enabled(game.state, 'rewards') && <button className="button ghost" disabled={!game.state.rewards.length} onClick={() => game.setDialog({ kind: 'reward' })}><Icon name="gift" size={17}/> Alege o recompensă</button>}
  </section>;
}

export function Rewards() {
  const game = useGame();
  return <><PageTitle title="Recompense" description="Păstrează aici pauzele și lucrurile care îți fac plăcere."/>
    {game.state.pendingChests.length > 0 && enabled(game.state, 'chests') && <div className="page-actions"><button className="button primary" onClick={() => game.setDialog({ kind: 'chests' })}><Icon name="gift" size={17}/> Cuferele tale ({game.state.pendingChests.length})</button></div>}
    <div className="detail-grid"><NamedEditor kind="rewards"/><NamedEditor kind="alternatives"/></div></>;
}

function ScrollTrend({ start, end }: { start: string; end: string }) {
  const game = useGame();
  const series = start === weekStart(game.day) && end === addDays(start, 6)
    ? scrollLog(game.state, game.day) : game.state.checkins.filter((entry) => entry.date >= start && entry.date <= end).sort((a, b) => a.date.localeCompare(b.date));
  const max = Math.max(30, ...series.map((entry) => entry.minutes ?? 0));
  if (!series.some((entry) => entry.minutes !== undefined)) return <Empty text="Poți nota timpul de scroll ca să vezi cum se schimbă în timp."/>;
  return <div className="scroll-trend" role="list" aria-label="Timp de scroll raportat">{series.map((entry) => <div role="listitem" key={entry.date} className="trend-cell">
    <span>{entry.minutes === undefined ? '—' : `${entry.minutes} min`}</span><span className="trend-track"><i style={{ height: entry.minutes === undefined ? '0%' : `${Math.max(3, entry.minutes / max * 100)}%` }}/></span>
    <small>{formatDay(entry.date, series.length === 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' })}</small>
  </div>)}</div>;
}

export function Recap({ start, end }: { start: string; end: string }) {
  const { state } = useGame();
  const period = { start, end };
  return <>
    <div className="stat-grid">{([['task', 'misiuni'], ['sprint', 'sprinturi'], ['pages', 'pagini'], ['boss', 'victorii']] as const).map(([metric, label]) =>
      <div className="quick-stat" key={metric}><strong>{tally(state.events, { metric }, period)}</strong><span>{label}</span></div>)}</div>
    {enabled(state, 'scroll') && <ScrollTrend start={start} end={end}/>}
  </>;
}

export function Week() {
  const game = useGame();
  const { state, day } = game;
  const start = weekStart(day);
  const boss = bossStatus(state, day);
  const consistency = weeklyConsistency(state, day);
  const quests = getQuests(state, day).weekly;
  const saved = state.checkins.find((item) => item.date === day)?.minutes;
  const [minutes, setMinutes] = useState(saved ?? 30);
  return <><PageTitle title="Săptămâna ta" description={`${formatDay(start, { day: 'numeric', month: 'long' })} – ${formatDay(addDays(start, 6), { day: 'numeric', month: 'long' })}`}/>
    <div className="detail-grid">
      <section className="panel detail-card stack" data-tour-target="review"><SectionTitle title="Ce ai făcut până acum" icon="chart"/><Recap start={start} end={addDays(start, 6)}/>
        {enabled(state, 'boss') && <p className="mini-note"><Icon name="snow" size={16}/>{boss.won ? 'Scrollzilla și-a luat o pauză.' : `Scrollzilla · ${boss.remaining} din ${boss.max} energie. La început de săptămână revine cu bateriile pline.`}</p>}
        {enabled(state, 'consistency') && <p className="mini-note"><Icon name="zap" size={16}/>{consistency.days} zile în ritmul tău.{consistency.freeze ? ' Ai o pauză de rezervă săptămâna asta.' : ''}</p>}
      </section>
      {enabled(state, 'scroll') && <section className="panel detail-card stack"><SectionTitle title="Cât ai scrollat azi?" icon="scroll"/>
        <Field label={`Timp estimat · ${minutes} min`}><input type="range" min="0" max="720" step="1" value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}/></Field>
        <div className="inline-form"><Field label="Minute de scroll"><input type="number" min="0" max="720" value={minutes} onChange={(event) => setMinutes(Math.min(720, Math.max(0, Math.round(Number(event.target.value)))))}/></Field>
          <button className="button secondary" onClick={() => {
            game.commit((previous) => ({ ...previous, checkins: [...previous.checkins.filter((item) => item.date !== day), { date: day, minutes }] }));
            game.showToast('Am notat estimarea ta.');
          }}>{saved === undefined ? 'Salvează' : 'Actualizează'}</button>
        </div>
      </section>}
      {enabled(state, 'quests') && <section className="panel detail-card stack"><SectionTitle title="Misiunile săptămânii" icon="target"/>
        {quests.map(({ quest, key, progress, complete }) => <div className="quest-line" key={key}><span className={`quest-check ${complete ? 'checked' : ''}`}><Icon name={complete ? 'check' : 'sparkle'} size={15}/></span><span><strong>{quest.name}</strong><small>{quest.detail}</small></span><span className="count-badge">{Math.min(progress, quest.target)}/{quest.target}</span></div>)}
      </section>}
      <section className="panel detail-card stack"><SectionTitle title="Ți-a fost de ajutor sistemul săptămâna asta? Ce schimbăm?"/>
        <form className="stack" onSubmit={(event) => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          const adjustment = submitter?.value === 'less' ? 'less' : submitter?.value === 'more' ? 'more' : 'theme';
          const note = String(new FormData(event.currentTarget).get('note') ?? '').slice(0, 500);
          game.commit((previous) => ({
            ...previous,
            feedback: [...previous.feedback.filter((entry) => weekStart(entry.date) !== start), { date: day, adjustment, note }],
            settings: adjustment === 'theme' ? previous.settings : { ...previous.settings, plain: adjustment === 'less', messages: adjustment === 'less' ? 'few' : 'all' },
          }));
          game.showToast(adjustment === 'theme' ? 'Am păstrat ideea pentru o expediție viitoare.' : 'Am ajustat ritmul jocului.');
          if (adjustment === 'less') game.go('azi');
        }}>
          <Field label="O idee pentru săptămâna viitoare"><textarea rows={2} name="note" maxLength={500} defaultValue={state.feedback.find((entry) => weekStart(entry.date) === start)?.note}/></Field>
          <div className="group"><button className="button secondary small" value="less">Mai puțin joc</button><button className="button secondary small" value="more">Mai mult joc</button><button className="button secondary small" value="theme">Altă temă de sezon</button></div>
        </form>
      </section>
    </div></>;
}
