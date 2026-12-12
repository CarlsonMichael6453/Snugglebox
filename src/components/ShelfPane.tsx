import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { CREATURES } from "@/data/creatures";
import { shelfLimit } from "@/game/accessories";
import { ROOM_THEMES } from "@/game/shop";
import type { Pose } from "@/game/logic";
import { CuteIcon } from "@/components/CuteIcon";
import { PalArt } from "@/components/PalArt";
import { useGame, useType } from "@/state/GameContext";
import { chocolate, sticker, tierStyle } from "@/theme";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

export function ShelfPane() {
  const game = useGame();
  const type = useType();
  const [note, setNote] = useState<string | null>(null);
  const [lane, setLane] = useState(0);
  const owned = CREATURES.filter((creature) => (game.state.creatures[creature.id]?.poses.length ?? 0) > 0);
  const limit = shelfLimit(game.state.cozyPass);
  const full = game.state.shelf.length >= limit;
  const look = ROOM_LOOK[game.state.room] ?? ROOM_LOOK.pastel;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={[styles.title, { fontFamily: type.display }]}>Playroom</Text>
      <Text style={[styles.copy, { fontFamily: type.body }]}>
        Pick 3 to {limit} favorites. Tap a pal on the shelf and they hop, chirp, and toss a few hearts.
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.themeScroll} contentContainerStyle={styles.themes}>
        {ROOM_THEMES.map((theme) => {
          const owned = theme.cost === 0 || game.state.rooms.includes(theme.id);
          const on = game.state.room === theme.id;
          return (
            <Pressable
              key={theme.id}
              accessibilityRole="button"
              onPress={() => (owned ? game.selectRoom(theme.id) : router.push("/shop"))}
              style={[styles.themeChip, on && styles.themeChipOn]}
            >
              <Text style={[styles.themeText, { fontFamily: type.strong }]}>{owned ? theme.name : `${theme.name} · Shop`}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={[styles.room, { backgroundColor: look.wall }]}>
        {look.decor}
        <View style={styles.window}>
          <View style={styles.paneRow}>
            <View style={styles.pane} />
            <View style={styles.pane} />
          </View>
          <View style={styles.paneRow}>
            <View style={styles.pane} />
            <View style={styles.pane} />
          </View>
        </View>
        <View style={styles.rug} />
        <View style={styles.board}>
          <View style={[styles.boardTop, { backgroundColor: look.shelf }]} />
          {game.state.shelf.length === 0 ? (
            <Text style={[styles.empty, { fontFamily: type.body }]}>The shelf is waiting for someone.</Text>
          ) : (
            <View style={styles.lineup}>
              {game.state.shelf.map((id) => {
                const progress = game.state.creatures[id];
                const pose: Pose = progress?.poses.includes(1) ? 1 : 2;
                return (
                  <ShelfPal
                    key={id}
                    creatureId={id}
                    pose={pose}
                    accessoryId={game.state.accessories[id]}
                    onPress={() => {
                      game.chirp();
                    }}
                  />
                );
              })}
            </View>
          )}
          <View style={styles.legs}>
            <View style={styles.leg} />
            <View style={styles.leg} />
          </View>
        </View>
      </View>

      <Text style={[styles.pickLabel, { fontFamily: type.strong }]}>
        On the shelf {game.state.shelf.length}/{limit}
      </Text>
      {note ? <Text style={[styles.note, { fontFamily: type.body }]}>{note}</Text> : null}
      {owned.length === 0 ? (
        <Text style={[styles.empty, { fontFamily: type.body }]}>Meet a pal first, then they can hang out here.</Text>
      ) : (
        <View style={styles.lane} onLayout={(event) => setLane(event.nativeEvent.layout.width)}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={lane > 0 ? { width: lane } : undefined}
          contentContainerStyle={styles.picker}
        >
          {owned.map((creature) => {
            const on = game.state.shelf.includes(creature.id);
            const pose: Pose = game.state.creatures[creature.id]?.poses.includes(1) ? 1 : 2;
            return (
              <Pressable
                key={creature.id}
                accessibilityRole="button"
                accessibilityLabel={on ? `Take ${creature.name} off the shelf` : `Put ${creature.name} on the shelf`}
                onPress={() => {
                  if (!on && full) {
                    setNote("The shelf is full. Tap a pal here to make room.");
                    game.tap();
                    return;
                  }
                  setNote(null);
                  game.toggleShelf(creature.id);
                }}
                style={[styles.pick, on && { borderColor: tierStyle[creature.tier].fg }]}
              >
                <PalArt
                  creatureId={creature.id}
                  pose={pose}
                  accessoryId={game.state.accessories[creature.id]}
                  style={styles.pickArt}
                />
                <Text numberOfLines={1} style={[styles.pickName, { fontFamily: type.body }]}>
                  {creature.name}
                </Text>
                <Text style={[styles.pickState, { fontFamily: type.strong }]}>{on ? "Sitting" : "Add"}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        </View>
      )}
    </ScrollView>
  );
}

function ShelfPal({
  creatureId,
  pose,
  accessoryId,
  onPress,
}: {
  creatureId: string;
  pose: Pose;
  accessoryId?: string;
  onPress: () => void;
}) {
  const [burst, setBurst] = useState(0);
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (burst === 0) return;
    y.setValue(0);
    Animated.sequence([
      Animated.timing(y, { toValue: -26, duration: 160, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.spring(y, { toValue: 0, friction: 3, tension: 140, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  }, [burst, y]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Say hello"
      onPress={() => {
        setBurst((value) => value + 1);
        onPress();
      }}
      style={styles.palHit}
    >
      <Animated.View style={{ transform: [{ translateY: y }] }}>
        <PalArt creatureId={creatureId} pose={pose} accessoryId={accessoryId} style={styles.palArt} />
      </Animated.View>
      {burst > 0 ? <Hearts key={burst} /> : null}
    </Pressable>
  );
}

function Hearts() {
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(rise, { toValue: 1, duration: 700, useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [rise]);
  const translateY = rise.interpolate({ inputRange: [0, 1], outputRange: [0, -54] });
  const opacity = rise.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });
  return (
    <Animated.View pointerEvents="none" style={[styles.hearts, { opacity, transform: [{ translateY }] }]}>
      <CuteIcon name="heart" size={16} color="#F28AA4" />
      <CuteIcon name="star" size={14} color="#F2C14E" />
      <CuteIcon name="heart" size={12} color="#FFB6D9" />
    </Animated.View>
  );
}

const puff = { position: "absolute" as const, width: 54, height: 22, borderRadius: 12 };
const speck = { position: "absolute" as const, width: 10, height: 10, borderRadius: 5 };
const moon = { position: "absolute" as const, width: 22, height: 22, borderRadius: 11, backgroundColor: "#FFF6C8" };
const bloom = { position: "absolute" as const, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: "#6B3A2A" };

const ROOM_LOOK: Record<string, { wall: string; shelf: string; decor: ReactNode }> = {
  pastel: {
    wall: "#FFF1F6",
    shelf: "#F2C14E",
    decor: (
      <>
        <View style={[puff, { top: 18, left: 16, backgroundColor: "rgba(255,255,255,0.8)" }]} />
        <View style={[puff, { top: 28, right: 20, backgroundColor: "rgba(255,255,255,0.65)" }]} />
      </>
    ),
  },
  bakery: {
    wall: "#FFF3E0",
    shelf: "#E39A55",
    decor: (
      <>
        <View style={[speck, { top: 22, left: 24, backgroundColor: "#F28AA4" }]} />
        <View style={[speck, { top: 40, right: 36, backgroundColor: "#F2C14E" }]} />
        <View style={[speck, { top: 18, right: 80, backgroundColor: "#FFFFFF" }]} />
      </>
    ),
  },
  starry: {
    wall: "#2C2A55",
    shelf: "#F2C14E",
    decor: (
      <>
        <View style={[moon, { top: 16, right: 24 }]} />
        <View style={[speck, { top: 28, left: 30, backgroundColor: "#FFF6C8" }]} />
        <View style={[speck, { top: 48, left: 70, backgroundColor: "#FFFFFF" }]} />
        <View style={[speck, { top: 22, right: 90, backgroundColor: "#C9B6F6" }]} />
      </>
    ),
  },
  garden: {
    wall: "#E7F6E4",
    shelf: "#C47A45",
    decor: (
      <>
        <View style={[bloom, { top: 18, left: 18, backgroundColor: "#F28AA4" }]} />
        <View style={[bloom, { top: 34, right: 22, backgroundColor: "#F2C14E" }]} />
        <View style={[bloom, { top: 16, right: 70, backgroundColor: "#C9A6FF" }]} />
      </>
    ),
  },
};

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 28 },
  themeScroll: { flexGrow: 0, marginTop: 10, maxWidth: "100%" },
  themes: { gap: 8, paddingRight: 8 },
  themeChip: { borderRadius: 999, borderWidth: 2, borderColor: chocolate, backgroundColor: "#FFFCF8", paddingHorizontal: 10, paddingVertical: 6 },
  themeChipOn: { backgroundColor: "#F8D0D8" },
  themeText: { color: chocolate, fontSize: 12 },
  puff: { position: "absolute", width: 54, height: 22, borderRadius: 12 },
  dot: { position: "absolute", width: 10, height: 10, borderRadius: 5 },
  moon: { position: "absolute", width: 22, height: 22, borderRadius: 11, backgroundColor: "#FFF6C8" },
  bloom: { position: "absolute", width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: "#6B3A2A" },
  title: { color: "#6B3A2A", fontSize: 32, textAlign: "center" },
  copy: { color: "#6B3A2A", fontSize: 14, textAlign: "center", marginTop: 4, lineHeight: 20 },
  room: {
    marginTop: 14,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: chocolate,
    backgroundColor: "#FFF1F6",
    minHeight: 280,
    overflow: "hidden",
    ...sticker,
  },
  window: {
    alignSelf: "center",
    marginTop: 16,
    width: 92,
    height: 72,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: chocolate,
    backgroundColor: "#C9E7FF",
    padding: 4,
    gap: 4,
  },
  paneRow: { flex: 1, flexDirection: "row", gap: 4 },
  pane: { flex: 1, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.55)" },
  rug: {
    position: "absolute",
    bottom: 18,
    alignSelf: "center",
    width: "78%",
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F7C3D4",
    borderWidth: 3,
    borderColor: "#E9899A",
  },
  board: { marginTop: 28, alignItems: "center" },
  boardTop: {
    width: "86%",
    height: 16,
    borderRadius: 8,
    backgroundColor: "#F2C14E",
    borderWidth: 3,
    borderColor: chocolate,
  },
  lineup: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-end",
    gap: 4,
    minHeight: 110,
    marginTop: -6,
  },
  empty: { color: "#8D6B55", textAlign: "center", marginTop: 18, fontSize: 14, paddingHorizontal: 16 },
  legs: { flexDirection: "row", width: "70%", justifyContent: "space-between", marginTop: -2 },
  leg: { width: 12, height: 28, borderRadius: 4, backgroundColor: "#E2A322", borderWidth: 2, borderColor: chocolate },
  palHit: { width: 92, alignItems: "center" },
  palArt: { width: 88, height: 88 },
  hearts: { position: "absolute", top: 0, flexDirection: "row", gap: 2 },
  pickLabel: { color: chocolate, marginTop: 16, fontSize: 14 },
  note: { color: "#C45B74", marginTop: 4, fontSize: 13 },
  lane: { width: "100%", overflow: "hidden" },
  picker: { gap: 10, paddingVertical: 10, paddingRight: 8 },
  pick: {
    width: 92,
    backgroundColor: "#FFFCF8",
    borderRadius: 18,
    borderWidth: 3,
    borderColor: chocolate,
    padding: 6,
    alignItems: "center",
  },
  pickArt: { width: 72, height: 72 },
  pickName: { color: chocolate, fontSize: 11, marginTop: 2 },
  pickState: { color: "#C45B74", fontSize: 11 },
});
