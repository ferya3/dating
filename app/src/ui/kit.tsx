import { useEffect, useState, type ComponentProps, type PropsWithChildren, type ReactNode } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { font, useColors, type Colors } from '@/lib/theme';
import { fa } from '@/lib/fa';
import type { Option } from '@/lib/types';

const kinds = {
  hero: { fontFamily: font.black, fontSize: 34, lineHeight: 52 },
  title: { fontFamily: font.black, fontSize: 22, lineHeight: 36 },
  heading: { fontFamily: font.bold, fontSize: 17, lineHeight: 28 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 28 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 23 },
} satisfies Record<string, TextStyle>;

export function Txt({ kind = 'body', color, center, style, ...p }: TextProps & { kind?: keyof typeof kinds; color?: keyof Colors; center?: boolean }) {
  const c = useColors();
  return <Text accessibilityRole={kind === 'hero' || kind === 'title' ? 'header' : undefined} {...p}
    style={[kinds[kind], { color: c[color ?? 'ink'], writingDirection: 'rtl' }, center && { textAlign: 'center' }, style]} />;
}

export type IconName = ComponentProps<typeof Ionicons>['name'];
export const Icon = ({ name, size = 22, color = 'ink' }: { name: IconName; size?: number; color?: keyof Colors }) =>
  <Ionicons name={name} size={size} color={useColors()[color]} accessibilityElementsHidden importantForAccessibility="no" />;

export function Button({ title, tone = 'primary', busy, icon, disabled, style, ...p }: Omit<PressableProps, 'style'> & {
  title: string; tone?: 'primary' | 'soft' | 'plain' | 'danger'; busy?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const [bg, fg]: [string, keyof Colors] = tone === 'primary' ? [c.red, 'onRed'] : tone === 'soft' ? [c.sunk, 'ink'] : tone === 'danger' ? [c.redSoft, 'red'] : ['transparent', 'dim'];
  const off = disabled || busy;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} {...p}
      style={({ pressed }) => [{ minHeight: 52, paddingHorizontal: 22, borderRadius: 16, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}>
      {busy ? <ActivityIndicator color={c[fg]} /> : <>{icon && <Icon name={icon} size={20} color={fg} />}<Txt kind="heading" color={fg}>{title}</Txt></>}
    </Pressable>
  );
}

export function IconButton({ name, label, size = 48, tone = 'plain', ...p }: PressableProps & { name: IconName; label: string; size?: number; tone?: 'plain' | 'card' | 'red' }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} {...p}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', opacity: p.disabled ? 0.4 : pressed ? 0.7 : 1,
        backgroundColor: tone === 'red' ? c.red : tone === 'card' ? c.card : 'transparent', borderWidth: tone === 'card' ? 1 : 0, borderColor: c.line })}>
      <Icon name={name} size={size * 0.46} color={tone === 'red' ? 'onRed' : 'ink'} />
    </Pressable>
  );
}

export function Field({ label, hint, error, ltr, count, style, ...p }: TextInputProps & { label: string; hint?: string; error?: string; ltr?: boolean; count?: number }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="heading">{label}</Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.dim} maxLength={count} {...p}
        onFocus={(e) => { setFocused(true); p.onFocus?.(e); }} onBlur={(e) => { setFocused(false); p.onBlur?.(e); }}
        style={[kinds.body, { minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: error ? c.red : focused ? c.teal : c.line, backgroundColor: c.card, color: c.ink, paddingHorizontal: 14, paddingVertical: 10,
          textAlign: ltr ? 'left' : 'right', writingDirection: ltr ? 'ltr' : 'rtl' }, p.multiline && { minHeight: 110, textAlignVertical: 'top' }, { outlineStyle: 'none' } as object, style]} />
      {(error || hint || count) && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <Txt kind="small" color={error ? 'red' : 'dim'} style={{ flex: 1 }}>{error ?? hint ?? ''}</Txt>
          {count && <Txt kind="small" color="dim">{fa(`${count - (p.value?.length ?? 0)}`)}</Txt>}
        </View>)}
    </View>
  );
}

export function Chip({ label, on, onPress, seed }: { label: string; on?: boolean; onPress?: () => void; seed?: boolean }) {
  const c = useColors();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: onPress ? 44 : 34, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: on || seed ? c.red : c.line, backgroundColor: on ? c.red : seed ? c.redSoft : c.card }}>
      {seed && <Seed size={11} />}
      <Txt kind="small" color={on ? 'onRed' : seed ? 'red' : 'ink'} style={{ fontFamily: font.medium }}>{label}</Txt>
    </View>);
  return onPress ? <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: !!on }} aria-checked={!!on} onPress={onPress}>{body}</Pressable> : body;
}

/** Single- or multi-select chips. */
export function Choices({ options, value, onChange }: { options: Option[]; value: string[]; onChange: (id: string) => void }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{options.map((o) => <Chip key={o.id} label={o.label} on={value.includes(o.id)} onPress={() => onChange(o.id)} />)}</View>;
}

/** A tappable value that opens a searchable list. For anything with more options than fit as chips. */
export function Picker({ label, options, value, onChange, clearable }: { label: string; options: Option[]; value: string | null; onChange: (id: string | null) => void; clearable?: boolean }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const pick = (id: string | null) => { onChange(id); setOpen(false); setQ(''); };
  const current = options.find((o) => o.id === value)?.label;
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="heading">{label}</Txt>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${current ?? 'انتخاب نشده'}`} onPress={() => setOpen(true)}
        style={{ minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt color={current ? 'ink' : 'dim'}>{current ?? 'انتخاب کن'}</Txt><Icon name="chevron-down" size={18} color="dim" />
      </Pressable>
      <Sheet open={open} onClose={() => setOpen(false)} title={label}>
        {options.length > 12 && <Field label="جست‌وجو" value={q} onChangeText={setQ} />}
        <View>
          {clearable && value && <Row title="پاک کردن انتخاب" onPress={() => pick(null)} />}
          {options.filter((o) => o.label.includes(q.trim())).map((o) => <Row key={o.id} title={o.label} icon={o.id === value ? 'checkmark' : undefined} onPress={() => pick(o.id)} />)}
        </View>
      </Sheet>
    </View>
  );
}

export function Row({ title, note, icon, onPress, right, danger }: { title: string; note?: string; icon?: IconName; onPress?: () => void; right?: ReactNode; danger?: boolean }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? title : undefined} disabled={!onPress} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 56, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1, borderBottomColor: c.line, opacity: pressed ? 0.6 : 1 })}>
      {icon && <Icon name={icon} color={danger ? 'red' : 'dim'} />}
      <View style={{ flex: 1 }}><Txt color={danger ? 'red' : 'ink'} style={{ fontFamily: font.medium }}>{title}</Txt>{note && <Txt kind="small" color="dim">{note}</Txt>}</View>
      {right ?? (onPress && !icon?.startsWith('checkmark') ? <Icon name="chevron-back" size={18} color="dim" /> : null)}
    </Pressable>
  );
}

/** Drawn here because the platform switch misplaces its knob in right-to-left layouts on some targets. The whole row is the target. */
export function Toggle({ title, note, value, onChange }: { title: string; note?: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useColors();
  return (
    <Pressable role="switch" accessibilityLabel={title} accessibilityHint={note} aria-checked={value} onPress={() => onChange(!value)}
      style={{ minHeight: 56, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <View style={{ flex: 1 }}><Txt style={{ fontFamily: font.medium }}>{title}</Txt>{note && <Txt kind="small" color="dim">{note}</Txt>}</View>
      <View style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: value ? c.teal : c.dim, alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.card }} />
      </View>
    </Pressable>
  );
}

export function Notice({ tone = 'info', icon, children, action }: PropsWithChildren<{ tone?: 'info' | 'warn'; icon?: IconName; action?: { title: string; onPress: () => void } }>) {
  const c = useColors();
  const fg = tone === 'warn' ? 'warn' : 'teal';
  return (
    <View style={{ backgroundColor: tone === 'warn' ? c.warnSoft : c.tealSoft, borderRadius: 14, padding: 14, flexDirection: 'row', gap: 10 }}>
      <Icon name={icon ?? (tone === 'warn' ? 'warning-outline' : 'shield-checkmark-outline')} color={fg} />
      <View style={{ flex: 1, gap: 4 }}>
        <Txt kind="small" color={fg}>{children}</Txt>
        {action && <Pressable accessibilityRole="button" hitSlop={10} onPress={action.onPress}><Txt kind="small" color={fg} style={{ fontFamily: font.bold, textDecorationLine: 'underline' }}>{action.title}</Txt></Pressable>}
      </View>
    </View>
  );
}

export function Sheet({ open, onClose, title, children }: PropsWithChildren<{ open: boolean; onClose: () => void; title: string }>) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable accessibilityLabel="بستن" onPress={onClose} style={{ position: 'absolute', inset: 0, backgroundColor: '#1009' }} />
        <View style={{ width: '100%', maxWidth: 560, maxHeight: '85%', backgroundColor: c.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingBottom: insets.bottom }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12 }}>
            <Txt kind="title" style={{ flex: 1 }}>{title}</Txt><IconButton name="close" label="بستن" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 16 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function Header({ title, right, back = true }: { title: string; right?: ReactNode; back?: boolean }) {
  return (
    <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: back ? 8 : 20 }}>
      {back && <IconButton name="arrow-forward" label="بازگشت" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
      <Txt kind="title" numberOfLines={1} style={{ flex: 1 }}>{title}</Txt>{right}
    </View>
  );
}

export function Page({ title, children, footer, right, back }: PropsWithChildren<{ title?: string; footer?: ReactNode; right?: ReactNode; back?: boolean }>) {
  const c = useColors();
  const i = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: i.top }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        {title && <Header title={title} right={right} back={back} />}
        <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 20, paddingBottom: 32 + (footer ? 0 : i.bottom) }}>{children}</ScrollView>
        {footer && <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 + i.bottom, gap: 8, borderTopWidth: 1, borderTopColor: c.line }}>{footer}</View>}
      </View>
    </View>
  );
}

export function State({ busy, icon, title, note, action }: { busy?: boolean; icon?: IconName; title?: string; note?: string; action?: { title: string; onPress: () => void } }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, minHeight: 320, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 }}>
      {busy ? <ActivityIndicator size="large" color={c.red} accessibilityLabel="در حال بارگذاری" /> : <>
        {icon && <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: c.redSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={34} color="red" /></View>}
        {title && <Txt kind="heading" center>{title}</Txt>}{note && <Txt kind="small" color="dim" center>{note}</Txt>}
        {action && <Button tone="soft" title={action.title} onPress={action.onPress} style={{ marginTop: 8 }} />}</>}
    </View>
  );
}

/** One aril of a pomegranate: the app's mark for something two people share. */
export const Seed = ({ size = 14 }: { size?: number }) => {
  const c = useColors();
  return <Svg width={size} height={size} viewBox="0 0 20 20"><Path d="M10 1C15 6 18 10 18 13.200A8 6.500 0 0 1 2 13.200C2 10 5 6 10 1Z" fill={c.red} /></Svg>;
};

export const Logo = ({ size = 72, onRed }: { size?: number; onRed?: boolean }) => {
  const rind = onRed ? '#FFF' : '#A3123F', seed = onRed ? '#A3123F' : '#FFD9E3';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="انار">
      <Path d="M36 6L43 17L50 5L57 17L64 6L62 25H38Z" fill={rind} /><Circle cx={50} cy={58} r={37} fill={rind} />
      <Path d="M50 80C38 71 28 63 28 52.500C28 45 33.500 40 40 40C44.500 40 48 42.500 50 46C52 42.500 55.500 40 60 40C66.500 40 72 45 72 52.500C72 63 62 71 50 80Z" fill={seed} />
    </Svg>);
};

// Alert.alert does nothing on web and cannot be styled, so confirmations use our own sheet.
type Ask = { title: string; body?: string; yes: string; no?: string; danger?: boolean };
let show: ((a: Ask | null, done?: (ok: boolean) => void) => void) | null = null;
export const ask = (a: Ask) => new Promise<boolean>((r) => (show ? show(a, r) : r(false)));
export const tell = (title: string, body?: string) => ask({ title, body, yes: 'باشه', no: '' });

export function DialogHost() {
  const c = useColors();
  const [cur, setCur] = useState<{ a: Ask; done?: (ok: boolean) => void } | null>(null);
  useEffect(() => { show = (a, done) => setCur((prev) => { prev?.done?.(false); return a && { a, done }; }); return () => { show = null; }; }, []);
  const end = (ok: boolean) => { cur?.done?.(ok); setCur(null); };
  return (
    <Modal visible={!!cur} transparent animationType="fade" onRequestClose={() => end(false)}>
      <View style={{ flex: 1, backgroundColor: '#1009', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        {cur && <View role="alertdialog" style={{ width: '100%', maxWidth: 400, backgroundColor: c.card, borderRadius: 24, padding: 22, gap: 12 }}>
          <Txt kind="title">{cur.a.title}</Txt>{cur.a.body && <Txt color="dim">{cur.a.body}</Txt>}
          <Button title={cur.a.yes} tone={cur.a.danger ? 'danger' : 'primary'} onPress={() => end(true)} />
          {cur.a.no !== '' && <Button title={cur.a.no ?? 'نه، برگرد'} tone="plain" onPress={() => end(false)} />}
        </View>}
      </View>
    </Modal>
  );
}
