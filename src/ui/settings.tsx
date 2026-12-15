import { useState } from 'react';
import { EXAM_TARGET, mechanicsLabels, WEIGHT_NOTE } from '../content/game.ts';
import { colorLabels, styleLabels } from '../content/strings.ts';
import { companionColors, companionStyles, type Settings as Preferences } from '../domain/state.ts';
import { Companion } from './art.tsx';
import { useGame } from './game-context.tsx';
import { Field, Icon, PageTitle, SectionTitle, Toggle } from './primitives.tsx';

export function SettingsPage() {
  const game = useGame();
  const { state } = game;
  const prefs = state.settings;
  const [backup, setBackup] = useState<File | null>(null);
  const [name, setName] = useState(prefs.name);
  return <><PageTitle title="Setări" description="Potrivește aplicația cu ritmul tău."/>
    <div className="detail-grid">
      <section className="panel detail-card stack"><SectionTitle title="Companion" icon="sparkle"/>
        <div className="companion-settings">
          <Companion settings={prefs} equipped={state.equipped}/>
          <div className="stack">
            <form className="stack" onSubmit={(event) => {
              event.preventDefault();
              if (!name.trim()) return;
              game.settings({ name: name.trim() });
              game.showToast('Numele companionului a fost salvat.');
            }}>
              <Field label="Numele companionului"><input value={name} onChange={(event) => setName(event.target.value)} maxLength={24} required/></Field>
              <button className="button secondary small">Salvează numele</button>
            </form>
            <Field label="Stil"><select value={prefs.style} onChange={(event) => game.settings({ style: event.target.value as Preferences['style'] })}>{companionStyles.map((style) => <option value={style} key={style}>{styleLabels[style]}</option>)}</select></Field>
            <Field label="Culoare"><select value={prefs.color} onChange={(event) => game.settings({ color: event.target.value as Preferences['color'] })}>{companionColors.map((color) => <option value={color} key={color}>{colorLabels[color]}</option>)}</select></Field>
          </div>
        </div>
        <Field label="Mesajele companionului"><select value={prefs.messages} onChange={(event) => game.settings({ messages: event.target.value as Preferences['messages'] })}><option value="all">Mai des</option><option value="few">Doar la momente importante</option><option value="off">Oprite</option></select></Field>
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
      <section className="panel detail-card stack"><SectionTitle title="Datele tale" icon="download"/>
        <p className="subtle">Progresul este păstrat în acest browser. Exportă o copie pentru alt telefon sau dacă vrei să eliberezi datele Safari.</p>
        <button className="button secondary" onClick={game.exportData}><Icon name="download" size={17}/> Exportă o copie JSON</button>
        <Field label="Alege o copie JSON"><input type="file" accept=".json,application/json" onChange={(event) => setBackup(event.target.files?.[0] ?? null)}/></Field>
        {backup && <button className="button secondary" onClick={async () => { await game.restore(backup); setBackup(null); }}>Înlocuiește progresul cu această copie</button>}
        <button className="button danger" onClick={() => game.setDialog({ kind: 'reset' })}>Resetează datele</button>
      </section>
      <section className="panel detail-card stack"><SectionTitle title="Pe iPhone" icon="scroll"/>
        <p className="subtle">Deschide linkul în Safari. Dacă vrei o scurtătură, din meniul Partajare alege „Adăugați la ecranul principal”. După prima vizită, poți folosi aplicația și fără internet.</p>
        <Toggle label="Instrumente de test" checked={prefs.dev} onChange={(dev) => game.settings({ dev })}/>
        {prefs.dev && <div className="stack">
          <Field label="Călătorie în timp · ora României"><input type="datetime-local" value={prefs.override} onChange={(event) => game.settings({ override: event.target.value.slice(0, 16) })}/></Field>
          <div className="group">
            {([['2026-12-15T12:00', 'Pre-sezon'], ['2027-01-01T00:00', 'Ziua 1'], ['2027-01-21T12:00', 'Ultima zi'], ['2027-01-22T12:00', 'După sezon']] as const).map(([override, label]) => <button key={override} className="button ghost small" onClick={() => game.settings({ override })}>{label}</button>)}
            <button className="button secondary small" onClick={() => game.settings({ override: '' })}>Ora reală</button>
          </div>
          <div className="group">
            <button className="button secondary small" onClick={() => game.commit((previous) => ({ ...previous, campaignXp: { ...previous.campaignXp, study: previous.campaignXp.study + 100 } }))}>Adaugă 100 XP</button>
            <button className="button secondary small" onClick={game.spawnChest}>Creează un cufăr</button>
            <button className="button danger small" onClick={() => game.setDialog({ kind: 'reset' })}>Resetează datele</button>
          </div>
        </div>}
      </section>
    </div>
  </>;
}
