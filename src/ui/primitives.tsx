import { ArrowDownToLine, ArrowLeft, ArrowRight, BookOpen, Brain, ChartNoAxesColumn, Check, ChevronRight, CircleHelp, Clock3, Dices, Droplet, Flag, Gift, Heart, House, Map, Menu, Moon, Plus, Settings, Snowflake, Sparkles, Smartphone, Target, Timer, Trophy, Wallet, X, Zap } from 'lucide-react';
import type { ReactNode } from 'react';

const icons = {
  home: House, timer: Timer, flag: Flag, map: Map, collection: Trophy, gift: Gift, chart: ChartNoAxesColumn,
  settings: Settings, book: BookOpen, brain: Brain, heart: Heart, dice: Dices, plus: Plus, check: Check, moon: Moon,
  clock: Clock3, sparkle: Sparkles, snow: Snowflake, zap: Zap, trophy: Trophy, scroll: Smartphone, target: Target,
  arrow: ArrowRight, back: ArrowLeft, chevron: ChevronRight, close: X, menu: Menu, help: CircleHelp, download: ArrowDownToLine,
  water: Droplet, wallet: Wallet,
} as const;
export type IconName = keyof typeof icons;

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  const Element = icons[name];
  return <Element size={size} strokeWidth={1.8} className={className} aria-hidden="true"/>;
}

export function IconTile({ name, color = 'violet' }: { name: IconName; color?: string }) {
  return <span className={`icon-tile ${color}`}><Icon name={name}/></span>;
}

export function Meter({ value, max, label, color = 'violet' }: { value: number; max: number; label: string; color?: string }) {
  return <div className={`meter ${color}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max || 1} aria-valuenow={Math.min(max || 1, Math.max(0, value))}>
    <span style={{ width: `${Math.min(100, Math.max(0, value / (max || 1) * 100))}%` }}/>
  </div>;
}

export function PageTitle({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <header className="page-title"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</header>;
}

export function SectionTitle({ title, icon, children }: { title: string; icon?: IconName; children?: ReactNode }) {
  return <header className="section-title"><h2>{icon && <Icon name={icon} size={19}/>} {title}</h2>{children}</header>;
}

export function Toggle({ label, checked, onChange, description }: { label: string; checked: boolean; onChange: (value: boolean) => void; description?: string }) {
  return <label className="toggle-row"><span><strong>{label}</strong>{description && <small>{description}</small>}</span>
    <input className="switch" type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)}/>
  </label>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function Empty({ text }: { text: string }) {
  return <p className="empty"><Icon name="sparkle" size={17}/>{text}</p>;
}
