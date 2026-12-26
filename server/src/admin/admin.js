// Tokens live in memory only: closing the tab signs out. All member text goes through textContent.
let token = '', refresh = '';
const app = document.getElementById('app'), err = document.getElementById('err');
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };

async function api(method, path, body, raw) {
  const res = await fetch(path, { method, headers: { ...(token && { authorization: `Bearer ${token}` }), ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  if (res.status === 401 && refresh) {
    const r = await fetch('/auth/refresh', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ refreshToken: refresh }) });
    refresh = '';
    if (r.ok) { const t = await r.json(); token = t.accessToken; refresh = t.refreshToken; return api(method, path, body, raw); }
  }
  if (raw && res.ok) return res.blob();
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.message), { code: data.code });
  return data;
}
const act = (fn) => async (ev) => {
  ev?.preventDefault?.(); err.textContent = '';
  try { await fn(ev); } catch (e) { if (e.code === 'totp_required') return askTotp(); err.textContent = e.message; }
};
function form(label, button, onsubmit, props = {}) {
  const input = el('input', { required: true, dir: 'ltr', ariaLabel: label, placeholder: label, ...props });
  app.replaceChildren(el('form', { onsubmit: act(() => onsubmit(input.value)) }, input, el('button', { className: 'ok' }, button)));
  input.focus();
}
const askPhone = () => form('شماره‌ی موبایل', 'فرستادن کد', async (phone) => {
  await api('POST', '/auth/code', { phone });
  form('کد پیامک', 'ورود', async (code) => {
    const t = await api('POST', '/auth/verify', { phone, code, device: 'admin web' });
    token = t.accessToken; refresh = t.refreshToken; await load();
  }, { inputMode: 'numeric', autocomplete: 'one-time-code' });
}, { type: 'tel' });
const askTotp = () => form('کد برنامه‌ی تأیید', 'باز کردن', async (code) => { await api('POST', '/admin/unlock', { code }); await load(); }, { inputMode: 'numeric' });

const img = (src) => el('img', { src, alt: '' });
const btn = (text, cls, fn) => el('button', { className: cls, onclick: act(fn) }, text);
const others = (list) => list.length ? el('div', { className: 'others' }, ...list.map(img)) : null;
const section = (title, cards) => [el('h2', {}, `${title} (${cards.length.toLocaleString('fa')})`), cards.length ? el('div', { className: 'grid' }, ...cards) : el('p', { className: 'dim' }, 'موردی نیست.')];

async function load() {
  const q = await api('GET', '/admin/queue');
  const decide = (path, body) => async () => { await api('POST', path, body); await load(); };
  const choice = (path) => el('div', { className: 'row' }, btn('تأیید', 'ok', decide(path, { approve: true })), btn('رد', 'no', decide(path, { approve: false })));
  app.replaceChildren(
    btn('به‌روزرسانی', '', load),
    ...section('گزارش‌ها', q.reports.map((r) => {
      const box = el('div');
      return el('div', { className: 'card' }, el('strong', {}, r.category), el('div', {}, `${r.name}${r.age ? `، ${r.age} ساله` : ''}`),
        el('p', {}, r.details), el('p', { className: 'dim' }, r.bio ?? ''),
        el('p', { className: 'dim' }, `گزارش‌دهنده‌ها: ${r.reporters} · تذکرها: ${r.warnings ?? 0} · وضعیت: ${r.status ?? '—'}`), box,
        el('div', { className: 'row' },
          r.hasEvidence ? btn('دیدن گفتگو (ثبت می‌شود)', '', async () => {
            const ev = await api('GET', `/admin/reports/${r.id}/evidence`);
            box.replaceChildren(...ev.map((m) => el('p', {}, el('b', {}, m.from === 'reported' ? 'گزارش‌شده: ' : 'گزارش‌دهنده: '), m.body)));
          }) : null,
          btn('نادیده گرفتن', '', decide(`/admin/reports/${r.id}`, { action: 'dismiss' })),
          btn('تذکر', '', decide(`/admin/reports/${r.id}`, { action: 'warn' })),
          btn('بستن حساب', 'no', async () => { if (confirm('حساب برای همیشه بسته شود؟')) await decide(`/admin/reports/${r.id}`, { action: 'ban' })(); })));
    })),
    ...section('عکس‌ها', q.photos.map((p) => el('div', { className: 'card' }, img(p.url), el('div', {}, `${p.name}، ${p.age} ساله${p.verified ? ' · تأییدشده: با عکس‌های دیگر مقایسه کنید' : ''}`), others(p.others), choice(`/admin/photos/${p.id}`)))),
    ...section('تأیید هویت', q.verifications.map((v) => {
      const box = el('div');
      return el('div', { className: 'card' }, box, el('div', {}, `${v.name}، ${v.age} ساله`), el('p', { className: 'dim' }, `حالت خواسته‌شده: ${v.pose}`), others(v.others),
        el('div', { className: 'row' }, btn('دیدن سلفی (ثبت می‌شود)', '', async () => box.replaceChildren(img(URL.createObjectURL(await api('GET', `/admin/verifications/${v.id}/selfie`, null, true)))))),
        choice(`/admin/verifications/${v.id}`));
    })));
}
askPhone();
