import { Tabs } from 'expo-router';
import { tabIcon, tabScreenOptions } from '../../components/TabIcon';

export default function DoctorTabs() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Dashboard', tabBarIcon: tabIcon('grid-outline') }} />
      <Tabs.Screen name="courses" options={{ title: 'Courses', tabBarIcon: tabIcon('videocam-outline') }} />
      <Tabs.Screen name="schedule" options={{ title: 'Schedule', tabBarIcon: tabIcon('calendar-outline') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: tabIcon('person-circle-outline') }} />
    </Tabs>
  );
}
