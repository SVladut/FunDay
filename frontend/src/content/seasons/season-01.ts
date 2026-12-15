import type { Cosmetic, Loot, Metric, Quest, SeasonDefinition } from './schema.ts';
import type { CampaignId } from '../game.ts';
import { rarities } from '../game.ts';
import { winterMessages } from './winter-messages.ts';

const dailyEntries: [string, string, string, Metric, number, CampaignId?][] = [
  ['lantern', 'Aprinde felinarul', 'Bifează un pas de rezidențiat.', 'task', 1, 'study'],
  ['tracks', 'Urme în zăpadă', 'Încheie un sprint în ritmul tău.', 'sprint', 1],
  ['tea', 'Ceai între pagini', 'Înregistrează cinci pagini citite.', 'pages', 5],
  ['socks', 'Șosetele pornesc la drum', 'Bifează o misiune pentru casă.', 'task', 1, 'home'],
  ['snowball', 'Bulgăre de grile', 'Înregistrează zece grile.', 'questions', 10],
  ['puddle', 'Izvor de buzunar', 'Înregistrează o pauză de apă.', 'water', 1],
  ['pine', 'Salută un brad', 'Înregistrează o plimbare.', 'walk', 1],
  ['quiet', 'Liniște cât o cană', 'Adună zece minute de concentrare.', 'focus', 10],
  ['bookmark', 'Semn de carte din nea', 'Înregistrează douăsprezece pagini.', 'pages', 12],
  ['window', 'Luminează fereastra', 'Bifează două misiuni la alegere.', 'task', 2],
  ['stove', 'Aburi la cabană', 'Înregistrează un moment de gătit acasă.', 'cook', 1],
  ['gloves', 'Mănușile de explorator', 'Încheie un sprint de studiu.', 'sprint', 1, 'study'],
  ['blanket', 'Pătura cu povești', 'Încheie un sprint de lectură.', 'sprint', 1, 'reading'],
  ['care', 'Popas la izvor', 'Înregistrează un gest de grijă.', 'behavior', 1],
  ['crumbs', 'Firimituri cartografiate', 'Bifează o misiune de cinci sau zece minute prin casă.', 'task', 1, 'home'],
  ['owl', 'Bufnița pune o întrebare', 'Înregistrează cincisprezece grile.', 'questions', 15],
  ['bench', 'Banca viscolului', 'Adună 15 minute de concentrare în ritmul tău.', 'focus', 15],
  ['slippers', 'Papuci somnoroși', 'Înregistrează un moment de grijă pentru somn.', 'sleep', 1],
  ['shelf', 'Raftul cu zăpadă', 'Înregistrează douăzeci de pagini.', 'pages', 20],
  ['trail', 'Pune o pietricică pe hartă', 'Bifează o misiune mică.', 'task', 1],
  ['thermos', 'Termosul cu răbdare', 'Înregistrează două gesturi de grijă.', 'behavior', 2],
];

const winterQuest = ([id, name, detail, metric, target, campaign]: typeof dailyEntries[number]): Quest =>
  ({ id: `s01-${id}`, name, detail, metric, target, campaign });

const weekly: SeasonDefinition['weekly'] = [
  [
    winterQuest(['week1-cabin', 'Deschide cabana', 'Bifează 5 misiuni în prima săptămână.', 'task', 5]),
    winterQuest(['week1-embers', 'Jar sub zăpadă', 'Adună 30 de minute de concentrare.', 'focus', 30]),
    winterQuest(['week1-footprints', 'Primele urme', 'Fă câte un pas în 3 zile la alegere.', 'day', 3]),
  ],
  [
    winterQuest(['week2-library', 'Biblioteca de brad', 'Citește 35 de pagini în a doua săptămână.', 'pages', 35]),
    winterQuest(['week2-cozy', 'Focul arde încet', 'Încheie 3 sprinturi la alegere.', 'sprint', 3]),
    winterQuest(['week2-teapot', 'Ceainicul prietenos', 'Înregistrează 4 gesturi de grijă.', 'behavior', 4]),
  ],
  [
    winterQuest(['week3-stars', 'Desenează constelația', 'Bifează 6 misiuni.', 'task', 6]),
    winterQuest(['week3-aurora', 'Pândește aurora', 'Adună 45 de minute de concentrare.', 'focus', 45]),
    winterQuest(['week3-lanterns', 'Lumini pe potecă', 'Fă câte un pas în 3 zile la alegere.', 'day', 3]),
  ],
];

const wardrobe: [string, string, Cosmetic['slot'], Cosmetic['rarity'], string, string, Cosmetic['asset']['motif']][] = [
  ['tea-hat', 'Căciula de ceai', 'hat', 'common', '#4454a0', '#f8cc75', 'plain'],
  ['cranberry-scarf', 'Fular de merișor', 'scarf', 'common', '#aa496d', '#fb98a4', 'heart'],
  ['fog-window', 'Fereastră aburită', 'background', 'common', '#676eab', '#c4dcff', 'snow'],
  ['socks-coat', 'Haina de șosete', 'outfit', 'common', '#6a6bba', '#e3b2fb', 'plain'],
  ['plum-hat', 'Căciulă de prună', 'hat', 'common', '#744999', '#dbb7fc', 'star'],
  ['blue-scarf', 'Fularul de senin', 'scarf', 'common', '#4b8bbb', '#b8e4fd', 'snow'],
  ['quiet-window', 'Pridvorul liniștit', 'background', 'common', '#565584', '#d2cafd', 'moon'],
  ['honey-coat', 'Paltonul de miere', 'outfit', 'common', '#a16b41', '#ffd87e', 'heart'],
  ['lemon-hat', 'Căciula cu lămâie', 'hat', 'uncommon', '#be853b', '#fff0a7', 'star'],
  ['moss-scarf', 'Fular de mușchi', 'scarf', 'uncommon', '#418271', '#a7edd0', 'plain'],
  ['moon-window', 'Luna de la cabană', 'background', 'uncommon', '#3e4d91', '#fff0ba', 'moon'],
  ['violet-coat', 'Haina cu licurici', 'outfit', 'uncommon', '#5a4694', '#ffec9e', 'star'],
  ['owl-hat', 'Căciulă de bufniță', 'hat', 'uncommon', '#794e69', '#ffc0ba', 'heart'],
  ['glacier-scarf', 'Fular de ghețar', 'scarf', 'uncommon', '#476cc1', '#a8ebff', 'snow'],
  ['cabin-window', 'Cabana cu lampă', 'background', 'uncommon', '#564a80', '#ffbc77', 'star'],
  ['star-hat', 'Căciula constelației', 'hat', 'rare', '#4659a9', '#ffda87', 'star'],
  ['moon-scarf', 'Fular de lună nouă', 'scarf', 'rare', '#5542a0', '#ddcdff', 'moon'],
  ['violet-sky', 'Cerul de catifea', 'background', 'rare', '#38285d', '#df9fff', 'moon'],
  ['frost-coat', 'Paltonul țurțurilor', 'outfit', 'rare', '#4076bb', '#c3f3ff', 'snow'],
  ['heart-hat', 'Căciula cu inimi calde', 'hat', 'rare', '#9d4f7e', '#ffadc2', 'heart'],
  ['pole-scarf', 'Fularul stelei polare', 'scarf', 'rare', '#4368a5', '#ffee9f', 'star'],
  ['aurora-hat', 'Căciula Aurorei', 'hat', 'legendary', '#624ab4', '#9bf3dc', 'star'],
  ['aurora-scarf', 'Fularul luminii verzi', 'scarf', 'legendary', '#4d947f', '#ddffbd', 'snow'],
  ['aurora-sky', 'Aurora de acasă', 'background', 'legendary', '#292e72', '#85fadc', 'star'],
  ['aurora-coat', 'Palton din lumină', 'outfit', 'legendary', '#9165cf', '#ffd08d', 'moon'],
];

const cosmetics: Cosmetic[] = wardrobe.map(([id, name, slot, rarity, color, accent, motif]) =>
  ({ id: `s01-${id}`, name, slot, rarity, asset: { color, accent, motif } }));
const itemLoot = (rarity: Cosmetic['rarity']): Loot[] =>
  cosmetics.filter((item) => item.rarity === rarity).map((item) => ({ kind: 'cosmetic', item: item.id, weight: 1 }));

export const season01: SeasonDefinition = {
  id: 'season-01',
  name: 'Expediția de Iarnă',
  tagline: 'Din valea cu ceai până la prima auroră.',
  startDate: '2027-01-01',
  endDate: '2027-01-21',
  palette: { primary: '#a6b9ff', accent: '#ffe0a6', background: '#e8eeff', darkBackground: '#30265f' },
  boss: { name: 'Scrollzilla înghețat', art: 'ice', baseHp: 120, weeklyIncrease: 15 },
  daily: dailyEntries.map(winterQuest),
  weekly,
  cosmetics,
  loot: {
    common: [...itemLoot('common'), { kind: 'xp', amount: 10, weight: 3 }],
    uncommon: [...itemLoot('uncommon'), { kind: 'scroll', amount: 4, weight: 2 }],
    rare: [...itemLoot('rare'), { kind: 'reward', weight: 2 }],
    legendary: itemLoot(rarities[3]),
  },
  achievements: [
    ['cold-boots', 'Bocanci dezghețați', 'Fă câte un pas în trei zile din expediție.', 'day', 3, false],
    ['lamp-keeper', 'Felinarul aprins', 'Adună 90 de minute de concentrare în expediție.', 'focus', 90, false],
    ['reading-nook', 'Culcușul cărților', 'Citește 75 de pagini în expediție.', 'pages', 75, false],
    ['tea-ritual', 'Izvorul secret', 'Înregistrează șapte pauze de apă în expediție.', 'water', 7, true],
    ['ice-breaker', 'Dezgheț la orizont', 'Întâlnește victoria cu Scrollzilla de două ori în expediție.', 'boss', 2, false],
    ['snow-chair', 'Un scaun pentru bufniță', 'Înregistrează 60 de grile în expediție.', 'questions', 60, true],
  ].map(([id, name, detail, metric, target, hidden]) => ({
    id: `s01-${id}`, name: String(name), detail: String(detail), metric: metric as Metric, target: Number(target), hidden: Boolean(hidden),
  })),
  chapters: [
    { id: 's01-study-1', campaign: 'study', level: 1, name: 'Lanterna cu emoții', scene: 'Pe creastă găsiți o lanternă care tremură de frig. Companionul o pune sub fular. „Prima grilă o facem pe lumină caldă.”' },
    { id: 's01-study-2', campaign: 'study', level: 2, name: 'Bufnița cu fișe', scene: 'Bufnița scoate fișe din mânecă. Are douăzeci de mâneci. Împărțiți teancul în bucăți, apoi îi împrumutați o mapă.' },
    { id: 's01-study-3', campaign: 'study', level: 4, name: 'Vârful cu ceainic', scene: 'Sus de tot fierbe ceaiul. Companionul citește busola: „Arată spre grilele pe care le-ai făcut deja.”' },
    { id: 's01-reading-1', campaign: 'reading', level: 1, name: 'Copacul cu prefață', scene: 'Un brad își scrie prefața pe zăpadă. Diana citește prima pagină. Bradul stă nemișcat de emoție. E foarte bun la asta.' },
    { id: 's01-reading-2', campaign: 'reading', level: 2, name: 'Cartea cu mănuși', scene: 'Companionul încearcă să întoarcă pagina cu mănuși. „Te rog pe tine. Eu mă ocup de suspans.”' },
    { id: 's01-reading-3', campaign: 'reading', level: 4, name: 'Biblioteca dintre brazi', scene: 'Printre brazi se aprind rafturi. Fiecare poveste își găsește locul, inclusiv cea la care ai citit azi doar un pic.' },
    { id: 's01-body-1', campaign: 'body', level: 1, name: 'Izvorul de buzunar', scene: 'Izvorul aburește liniștit. Companionul pune o cană pe margine. „Facem un popas. Harta poate aștepta.”' },
    { id: 's01-body-2', campaign: 'body', level: 2, name: 'Ocolul plimbăreț', scene: 'Poteca face un ocol doar ca să treacă pe lângă un brad frumos. Sunteți de acord cu prioritățile ei.' },
    { id: 's01-body-3', campaign: 'body', level: 4, name: 'Pătura de la izvor', scene: 'Pătura se potrivește perfect peste două perechi de genunchi. Companionul declară odihna o descoperire geografică.' },
    { id: 's01-home-1', campaign: 'home', level: 1, name: 'O fereastră caldă', scene: 'În sat se aprinde prima fereastră. Înăuntru e loc pentru o cană, o farfurie și un singur pas de făcut.' },
    { id: 's01-home-2', campaign: 'home', level: 2, name: 'Șoseta călătoare', scene: 'Ați găsit șoseta dispărută lângă sobă. Susține că fusese la un curs de geografie. Perechea ei o iartă.' },
    { id: 's01-home-3', campaign: 'home', level: 4, name: 'Căminul expediției', scene: 'Puneți harta pe masă și mai trageți un scaun. „Cei mai buni exploratori știu și unde e acasă.”' },
  ],
  messages: winterMessages,
  titles: { weekly: 'Îmblânzitoare de ghețari', ending: 'Păstrătoarea Aurorei' },
  ending: {
    name: 'Aurora',
    scene: 'Toate cele patru poteci se întâlnesc sub o lumină verde. Companionul își scoate căciula, apoi o pune la loc. „E superb, dar tot e frig.” Stați acolo un minut și priviți ce ați construit, pas cu pas.',
    paths: [{ metric: 'day', target: 8 }, { metric: 'boss', target: 2 }],
  },
};
