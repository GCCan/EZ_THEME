// Public coverage based on the 2026-12-21 connectivity report. Counts are not live.
const cities = {
  HKG: [114.17,22.32,7,'香港','Hong Kong', /香港|hong kong|\bHKG\b/i],
  MFM: [113.54,22.19,1,'澳门','Macao', /澳门|澳門|maca[ou]/i],
  TPE: [121.56,25.04,1,'台北','Taipei', /台北|臺北|taipei/i],
  TYO: [139.69,35.69,2,'东京','Tokyo', /东京|東京|tokyo/i],
  CCH: [127.73,37.88,1,'春川','Chuncheon', /春川|chuncheon/i],
  SIN: [103.82,1.35,1,'新加坡','Singapore', /新加坡|singapore/i],
  AUH: [54.38,24.45,1,'阿布扎比','Abu Dhabi', /阿布扎比|abu dhabi/i],
  FRA: [8.68,50.11,2,'法兰克福','Frankfurt', /法兰克福|法蘭克福|frankfurt/i],
  SFO: [-122.42,37.77,1,'旧金山','San Francisco', /旧金山|舊金山|san francisco/i],
  LAX: [-118.24,34.05,3,'洛杉矶','Los Angeles', /洛杉矶|洛杉磯|los angeles/i],
  DFW: [-96.8,32.78,1,'达拉斯','Dallas', /达拉斯|達拉斯|dallas/i],
  ORD: [-87.63,41.88,2,'芝加哥','Chicago', /芝加哥|chicago/i],
  CMI: [-88.24,40.12,1,'香槟','Champaign', /香槟|香檳|champaign/i],
  NYC: [-74.01,40.71,1,'纽约','New York', /纽约|紐約|new york/i]
};

// Shift the world by 390 SVG units to keep transpacific routes continuous.
export function project(lon, lat) {
  return { x: ((lon + 410) % 360) * 3, y: (86 - lat) * 3 };
}
export const entrances = { shanghai: [121.47, 31.23], shenzhen: [114.06, 22.54] };
export const gateways = Object.fromEntries(
  Object.entries(entrances).map(([key, coords]) => [key, project(...coords)])
);

// Great-circle distance between cities, independent of pin offsets.
// Country-level API regions don't have a known destination city.
export function cityDistance(gateway, code) {
  if (!Object.hasOwn(entrances, gateway) || !Object.hasOwn(cities, code)) return null;
  const [lon1, lat1] = entrances[gateway];
  const [lon2, lat2] = cities[code];
  const rad = Math.PI / 180;
  const h = Math.sin((lat2-lat1)*rad/2) ** 2 +
    Math.cos(lat1*rad) * Math.cos(lat2*rad) * Math.sin((lon2-lon1)*rad/2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(Math.min(1, h))));
}
export const coverage = Object.keys(cities);

// Small display offsets separate nearby pins on this world-scale map.
const offsets = { HKG: [7, 16], MFM: [-14, 12], TPE: [10, 4], ORD: [0,-6], CMI: [0,6] };
function cityPoint(code) {
  const [lon, lat, count, zh, en] = cities[code];
  const { x, y } = project(lon, lat);
  const [dx, dy] = offsets[code] || [0, 0];
  return { code, x: x + dx, y: y + dy, count, zh, en };
}

// Representative coordinates, never server addresses. Same projection as world.svg.
const regions = {
  HK: [114,22,'香港|hong kong'], JP: [140,36,'日本|东京|東京|大阪|japan|tokyo|osaka'],
  SG: [104,1,'新加坡|狮城|singapore'], TW: [121,25,'台湾|台灣|台北|taiwan|taipei'],
  KR: [127,38,'韩国|韓國|首尔|korea|seoul'], CN: [116,40,'中国大陆|中国内地|北京|上海|mainland china'],
  US: [-118,34,'美国|美國|洛杉矶|西雅图|united states|los angeles|seattle'],
  CA: [-79,44,'加拿大|多伦多|canada|toronto'], BR: [-47,-24,'巴西|brazil'],
  GB: [0,51,'英国|英國|伦敦|london|united kingdom'], DE: [9,50,'德国|德國|法兰克福|germany|frankfurt'],
  FR: [2,49,'法国|法國|巴黎|france|paris'], NL: [5,52,'荷兰|荷蘭|netherlands|amsterdam'],
  AU: [151,-34,'澳大利亚|澳洲|悉尼|australia|sydney'], IN: [73,19,'印度(?!尼西亚)|孟买|india|mumbai'],
  ZA: [28,-26,'南非|south africa'], AE: [55,25,'阿联酋|迪拜|dubai'], TR: [29,41,'土耳其|turkey'],
  RU: [38,56,'俄罗斯|俄羅斯|russia|moscow'], TH: [101,14,'泰国|泰國|thailand'],
  ID: [107,-6,'印度尼西亚|印尼|indonesia'], MY: [102,3,'马来西亚|malaysia'],
  VN: [107,11,'越南|vietnam'], PH: [121,15,'菲律宾|philippines'], MO: [113.5,22,'澳门|澳門|macau'],
  IT: [12,42,'意大利|italy'], ES: [-4,40,'西班牙|spain'], CH: [8,47,'瑞士|switzerland'],
  FI: [25,60,'芬兰|finland'], SE: [18,59,'瑞典|sweden'], PL: [21,52,'波兰|poland'],
  NZ: [175,-37,'新西兰|new zealand'], MX: [-99,19,'墨西哥|mexico'], AR: [-58,-35,'阿根廷|argentina']
};

export function coordinates(code) {
  return (cities[code] || regions[code]).slice(0, 2);
}

const patterns = Object.entries(regions).map(([code, [, , aliases]]) =>
  [code, new RegExp('(?:^|[^a-z])(?:' + code + '|' + aliases + ')(?![a-z])', 'i')]);

function identify(name) {
  const city = coverage.find(code => cities[code][5].test(name));
  if (city) return city;
  const flag = name.match(/[🇦-🇿]{2}/u);
  if (flag) return Array.from(flag[0], c => String.fromCharCode(c.codePointAt(0) - 127397)).join('');
  return patterns.find(([, pattern]) => pattern.test(name))?.[0];
}

export function mapRegions(codes) {
  return [...new Set(codes)].filter(code => typeof code === 'string' && (coverage.includes(code) || Object.hasOwn(regions, code)))
    .map(code => {
      if (coverage.includes(code)) return cityPoint(code);
      const [lon, lat] = regions[code];
      return { code, ...project(lon, lat) };
    });
}

export function groupNodes(nodes) {
  if (!Array.isArray(nodes)) throw new TypeError('Invalid node list');
  const counts = new Map();
  for (const node of nodes) {
    if (typeof node?.name !== 'string') continue;
    const code = identify(node.name);
    if (!code) continue;
    const count = counts.get(code) || { online: 0, total: 0 };
    count.total++;
    if (Number(node.is_online) === 1) count.online++;
    counts.set(code, count);
  }
  return mapRegions(counts.keys()).map(point => ({ ...point, ...counts.get(point.code) }));
}
