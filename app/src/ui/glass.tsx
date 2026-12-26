import { createContext, createRef, useContext, useEffect, useId, useRef, useState, type ComponentRef, type PropsWithChildren, type ReactNode, type RefObject } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useColors } from '@/lib/theme';

/**
 * Android can only blur a named view, and that view must not contain the glass itself.
 * So a Screen has two layers: content (the target) and overlay (headers, docks), which blurs the content.
 */
type Target = RefObject<ComponentRef<typeof View> | null>;
const TargetContext = createContext<Target | null>(null);
/** A modal is its own window on Android and cannot blur a view in another one, so glass inside it goes nearly opaque there. */
export const Detached = ({ children }: PropsWithChildren) => <TargetContext.Provider value={null}>{children}</TargetContext.Provider>;
export const tabTargets: Record<string, Target> = { discover: createRef(), likes: createRef(), chats: createRef(), me: createRef() };

export function Glass({ children, style, radius = 24, live, target, tone = 'plain' }: PropsWithChildren<{
  style?: StyleProp<ViewStyle>; radius?: number; tone?: 'plain' | 'red' | 'photo';
  /** Really blurs what is behind. Only for surfaces that float over moving content; still cards do not need the cost. */
  live?: boolean; target?: Target;
}>) {
  const c = useColors();
  const context = useContext(TargetContext);
  const behind = target ?? context;
  const blur = live && (Platform.OS !== 'android' || behind);
  const fill = tone === 'red' ? c.redSoft : blur ? 'rgba(18,9,12,0.45)' : live || tone === 'photo' ? 'rgba(18,10,13,0.82)' : c.glass;
  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden', borderWidth: 1, borderColor: tone === 'red' ? c.redLine : c.line }, style]}>
      {blur && <BlurView tint="dark" intensity={60} blurMethod="dimezisBlurViewSdk31Plus" blurTarget={behind ?? undefined} style={StyleSheet.absoluteFill} />}
      <LinearGradient pointerEvents="none" colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.015)']} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 1 }} style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
      {children}
    </View>
  );
}

/** Black with red light coming from two corners: something for the glass to bend. */
export const Ambient = ({ strong }: { strong?: boolean }) => {
  const c = useColors();
  // Ids are page-wide on the web, and a hidden tab with the same id would switch the light off.
  const id = useId().replace(/\W/g, '');
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 200" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={`a${id}`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#E3122F" stopOpacity={strong ? 0.75 : 0.42} /><Stop offset="0.55" stopColor="#8E0A1E" stopOpacity={strong ? 0.3 : 0.14} /><Stop offset="1" stopColor="#8E0A1E" stopOpacity={0} /></RadialGradient>
          <RadialGradient id={`b${id}`} cx="50%" cy="50%" r="50%"><Stop offset="0" stopColor="#B30D27" stopOpacity={0.3} /><Stop offset="1" stopColor="#B30D27" stopOpacity={0} /></RadialGradient>
        </Defs>
        <Rect width={100} height={200} fill={c.bg} />
        <Ellipse cx={strong ? 50 : 92} cy={strong ? 52 : 4} rx={strong ? 85 : 80} ry={strong ? 70 : 62} fill={`url(#a${id})`} /><Ellipse cx={0} cy={165} rx={70} ry={58} fill={`url(#b${id})`} />
      </Svg>
    </View>
  );
};

export function Screen({ children, overlay, tab, strong }: { children: ReactNode; overlay?: ReactNode; tab?: keyof typeof tabTargets; strong?: boolean }) {
  const own = useRef<ComponentRef<typeof View>>(null);
  const target = tab ? tabTargets[tab]! : own;
  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView ref={target} style={{ flex: 1 }}><Ambient strong={strong} />{children}</BlurTargetView>
      <TargetContext.Provider value={target}>{overlay}</TargetContext.Provider>
    </View>
  );
}

const native = Platform.OS !== 'web';

/** A pressable that gives a little under the finger. */
export function Press({ children, style, disabled, outer, ...p }: Omit<PressableProps, 'style' | 'children'> & { children?: ReactNode; style?: StyleProp<ViewStyle>; outer?: StyleProp<ViewStyle> }) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: native, speed: 40, bounciness: 6 }).start();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} {...p} onPressIn={() => to(0.95)} onPressOut={() => to(1)} style={outer}>
      <Animated.View style={[{ transform: [{ scale }] }, style]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Entrance for a new person or panel. Give it a key to replay. Still when the phone asks for less motion. */
export function Appear({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduce) => {
      if (!alive) return;
      if (reduce) t.setValue(1); else Animated.spring(t, { toValue: 1, useNativeDriver: native, speed: 14, bounciness: 4 }).start();
    });
    return () => { alive = false; };
  }, [t]);
  return <Animated.View style={[{ opacity: t.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }, style]}>{children}</Animated.View>;
}
