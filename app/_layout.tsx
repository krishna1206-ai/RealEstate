import { Roboto_400Regular, Roboto_500Medium, Roboto_700Bold, useFonts } from '@expo-google-fonts/roboto';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NoticeBell } from '../src/components/Chrome';
import { NoticeProvider } from '../src/notices';
import { StoreProvider } from '../src/store';
import { C, F } from '../src/theme';

// Route map, following the reference site's page paths:
//   /                         Home (tab)
//   /listings/residential     All residential listings (tab "Residential")
//   /listings/:category       apartments | independent-house | plots-for-sale | villas
//   /properties/:id           Property detail
//   /post-requirement         Requirement form with live matches (tab)
//   /favourites               Favourites, saved requirements, compare (tab)
//   /account                  Account and menu (tab)
//   /property-submit-front    Add Listing
//   /compare                  Compare up to 3 properties
//   /enquiry/:id              Contact the agent (modal)
//   /blog, /blog/:slug        Blog
//   /about-us, /contact-us    Company pages
//   /login, /register         Sign in and create account
//   /admin                    Admin panel: leads, listing review, users (staff accounts)
//   /my-listings              Listings you added: status, edit, delete
//   /profile                  Edit your details, change password
//   /privacy-policy, /terms   Legal pages
//   /notifications            Enquiries on your listings, listing approved, new leads (staff)
// Deep links: indiaresidential://properties/4, indiaresidential://listings/villas ...
export default function RootLayout() {
  const [loaded] = useFonts({ Roboto_400Regular, Roboto_500Medium, Roboto_700Bold });
  if (!loaded) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.red} /></View>;
  }
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <NoticeProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerTintColor: C.red,
            headerTitleStyle: { fontFamily: F.b, color: C.ink },
            contentStyle: { backgroundColor: C.bg },
            headerBackTitle: 'Back',
            headerRight: () => <NoticeBell style={{ marginRight: 16 }} />,
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="listings/[category]" options={{ title: 'Listings' }} />
          <Stack.Screen name="properties/[id]" options={{ title: 'Property' }} />
          <Stack.Screen name="enquiry/[id]" options={{ title: 'Contact the agent', presentation: 'modal' }} />
          <Stack.Screen name="property-submit-front" options={{ title: 'Add Listing' }} />
          <Stack.Screen name="compare" options={{ title: 'Compare listings' }} />
          <Stack.Screen name="blog/index" options={{ title: 'Blog' }} />
          <Stack.Screen name="blog/[slug]" options={{ title: 'Blog' }} />
          <Stack.Screen name="about-us" options={{ title: 'About us' }} />
          <Stack.Screen name="contact-us" options={{ title: 'Contact us' }} />
          <Stack.Screen name="login" options={{ title: 'Sign in', presentation: 'modal' }} />
          <Stack.Screen name="register" options={{ title: 'Create an account', presentation: 'modal' }} />
          <Stack.Screen name="admin" options={{ title: 'Admin' }} />
          <Stack.Screen name="my-listings" options={{ title: 'My listings' }} />
          <Stack.Screen name="agent-desk" options={{ title: 'Admin' }} />
          <Stack.Screen name="profile" options={{ title: 'My profile' }} />
          <Stack.Screen name="privacy-policy" options={{ title: 'Privacy policy' }} />
          <Stack.Screen name="terms" options={{ title: 'Terms of use' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications', headerRight: () => null }} />
          <Stack.Screen name="forgot-password" options={{ title: 'Forgot password', presentation: 'modal' }} />
        </Stack>
        </NoticeProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
