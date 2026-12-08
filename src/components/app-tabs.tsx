import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { palette } from '@/constants/palette';

export default function AppTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.red,
        tabBarInactiveTintColor: palette.secondary,
        tabBarStyle: {
          backgroundColor: palette.background,
          borderTopColor: palette.separator,
          height: 84,
          paddingTop: 8,
          paddingBottom: 24,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      }}>
      <Tabs.Screen name="index" options={{
        title: 'Listen',
        tabBarIcon: ({ color, size }) => <Ionicons name="play-circle" color={typeof color === "string" ? color : palette.secondary} size={size} />,
      }} />
      <Tabs.Screen name="explore" options={{
        title: 'Add Music',
        tabBarIcon: ({ color, size }) => <Ionicons name="add-circle" color={typeof color === "string" ? color : palette.secondary} size={size} />,
      }} />
      <Tabs.Screen name="queue" options={{
        title: 'Activity',
        tabBarIcon: ({ color, size }) => <Ionicons name="time" color={typeof color === "string" ? color : palette.secondary} size={size} />,
      }} />
      <Tabs.Screen name="settings" options={{
        title: 'Settings',
        tabBarIcon: ({ color, size }) => <Ionicons name="settings" color={typeof color === "string" ? color : palette.secondary} size={size} />,
      }} />
    </Tabs>
  );
}
