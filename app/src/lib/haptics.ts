import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const run = (p: () => Promise<void>) => { if (Platform.OS !== 'web') p().catch(() => {}); };
export const tick = () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
export const celebrate = () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
