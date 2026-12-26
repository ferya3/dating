/** Fills a development database with invented people. Portraits are generated silhouettes, not photos of anyone. */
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
/** Small seeded generator: the same person always gets the same picture. */
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const W = 1080, H = 1440;

async function finish(svg: string, r: () => number): Promise<Buffer> {
  const noise = Buffer.from(Uint8Array.from({ length: 540 * 720 }, () => 118 + r() * 20));
  const grain = await sharp(noise, { raw: { width: 540, height: 720, channels: 1 } }).resize(W, H).png().toBuffer();
  return sharp(Buffer.from(svg)).composite([{ input: grain, blend: 'soft-light' }]).png().toBuffer();
}

const lights = (r: () => number) => Array.from({ length: 16 }, () =>
  `<circle cx="${r() * W}" cy="${r() * 850}" r="${22 + r() * 75}" fill="${r() < 0.7 ? '#ff2440' : '#ffb39a'}" opacity="${0.06 + r() * 0.26}"/>`).join('');

/** A backlit silhouette: rim light on one side, city lights out of focus behind. */
function silhouette(i: number, woman: boolean, r: () => number): string {
  const side = i % 2 ? 1 : -1;
  const hair = [
    'M548 236C420 226 352 330 354 470C356 600 330 650 300 740C268 838 300 930 262 1040C330 1090 420 1060 470 1010L640 1010C700 1070 790 1080 842 1030C800 930 838 850 802 750C770 660 748 610 746 480C746 330 676 240 548 236Z',
    'M556 262C440 254 378 340 384 470C386 560 410 640 452 700H664C706 640 730 560 732 470C738 340 672 268 556 262ZM486 276C430 210 470 128 556 130C642 128 680 206 626 278Z',
    'M552 240C414 232 344 340 350 500C354 610 326 690 350 800C396 836 450 826 486 790H624C664 830 716 834 758 796C780 690 750 610 752 500C758 340 690 246 552 240Z'][i % 3]!;
  const crop = [
    'M398 520C378 372 438 262 560 256C680 258 736 366 710 520L690 440C640 410 600 404 552 402C500 404 450 414 416 446Z',
    'M396 520C356 400 398 292 486 262C560 214 700 236 722 344C738 410 724 470 712 520L694 440C640 420 480 420 414 446Z',
    'M400 530C370 390 420 270 552 264C690 262 742 380 708 530ZM408 590C408 760 470 836 554 838C640 836 698 760 700 590Z'][i % 3]!;
  // Head and shoulders are turned a little to one side by the transform below, so nobody faces the camera like a passport photo.
  const face = woman
    ? 'M554 300C466 300 412 376 414 482C416 604 470 730 554 742C638 730 692 604 694 482C696 376 642 300 554 300Z'
    : 'M554 288C456 288 402 370 404 486C402 520 398 548 408 566C414 660 446 716 486 752C528 784 580 784 622 752C662 716 694 660 700 566C710 548 706 520 704 486C706 370 652 288 554 288Z';
  const torso = woman
    ? 'M484 690C488 800 486 850 440 884C372 928 270 944 218 1034C176 1120 160 1290 150 1440H958C948 1290 932 1120 890 1034C838 944 736 928 668 884C622 850 620 800 624 690Z'
    : 'M458 690C464 800 462 836 410 872C320 922 180 942 118 1046C72 1140 56 1300 48 1440H1060C1052 1300 1036 1140 990 1046C928 942 788 922 698 872C646 836 644 800 650 690Z';
  const body = `<g transform="translate(${side * 30} 40) rotate(${side * (2 + r() * 4)} 554 900)"><path d="${torso}"/><g transform="rotate(${side * (3 + r() * 6)} 554 760)"><path d="${face}"/><path d="${woman ? hair : crop}"/></g></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><radialGradient id="g" cx="${side > 0 ? 0.76 : 0.24}" cy=".3" r=".78"><stop offset="0" stop-color="#ff3a4e"/><stop offset=".32" stop-color="#b00d26"/><stop offset=".7" stop-color="#35060f"/><stop offset="1" stop-color="#0a0305"/></radialGradient>
    <linearGradient id="skin" gradientUnits="userSpaceOnUse" x1="${side > 0 ? 960 : 120}" x2="${side > 0 ? 250 : 830}" y1="300" y2="700"><stop offset="0" stop-color="#3d0b14"/><stop offset=".25" stop-color="#1f070c"/><stop offset=".6" stop-color="#120508"/><stop offset="1" stop-color="#080304"/></linearGradient>
    <filter id="bokeh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter><filter id="soft"><feGaussianBlur stdDeviation="3.5"/></filter><filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/><g filter="url(#bokeh)">${lights(r)}</g>
    <g filter="url(#glow)" fill="#ff4a5c" opacity=".55" transform="translate(${side * 12} -6)">${body}</g>
    <g filter="url(#soft)" fill="#ffd0c8" transform="translate(${side * 6} -4)">${body}</g><g filter="url(#soft)" fill="url(#skin)" stroke="none">${body}</g></svg>`;
}

/** Second picture: a red moon over mountains, dunes or a sleeping city. */
function scene(i: number, r: () => number): string {
  const ridge = (base: number, rough: number, step: number) => {
    let d = `M0 ${H}V${base}`;
    for (let x = step; x <= W + step; x += step) d += i % 3 === 2 ? `V${base - r() * rough}H${x}` : i % 3 === 1 ? `Q${x - step / 2} ${base - r() * rough * 1.4} ${x} ${base + (r() - 0.5) * rough * 0.4}` : `L${x} ${base - (Math.round(x / step) % 2 ? r() * rough : r() * rough * 0.3)}`;
    return `${d}V${H}Z`;
  };
  const x = 240 + r() * 600, y = 330 + r() * 170;
  const stars = Array.from({ length: 90 }, () => `<circle cx="${r() * W}" cy="${r() * 820}" r="${0.8 + r() * 2}" fill="#ffe9e6" opacity="${0.15 + r() * 0.6}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#080305"/><stop offset=".45" stop-color="#4a0815"/><stop offset=".72" stop-color="#d3203a"/></linearGradient>
    <radialGradient id="m"><stop offset="0" stop-color="#ffe2d6"/><stop offset="1" stop-color="#ff6b6b"/></radialGradient><filter id="g" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="55"/></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/>${stars}<circle cx="${x}" cy="${y}" r="170" fill="#ff3a50" opacity=".7" filter="url(#g)"/><circle cx="${x}" cy="${y}" r="104" fill="url(#m)"/>
    <path d="${ridge(930, 250, 120)}" fill="#6d0e20"/><path d="${ridge(1090, 230, 90)}" fill="#34070f"/><path d="${ridge(1250, 170, 70)}" fill="#0c0406"/></svg>`;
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
  const r = random(7919 * (i + 1));
  for (const second of [false, true]) {
    const pid = randomUUID();
    await savePhoto(pid, await finish(second ? scene(i, r) : silhouette(i, gender === 'woman', r), r));
    await run(`insert into photos (id,user_id,position,status) values ($1,$2,$3,'approved')`, [pid, id, second ? 1 : 0]);
  }
}
console.log(`${people.length} demo people ready. Phones 09000000001 to 0900000000${people.length}; login codes are printed by the server.`);
await pool.end();
