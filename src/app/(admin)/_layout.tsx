import { Tabs } from 'expo-router';
import { tabIcon, tabScreenOptions } from '../../components/TabIcon';

export default function AdminTabs() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Overview', tabBarIcon: tabIcon('stats-chart-outline') }} />
      <Tabs.Screen name="approvals" options={{ title: 'Approvals', tabBarIcon: tabIcon('checkmark-done-outline') }} />
      <Tabs.Screen name="users" options={{ title: 'Users', tabBarIcon: tabIcon('people-outline') }} />
      <Tabs.Screen name="finance" options={{ title: 'Finance', tabBarIcon: tabIcon('wallet-outline') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: tabIcon('settings-outline') }} />
    </Tabs>
  );
}
