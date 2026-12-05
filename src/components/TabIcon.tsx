import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { colors } from './theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function tabIcon(name: IconName) {
  return ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={color as string} size={size} />;
}

export const tabScreenOptions = {
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.muted,
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '800' as const },
  sceneStyle: { backgroundColor: colors.bg },
};
