import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { APP_NAME } from '../content/game.ts';
import { colorLabels, styleLabels } from '../content/strings.ts';
import { tourSteps } from '../content/tour.ts';
import { companionColors, companionStyles, enabled, type Settings } from '../domain/state.ts';
import { Companion, companionPalettes, WinterArt } from './art.tsx';
import { useGame } from './game-context.tsx';
import { Field, Icon } from './primitives.tsx';

const starterColors: Record<Settings['style'], Settings['color']> = {
  fox: 'lavender', cat: 'rose', bear: 'cocoa', bunny: 'peach',
  raccoon: 'blue', owl: 'sun', panda: 'mint', penguin: 'teal',
};

export function CharacterPicker({ onClose }: { onClose?: () => void }) {
  const game = useGame();
  const { settings } = game.state;
  const [name, setName] = useState(settings.name);
  const [style, setStyle] = useState<Settings['style'] | null>(onClose ? settings.style : null);
  const [palette, setPalette] = useState<Settings['color'] | null>(null);
  const variantColor = (variant: Settings['style']) => palette ?? (variant === settings.style ? settings.color : starterColors[variant]);
  const color = variantColor(style ?? settings.style);

  return <main className="character-picker" id="app-content" tabIndex={-1}>
    <header className="picker-header">
      <div className="picker-brand"><span className="brand-icon"><Icon name="sparkle" size={22}/></span><strong>{APP_NAME}</strong></div>
      {onClose && <button className="button ghost small" onClick={onClose}><Icon name="back" size={16}/> Înapoi la Setări</button>}
    </header>
    <div className="picker-layout">
      <section className="picker-preview" aria-label="Previzualizarea companionului ales">
        <WinterArt/>
        <div className="picker-preview-copy">
          <span className="hero-badge"><Icon name="sparkle" size={14}/> {style ? styleLabels[style] : 'Previzualizare'}</span>
          <h2>{style ? name.trim() || styleLabels[style] : styleLabels[settings.style]}</h2>
        </div>
        <Companion key={style ?? 'preview'} settings={{ style: style ?? settings.style, color }} mood={style ? 'excited' : 'happy'} className="picker-companion"/>
      </section>
      <form className="panel picker-form" onSubmit={(event) => {
        event.preventDefault();
        if (!style || !name.trim()) return;
        const character = { name: name.trim(), style, color };
        if (onClose) {
          game.settings(character);
          game.showToast('Companionul a fost actualizat.');
          onClose();
        } else game.startTour(character);
      }}>
        <header><h1>Alege-ți companionul</h1><p>{onClose ? 'Poți schimba oricând personajul, culoarea sau numele.' : 'El îți arată cum funcționează aplicația și îți ține companie la sprinturi.'}</p></header>
        <fieldset className="picker-fieldset">
          <legend>Personaj</legend>
          <div className="character-options">
            {companionStyles.map((variant) => {
              const selected = variant === style;
              return <label className="character-option" key={variant}>
                <input type="radio" name="character" value={variant} checked={selected} required onChange={() => setStyle(variant)}/>
                <span className="character-card">
                  <Companion settings={{ style: variant, color: variantColor(variant) }}/>
                  <strong>{styleLabels[variant]}</strong>
                  {selected && <span className="picked-character"><Icon name="check" size={13}/></span>}
                </span>
              </label>;
            })}
          </div>
        </fieldset>
        <fieldset className="picker-fieldset">
          <legend>Culoare <span className="picker-color-name">· {colorLabels[color]}</span></legend>
          <div className="palette-options">
            {companionColors.map((option) => <label className="palette-option" key={option}>
              <input aria-label={colorLabels[option]} type="radio" name="palette" value={option} checked={color === option} onChange={() => setPalette(option)}/>
              <span className="palette-swatch" style={{ '--swatch': companionPalettes[option][0] } as CSSProperties}>{color === option && <Icon name="check" size={16}/>}</span>
            </label>)}
          </div>
        </fieldset>
        <Field label="Numele companionului"><input name="name" value={name} onChange={(event) => setName(event.target.value)} maxLength={24} required autoComplete="off"/></Field>
        <button className="button primary wide picker-start" disabled={!style || !name.trim()}>{onClose ? 'Salvează companionul' : 'Începe turul'} <Icon name={onClose ? 'check' : 'arrow'} size={18}/></button>
      </form>
    </div>
  </main>;
}

function TaskExample() {
  const [done, setDone] = useState(false);
  return <div className="tour-example">
    <span className="tour-example-icon"><Icon name={done ? 'check' : 'book'} size={18}/></span>
    <div><strong>Exemplu · Citește o pagină</strong><small>{done ? 'Ai bifat exemplul!' : 'Primul pas · Deschide cartea'}</small></div>
    <button className="button ghost small" onClick={() => setDone(true)} disabled={done}>{done ? 'Bifat' : 'Bifează exemplul'}</button>
    {done && <span className="tour-example-feedback" aria-live="polite">Așa arată o misiune bifată.</span>}
  </div>;
}

function SprintExample() {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  return <div className="tour-example">
    <span className="tour-example-icon"><Icon name="timer" size={18}/></span>
    <div><strong>Exemplu · Cronometru</strong><small>{seconds === null ? 'Probă de 5 secunde' : seconds ? `00:0${seconds}` : 'Gata! Poți continua turul.'}</small></div>
    <button className="button ghost small" disabled={Boolean(seconds)} onClick={() => setSeconds(5)}>{seconds === 0 ? 'Reia exemplul' : 'Pornește exemplul'}</button>
  </div>;
}

export function GuidedTour() {
  const game = useGame();
  const { state } = game;
  const steps = tourSteps.filter((step) => (!state.settings.plain || step.id === 'tasks' || step.id === 'settings') && (!('mechanic' in step) || enabled(state, step.mechanic)));
  const index = Math.max(0, steps.findIndex((step) => step.id === state.tourStep));
  const step = steps[index];
  const last = index === steps.length - 1;
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const spotlight = useRef<HTMLDivElement>(null);

  function exit() {
    game.commit((previous) => ({ ...previous, tourStep: null }));
    game.go('azi', true);
    window.requestAnimationFrame(() => document.getElementById('app-content')?.focus({ preventScroll: true }));
  }

  function move(offset: number) {
    const next = steps[index + offset];
    if (next) game.commit((previous) => ({ ...previous, tourStep: next.id }));
    else exit();
  }

  useLayoutEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);

  useLayoutEffect(() => {
    if (game.route !== step.route) {
      game.go(step.route, true);
      return;
    }

    const panel = card.current;
    const outline = spotlight.current;
    const layer = dialog.current;
    if (!panel || !outline || !layer) return;
    const marked = document.querySelector<HTMLElement>(`[data-tour-target="${step.id}"]`);
    const anchor = marked?.getBoundingClientRect().height ? marked : document.querySelector<HTMLElement>('#app-content h1');
    let frame = 0;
    const gutter = 12;

    const measure = () => {
      const width = document.documentElement.clientWidth;
      const height = Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight);
      const panelWidth = panel.offsetWidth;
      const panelHeight = panel.offsetHeight;
      const mobile = width < 761;
      let x = (width - panelWidth) / 2;
      let y = Math.max(gutter, height - panelHeight - (mobile ? 69 : gutter));
      const rect = anchor?.getBoundingClientRect();
      const top = rect ? Math.max(gutter, rect.top - 5) : 0;
      const visibleHeight = rect ? Math.min(rect.bottom + 5, height - gutter) - top : 0;
      const hasAnchor = Boolean(rect && visibleHeight > 8 && rect.right > 0 && rect.left < width);
      layer.toggleAttribute('data-anchored', hasAnchor);
      if (rect && hasAnchor) {
        const left = Math.max(5, rect.left - 5);
        const right = Math.min(width - 5, rect.right + 5);
        const side = !mobile && right + panelWidth + 26 < width ? right + 14 : !mobile && left - panelWidth - 26 > 0 ? left - panelWidth - 14 : null;
        const maxHighlight = side === null ? Math.max(48, height - top - panelHeight - 33) : visibleHeight;
        const bottom = top + Math.min(visibleHeight, maxHighlight);
        outline.style.left = `${left}px`;
        outline.style.top = `${top}px`;
        outline.style.width = `${right - left}px`;
        outline.style.height = `${bottom - top}px`;

        if (side !== null) {
          x = side;
          y = top;
        } else {
          x = (left + right - panelWidth) / 2;
          y = bottom + panelHeight + 20 <= height ? bottom + 12 : top - panelHeight - 12 >= gutter ? top - panelHeight - 12 : height - panelHeight - gutter;
        }
      }
      panel.style.left = `${Math.max(gutter, Math.min(x, width - panelWidth - gutter))}px`;
      panel.style.top = `${Math.max(gutter, Math.min(y, height - panelHeight - gutter))}px`;
    };

    frame = window.requestAnimationFrame(() => {
      if (anchor) {
        const rect = anchor.getBoundingClientRect();
        const lead = Math.min(82, window.innerHeight * 0.1);
        window.scrollTo(0, Math.max(0, window.scrollY + rect.top - lead));
      }
      measure();
      panel.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    });
    const resize = new ResizeObserver(measure);
    resize.observe(panel);
    if (anchor) resize.observe(anchor);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  // Reposition when this checkpoint or the screen underneath changes.
  }, [game.route, step.id]);

  return <dialog ref={dialog} className="tour-layer" aria-labelledby="tour-title" aria-describedby="tour-description" onCancel={(event) => { event.preventDefault(); exit(); }}>
    <div className="tour-spotlight" ref={spotlight} aria-hidden="true"/>
    <div className="tour-card panel" ref={card} data-tour-step={step.id}>
      <div className="tour-card-content" key={step.id}>
        <div className="tour-profile">
          <span className="tour-avatar"><Companion settings={state.settings} equipped={state.equipped} mood="excited"/></span>
          <div className="tour-speaker"><strong>{state.settings.name}</strong><span>Pasul {index + 1} din {steps.length}</span></div>
        </div>
        <h2 id="tour-title" tabIndex={-1}>{step.title}</h2>
        <p id="tour-description">{step.text}</p>
        {step.id === 'tasks' && <TaskExample/>}
        {step.id === 'timer' && <SprintExample/>}
        {'example' in step && <p className="tour-static-example"><Icon name="sparkle" size={16}/>{step.example}</p>}
        <footer className="tour-actions">
          <button type="button" className="button ghost small tour-skip" onClick={exit}>Sari peste tur</button>
          <div className="tour-nav">
            {index > 0 && <button type="button" className="button ghost icon-button" aria-label="Pasul anterior" onClick={() => move(-1)}><Icon name="back" size={17}/></button>}
            <button type="button" className="button primary" onClick={() => move(1)}>{last ? 'Încheie turul' : 'Mai departe'} <Icon name={last ? 'check' : 'arrow'} size={17}/></button>
          </div>
        </footer>
      </div>
    </div>
  </dialog>;
}
