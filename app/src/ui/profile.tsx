import { type ReactNode } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { photoUrl } from '@/lib/api';
import { fa } from '@/lib/fa';
import { useLabels } from '@/lib/session';
import { font, useColors } from '@/lib/theme';
import type { Person } from '@/lib/types';
import { Chip, Icon, IconButton, Seed, Txt, type IconName } from './kit';

/** Memory cache only: other people's photos are not left behind on the phone's storage. */
export function Photo({ path, ratio = 0.8, radius = 22, label }: { path?: string; ratio?: number; radius?: number; label: string }) {
  const c = useColors();
  return (
    <View style={{ width: '100%', aspectRatio: ratio, borderRadius: radius, overflow: 'hidden', backgroundColor: c.sunk, alignItems: 'center', justifyContent: 'center' }}>
      {path ? <Image source={{ uri: photoUrl(path), cacheKey: path.split('&')[0] }} cachePolicy="memory" transition={150} contentFit="cover" style={{ width: '100%', height: '100%' }} accessibilityLabel={label} alt={label} />
        : <Icon name="person" size={40} color="dim" />}
    </View>
  );
}
export const Avatar = ({ person, size = 58 }: { person: Person; size?: number }) =>
  <View style={{ width: size, height: size }}><Photo path={person.photos[0]} ratio={1} radius={size / 2} label={`عکس ${person.name}`} /></View>;

export function NameLine({ person, kind = 'title' }: { person: Person; kind?: 'title' | 'heading' }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Txt kind={kind} numberOfLines={1} style={{ flexShrink: 1 }}>{person.name}، {fa(person.age)}</Txt>
      {person.verified && <View accessible accessibilityLabel="هویت تأییدشده"><Icon name="shield-checkmark" size={18} color="teal" /></View>}
    </View>
  );
}

/** A whole profile. With onLike, every photo and answer can be liked on its own, so a first message has a subject. */
export function ProfileView({ person: p, shared, reasons, onLike, footer }: {
  person: Person; shared?: string[]; reasons?: string[]; onLike?: (target: string, about: string) => void; footer?: ReactNode;
}) {
  const c = useColors();
  const label = useLabels();
  const card = { backgroundColor: c.card, borderRadius: 22, borderWidth: 1, borderColor: c.line, padding: 20, gap: 8 } as const;
  const likeButton = (target: string, about: string) => onLike && (
    <View style={{ position: 'absolute', bottom: 12, end: 12 }}><IconButton tone="card" name="heart-outline" label={`پسندیدن ${about}`} onPress={() => onLike(target, about)} /></View>);
  const facts: [IconName, string][] = ([
    ['location-outline', label('cities', p.city)], ['briefcase-outline', p.job], ['school-outline', label('education', p.education)],
    ['resize-outline', p.height ? `${fa(p.height)} سانتی‌متر` : ''], ['person-outline', label('marital', p.marital)],
    ['people-outline', label('children', p.children)], ['cloud-outline', label('smoking', p.smoking)],
  ] as [IconName, string][]).filter(([, v]) => v);
  const why = [...(reasons ?? []), ...(shared ?? []).map((i) => label('interests', i))];
  const prompt = (x: Person['prompts'][number]) => (
    <View key={x.id} style={[card, onLike && { paddingBottom: 68 }]}>
      <Txt kind="small" color="dim">{label('prompts', x.id)}</Txt>
      <Txt style={{ fontFamily: font.bold, fontSize: 21, lineHeight: 36 }}>{x.answer}</Txt>
      {likeButton(`prompt:${x.id}`, `پاسخ «${label('prompts', x.id)}»`)}
    </View>);
  const photo = (i: number) => p.photos[i] && (
    <View key={p.photos[i]}><Photo path={p.photos[i]} label={`عکس ${fa(i + 1)} از ${p.name}`} />{i > 0 && likeButton('photo', 'این عکس')}</View>);
  return (
    <View style={{ gap: 14 }}>
      <View>
        {photo(0)}
        {p.blurred && (
          <View style={{ position: 'absolute', bottom: 12, start: 12, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: c.card, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 5 }}>
            <Icon name="lock-closed-outline" size={16} /><Txt kind="small">عکس‌ها بعد از آشنایی دوطرفه باز می‌شوند</Txt>
          </View>)}
      </View>
      <View style={{ paddingHorizontal: 4 }}>
        <NameLine person={p} />
        <Txt color="dim">{label('intents', p.intent)}{p.activeLately ? ' · این روزها فعال' : ''}</Txt>
      </View>
      {why.length > 0 && (
        <View style={{ backgroundColor: c.redSoft, borderRadius: 22, padding: 16, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Seed /><Txt kind="heading" color="red">{fa(why.length)} دانه‌ی مشترک</Txt></View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{why.map((w) => <Chip key={w} seed label={w} />)}</View>
        </View>)}
      {p.prompts[0] && prompt(p.prompts[0])}
      {!!p.bio && <View style={[card, onLike && { paddingBottom: 68 }]}><Txt>{p.bio}</Txt>{likeButton('bio', 'این معرفی')}</View>}
      {facts.length > 0 && (
        <View style={card}>{facts.map(([icon, v]) => <View key={icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Icon name={icon} size={19} color="dim" /><Txt style={{ flex: 1 }}>{v}</Txt></View>)}</View>)}
      {photo(1)}
      {p.prompts.slice(1).map(prompt)}
      {[2, 3, 4, 5].map(photo)}
      {p.interests.some((i) => !shared?.includes(i)) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{p.interests.filter((i) => !shared?.includes(i)).map((i) => <Chip key={i} label={label('interests', i)} />)}</View>)}
      {footer}
    </View>
  );
}
