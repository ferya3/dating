import { config } from './config.ts';

/** Last code per phone; only filled by the console provider so tests can read it. */
export const devOutbox = new Map<string, string>();

export async function sendCode(phone: string, code: string): Promise<void> {
  if (config.sms === 'console') {
    devOutbox.set(phone, code);
    if (process.env.NODE_ENV !== 'test') console.log(`[dev sms] ${phone} -> ${code}`);
    return;
  }
  // POST, so neither the number nor the code ends up in URL logs along the way.
  const res = await fetch(`https://api.kavenegar.com/v1/${config.kavenegarKey}/verify/lookup.json`, {
    method: 'POST',
    body: new URLSearchParams({
      receptor: phone.startsWith('+98') ? '0' + phone.slice(3) : phone.replace('+', '00'),
      token: code,
      template: config.kavenegarTemplate,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`SMS provider answered ${res.status}`);
}
