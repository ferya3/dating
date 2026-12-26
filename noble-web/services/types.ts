export type Option = { id: string; label: string };
export type Question = { id: string; dimension: string; body: string };
type Group = "genders" | "seeking" | "intents" | "education" | "smoking" | "marital" | "children" | "interests" | "prompts" | "report_categories" | "provinces" | "cities";
export type Catalog = Omit<Record<Group, Option[]>, "cities"> & { cities: (Option & { province: string })[]; questions: Question[]; weights: Record<Part, number>; realtime: { key: string } };
export type CatalogGroup = Group;
export type Part = "goals" | "interests" | "values" | "distance" | "lifestyle" | "age";
export type Compatibility = { score: number; shared: string[]; parts: Record<Part, number | null> | null };
export type Person = {
  id: string; name: string; age: number; gender: string; intent: string; city: string; distance_km: number | null; bio: string; height: number | null; education: string | null; job: string;
  smoking: string | null; marital: string | null; children: string | null; prompts: { id: string; answer: string }[]; interests: string[]; verified: boolean; photos: string[]; blurred: boolean;
  recently_active: boolean; compatibility?: Compatibility; note?: string | null;
};
export type Tier = { likes_per_day: number | null; see_likers: boolean; filters: number | null; rewind: boolean; priority: number; picks: number; breakdown: boolean };
export type Me = {
  id: string; phone: string | null; email: string | null; role: string; status: string; warnings: number; birth_date: string | null; age: number | null;
  profile: null | { name: string; gender: string; intent: string; city_id: string; bio: string; height: number | null; education: string | null; job: string; smoking: string | null; marital: string | null; children: string | null;
    prompts: { id: string; answer: string }[]; interests: string[]; hidden: boolean; incognito: boolean; private_photos: boolean; show_active: boolean; read_receipts: boolean };
  preferences: null | { seeking: string; age_min: number; age_max: number; max_distance_km: number | null; province: string | null; only_verified: boolean; dealbreakers: Record<string, string[]> };
  photos: { id: string; status: string; url: string }[]; verification: "none" | "pending" | "verified"; answers: Record<string, number>;
  subscription: { tier: "free" | "premium" | "elite"; until: string | null; abilities: Tier };
};
export type Conversation = { id: string; person: Person; unread: number; matched_at: string; last: { body: string; mine: boolean; at: string } | null };
export type Message = { id: number; client_id: string; mine: boolean; body: string; image: string | null; created_at: string; flags: string[]; read: boolean };
export type Story = { id: string; url: string; at: string; seen: boolean };
export type MyStory = { id: string; url: string; at: string; status: "pending" | "live"; views: number };
export type Stories = { mine: MyStory[]; people: { person: Person; seen: boolean; stories: Story[] }[] };
export type Match = { conversation_id: string; person: Person };
export type Plans = { currency: string; tiers: Record<string, Tier>; plans: { id: string; tier: "premium" | "elite"; months: number; amount: number }[] };
