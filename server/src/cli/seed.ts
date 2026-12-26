/** Fills a development database with invented people. Portraits are drawn, not photos of anyone. */
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { isProd } from '../config.ts';
import { blind, seal } from '../crypto.ts';
import { migrate, one, pool, run } from '../db.ts';
import { prepareStorage, savePhoto } from '../photos.ts';

if (isProd) throw new Error('refusing to seed a production database');
await migrate();
await prepareStorage();

type P = [name: string, gender: 'woman' | 'man', age: number, city: string, intent: string, job: string, bio: string, interests: string[], prompts: [string, string][], priv?: boolean];
const people: P[] = [
  ['نگار', 'woman', 29, 'tehran', 'serious', 'معمار', 'آخر هفته‌ها یا توی دربندم یا دارم خانه‌های قدیمی را عکاسی می‌کنم.', ['hiking', 'photo', 'tea', 'history', 'cinema'], [['friday', 'صبح زود کوه، ظهر املت، عصر خواب بی‌عذاب وجدان.'], ['green', 'با آدم‌های خدمات همان‌قدر مهربان باشی که با رئیست.']]],
  ['سارا', 'woman', 31, 'karaj', 'marriage', 'داروساز', 'آرام، کمی لجباز، عاشق شب‌نشینی‌های خانوادگی.', ['books', 'cooking', 'tea', 'plants', 'poetry'], [['food', 'قورمه‌سبزی با سبزی‌ای که خودم پاک کرده‌ام. این یعنی خیلی برایم مهمی.'], ['home', 'صدای کتری و چراغ زردِ آشپزخانه.']], true],
  ['مینا', 'woman', 27, 'tehran', 'dating', 'طراح گرافیک', 'دنبال کسی که پایه‌ی کشف کافه‌های بی‌نام باشد.', ['cafe', 'painting', 'music', 'cats', 'series'], [['disagree', 'پیتزای قرمه‌سبزی واقعاً خوشمزه است.'], ['laugh', 'گربه‌ام وقتی از پرش پشیمان می‌شود.']]],
  ['الهام', 'woman', 33, 'isfahan', 'serious', 'معلم فیزیک', 'از سؤال‌های بی‌جواب خوشم می‌آید.', ['astronomy', 'books', 'chess', 'camping', 'trad_music'], [['trip', 'کویر مصر، شبی که برق رفت و آسمان تازه روشن شد.']]],
  ['ترانه', 'woman', 30, 'shiraz', 'marriage', 'پرستار', 'شیفت شب یادم داده قدر صبح را بدانم.', ['poetry', 'running', 'baking', 'travel'], [['verse', 'بنی‌آدم اعضای یک پیکرند؛ شغلم همین است.'], ['boundary', 'وقتی خسته‌ام، سکوت قهر نیست.']]],
  ['آرش', 'man', 32, 'tehran', 'serious', 'برنامه‌نویس', 'پشت کامپیوتر جدی‌ام، بیرون از آن نه خیلی.', ['hiking', 'boardgame', 'cinema', 'tea', 'tech'], [['first', 'پیاده‌روی و چای. اگر حرفمان گرم شد، شام هم مهمان من.'], ['learn', 'سه‌تار. همسایه‌ها هنوز صبورند.']]],
  ['کاوه', 'man', 35, 'karaj', 'marriage', 'دامپزشک', 'با حیوان‌ها راحت‌ترم، ولی دارم روی آدم‌ها هم کار می‌کنم.', ['dogs', 'camping', 'cooking', 'football'], [['proud', 'یک کلینیک رایگان ماهانه برای حیوان‌های بی‌سرپرست.']]],
  ['پویا', 'man', 28, 'tehran', 'dating', 'نوازنده', 'روزها درس می‌دهم، شب‌ها ساز می‌زنم.', ['instrument', 'trad_music', 'concert', 'poetry', 'cafe'], [['green', 'گوش بدهی، نه این‌که منتظر نوبت حرف زدنت باشی.']]],
  ['سامان', 'man', 34, 'rasht', 'serious', 'عکاس طبیعت', 'باران را به آفتاب ترجیح می‌دهم.', ['photo', 'travel', 'cooking', 'cycling'], [['food', 'میرزاقاسمی، با سیر بیشتر از حد مجاز.']]],
];
const palettes = [['#f3c9bd', '#a3123f', '#3b1524'], ['#bfe0dd', '#0d7377', '#152f33'], ['#f1d9a8', '#c4622d', '#3a2114'], ['#d9cfee', '#5b3f8f', '#241a3a'], ['#cfe3c4', '#4c7a3d', '#1f2f1a']];

function portrait(i: number, gender: string, close: boolean): Buffer {
  const [bg, cloth, hair] = palettes[i % palettes.length]!;
  const skin = ['#e8b796', '#d9a07a', '#f0c7a8', '#c98f6b'][i % 4];
  const hairShape = gender === 'woman'
    ? `<path d="M340 900 C300 560 330 330 540 330 C750 330 780 560 740 900 L690 940 L390 940Z" fill="${hair}"/>`
    : `<path d="M372 560 C350 380 430 320 540 320 C660 320 730 390 708 560Z" fill="${hair}"/>`;
  const beard = gender === 'man' && i % 2 ? `<path d="M408 640 C415 800 480 850 540 850 C600 850 665 800 672 640 C640 720 600 730 540 730 C480 730 440 720 408 640Z" fill="${hair}"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1440" viewBox="${close ? '200 230 680 907' : '0 0 1080 1440'}">
    <rect width="1080" height="1440" fill="${bg}"/><circle cx="${780 - (i % 3) * 240}" cy="330" r="230" fill="#fff" opacity=".35"/>
    <path d="M0 1050 Q300 900 560 1020 T1080 960 V1440 H0Z" fill="${cloth}" opacity=".22"/>${hairShape}
    <path d="M180 1440 C190 1120 330 1010 470 980 L540 1040 L610 980 C750 1010 890 1120 900 1440Z" fill="${cloth}"/>
    <path d="M475 800 h130 v190 q-65 70 -130 0Z" fill="${skin}"/><path d="M475 850 q65 60 130 0 v40 q-65 50 -130 0Z" fill="#000" opacity=".1"/>
    <ellipse cx="540" cy="640" rx="140" ry="180" fill="${skin}"/>
    <path d="M396 600 C400 430 480 400 560 420 C650 430 690 500 686 600 C650 520 600 490 540 500 C470 500 420 540 396 600Z" fill="${hair}"/>${beard}
    <g fill="none" stroke="${hair}" stroke-width="9" stroke-linecap="round"><path d="M455 610 q28 -18 56 0M569 610 q28 -18 56 0M460 650 q22 16 44 0M576 650 q22 16 44 0M538 660 q-14 40 4 44"/></g>
    <path d="M495 752 q45 38 90 0" fill="none" stroke="#a3483f" stroke-width="10" stroke-linecap="round"/></svg>`;
  return Buffer.from(svg);
}

for (const [i, [name, gender, age, city, intent, job, bio, interests, prompts, priv]] of people.entries()) {
  const phone = `+98900000${String(i + 1).padStart(4, '0')}`;
  if (await one('select 1 from users where phone_hash = $1', [blind('phone', phone)])) continue;
  const { id } = await one('insert into users (phone_enc, phone_hash) values ($1,$2) returning id', [seal(phone, 'phone'), blind('phone', phone)]);
  const birth = `${new Date().getUTCFullYear() - age}-01-01`;
  await run(
    `insert into profiles (user_id,name,birth_date,gender,seeking,intent,city,bio,job,interests,prompts,private_photos,verified_at,education,marital,smoking,children,height,pref_age_min,pref_age_max)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,18,60)`,
    [id, name, birth, gender, gender === 'woman' ? 'men' : 'women', intent, city, bio, job, interests, JSON.stringify(prompts.map(([id, answer]) => ({ id, answer }))),
      !!priv, i % 3 ? new Date() : null, ['bachelor', 'master', 'doctorate'][i % 3], i % 4 === 3 ? 'divorced' : 'single', i % 3 ? 'never' : 'sometimes', 'none', (gender === 'woman' ? 158 : 172) + i * 2]);
  for (const close of [false, true]) {
    const pid = randomUUID();
    await savePhoto(pid, await sharp(portrait(i, gender, close)).png().toBuffer());
    await run(`insert into photos (id,user_id,position,status) values ($1,$2,$3,'approved')`, [pid, id, close ? 1 : 0]);
  }
}
console.log(`${people.length} demo people ready. Phones 09000000001 to 0900000000${people.length}; login codes are printed by the server.`);
await pool.end();
