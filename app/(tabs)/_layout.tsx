import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { useWindowDimensions } from 'react-native';
import { TopBar } from '../../src/components/Chrome';
import { useStore } from '../../src/store';
import { C, F } from '../../src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const icon = (name: IconName) => ({ color, size }: { color: unknown; size: number }) => (
  <Ionicons name={name} color={typeof color === 'string' ? color : C.mute} size={size} />
);

export default function TabsLayout() {
  const { state } = useStore();
  const { width } = useWindowDimensions();
  const wide = width >= 900; // the top menu takes over on desktop-width screens
  return (
    <Tabs
      screenOptions={{
        header: () => <TopBar />,
        tabBarActiveTintColor: C.red,
        tabBarInactiveTintColor: C.mute,
        tabBarLabelStyle: { fontSize: 11, fontFamily: F.m },
        tabBarStyle: wide ? { display: 'none' } : undefined,
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="residential" options={{ title: 'Residential', tabBarIcon: icon('business-outline') }} />
      <Tabs.Screen name="post-requirement" options={{ title: 'Requirement', tabBarIcon: icon('options-outline') }} />
      <Tabs.Screen
        name="favourites"
        options={{
          title: 'Favourites',
          tabBarIcon: icon('heart-outline'),
          tabBarBadge: state.favs.length || undefined,
          tabBarBadgeStyle: { backgroundColor: C.red, color: C.white, fontSize: 11 },
        }}
      />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('person-outline') }} />
    </Tabs>
  );
}
