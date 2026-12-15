import { useState } from 'react';
import { EXAM_TARGET, mechanicsLabels, PRESEASON_START, WEIGHT_NOTE } from '../content/game.ts';
import { addDays } from '../domain/calendar.ts';
import { allSeasons } from '../domain/seasons.ts';
import { colorLabels, styleLabels } from '../content/strings.ts';
import type { Settings as Preferences } from '../domain/state.ts';
import { Companion } from './art.tsx';
import { useGame } from './game-context.tsx';
import { Field, Icon, PageTitle, SectionTitle, Toggle } from './primitives.tsx';
import { AccountPanel, useAccount } from '../account/account-ui.tsx';

const firstSeason = allSeasons[0];
const travelDates = [
  PRESEASON_START < firstSeason.startDate ? [`${PRESEASON_START}T12:00`, 'Pre-sezon'] : [`${addDays(firstSeason.startDate, -1)}T12:00`, 'Înainte de sezon'],
  [`${firstSeason.startDate}T00:00`, 'Ziua 1'],
  [`${firstSeason.endDate}T12:00`, 'Ultima zi'],
  [`${addDays(firstSeason.endDate, 1)}T12:00`, 'După sezon'],
];

export function SettingsPage({ onEditCharacter }: { onEditCharacter: () => void }) {
  const game = useGame();
  const { profile: account } = useAccount();
  const { state } = game;
  const prefs = state.settings;
  const [backup, setBackup] = useState<File | null>(null);
  return <><PageTitle title="Setări" description="Potrivește aplicația cu ritmul tău."/>
    <div className="detail-grid">
      <AccountPanel/>
      <section className="panel detail-card stack" data-tour-target="settings"><SectionTitle title="Companion" icon="sparkle"/>
        <div className="companion-settings">
          <Companion settings={prefs} equipped={state.equipped}/>
          <div className="stack">
            <div><h3>{prefs.name}</h3><p className="subtle">{styleLabels[prefs.style]} · {colorLabels[prefs.color]}</p></div>
            <button className="button secondary" onClick={onEditCharacter}><Icon name="sparkle" size={17}/> Schimbă companionul</button>
          </div>
        </div>
        <Field label="Mesajele companionului"><select value={prefs.messages} onChange={(event) => game.settings({ messages: event.target.value as Preferences['messages'] })}><option value="all">Mai des</option><option value="few">Doar la momente importante</option><option value="off">Oprite</option></select></Field>
        <button className="button secondary" onClick={() => game.startTour()}><Icon name="map" size={17}/> Reia turul ghidat</button>
      </section>
      <section className="panel detail-card stack"><SectionTitle title="Confort și pauze" icon="moon"/>
        <Toggle label="Pauză de la joc" description="Vezi lista simplă de sarcini. Poți reveni oricând." checked={prefs.plain} onChange={(plain) => game.settings({ plain })}/>
        <Toggle label="Sunet" checked={prefs.sound} onChange={(sound) => game.settings({ sound })}/>
        <Toggle label="Vibrații" description="Disponibile pe dispozitivele compatibile." checked={prefs.haptics} onChange={(haptics) => game.settings({ haptics })}/>
        <Field label="Aspect"><select value={prefs.theme} onChange={(event) => game.settings({ theme: event.target.value as Preferences['theme'] })}><option value="auto">Ca pe dispozitiv</option><option value="light">Luminos</option><option value="dark">Întunecat</option></select></Field>
        <Field label="Ora de liniște · ora României"><input type="time" value={prefs.windDown} onChange={(event) => game.settings({ windDown: event.target.value })}/></Field>
        <p className="subtle">Cuferele, misiunile și adversarii fac pauză până la 05:00. Poți lăsa ora necompletată.</p>
        <Field label="Minute de scroll pentru un sprint de 25 min"><input type="number" min="0" max="60" value={prefs.scrollPerSprint} onChange={(event) => game.settings({ scrollPerSprint: Math.min(60, Math.max(0, Math.round(Number(event.target.value)))) })}/></Field>
        <Field label="Cufere pe zi"><input type="number" min="1" max="20" value={prefs.chestCap} onChange={(event) => game.settings({ chestCap: Math.min(20, Math.max(1, Math.round(Number(event.target.value)))) })}/></Field>
      </section>
      <section className="panel detail-card stack"><SectionTitle title="Obiective" icon="target"/>
        <p className="subtle">Rezidențiat · reper de {EXAM_TARGET} puncte la simulare.</p>
        <Field label="Data examenului"><input type="date" value={prefs.examDate} onChange={(event) => game.settings({ examDate: event.target.value })}/></Field>
        <Field label="Număr total de grile propus"><input type="number" min="0" max="1000000" inputMode="numeric" value={prefs.questionGoal || ''} onChange={(event) => game.settings({ questionGoal: Math.min(1000000, Math.max(0, Math.round(Number(event.target.value)))) })}/></Field>
        <Toggle label="Arată jurnalul opțional de greutate" checked={prefs.weight} onChange={(weight) => game.settings({ weight })}/>
        <p className="subtle">{WEIGHT_NOTE}</p>
      </section>
      <section className="panel detail-card stack"><SectionTitle title="Elemente de joc" icon="dice"/>
        {Object.entries(mechanicsLabels).map(([id, label]) => {
          const key = id as keyof Preferences['mechanics'];
          return <Toggle key={key} label={label} checked={prefs.mechanics[key]} onChange={(value) => game.settings({ mechanics: { ...prefs.mechanics, [key]: value } })}/>;
        })}
      </section>
      {!account && <section className="panel detail-card stack"><SectionTitle title="Datele tale" icon="download"/>
        <p className="subtle">Progresul este păstrat în acest browser. Exportă o copie pentru alt telefon sau dacă vrei să eliberezi datele Safari.</p>
        <button className="button secondary" onClick={game.exportData}><Icon name="download" size={17}/> Exportă o copie JSON</button>
        <Field label="Alege o copie JSON"><input type="file" accept=".json,application/json" onChange={(event) => setBackup(event.target.files?.[0] ?? null)}/></Field>
        {backup && <button className="button secondary" onClick={async () => { await game.restore(backup); setBackup(null); }}>Înlocuiește progresul cu această copie</button>}
        <button className="button danger" onClick={() => game.setDialog({ kind: 'reset' })}>Resetează datele</button>
      </section>}
      <section className="panel detail-card stack"><SectionTitle title="Pe iPhone" icon="scroll"/>
        <p className="subtle">Deschide linkul în Safari. Dacă vrei o scurtătură, din meniul Partajare alege „Adăugați la ecranul principal”. După prima vizită, poți folosi aplicația și fără internet.</p>
        {(!account || account.demo) && <Toggle label="Instrumente de test" checked={prefs.dev} onChange={(dev) => game.settings({ dev })}/>}
        {prefs.dev && (!account || account.demo) && <div className="stack">
          <Field label="Călătorie în timp · ora României"><input type="datetime-local" value={prefs.override} onChange={(event) => game.settings({ override: event.target.value.slice(0, 16) })}/></Field>
          <div className="group">
            {travelDates.map(([override, label]) => <button key={override} className="button ghost small" onClick={() => game.settings({ override })}>{label}</button>)}
            <button className="button secondary small" onClick={() => game.settings({ override: '' })}>Ora reală</button>
          </div>
          <div className="group">
            <button className="button secondary small" onClick={() => game.commit((previous) => ({ ...previous, campaignXp: { ...previous.campaignXp, study: previous.campaignXp.study + 100 } }))}>Adaugă 100 XP</button>
            <button className="button secondary small" onClick={game.spawnChest}>Creează un cufăr</button>
            {!account && <button className="button danger small" onClick={() => game.setDialog({ kind: 'reset' })}>Resetează datele</button>}
          </div>
        </div>}
      </section>
    </div>
  </>;
}
