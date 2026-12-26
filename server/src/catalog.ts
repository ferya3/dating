/** Everything selectable in a profile. Served at GET /catalog so app and server cannot drift. */
type Option = { id: string; label: string };
const opts = (o: Record<string, string>): Option[] => Object.entries(o).map(([id, label]) => ({ id, label }));

export const catalog = {
  genders: opts({ woman: 'زن', man: 'مرد' }),
  seeking: opts({ women: 'زنان', men: 'مردان', everyone: 'هر دو' }),
  intents: opts({ marriage: 'ازدواج', serious: 'رابطه‌ی جدی', dating: 'آشنایی، ببینیم چه می‌شود', friendship: 'دوستی و هم‌صحبتی' }),
  education: opts({ school: 'دیپلم یا کمتر', associate: 'کاردانی', bachelor: 'کارشناسی', master: 'کارشناسی ارشد', doctorate: 'دکتری', seminary: 'حوزوی' }),
  smoking: opts({ never: 'سیگار نمی‌کشم', sometimes: 'گاهی می‌کشم', regular: 'سیگاری‌ام', quitting: 'در حال ترک' }),
  marital: opts({ single: 'مجرد، بدون سابقه‌ی ازدواج', divorced: 'جداشده', widowed: 'همسر از دست داده' }),
  children: opts({ none: 'فرزند ندارم', have: 'فرزند دارم', want: 'روزی فرزند می‌خواهم', dontwant: 'فرزند نمی‌خواهم' }),
  interests: opts({
    poetry: 'شعر', books: 'کتاب', cinema: 'سینما', series: 'سریال', theatre: 'تئاتر', music: 'موسیقی',
    trad_music: 'موسیقی سنتی', instrument: 'ساز زدن', concert: 'کنسرت', photo: 'عکاسی', painting: 'نقاشی',
    craft: 'صنایع دستی', hiking: 'کوهنوردی', camping: 'طبیعت‌گردی', travel: 'سفر', roadtrip: 'سفر جاده‌ای',
    football: 'فوتبال', volleyball: 'والیبال', gym: 'بدنسازی', running: 'دویدن', cycling: 'دوچرخه‌سواری',
    swimming: 'شنا', yoga: 'یوگا', chess: 'شطرنج', backgammon: 'تخته‌نرد', boardgame: 'بازی فکری',
    gaming: 'بازی ویدیویی', cooking: 'آشپزی', cafe: 'کافه‌گردی', tea: 'چای', baking: 'شیرینی‌پزی',
    plants: 'گل و گیاه', cats: 'گربه', dogs: 'سگ', tech: 'فناوری', startup: 'کارآفرینی', history: 'تاریخ',
    psychology: 'روان‌شناسی', languages: 'یادگیری زبان', volunteer: 'کار داوطلبانه', astronomy: 'نجوم', podcast: 'پادکست',
  }),
  prompts: opts({
    friday: 'یک جمعه‌ی خوب برای من یعنی…',
    laugh: 'چیزی که همیشه مرا می‌خنداند…',
    green: 'در آدم‌ها دنبال این هستم که…',
    food: 'غذایی که برایت می‌پزم…',
    verse: 'بیتی که با آن زندگی می‌کنم…',
    learn: 'این روزها دارم یاد می‌گیرم که…',
    trip: 'سفری که هنوز از آن حرف می‌زنم…',
    disagree: 'با بیشتر مردم سر این موضوع مخالفم که…',
    home: 'خانه برای من یعنی…',
    first: 'بهترین قرار اول…',
    proud: 'به این کارم افتخار می‌کنم که…',
    boundary: 'مرزی که برایم مهم است…',
  }),
  // City centres only. The app never asks for GPS, so there is no precise location to leak.
  cities: ([
    ['tehran', 'تهران', 35.69, 51.39], ['karaj', 'کرج', 35.83, 50.96], ['mashhad', 'مشهد', 36.3, 59.61],
    ['isfahan', 'اصفهان', 32.65, 51.67], ['shiraz', 'شیراز', 29.59, 52.58], ['tabriz', 'تبریز', 38.08, 46.29],
    ['qom', 'قم', 34.64, 50.88], ['ahvaz', 'اهواز', 31.32, 48.68], ['kermanshah', 'کرمانشاه', 34.31, 47.07],
    ['urmia', 'ارومیه', 37.55, 45.08], ['rasht', 'رشت', 37.28, 49.58], ['zahedan', 'زاهدان', 29.5, 60.86],
    ['hamedan', 'همدان', 34.8, 48.52], ['kerman', 'کرمان', 30.28, 57.08], ['yazd', 'یزد', 31.9, 54.37],
    ['ardabil', 'اردبیل', 38.25, 48.29], ['bandarabbas', 'بندرعباس', 27.18, 56.27], ['arak', 'اراک', 34.09, 49.69],
    ['zanjan', 'زنجان', 36.68, 48.48], ['sanandaj', 'سنندج', 35.31, 46.99], ['qazvin', 'قزوین', 36.27, 50.0],
    ['khorramabad', 'خرم‌آباد', 33.49, 48.35], ['gorgan', 'گرگان', 36.84, 54.44], ['sari', 'ساری', 36.56, 53.06],
    ['kashan', 'کاشان', 33.98, 51.44], ['bojnurd', 'بجنورد', 37.47, 57.33], ['birjand', 'بیرجند', 32.87, 59.22],
    ['bushehr', 'بوشهر', 28.92, 50.84], ['shahrekord', 'شهرکرد', 32.33, 50.86], ['semnan', 'سمنان', 35.58, 53.39],
    ['ilam', 'ایلام', 33.64, 46.42], ['yasuj', 'یاسوج', 30.67, 51.59], ['kish', 'کیش', 26.56, 53.98],
    ['dubai', 'دبی', 25.2, 55.27], ['istanbul', 'استانبول', 41.01, 28.98], ['berlin', 'برلین', 52.52, 13.4],
    ['hamburg', 'هامبورگ', 53.55, 9.99], ['london', 'لندن', 51.51, -0.13], ['paris', 'پاریس', 48.86, 2.35],
    ['stockholm', 'استکهلم', 59.33, 18.07], ['toronto', 'تورنتو', 43.65, -79.38], ['vancouver', 'ونکوور', 49.28, -123.12],
    ['montreal', 'مونترال', 45.5, -73.57], ['losangeles', 'لس‌آنجلس', 34.05, -118.24], ['sydney', 'سیدنی', -33.87, 151.21],
  ] as [string, string, number, number][]).map(([id, label, lat, lon]) => ({ id, label, lat, lon })),
  reportCategories: opts({
    fake: 'هویت یا عکس جعلی', scam: 'درخواست پول یا کلاهبرداری', harassment: 'آزار یا توهین',
    sexual: 'محتوای جنسی ناخواسته', threat: 'تهدید یا اخاذی', underage: 'به نظر زیر ۱۸ سال است',
    married: 'متأهل است و پنهان کرده', offline: 'رفتار خطرناک در دیدار حضوری', other: 'چیز دیگر',
  }),
  poses: opts({
    peace: 'دو انگشت را کنار صورتت به شکل ۷ بگیر', palm: 'کف دست بازت را کنار گونه‌ات بگیر',
    ear: 'با دست راست گوش چپت را بگیر', thumb: 'شستت را زیر چانه‌ات بگیر',
    three: 'سه انگشت را کنار پیشانی‌ات بگیر', chin: 'مشتت را زیر چانه‌ات بگذار',
  }),
};

export const ids = (o: { id: string }[]) => o.map((x) => x.id) as [string, ...string[]];
export const cityById = new Map(catalog.cities.map((c) => [c.id, c]));

export function kmBetween(a: string, b: string): number {
  const p = cityById.get(a), q = cityById.get(b);
  if (!p || !q) return Infinity;
  const r = Math.PI / 180;
  const h = Math.sin(((q.lat - p.lat) * r) / 2) ** 2
    + Math.cos(p.lat * r) * Math.cos(q.lat * r) * Math.sin(((q.lon - p.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const citiesWithin = (city: string, km: number) =>
  catalog.cities.filter((c) => kmBetween(city, c.id) <= km).map((c) => c.id);
