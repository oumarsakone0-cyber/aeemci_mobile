import { HapticTab } from "@/components/haptic-tab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Tabs } from "expo-router";
import React from "react";
import { Animated, Platform } from "react-native";

export default function TabLayout() {

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: true,

        tabBarStyle: {
          height: 70,
          backgroundColor: "white",
          borderTopWidth: 0,
          paddingBottom: Platform.OS === "ios" ? 18 : 10,
          paddingTop: 10,
          borderRadius: 25,
          marginHorizontal: 15,
          marginBottom: 40,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.1,
          shadowRadius: 8,
          elevation: 5,
        },

        tabBarButton: HapticTab,
      }}
    >


      {/* HOME */}
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ focused }) => (
            <Animated.View
              style={{
                transform: [{ scale: focused ? 1.2 : 1 }],
                opacity: focused ? 1 : 0.7,
              }}
            >
              <IconSymbol
                size={28}
                name="house.fill"
                color={focused ? "green" : "black"}
              />
            </Animated.View>
          ),
        }}
      />


      {/* CHAT */}
      <Tabs.Screen
        name="chat"
        options={{
          title: "Chat",
          tabBarIcon: ({ focused }) => (
            <Animated.View
              style={{
                transform: [{ scale: focused ? 1.2 : 1 }],
                opacity: focused ? 1 : 0.7,
              }}
            >
              <IconSymbol
                size={28}
                name="message.fill"
                color={focused ? "green" : "black"}
              />
            </Animated.View>
          ),
        }}
      />

      <Tabs.Screen
        name="library"
        options={{
          title: "Bibliothèque",
          tabBarIcon: ({ focused }) => (
            <Animated.View
              style={{
                transform: [{ scale: focused ? 1.2 : 1 }],
                opacity: focused ? 1 : 0.7,
              }}
            >
              <IconSymbol
                size={28}
                name="book.fill"
                color={focused ? "green" : "black"}
              />
            </Animated.View>
          ),
        }}
      />

      <Tabs.Screen
        name="video"
        options={{
          title: "Vidéo",
          tabBarIcon: ({ focused }) => (
            <Animated.View
              style={{
                transform: [{ scale: focused ? 1.2 : 1 }],
                opacity: focused ? 1 : 0.7,
              }}
            >
              <IconSymbol
                size={28}
                name="play.circle.fill"
                color={focused ? "green" : "black"}
              />
            </Animated.View>
          ),
        }}
      />


    </Tabs>
  );
}
