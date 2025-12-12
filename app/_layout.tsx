import AsyncStorage from "@react-native-async-storage/async-storage";
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from "react-native";
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();
  const segments = useSegments();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkLogin = async () => {
      const logged = await AsyncStorage.getItem("USER_LOGGED");
      const inTabs = segments[0] === "(tabs)";

      // 1️⃣ Non connecté
      if (!logged) {
        if (inTabs) {
          router.replace("/login");
        }
        // si la page est login ou autre hors tabs, on laisse passer
      }

      // 2️⃣ Connecté
      if (logged) {
        // si la page est login, rediriger vers home
        if (segments[0] === "login") {
          router.replace("/(tabs)/");
        }
        // sinon, laisser passer (même si hors tabs)
      }

      setChecking(false);
    };

    checkLogin();
  }, [segments]);

  if (checking) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        {/* L'onglet principal */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

        {/* login accessible seulement si pas connecté */}
        <Stack.Screen name="login" options={{ headerShown: false }} />

        {/* Toutes les autres routes (gestion, video, posts, etc.) */}
        <Stack.Screen name="gestion/tresorerie/index" options={{ headerShown: false }} />
        <Stack.Screen name="gestion/tresorerie/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="video/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="posts/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="books/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />

        {/* ton modal */}
        <Stack.Screen
          name="modal"
          options={{
            presentation: 'modal',
            headerShown: false,
          }}
        />
      </Stack>

      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
