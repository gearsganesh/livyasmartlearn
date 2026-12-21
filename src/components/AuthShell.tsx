import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from './theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const PORTALS: { icon: IconName; title: string; text: string }[] = [
  { icon: 'school-outline', title: 'Clients', text: 'Watch courses, join classes and book 1:1 sessions.' },
  { icon: 'videocam-outline', title: 'Providers', text: 'Publish video courses and run classes.' },
  { icon: 'shield-checkmark-outline', title: 'Admins', text: 'Approve content, manage users and payments.' },
];

function Wordmark({ light, size = 30 }: { light?: boolean; size?: number }) {
  return (
    <Text style={{ fontSize: size, fontWeight: '900', color: light ? '#fff' : colors.primary }}>
      Livya<Text style={{ color: light ? '#F3C9C9' : colors.accent }}>Smart</Text>
    </Text>
  );
}

/** Two-column sign-in / sign-up layout on wide screens, a single column on phones. */
export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const form = (
    <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center', gap: 16 }}>
      {!wide ? (
        <View style={{ alignItems: 'center', gap: 4, marginTop: 24 }}>
          <Wordmark />
          <Text style={{ color: colors.muted, fontSize: 14 }}>Learn health from experts you can trust</Text>
        </View>
      ) : null}
      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 26, fontWeight: '800', color: colors.text }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 14.5, color: colors.muted, lineHeight: 21 }}>{subtitle}</Text> : null}
      </View>
      {children}
      {footer}
    </View>
  );

  if (!wide)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          {form}
        </ScrollView>
      </SafeAreaView>
    );

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: '#fff' }}>
      <View
        style={{
          flex: 1,
          padding: 56,
          justifyContent: 'space-between',
          backgroundColor: colors.primaryDark,
          experimental_backgroundImage: `linear-gradient(145deg, ${colors.primary} 0%, ${colors.primaryDark} 55%, #3D0A0B 100%)`,
        }}
      >
        <Wordmark light />
        <View style={{ gap: 18, maxWidth: 520 }}>
          <Text style={{ color: '#fff', fontSize: 40, fontWeight: '800', lineHeight: 48 }}>Learn health from experts you can trust.</Text>
          <Text style={{ color: '#F3DADA', fontSize: 16, lineHeight: 24 }}>
            Video courses, offline classes and 1:1 assessments from verified providers. One account; your portal opens to match your role.
          </Text>
          <View style={{ gap: 12, marginTop: 12 }}>
            {PORTALS.map((p) => (
              <View key={p.title} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={p.icon} size={20} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{p.title}</Text>
                  <Text style={{ color: '#F3DADA', fontSize: 13.5 }}>{p.text}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
        <Text style={{ color: '#E2B4B4', fontSize: 12.5 }}>© LIVYA Healthcare</Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 48 }} keyboardShouldPersistTaps="handled">
        {form}
      </ScrollView>
    </View>
  );
}
