import { Text, View } from 'react-native';
import { colors } from './theme';
import { P } from './ui';

export function Brand() {
  return (
    <View style={{ alignItems: 'center', marginTop: 32, marginBottom: 8, gap: 4 }}>
      <Text style={{ fontSize: 34, fontWeight: '900', color: colors.primary }}>
        Livya<Text style={{ color: colors.accent }}>Smart</Text>
      </Text>
      <P muted>Learn health from doctors you can trust</P>
    </View>
  );
}
