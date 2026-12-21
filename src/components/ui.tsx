import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, space } from './theme';

// ------------------------------------------------------------------ dialogs (work on web too)
export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}

export function confirm(title: string, message: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: 'OK', onPress: () => resolve(true) },
    ]),
  );
}

export function errorText(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

// ------------------------------------------------------------------ data loading
/** Loads data each time the screen gains focus; `reload` re-runs it. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fnRef.current());
      setError(null);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  return { data, error, loading, reload, setData };
}

// ------------------------------------------------------------------ layout
export function Screen({
  children,
  onRefresh,
  refreshing = false,
  scroll = true,
  edges = [],
}: {
  children: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
}) {
  const inner = scroll ? (
    <ScrollView
      contentContainerStyle={s.screen}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} /> : undefined}
    >
      <View style={s.maxWidth}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[s.screen, { flex: 1 }]}>
      <View style={[s.maxWidth, { flex: 1 }]}>{children}</View>
    </View>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={edges}>
      {inner}
    </SafeAreaView>
  );
}

export function Row({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress)
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }, style]}>
        {children}
      </Pressable>
    );
  return <View style={[s.card, style]}>{children}</View>;
}

// ------------------------------------------------------------------ text
export function H1({ children }: { children: ReactNode }) {
  return <Text style={s.h1}>{children}</Text>;
}
export function H2({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[s.h2, style]}>{children}</Text>;
}
export function P({ children, muted, style, numberOfLines }: { children: ReactNode; muted?: boolean; style?: object; numberOfLines?: number }) {
  return (
    <Text numberOfLines={numberOfLines} style={[s.p, muted && { color: colors.muted }, style]}>
      {children}
    </Text>
  );
}
export function Small({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[s.small, style]}>{children}</Text>;
}

// ------------------------------------------------------------------ controls
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  small,
  style,
}: {
  title: string;
  onPress?: () => unknown;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [busy, setBusy] = useState(false);
  const isBusy = loading || busy;
  const bg = { primary: colors.primary, secondary: colors.primarySoft, ghost: '#fff', danger: '#fff' }[variant];
  const fg = { primary: '#fff', secondary: colors.primaryDark, ghost: colors.primary, danger: colors.danger }[variant];
  return (
    <Pressable
      disabled={disabled || isBusy}
      onPress={async () => {
        if (!onPress) return;
        setBusy(true);
        try {
          await onPress();
        } finally {
          setBusy(false);
        }
      }}
      style={({ pressed }) => [
        s.button,
        small && s.buttonSmall,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        variant === 'ghost' && { borderWidth: 1, borderColor: colors.border },
        variant === 'danger' && { borderWidth: 1, borderColor: colors.dangerLine },
        style,
      ]}
    >
      {isBusy ? <ActivityIndicator color={fg} /> : <Text style={[s.buttonText, small && { fontSize: 13 }, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, hint, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 4, marginBottom: space(3) }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.placeholder}
        {...props}
        style={[s.input, props.multiline && { minHeight: 90, textAlignVertical: 'top' }, props.style]}
      />
      {hint ? <Small>{hint}</Small> : null}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
      <Text style={{ color: active ? '#fff' : colors.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'good' | 'warn' | 'bad' | 'info' }) {
  const map = {
    neutral: [colors.neutralSoft, colors.neutralText],
    good: [colors.okSoft, colors.ok],
    warn: [colors.warnSoft, colors.warn],
    bad: [colors.dangerSoft, colors.danger],
    info: [colors.infoSoft, colors.info],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function statusTone(status: string): 'neutral' | 'good' | 'warn' | 'bad' | 'info' {
  if (['published', 'approved', 'paid', 'confirmed', 'registered', 'attended', 'completed'].includes(status)) return 'good';
  if (['pending_review', 'pending'].includes(status)) return 'warn';
  if (['rejected', 'failed', 'cancelled', 'no_show', 'refunded'].includes(status)) return 'bad';
  return 'neutral';
}

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <View style={s.empty}>
      <Text style={[s.h2, { textAlign: 'center' }]}>{title}</Text>
      {text ? <P muted style={{ textAlign: 'center' }}>{text}</P> : null}
      {action}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ padding: 40, alignItems: 'center' }}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft }}>
      <P style={{ color: colors.danger }}>{message}</P>
      {onRetry ? <Button title="Try again" variant="ghost" small onPress={onRetry} style={{ marginTop: 8, alignSelf: 'flex-start' }} /> : null}
    </Card>
  );
}

export function Thumb({ uri, title, height = 140 }: { uri: string | null; title: string; height?: number }) {
  if (uri) return <Image source={{ uri }} style={{ height, borderRadius: radius.md, backgroundColor: colors.primarySoft }} resizeMode="cover" />;
  return (
    <View style={{ height, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', padding: 12 }}>
      <Text style={{ color: colors.primaryDark, fontWeight: '800', fontSize: 18, textAlign: 'center' }} numberOfLines={2}>
        {title}
      </Text>
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: 140, gap: 2 }}>
      <Small>{label}</Small>
      <Text style={{ fontSize: 22, fontWeight: '800', color: colors.text }}>{value}</Text>
    </Card>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space(3) }} />;
}

const s = StyleSheet.create({
  screen: { padding: space(4), gap: space(3), paddingBottom: space(16) },
  maxWidth: { width: '100%', maxWidth: 1180, alignSelf: 'center', gap: space(3) },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space(4),
    borderWidth: 1,
    borderColor: colors.border,
    gap: space(2),
    boxShadow: '0 1px 2px rgba(31, 26, 26, 0.06), 0 4px 16px rgba(31, 26, 26, 0.05)',
  },
  h1: { fontSize: 26, fontWeight: '800', color: colors.text },
  h2: { fontSize: 18, fontWeight: '700', color: colors.text },
  p: { fontSize: 15, color: colors.text, lineHeight: 22 },
  small: { fontSize: 12.5, color: colors.muted },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  button: { borderRadius: radius.sm, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', minHeight: 46 },
  buttonSmall: { paddingVertical: 6, paddingHorizontal: 12, minHeight: 34 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#fff' },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' },
  empty: { alignItems: 'center', gap: 8, padding: space(8) },
});
