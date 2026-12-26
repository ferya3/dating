export type Option = { id: string; label: string };
export type Catalog = Record<
  'genders' | 'seeking' | 'intents' | 'education' | 'smoking' | 'marital' | 'children' | 'interests' | 'prompts' | 'cities' | 'reportCategories', Option[]>;
export type Person = {
  id: string; name: string; age: number; gender: string; intent: string; city: string; bio: string; height: number | null;
  education: string | null; job: string; smoking: string | null; marital: string | null; children: string | null;
  interests: string[]; prompts: { id: string; answer: string }[]; verified: boolean; photos: string[]; blurred: boolean; activeLately: boolean;
};
export type Suggestion = Person & { shared: string[]; sameIntent: boolean; sameCity: boolean };
export type Admirer = Person & { note: string | null; target: string | null };
export type Match = { id: string; createdAt: string; unread: number; person: Person; last: { mine: boolean; at: string; body: string } | null };
export type Message = { id: number; clientId: string; mine: boolean; body: string; createdAt: string; flags: string[]; read: boolean };
export type Profile = {
  name: string; age: number; gender: string; seeking: string; intent: string; city: string; bio: string; job: string; height: number | null;
  education: string | null; smoking: string | null; marital: string | null; children: string | null; interests: string[];
  prompts: { id: string; answer: string }[]; hidden: boolean; incognito: boolean; private_photos: boolean; show_active: boolean; read_receipts: boolean;
  pref_age_min: number; pref_age_max: number; pref_scope: 'city' | 'near' | 'country'; pref_intents: string[]; pref_verified: boolean;
};
export type MyPhoto = { id: string; status: 'pending' | 'approved' | 'rejected'; url: string };
export type Me = {
  id: string; status: 'active' | 'limited'; phone: string; warnings: number; profile: Profile | null;
  verification: 'none' | 'pending' | 'verified'; photos: MyPhoto[];
};
