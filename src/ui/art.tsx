import { useId } from 'react';
import type { CSSProperties } from 'react';
import type { Cosmetic } from '../content/seasons/schema.ts';
import { catalog } from '../domain/engine.ts';
import type { Settings, State } from '../domain/state.ts';

export type Mood = 'happy' | 'excited' | 'sleepy';
export const companionPalettes = {
  lavender: ['#a283ed', '#c4afff', '#6954ae'],
  blue: ['#6c9edc', '#9ec8f4', '#4561a0'],
  peach: ['#de8f92', '#ffc2b0', '#904b77'],
  mint: ['#62ac9f', '#a1e2ce', '#467b85'],
  sun: ['#e1a650', '#ffde8a', '#a26c41'],
  rose: ['#d977a6', '#ffc1dc', '#984870'],
  teal: ['#459fa7', '#9ae0de', '#306c82'],
  cocoa: ['#ac786b', '#e6bba4', '#674b59'],
};

export function CosmeticArt({ item, className }: { item: Cosmetic; className?: string }) {
  const { color, accent, motif } = item.asset;
  return <svg className={className} viewBox="0 0 100 80" aria-hidden="true">
    {item.slot === 'hat' && <><path d="M22 55c0-22 8-35 27-35s30 13 30 35Z" fill={color}/><circle cx="49" cy="18" r="9" fill={accent}/><rect x="16" y="52" width="70" height="13" rx="6" fill={accent}/></>}
    {item.slot === 'scarf' && <><path d="M24 28q25 12 52 0v19q-27 13-52 0Z" fill={color}/><path d="M54 43h19v27H54z" fill={color}/><path d="M57 63h13m-10 5v6m6-6v6" stroke={accent} strokeWidth="3" strokeLinecap="round"/></>}
    {item.slot === 'outfit' && <><path d="m33 21 16 6 18-6 16 12-9 12-7-4v24H33V41l-7 4-9-12Z" fill={color}/><path d="m38 24 11 13 13-13M49 37v28" fill="none" stroke={accent} strokeWidth="4"/></>}
    {item.slot === 'background' && <><rect x="14" y="12" width="72" height="55" rx="10" fill={color}/><path d="m17 61 19-17 10 8 15-19 22 28Z" fill={accent} opacity=".7"/><circle cx="31" cy="32" r="3" fill={accent}/></>}
    {motif === 'star' && <path d="m49 30 2.5 6.5 6.5 2.5-6.5 2.5L49 48l-2.5-6.5L40 39l6.5-2.5Z" fill={accent}/>}
    {motif === 'snow' && <path d="M50 32v14m-6-10 12 7m0-7-12 7" stroke={accent} strokeWidth="2" strokeLinecap="round"/>}
    {motif === 'heart' && <path d="M49 45c-16-9-4-16 0-9 4-7 16 0 0 9Z" fill={accent}/>}
    {motif === 'moon' && <path d="M55 34c-9-3-14 9-5 12 4 1 7-1 8-3-7 2-11-5-3-9Z" fill={accent}/>}
  </svg>;
}

export function Companion({ settings, mood = 'happy', stage = 1, equipped, className = '' }: {
  settings: Pick<Settings, 'style' | 'color'>; mood?: Mood; stage?: number; equipped?: State['equipped']; className?: string;
}) {
  const unique = useId();
  const [base, light, shadow] = companionPalettes[settings.color];
  const getItem = (slot: Cosmetic['slot']) => catalog.find((item) => item.id === equipped?.[slot]);
  const scarf = getItem('scarf');
  const hat = getItem('hat');
  const outfit = getItem('outfit');
  const background = getItem('background');
  const fox = settings.style === 'fox';
  const raccoon = settings.style === 'raccoon';
  const owl = settings.style === 'owl';
  const panda = settings.style === 'panda';
  const penguin = settings.style === 'penguin';
  const beak = owl || penguin;
  return <svg className={`companion ${className}`} viewBox="0 0 280 230" aria-hidden="true">
    <defs>
      <linearGradient id={`${unique}-fur`} x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor={light}/><stop offset="1" stopColor={base}/></linearGradient>
      <linearGradient id={`${unique}-tail`} x2="1" y2=".8"><stop stopColor={shadow}/><stop offset="1" stopColor={base}/></linearGradient>
      <radialGradient id={`${unique}-shadow`}><stop stopColor="#0d0a33" stopOpacity=".55"/><stop offset="1" stopColor="#161244" stopOpacity="0"/></radialGradient>
    </defs>
    {background && <rect x="41" y="13" width="198" height="190" rx="45" fill={background.asset.color} opacity=".63"/>}
    <ellipse cx="145" cy="211" rx="108" ry="15" fill={`url(#${unique}-shadow)`}/>
    <g className="companion-body">
      {fox && <><path d="M164 184c28-9 32-35 66-34 11 0 21 6 31 16-10 36-32 48-61 42-16-3-27-12-36-24Z" fill={`url(#${unique}-tail)`}/><path d="M225 151c15-3 27 3 36 15-5 19-15 32-31 39 5-15-16-17-11-27-8-4 3-10 6-27Z" fill="#eee7ff"/></>}
      {raccoon && <><path d="M170 181q35 4 51-33 9-21 26-21 20-2 17 20-6 62-77 60Z" fill={base}/><path d="M245 128q13-3 18 7 3 10-2 23l-42-5 6-12q8-10 20-13Zm-34 39 39 13q-4 9-17 16l-35-16Z" fill={shadow}/></>}
      <path d="M83 171c1-27 23-45 54-45 30 0 53 17 58 45 4 26-18 37-54 37s-61-11-58-37Z" fill={outfit?.asset.color ?? base}/>
      {beak && <><path d="M96 151c-14 3-32 36-31 42 13 5 31-4 38-27m77-15c14 3 32 36 31 42-13 5-31-4-38-27" fill={shadow}/><path d="M111 178q26-27 54 0" fill="none" stroke={light} strokeWidth="4" opacity=".55"/></>}
      <path d="M113 172c4-13 16-18 29-18s27 7 28 20c0 12-10 22-27 22-18 0-33-10-30-24Z" fill={outfit?.asset.accent ?? '#eee5ff'} opacity=".95"/>
      {settings.style === 'bear' && <><circle cx="86" cy="71" r="25" fill={base}/><circle cx="183" cy="71" r="25" fill={base}/><circle cx="86" cy="71" r="13" fill="#efb8e4"/><circle cx="183" cy="71" r="13" fill="#efb8e4"/></>}
      {(panda || raccoon) && <><circle cx="83" cy="77" r="21" fill={shadow}/><circle cx="191" cy="77" r="21" fill={shadow}/>{raccoon && <><circle cx="83" cy="77" r="11" fill={light}/><circle cx="191" cy="77" r="11" fill={light}/></>}</>}
      {owl && <path d="M71 105C63 91 58 59 64 50l43 28q29-11 60 0l44-28c6 9 2 41-6 55Z" fill={shadow}/>}
      {penguin && <path d="M113 76q12-19 25-18l-3 9q13-9 22-5l-7 11Z" fill={shadow}/>}
      {settings.style === 'bunny' && <><path d="M99 81C68 61 67 9 87 8c14-1 24 32 29 66M151 76c7-49 18-71 30-66 16 7 13 45-12 72" fill={base}/><path d="M97 70C83 51 77 19 86 19s16 31 19 48m60 1c6-28 12-49 18-47 8 3 0 31-10 49" fill="#efb8e4"/></>}
      {(fox || settings.style === 'cat') && <><path d="M68 110C57 92 52 57 62 35c8-13 54 18 70 42l22 4c18-23 51-51 63-41 10 11 4 44-10 71Z" fill={`url(#${unique}-fur)`}/><path d="M70 53c13 4 37 25 44 38l-36 13c-8-13-11-39-8-51Zm134 3c5 11 0 31-8 47l-31-13c11-15 28-29 39-34Z" fill="#e8a9da"/><path d="m72 54 22 21-19 10Z" fill="#f3c9f3" opacity=".8"/></>}
      <path d="M62 112c5-28 35-44 72-44 38 0 70 16 77 44 9 35-29 57-74 57-46 0-83-24-75-57Z" fill={`url(#${unique}-fur)`}/>
      <path d="M63 119c19-8 43-3 58 8 8 7 16 10 21 10s11-4 18-10c14-13 33-15 52-9 3 31-34 51-74 51-40 0-77-19-75-50Z" fill="#f1e9ff"/>
      {raccoon && <path d="M70 110c18-14 37-14 61 2-4 22-46 27-60 12Zm136 0c-18-14-37-14-61 2 4 22 46 27 60 12Z" fill={shadow}/>}
      {panda && <><ellipse cx="104" cy="118" rx="15" ry="20" transform="rotate(24 104 118)" fill={shadow}/><ellipse cx="171" cy="118" rx="15" ry="20" transform="rotate(-24 171 118)" fill={shadow}/></>}
      {beak && <path d="M79 118c-1-18 9-30 27-30 16 0 27 10 32 19 5-9 16-19 32-19 18 0 28 12 27 30-2 20-25 34-59 35-34-1-57-15-59-35Z" fill="#fff0fa"/>}
      {owl && <path d="m88 104 16-5 15 5m37 0 15-5 16 5" fill="none" stroke={base} strokeWidth="3" strokeLinecap="round"/>}
      <path d="M93 179c23 6 62 7 87-5l-3-20c-27 13-50 13-78 3Z" fill={scarf?.asset.color ?? '#f7be69'}/>
      <path d="M154 168c10-3 21-7 27-12l10 34-13 5-11-19Z" fill={scarf?.asset.color ?? '#efaa55'}/>
      <path d="m177 187 12-4m-9 9 12-4m-11 5 1 4m4-6 2 5m3-7 2 4" stroke={scarf?.asset.accent ?? '#ffe3a3'} strokeWidth="2.5" strokeLinecap="round"/>
      <ellipse cx="93" cy="131" rx="11" ry="5" fill="#f3a5bd" opacity=".8"/><ellipse cx="183" cy="131" rx="11" ry="5" fill="#f3a5bd" opacity=".8"/>
      {mood === 'sleepy' ? <path d="M99 118q8 8 16 0m47 0q8 8 16 0" fill="none" stroke="#382951" strokeWidth="4" strokeLinecap="round"/>
        : <><ellipse cx="107" cy="118" rx="6" ry={mood === 'excited' ? 10 : 8} fill="#302445"/><ellipse cx="169" cy="118" rx="6" ry={mood === 'excited' ? 10 : 8} fill="#302445"/><circle cx="109" cy="115" r="2" fill="white"/><circle cx="171" cy="115" r="2" fill="white"/></>}
      {beak ? <><path d="M127 133q11-10 22 0l-11 10Z" fill="#e3934c"/><path d="M129 132q9-6 18 0" fill="none" stroke="#ffe0a6" strokeWidth="2" strokeLinecap="round"/></>
        : <><path d="M131 131q8-5 16 0c-1 5-4 7-8 7s-7-2-8-7Z" fill="#564070"/>
          {mood === 'excited' ? <path d="M132 143q7 6 15 0-1 10-7 10t-8-10Z" fill="#783a79"/> : <path d="M131 142q4 5 8 0 4 5 8 0" fill="none" stroke="#644775" strokeWidth="2.4" strokeLinecap="round"/>}</>}
      <ellipse cx="110" cy="199" rx="16" ry="8" fill={beak ? '#efa760' : panda ? shadow : light}/><ellipse cx="169" cy="199" rx="16" ry="8" fill={beak ? '#efa760' : panda ? shadow : light}/>
      {hat && <><path d="M98 79c3-19 17-28 38-28 20 0 37 10 39 28Z" fill={hat.asset.color}/><rect x="94" y="74" width="85" height="9" rx="4" fill={hat.asset.accent}/><circle cx="136" cy="48" r="7" fill={hat.asset.accent}/></>}
      {stage >= 2 && <path d="m138 86 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#fff3ba"/>}
      {stage >= 3 && <path d="M89 66q47-40 96 1" fill="none" stroke="#ffe0a6" strokeWidth="2" strokeDasharray="3 7"/>}
    </g>
  </svg>;
}

const snowDots = Array.from({ length: 68 }, (_, index) => ({
  x: (index * 179 + 71) % 760, y: (index * 89 + 13) % 307, r: index % 8 === 0 ? 2 : 1,
}));

export function WinterArt({ children }: { children?: React.ReactNode }) {
  return <div className="winter-art" aria-hidden="true">
    <svg viewBox="0 0 760 310" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="ridge" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#a992f5"/><stop offset="1" stopColor="#4c3a9d"/></linearGradient>
        <linearGradient id="snowbank" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#b6a5ea"/><stop offset="1" stopColor="#4f3d9b"/></linearGradient>
        <radialGradient id="moon-glow"><stop stopColor="#fdd79c" stopOpacity=".34"/><stop offset="1" stopColor="#efd2a8" stopOpacity="0"/></radialGradient>
        <linearGradient id="aurora" x1="0" x2="1"><stop stopColor="#9b7bff" stopOpacity="0"/><stop offset=".45" stopColor="#b0b0ff" stopOpacity=".38"/><stop offset="1" stopColor="#80f2df" stopOpacity=".05"/></linearGradient>
        <g id="fir"><path d="M0 0 12 24H6l13 17H8l15 19h-46l15-19h-11l13-17h-6Z" fill="currentColor"/><path d="M0 52v13" stroke="currentColor" strokeWidth="4"/><path d="m0 1-8 17L0 15l7 3ZM0 25l-13 15L1 36l10 3Z" fill="#dfd5ff" opacity=".29"/></g>
        <path id="spark" d="M0-8Q1-1 8 0 1 1 0 8-1 1-8 0-1-1 0-8Z"/>
      </defs>
      <path d="M54 123C203 34 319 29 421 54S625 21 760 2v75c-115-16-215 29-346 15S211 90 54 123Z" fill="url(#aurora)"/>
      <circle cx="570" cy="89" r="82" fill="url(#moon-glow)"/>
      <circle cx="570" cy="89" r="35" fill="#ffe1ad"/>
      <circle cx="557" cy="82" r="6" fill="#eabf9b" opacity=".35"/><circle cx="579" cy="100" r="7" fill="#eabf9b" opacity=".35"/>
      {snowDots.map((dot, index) => <circle key={index} cx={dot.x} cy={dot.y} r={dot.r} fill={index % 5 === 0 ? '#ffe0a8' : '#e5d9ff'} opacity={index % 5 === 0 ? '.83' : '.46'}/>)}
      <g fill="#ffe3ad"><use href="#spark" x="493" y="72"/><use href="#spark" x="640" y="144" transform="translate(128 29) scale(.8)"/><use href="#spark" x="702" y="58"/><use href="#spark" x="423" y="112" transform="translate(106 28) scale(.75)"/></g>
      <path d="m9 248 122-55 47 17 105-86 59 20 71-52 130 82 43-35 75 40 99-63v186H9Z" fill="#6750ac"/>
      <path d="m283 124 59 20-30 4-14-6-31 11Zm130-32 130 82-41-17-30-4-31-20-20 1-20-10-24 13-26 3Zm347 24v27l-39 17-27-1Z" fill="#a38de4"/>
      <path d="m75 261 82-29 64 6 100-53 77 35 127-63 87 49 69-26 79 19v111H75Z" fill="url(#ridge)"/>
      <path d="m321 185-59 31 35-9 17 4 18-8 38 7Zm204-28-63 32 34-6 27 8 18-15 31 11Zm156 23-54 20 46-5 32 2Z" fill="#c6b7fb" opacity=".65"/>
      <path d="M53 284c140-28 248-46 357-35 119 12 210-48 350-29v90H53Z" fill="#6853b5"/>
      <g style={{ color: '#483785' }}><use href="#fir" transform="translate(253 211) scale(.73)"/><use href="#fir" transform="translate(268 222) scale(.47)"/><use href="#fir" transform="translate(320 213) scale(.62)"/><use href="#fir" transform="translate(673 199) scale(.69)"/><use href="#fir" transform="translate(690 188) scale(.94)"/><use href="#fir" transform="translate(715 199) scale(.75)"/><use href="#fir" transform="translate(742 181) scale(1.11)"/></g>
      <path d="M0 301c131-3 252-42 360-33 116 10 165-15 237-11 90 5 117 2 163-15v68H0Z" fill="url(#snowbank)"/>
      <path d="M220 294c149-35 215-16 300-17 78-1 168-23 240-29" fill="none" stroke="#d1c2fb" strokeWidth="2" opacity=".46"/>
      <path d="M665 292c32-5 62-15 95-26" fill="none" stroke="#e9ddff" strokeWidth="2" opacity=".37"/>
      <g style={{ color: '#3e2f79' }}><use href="#fir" transform="translate(725 225) scale(1.16)"/><use href="#fir" transform="translate(753 213) scale(1.35)"/><use href="#fir" transform="translate(373 239) scale(.66)"/></g>
    </svg>
    {children}
  </div>;
}

export function BossArt({ variant = 'ice' }: { variant?: 'ice' | 'forest' | 'night' }) {
  const colors = { ice: ['#8aaaf0', '#d2e8ff'], forest: ['#70ab99', '#d1f6d5'], night: ['#9b85d6', '#e3d8ff'] };
  const [body, ice] = colors[variant];
  return <svg viewBox="0 0 90 76" aria-hidden="true" className="boss-art">
    <ellipse cx="45" cy="67" rx="33" ry="5" fill="#130f2e" opacity=".4"/>
    <path d="m25 33-8-12 13 2 5-16 10 9 12-11 3 16 16 1-8 14" fill={ice}/>
    <path d="M13 48c0-22 16-31 32-31 19 0 32 14 32 31 0 14-13 20-32 20-19 0-32-7-32-20Z" fill={body}/>
    <path d="M23 51c4-8 35-9 44 0 4 7-6 14-22 14s-27-7-22-14Z" fill={ice}/>
    <path d="m27 36 9 5m27-5-9 5" stroke="#312751" strokeWidth="3.5" strokeLinecap="round"/><circle cx="34" cy="45" r="3" fill="#312751"/><circle cx="56" cy="45" r="3" fill="#312751"/>
    <path d="M39 54q6-4 12 0" stroke="#312751" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
    <path d="m28 53 3 5 3-5m21 0 3 5 3-5" fill="white"/>
  </svg>;
}

export const assetStyle = (item: Cosmetic): CSSProperties => ({ '--item-accent': item.asset.accent }) as CSSProperties;
