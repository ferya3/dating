import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, errorText } from './api';
import type { Me, Profile } from './types';
import { tell } from '@/ui/kit';

/** Saves profile fields. Returns false, after telling the user why, if the server refused. */
export function useSaveProfile() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const save = async (patch: Partial<Omit<Profile, 'age' | 'gender'>>): Promise<boolean> => {
    const before = qc.getQueryData<Me>(['me']);
    qc.setQueryData<Me>(['me'], (m) => m?.profile ? { ...m, profile: { ...m.profile, ...patch } } : m);
    setBusy(true);
    try {
      await api('PATCH', '/me/profile', patch);
      qc.invalidateQueries({ queryKey: ['me'] }); qc.invalidateQueries({ queryKey: ['discover'] });
      return true;
    } catch (e) {
      qc.setQueryData(['me'], before);
      await tell('ذخیره نشد', errorText(e));
      return false;
    } finally { setBusy(false); }
  };
  return { save, busy };
}
