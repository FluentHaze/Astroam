import stars from '../../data/sky-stars.json';
import galaxies from '../../data/sky-galaxies.json';

export type Coordinates = { ra: number; dec: number };
export type SkyStar = Coordinates & {
  id: string;
  hr: number;
  name: string;
  english: string;
  mag: number;
  bv: number | null;
  kind: 'star';
};
export type SkyGalaxy = Coordinates & {
  id: string;
  name: string;
  english: string;
  ngc: string;
  constellation: string;
  angularSize: string;
  morphology: string;
  mag: number;
  distanceMly: number;
  description: string;
  source: string;
  kind: 'galaxy';
};
export type SkyGroup = {
  id: string;
  name: string;
  english: string;
  kind: 'group';
  description: string;
  members: number[];
  paths: number[][];
};
export type SkyTarget = SkyStar | SkyGalaxy | SkyGroup;

const names: Record<number, [string, string]> = {
  4301: ['天枢', 'Dubhe'],
  4295: ['天璇', 'Merak'],
  4554: ['天玑', 'Phecda'],
  4660: ['天权', 'Megrez'],
  4905: ['玉衡', 'Alioth'],
  5054: ['开阳', 'Mizar'],
  5191: ['摇光', 'Alkaid'],
  424: ['北极星', 'Polaris'],
  5563: ['北极二', 'Kochab'],
  5735: ['北极一', 'Pherkad'],
  2061: ['参宿四', 'Betelgeuse'],
  1790: ['参宿五', 'Bellatrix'],
  1852: ['参宿三', 'Mintaka'],
  1903: ['参宿二', 'Alnilam'],
  1948: ['参宿一', 'Alnitak'],
  1713: ['参宿七', 'Rigel'],
  2004: ['参宿六', 'Saiph'],
  21: ['王良一', 'Caph'],
  168: ['王良四', 'Schedar'],
  264: ['策', 'Gamma Cassiopeiae'],
  403: ['阁道三', 'Ruchbah'],
  542: ['阁道二', 'Segin'],
  7924: ['天津四', 'Deneb'],
  7796: ['天津一', 'Sadr'],
  7417: ['辇道增七', 'Albireo'],
  7001: ['织女一', 'Vega'],
  7557: ['河鼓二', 'Altair'],
  8781: ['室宿一', 'Markab'],
  8775: ['室宿二', 'Scheat'],
  39: ['壁宿一', 'Algenib'],
  15: ['壁宿二', 'Alpheratz'],
  337: ['奎宿九', 'Mirach'],
  603: ['天大将军一', 'Almach'],
  4730: ['十字架二', 'Acrux'],
  4853: ['十字架三', 'Mimosa'],
  4763: ['十字架一', 'Gacrux'],
  4656: ['十字架四', 'Delta Crucis'],
  2491: ['天狼星', 'Sirius'],
  2326: ['老人星', 'Canopus'],
  5340: ['大角星', 'Arcturus'],
  6134: ['心宿二', 'Antares'],
  1457: ['毕宿五', 'Aldebaran'],
  1708: ['五车二', 'Capella'],
  2943: ['南河三', 'Procyon'],
  2990: ['北河二', 'Castor'],
  3982: ['轩辕十四', 'Regulus'],
};
export const SKY_STARS: SkyStar[] = stars.map((row) => {
  const [hr, ra, dec, mag, bayer, bv] = row as [
    number,
    number,
    number,
    number,
    string,
    number | null,
  ];
  return {
    id: `HR ${hr}`,
    hr,
    ra,
    dec,
    mag,
    bv,
    kind: 'star',
    name: names[hr]?.[0] ?? (bayer || `HR ${hr}`),
    english: names[hr]?.[1] ?? bayer,
  };
});
export const STAR_BY_HR = new Map(SKY_STARS.map((star) => [star.hr, star]));
export const NAMED_STARS = SKY_STARS.filter((star) => names[star.hr]);

const groups: Array<[string, string, string, string, number[][]]> = [
  [
    'big-dipper',
    '北斗七星',
    'Big Dipper · Ursa Major',
    '大熊座内的七颗恒星组成的传统星群，不是独立星座或星系。',
    [
      [4301, 4295, 4554, 4660, 4301],
      [4660, 4905, 5054, 5191],
    ],
  ],
  [
    'orion',
    '猎户座',
    'Orion',
    '以三颗腰带星、参宿四和参宿七构成的典型轮廓。连线是识别星座的示意。',
    [
      [2061, 1948, 2004, 1713, 1852, 1790, 2061],
      [1852, 1903, 1948],
    ],
  ],
  [
    'cassiopeia',
    '仙后座',
    'Cassiopeia',
    '五颗主要恒星呈现易于辨认的 W 或 M 形状。',
    [[21, 168, 264, 403, 542]],
  ],
  [
    'little-dipper',
    '小熊座 · 小北斗',
    'Little Dipper · Ursa Minor',
    '北极星位于小熊座的柄端，接近北天极。',
    [[424, 6789, 6322, 5903, 5735, 5563, 6116, 5903]],
  ],
  [
    'cygnus',
    '天鹅座',
    'Cygnus · Northern Cross',
    '天鹅座的北十字星群沿银道附近延伸。',
    [
      [7924, 7796, 7417],
      [7528, 7796, 7949],
    ],
  ],
  [
    'lyra',
    '天琴座',
    'Lyra',
    '织女一和四颗主要恒星构成天琴座的简化轮廓。',
    [[7001, 7056, 7106, 7178, 7139, 7056]],
  ],
  [
    'summer-triangle',
    '夏季大三角',
    'Summer Triangle',
    '织女一、天津四、河鼓二组成的星群，横跨三个星座。',
    [[7001, 7924, 7557, 7001]],
  ],
  [
    'pegasus',
    '飞马座 · 大四边形',
    'Great Square of Pegasus',
    '三颗飞马座恒星与仙女座的壁宿二构成大四边形。',
    [[8781, 8775, 15, 39, 8781]],
  ],
  [
    'andromeda',
    '仙女座',
    'Andromeda',
    '壁宿二、奎宿九、天大将军一构成的简化星座导览。M31 是这一方向上的独立星系。',
    [[15, 337, 603]],
  ],
  [
    'crux',
    '南十字座',
    'Crux',
    '南天的四颗主要恒星组成十字形。是否在地平线上方取决于纬度与时间。',
    [
      [4730, 4763],
      [4853, 4656],
    ],
  ],
];
export const SKY_GROUPS: SkyGroup[] = groups.map(
  ([id, name, english, description, paths]) => ({
    id,
    name,
    english,
    description,
    paths,
    kind: 'group',
    members: [...new Set(paths.flat())],
  }),
);
const galaxyInfo: Record<number, [string, string, number, string, string]> = {
  31: [
    '仙女座星系',
    'Andromeda Galaxy',
    2.5,
    '仙女座 / Andromeda',
    '银河系附近的大型螺旋星系，与银河系同属本星系群。',
  ],
  33: [
    '三角座星系',
    'Triangulum Galaxy',
    3,
    '三角座 / Triangulum',
    '本星系群中的螺旋星系。',
  ],
  51: [
    '涡状星系',
    'Whirlpool Galaxy',
    31,
    '猎犬座 / Canes Venatici',
    '与邻近星系相互作用的螺旋星系。',
  ],
  81: [
    '波德星系',
    'Bode’s Galaxy',
    11.6,
    '大熊座 / Ursa Major',
    '位于大熊座方向的螺旋星系，与 M82 相邻。',
  ],
  82: [
    '雪茄星系',
    'Cigar Galaxy',
    12,
    '大熊座 / Ursa Major',
    '与 M81 相互作用的星暴星系。',
  ],
  101: [
    '风车星系',
    'Pinwheel Galaxy',
    25,
    '大熊座 / Ursa Major',
    '一个近乎正面朝向地球的螺旋星系。',
  ],
  104: [
    '草帽星系',
    'Sombrero Galaxy',
    28,
    '室女座 / Virgo',
    '具有显著尘埃带的星系。',
  ],
};
export const SKY_GALAXIES: SkyGalaxy[] = galaxies.map((row) => {
  const [m, ra, dec, mag, ngc, , angularSize] = row as [
    number,
    number,
    number,
    number,
    string,
    string,
    string,
  ];
  const [name, english, distanceMly, constellation, description] =
    galaxyInfo[m];
  return {
    id: `M${m}`,
    name,
    english,
    distanceMly,
    constellation,
    angularSize: angularSize.replace('X', ' × ') + ' 角分',
    morphology: m === 82 ? '星暴星系' : m === 104 ? '尘埃带星系' : '螺旋星系',
    description,
    ngc,
    ra,
    dec,
    mag,
    kind: 'galaxy',
    source: `https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-${m}/`,
  };
});
export const SKY_TARGETS: SkyTarget[] = [
  ...SKY_GROUPS,
  ...SKY_GALAXIES,
  ...NAMED_STARS,
];
export const SKY_SOURCE =
  'https://heasarc.gsfc.nasa.gov/W3Browse/all/bsc5p.html';
export const MESSIER_SOURCE =
  'https://heasarc.gsfc.nasa.gov/w3browse/all/messier.html';
