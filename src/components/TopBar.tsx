import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GAME_NAME, GAME_TAGLINE } from "@/config";
import { CuteIcon } from "@/components/CuteIcon";
import { useGame, useType } from "@/state/GameContext";
import { chocolate, colors, sticker } from "@/theme";

export function TopBar() {
  const insets = useSafeAreaInsets();
  const type = useType();
  const { state, setOverlay } = useGame();

  return (
    <View style={[styles.bar, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.titleBlock}>
        <Text style={[styles.name, { fontFamily: type.display }]}>{GAME_NAME}</Text>
        <Text style={[styles.tag, { fontFamily: type.body }]}>{GAME_TAGLINE}</Text>
      </View>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Stardust and drop rates" onPress={() => setOverlay({ kind: "rates" })} style={styles.dust}>
          <CuteIcon name="star" size={18} color="#E2A322" />
          <Text style={[styles.dustText, { fontFamily: type.strong }]}>{state.stardust}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => setOverlay({ kind: "settings" })} style={styles.gear}>
          <CuteIcon name="gear" size={22} color={chocolate} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingHorizontal: 18,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  titleBlock: { flexShrink: 1 },
  name: { color: colors.ink, fontSize: 28, letterSpacing: 0.2 },
  tag: { color: colors.inkSoft, fontSize: 13, marginTop: -2 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  dust: {
    backgroundColor: "#FFF4D2",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 3,
    borderColor: chocolate,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    ...sticker,
  },
  dustText: { color: "#8A5A00", fontSize: 15 },
  gear: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: chocolate,
    alignItems: "center",
    justifyContent: "center",
  },
});
