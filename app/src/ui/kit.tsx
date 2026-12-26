import { useEffect, useId, useState, type ComponentProps, type PropsWithChildren, type ReactNode } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { font, redGradient, useColors, type Colors } from '@/lib/theme';
import { fa } from '@/lib/fa';
import type { Option } from '@/lib/types';
import { Detached, Glass, Press, Screen, type tabTargets } from './glass';

const kinds = {
  hero: { fontFamily: font.black, fontSize: 36, lineHeight: 56 },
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

export function Button({ title, tone = 'primary', busy, icon, disabled, style, ...p }: Omit<PressableProps, 'style' | 'children'> & {
  title: string; tone?: 'primary' | 'soft' | 'plain' | 'danger'; busy?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const fg: keyof Colors = tone === 'primary' ? 'onRed' : tone === 'danger' ? 'red' : tone === 'plain' ? 'dim' : 'ink';
  const off = disabled || busy;
  const inner = (
    <View style={{ minHeight: tone === 'plain' ? 46 : 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      {busy ? <ActivityIndicator color={c[fg]} /> : <>{icon && <Icon name={icon} size={20} color={fg} />}<Txt kind="heading" color={fg}>{title}</Txt></>}
    </View>);
  return (
    <Press accessibilityLabel={title} accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} {...p} outer={style}
      style={[{ opacity: disabled ? 0.4 : 1, borderRadius: 28 }, tone === 'primary' && !disabled && { boxShadow: '0 8px 28px rgba(255,30,60,0.38)' }]}>
      {tone === 'primary' ? <LinearGradient colors={redGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }}>{inner}</LinearGradient>
        : tone === 'plain' ? inner : <Glass radius={28} tone={tone === 'danger' ? 'red' : 'plain'}>{inner}</Glass>}
    </Press>
  );
}

export function IconButton({ name, label, size = 48, tone = 'plain', color, ...p }: Omit<PressableProps, 'style' | 'children'> & {
  name: IconName; label: string; size?: number; color?: keyof Colors;
  /** glass blurs what is behind it; card is the same look for use inside scrolling content. */
  tone?: 'plain' | 'card' | 'glass' | 'red';
}) {
  const box = { width: size, height: size, alignItems: 'center', justifyContent: 'center' } as const;
  const icon = <Icon name={name} size={size * 0.44} color={color ?? (tone === 'red' ? 'onRed' : 'ink')} />;
  return (
    <Press accessibilityLabel={label} {...p} style={[{ opacity: p.disabled ? 0.35 : 1, borderRadius: size / 2 }, tone === 'red' && !p.disabled && { boxShadow: '0 8px 30px rgba(255,30,60,0.55)' }]}>
      {tone === 'red' ? <LinearGradient colors={redGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[box, { borderRadius: size / 2, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' }]}>{icon}</LinearGradient>
        : tone === 'plain' ? <View style={box}>{icon}</View> : <Glass live={tone === 'glass'} tone={tone === 'card' ? 'photo' : 'plain'} radius={size / 2} style={box}>{icon}</Glass>}
    </Press>
  );
}

export function Field({ label, hint, error, ltr, count, style, ...p }: TextInputProps & { label: string; hint?: string; error?: string; ltr?: boolean; count?: number }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt kind="small" color="dim" style={{ fontFamily: font.medium }}>{label}</Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor="#8F7F84" selectionColor={c.red} keyboardAppearance="dark" maxLength={count} {...p}
        onFocus={(e) => { setFocused(true); p.onFocus?.(e); }} onBlur={(e) => { setFocused(false); p.onBlur?.(e); }}
        style={[kinds.body, { minHeight: 56, borderRadius: 20, borderWidth: 1, borderColor: error || focused ? c.red : c.line, backgroundColor: focused ? c.glassStrong : c.glass, color: c.ink, paddingHorizontal: 18, paddingVertical: 12,
          textAlign: ltr ? 'left' : 'right', writingDirection: ltr ? 'ltr' : 'rtl' }, p.multiline && { minHeight: 110, textAlignVertical: 'top' }, { position: 'relative', outlineStyle: 'none' } as object, style]} />
      {(error || hint || count) && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <Txt kind="small" color={error ? 'red' : 'dim'} style={{ flex: 1 }}>{error ?? hint ?? ''}</Txt>
          {count && <Txt kind="small" color="dim">{fa(`${count - (p.value?.length ?? 0)}`)}</Txt>}
        </View>)}
    </View>
  );
}

export function Chip({ label, on, onPress, seed, icon }: { label: string; on?: boolean; onPress?: () => void; seed?: boolean; icon?: IconName }) {
  const c = useColors();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: onPress ? 44 : 36, paddingHorizontal: 15, borderRadius: 22, borderWidth: 1, borderColor: on ? 'rgba(255,255,255,0.25)' : seed ? c.redLine : c.line, backgroundColor: on ? c.fill : seed ? c.redSoft : c.glass }}>
      {seed && <Seed size={11} />}{icon && <Icon name={icon} size={16} color="dim" />}
      <Txt kind="small" style={{ fontFamily: font.medium }}>{label}</Txt>
    </View>);
  return onPress ? <Press role="checkbox" accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: !!on }} aria-checked={!!on} onPress={onPress}>{body}</Press> : body;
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
      <Txt kind="small" color="dim" style={{ fontFamily: font.medium }}>{label}</Txt>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${current ?? 'انتخاب نشده'}`} onPress={() => setOpen(true)}
        style={{ minHeight: 56, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.glass, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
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

/** Rows on one glass card. */
export function Group({ title, children }: PropsWithChildren<{ title?: string }>) {
  return <View style={{ gap: 10 }}>{title && <Txt kind="heading" style={{ paddingHorizontal: 6 }}>{title}</Txt>}<Glass radius={26} style={{ paddingHorizontal: 18 }}>{children}</Glass></View>;
}

export function Row({ title, note, icon, onPress, right, danger }: { title: string; note?: string; icon?: IconName; onPress?: () => void; right?: ReactNode; danger?: boolean }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? title : undefined} disabled={!onPress} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 62, paddingVertical: 11, marginBottom: -1, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1, borderBottomColor: c.hair, opacity: pressed ? 0.6 : 1 })}>
      {icon && <View style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: danger ? c.redSoft : c.glassStrong, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={19} color={danger ? 'red' : 'ink'} /></View>}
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
      style={{ minHeight: 62, paddingVertical: 11, marginBottom: -1, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1, borderBottomColor: c.hair }}>
      <View style={{ flex: 1 }}><Txt style={{ fontFamily: font.medium }}>{title}</Txt>{note && <Txt kind="small" color="dim">{note}</Txt>}</View>
      <View style={{ width: 52, height: 32, borderRadius: 16, padding: 3, borderWidth: 1, borderColor: value ? 'rgba(255,255,255,0.25)' : c.line, backgroundColor: value ? c.fill : c.glassStrong, alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: value ? '#FFF' : c.dim }} />
      </View>
    </Pressable>
  );
}

export function Notice({ tone = 'info', icon, children, action }: PropsWithChildren<{ tone?: 'info' | 'warn'; icon?: IconName; action?: { title: string; onPress: () => void } }>) {
  const warn = tone === 'warn';
  return (
    <Glass radius={20} tone={warn ? 'red' : 'plain'} style={{ padding: 15, flexDirection: 'row', gap: 12 }}>
      <Icon name={icon ?? (warn ? 'warning' : 'shield-checkmark')} size={20} color={warn ? 'red' : 'ink'} />
      <View style={{ flex: 1, gap: 4 }}>
        <Txt kind="small" color={warn ? 'ink' : 'dim'}>{children}</Txt>
        {action && <Pressable accessibilityRole="button" hitSlop={12} onPress={action.onPress}><Txt kind="small" color="red" style={{ fontFamily: font.bold }}>{action.title}</Txt></Pressable>}
      </View>
    </Glass>
  );
}

export function Sheet({ open, onClose, title, children }: PropsWithChildren<{ open: boolean; onClose: () => void; title: string }>) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}><Detached>
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable accessibilityLabel="بستن" onPress={onClose} style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)' }} />
        <Glass live radius={0} style={{ width: '100%', maxWidth: 560, maxHeight: '88%', borderTopLeftRadius: 34, borderTopRightRadius: 34, borderBottomWidth: 0, paddingBottom: insets.bottom }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.line, marginTop: 10 }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 6 }}>
            <Txt kind="title" style={{ flex: 1 }}>{title}</Txt><IconButton name="close" label="بستن" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 16 }}>{children}</ScrollView>
        </Glass>
      </View>
    </Detached></Modal>
  );
}

/** Space the floating tab bar takes above the safe area. */
export const TAB_SPACE = 92;
const HEADER = 60;
/** Fades content out under the status bar and header instead of cutting it with a line. */
export const Fade = ({ up }: { up?: boolean }) => <LinearGradient pointerEvents="none" colors={up ? ['rgba(7,4,5,0)', 'rgba(7,4,5,0.94)', 'rgba(7,4,5,0.98)'] : ['rgba(7,4,5,0.96)', 'rgba(7,4,5,0.88)', 'rgba(7,4,5,0)']} locations={up ? [0, 0.3, 1] : [0, 0.6, 1]} style={StyleSheet.absoluteFill} />;

export function Header({ title, right, back = true }: { title: string; right?: ReactNode; back?: boolean }) {
  return (
    <View style={{ minHeight: HEADER, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 }}>
      {back && <IconButton tone="glass" size={46} name="arrow-forward" label="بازگشت" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />}
      <Txt kind={back ? 'title' : 'hero'} numberOfLines={1} style={[{ flex: 1 }, !back && { fontSize: 30, lineHeight: 48 }]}>{title}</Txt>{right}
    </View>
  );
}

/** Header, footer and list geometry shared by every scrolling screen. */
export function Frame({ title, children, footer, right, back, tab }: {
  title?: string; footer?: ReactNode; right?: ReactNode; back?: boolean; tab?: keyof typeof tabTargets; children: (pad: { paddingTop: number; paddingBottom: number }) => ReactNode;
}) {
  const i = useSafeAreaInsets();
  const [foot, setFoot] = useState(0);
  const col = { width: '100%', maxWidth: 560, alignSelf: 'center' } as const;
  return (
    <Screen tab={tab} overlay={<>
      {title && <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: i.top + 6, paddingBottom: 14 }}><Fade /><View style={col}><Header title={title} right={right} back={back} /></View></View>}
      {footer && <View onLayout={(e) => setFoot(e.nativeEvent.layout.height)} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingTop: 26, paddingBottom: 14 + i.bottom }}><Fade up /><View style={[col, { paddingHorizontal: 20, gap: 4 }]}>{footer}</View></View>}
    </>}>
      <View style={[{ flex: 1 }, col]}>{children({ paddingTop: i.top + (title ? HEADER + 18 : 20), paddingBottom: footer ? foot + 10 : 24 + i.bottom + (tab ? TAB_SPACE : 0) })}</View>
    </Screen>
  );
}

export function Page({ children, ...p }: PropsWithChildren<Omit<Parameters<typeof Frame>[0], 'children'>>) {
  return <Frame {...p}>{(pad) => <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 22, ...pad }}>{children}</ScrollView>}</Frame>;
}

export function State({ busy, icon, title, note, action }: { busy?: boolean; icon?: IconName; title?: string; note?: string; action?: { title: string; onPress: () => void } }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, minHeight: 320, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 }}>
      {busy ? <ActivityIndicator size="large" color={c.red} accessibilityLabel="در حال بارگذاری" /> : <>
        {icon && <Glass tone="red" radius={32} style={{ width: 88, height: 88, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}><Icon name={icon} size={38} color="red" /></Glass>}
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

export function Logo({ size = 72 }: { size?: number }) {
  const id = useId().replace(/\W/g, '');
  return (
  <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="انار">
    <Defs>
      <SvgGradient id={`r${id}`} x1="0.2" y1="0" x2="0.8" y2="1"><Stop offset="0" stopColor="#FF6273" /><Stop offset="0.45" stopColor="#E3142F" /><Stop offset="1" stopColor="#7C0618" /></SvgGradient>
      <SvgGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#FFF" stopOpacity={0.55} /><Stop offset="1" stopColor="#FFF" stopOpacity={0} /></SvgGradient>
    </Defs>
    <Path d={RIND} fill={`url(#r${id})`} /><Path d={SHINE} fill={`url(#s${id})`} /><Path d={HEART} fill="#FFF" />
  </Svg>);
}
const RIND = 'M34 5C38 9 41 12 43 15C45 11 47 7 50 2C53 7 55 11 57 15C59 12 62 9 66 5C66 13 64 19 61 23C77 27 88 41 88 58C88 79 71 96 50 96C29 96 12 79 12 58C12 41 23 27 39 23C36 19 34 13 34 5Z';
const SHINE = 'M22 52C23 39 33 31 46 30C36 36 29 44 28 58C27 64 21 62 22 52Z';
const HEART = 'M50 78C40 70.500 32 64 32 55.500C32 49.500 36.500 45.500 41.500 45.500C45 45.500 48.300 47.300 50 50.300C51.700 47.300 55 45.500 58.500 45.500C63.500 45.500 68 49.500 68 55.500C68 64 60 70.500 50 78Z';

// Alert.alert does nothing on web and cannot be styled, so confirmations use our own sheet.
type Ask = { title: string; body?: string; yes: string; no?: string; danger?: boolean };
let show: ((a: Ask | null, done?: (ok: boolean) => void) => void) | null = null;
export const ask = (a: Ask) => new Promise<boolean>((r) => (show ? show(a, r) : r(false)));
export const tell = (title: string, body?: string) => ask({ title, body, yes: 'باشه', no: '' });

export function DialogHost() {
  const [cur, setCur] = useState<{ a: Ask; done?: (ok: boolean) => void } | null>(null);
  useEffect(() => { show = (a, done) => setCur((prev) => { prev?.done?.(false); return a && { a, done }; }); return () => { show = null; }; }, []);
  const end = (ok: boolean) => { cur?.done?.(ok); setCur(null); };
  return (
    <Modal visible={!!cur} transparent animationType="fade" onRequestClose={() => end(false)}><Detached>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        {cur && <View role="alertdialog" style={{ width: '100%', maxWidth: 400 }}><Glass live radius={32} style={{ padding: 24, gap: 12 }}>
          <Txt kind="title">{cur.a.title}</Txt>{cur.a.body && <Txt color="dim">{cur.a.body}</Txt>}
          <Button title={cur.a.yes} tone={cur.a.danger ? 'danger' : 'primary'} onPress={() => end(true)} />
          {cur.a.no !== '' && <Button title={cur.a.no ?? 'نه، برگرد'} tone="plain" onPress={() => end(false)} />}
        </Glass></View>}
      </View>
    </Detached></Modal>
  );
}
