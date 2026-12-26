import { type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { photoUrl } from '@/lib/api';
import { fa } from '@/lib/fa';
import { useLabels } from '@/lib/session';
import { font, redGradient, useColors } from '@/lib/theme';
import type { Person } from '@/lib/types';
import { Glass } from './glass';
import { Chip, Icon, IconButton, Seed, Txt, type IconName } from './kit';

/** Memory cache only: other people's photos are not left behind on the phone's storage. */
export function Photo({ path, ratio = 0.8, height, radius = 28, label }: { path?: string; ratio?: number; height?: number; radius?: number; label: string }) {
  const c = useColors();
  return (
    <View style={[{ width: '100%', borderRadius: radius, overflow: 'hidden', backgroundColor: c.solid, alignItems: 'center', justifyContent: 'center' }, height ? { height } : { aspectRatio: ratio }]}>
      {path ? <Image source={{ uri: photoUrl(path), cacheKey: path.split('&')[0] }} cachePolicy="memory" transition={200} contentFit="cover" style={{ width: '100%', height: '100%' }} accessibilityLabel={label} alt={label} />
        : <Icon name="person" size={40} color="dim" />}
    </View>
  );
}

/** ring marks someone new, or yourself. */
export function Avatar({ person, size = 58, ring }: { person: Pick<Person, 'name' | 'photos'>; size?: number; ring?: boolean }) {
  const c = useColors();
  const pad = ring ? Math.max(3, size * 0.035) : 0;
  const photo = <Photo path={person.photos[0]} ratio={1} radius={size / 2} label={`عکس ${person.name}`} />;
  if (!ring) return <View style={{ width: size, height: size }}>{photo}</View>;
  return (
    <LinearGradient colors={redGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size / 2, padding: pad, boxShadow: '0 0 24px rgba(255,30,60,0.4)' }}>
      <View style={{ borderRadius: size / 2, padding: pad, backgroundColor: c.bg }}>{photo}</View>
    </LinearGradient>);
}

export function NameLine({ person, kind = 'title' }: { person: Person; kind?: 'hero' | 'title' | 'heading' }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <Txt kind={kind} numberOfLines={1} style={{ flexShrink: 1 }}>{person.name}، {fa(person.age)}</Txt>
      {person.verified && <View accessible accessibilityLabel="هویت تأییدشده"><Icon name="shield-checkmark" size={kind === 'hero' ? 26 : 17} color="red" /></View>}
    </View>
  );
}

/** Black rising from the bottom of a photo, so white text on it is readable whatever the photo is. */
export const Shade = () => <LinearGradient pointerEvents="none" colors={['rgba(7,4,5,0)', 'rgba(7,4,5,0.55)', 'rgba(7,4,5,1)']} locations={[0, 0.5, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%' }} />;

/** A whole profile. With onLike, every photo and answer can be liked on its own, so a first message has a subject. */
export function ProfileView({ person: p, shared, reasons, onLike, immersive, below = 0 }: {
  person: Person; shared?: string[]; reasons?: string[]; onLike?: (target: string, about: string) => void;
  /** The first photo runs edge to edge and fills the screen, less the room below it for floating controls. */
  immersive?: boolean; below?: number;
}) {
  const label = useLabels();
  const window = useWindowDimensions();
  const heart = (target: string, about: string) => onLike && <IconButton tone="card" size={46} color="red" name="heart" label={`پسندیدن ${about}`} onPress={() => onLike(target, about)} />;
  const facts = ([
    ['briefcase-outline', p.job], ['school-outline', label('education', p.education)], ['resize-outline', p.height ? `${fa(p.height)} سانتی‌متر` : ''],
    ['person-outline', label('marital', p.marital)], ['people-outline', label('children', p.children)], ['cloud-outline', label('smoking', p.smoking)],
  ] as [IconName, string][]).filter(([, v]) => v);
  const why = [...(reasons ?? []), ...(shared ?? []).map((i) => label('interests', i))];
  const rest = p.interests.filter((i) => !shared?.includes(i));
  const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;
  const quote = (x: Person['prompts'][number]) => (
    <Glass key={x.id} radius={30} style={{ padding: 24, gap: 10 }}>
      <Txt kind="small" color="red" style={{ fontFamily: font.bold }}>{label('prompts', x.id)}</Txt>
      <Txt style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 42 }}>{x.answer}</Txt>
      <View style={{ alignSelf: 'flex-end' }}>{heart(`prompt:${x.id}`, `پاسخ «${label('prompts', x.id)}»`)}</View>
    </Glass>);
  const photo = (i: number): ReactNode => p.photos[i] && (
    <View key={p.photos[i]}><Photo path={p.photos[i]} radius={30} label={`عکس ${fa(i + 1)} از ${p.name}`} /><View style={{ position: 'absolute', bottom: 16, end: 16 }}>{heart('photo', 'این عکس')}</View></View>);
  return (
    <View>
      <View style={immersive ? undefined : { borderRadius: 30, overflow: 'hidden' }}>
        <Photo path={p.photos[0]} radius={0} ratio={0.75} height={immersive ? Math.max(360, window.height - below) : undefined} label={`عکس ۱ از ${p.name}`} />
        <Shade />
        <View style={{ position: 'absolute', bottom: 20, start: 20, end: 20, gap: 10 }}>
          {p.blurred && <Glass live radius={18} style={{ alignSelf: 'flex-start', flexDirection: 'row', gap: 7, alignItems: 'center', paddingHorizontal: 13, paddingVertical: 6 }}><Icon name="lock-closed" size={14} /><Txt kind="small">عکس‌ها بعد از آشنایی دوطرفه باز می‌شوند</Txt></Glass>}
          <View>
            <NameLine person={p} kind="hero" />
            <Txt>{[label('intents', p.intent), label('cities', p.city), p.activeLately && 'این روزها فعال'].filter(Boolean).join(' · ')}</Txt>
          </View>
          {why.length > 0 && <View style={wrap}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Seed /><Txt kind="small" style={{ fontFamily: font.bold }}>{fa(why.length)} دانه‌ی مشترک</Txt></View>
            {why.slice(0, 3).map((w) => <Chip key={w} seed label={w} />)}</View>}
        </View>
      </View>
      <View style={{ gap: 14, paddingTop: 14, paddingHorizontal: immersive ? 16 : 0 }}>
        {why.length > 3 && <Glass tone="red" radius={30} style={{ padding: 20, gap: 12 }}><Txt kind="heading">همه‌ی دانه‌های مشترکتان</Txt><View style={wrap}>{why.map((w) => <Chip key={w} seed label={w} />)}</View></Glass>}
        {p.prompts[0] && quote(p.prompts[0])}
        {!!p.bio && <Glass radius={30} style={{ padding: 24, gap: 10 }}><Txt style={{ fontSize: 18, lineHeight: 33 }}>{p.bio}</Txt><View style={{ alignSelf: 'flex-end' }}>{heart('bio', 'این معرفی')}</View></Glass>}
        {photo(1)}
        {facts.length > 0 && <View style={wrap}>{facts.map(([icon, v]) => <Chip key={icon} icon={icon} label={v} />)}</View>}
        {p.prompts.slice(1).map(quote)}
        {[2, 3, 4, 5].map(photo)}
        {rest.length > 0 && <View style={{ gap: 10 }}><Txt kind="heading">{shared?.length ? 'علاقه‌های دیگر' : 'علاقه‌ها'}</Txt><View style={wrap}>{rest.map((i) => <Chip key={i} label={label('interests', i)} />)}</View></View>}
      </View>
    </View>
  );
}
