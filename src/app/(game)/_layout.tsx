import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CuteIcon } from "@/components/CuteIcon";
import { PalsTitle } from "@/components/PalsTitle";
import { palsTitle } from "@/game/logic";
import { useGame, useType } from "@/state/GameContext";
import { chocolate, colors, useWide } from "@/theme";

export default function GameLayout() {
  const wide = useWide();
  const insets = useSafeAreaInsets();
  const type = useType();
  const { state, tap } = useGame();
  const pals = state.playerName ? palsTitle(state.playerName) : "Your Pals";

  return (
    <View style={styles.desk}>
      <View style={[styles.frame, wide && styles.frameWide]}>
        <Tabs
          screenListeners={{ tabPress: tap }}
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              backgroundColor: colors.card,
              borderTopColor: chocolate,
              borderTopWidth: 3,
              height: (wide ? 64 : 84) + insets.bottom,
              paddingBottom: insets.bottom,
              paddingTop: 4,
            },
            tabBarActiveTintColor: colors.coralDeep,
            tabBarInactiveTintColor: colors.inkSoft,
            tabBarLabelStyle: { fontFamily: type.body, fontSize: 12 },
            tabBarItemStyle: { flex: 1, minWidth: 0 },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: "Box",
              tabBarIcon: ({ color }) => <CuteIcon name="gift" size={26} color={typeof color === "string" ? color : chocolate} />,
            }}
          />
          <Tabs.Screen
            name="shop"
            options={{
              title: "Shop",
              tabBarIcon: ({ color }) => <CuteIcon name="bag" size={26} color={typeof color === "string" ? color : chocolate} />,
            }}
          />
          <Tabs.Screen
            name="shelf"
            options={{
              title: "Shelf",
              tabBarIcon: ({ color }) => <CuteIcon name="shelf" size={26} color={typeof color === "string" ? color : chocolate} />,
            }}
          />
          <Tabs.Screen
            name="collection"
            options={{
              title: pals,
              href: wide ? null : undefined,
              tabBarAccessibilityLabel: pals,
              tabBarLabel: () => (state.playerName ? <PalsTitle name={state.playerName} variant="tab" /> : pals),
              tabBarIcon: ({ color }) => <CuteIcon name="paw" size={26} color={typeof color === "string" ? color : chocolate} />,
            }}
          />
        </Tabs>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  desk: { flex: 1, alignItems: "center" },
  frame: { flex: 1, width: "100%", maxWidth: 520, overflow: "hidden" },
  frameWide: { maxWidth: 1100 },
});
