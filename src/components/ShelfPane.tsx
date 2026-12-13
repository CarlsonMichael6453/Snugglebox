import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { CREATURES } from "@/data/creatures";
import { PAL_VARIANTS, variantById } from "@/data/variants";
import { glimmerKeyFor } from "@/game/collectibles";
import { glimmerVisible } from "@/game/logic";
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
  const looks = roomLooks();
  const look = looks[game.state.room] ?? looks.pastel;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={[styles.title, { fontFamily: type.display }]}>Playroom</Text>
      <Text style={[styles.copy, { fontFamily: type.body }]}>
        Pick 3 to {limit} favorites. They sit on the couch. Tap one and they hop, chirp, and toss a few hearts.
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
        <View style={[styles.sky, { backgroundColor: look.sky }]} />
        {look.decor}
        <RoomWindow look={look} />
        <View style={[styles.rug, { backgroundColor: look.rug, borderColor: look.line }]} />
        <View pointerEvents="none" style={[styles.couchShadow, { backgroundColor: look.line }]} />
        <View style={styles.couch}>
          <View style={[styles.backrest, { backgroundColor: look.couch, borderColor: look.line }]}>
            {look.frame === "snow" ? (
              <>
                <View style={[styles.plaid, { backgroundColor: "#C45B4A", top: 8 }]} />
                <View style={[styles.plaid, { backgroundColor: "#E7C07A", top: 22 }]} />
                <View style={[styles.plaid, { backgroundColor: "#C45B4A", top: 36 }]} />
              </>
            ) : null}
            {look.frame === "dream" ? (
              <>
                <View style={[styles.plaid, { backgroundColor: "#B7E0FF", top: 10 }]} />
                <View style={[styles.plaid, { backgroundColor: "#C8F5B0", top: 24 }]} />
                <View style={[styles.plaid, { backgroundColor: "#FFE08A", top: 38 }]} />
              </>
            ) : null}
            <View pointerEvents="none" style={styles.backShine} />
            <View style={[styles.pillow, { backgroundColor: look.pillow, left: 22 }]} />
            <View style={[styles.pillow, { backgroundColor: look.accent, right: 22 }]} />
          </View>
          <View style={styles.seatRow}>
            <View style={[styles.arm, { backgroundColor: look.couch, borderColor: look.line }]} />
            <View style={[styles.seat, { backgroundColor: look.cushion, borderColor: look.line }]}>
              <View pointerEvents="none" style={styles.cushionShine} />
              {game.state.shelf.length === 0 ? (
                <Text style={[styles.empty, { fontFamily: type.body, color: look.ink }]}>The couch is waiting for someone.</Text>
              ) : (
                <View style={styles.lineup}>
                  {game.state.shelf.map((id) => {
                    const progress = game.state.creatures[id];
                    const pose: Pose = progress?.poses.includes(1) ? 1 : 2;
                    const flavor = couchFlavor(id, game.state.focus[id], game.state.variants[id]);
                    const sparkKey = flavor ? glimmerKeyFor(id, flavor.id) : glimmerKeyFor(id);
                    return (
                      <ShelfPal
                        key={id}
                        creatureId={id}
                        pose={pose}
                        variantArt={flavor && !flavor.classic ? flavor.art : undefined}
                        glimmer={glimmerVisible(game.state, sparkKey)}
                        accessoryId={game.state.accessories[id]}
                        onPress={() => {
                          game.chirp();
                        }}
                      />
                    );
                  })}
                </View>
              )}
            </View>
            <View style={[styles.arm, { backgroundColor: look.couch, borderColor: look.line }]} />
          </View>
        </View>
      </View>

      <Text style={[styles.pickLabel, { fontFamily: type.strong }]}>
        On the couch {game.state.shelf.length}/{limit}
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
            const flavors = PAL_VARIANTS[creature.id] ?? [];
            const sitting = couchFlavor(creature.id, game.state.focus[creature.id], game.state.variants[creature.id]);
            return (
              <View
                key={creature.id}
                style={[styles.pick, on && { borderColor: tierStyle[creature.tier].fg }]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={on ? `Take ${creature.name} off the shelf` : `Put ${creature.name} on the shelf`}
                  onPress={() => {
                    if (!on && full) {
                      setNote("The couch is full. Tap a pal here to make room.");
                      game.tap();
                      return;
                    }
                    setNote(null);
                    game.toggleShelf(creature.id);
                  }}
                  style={styles.pickTap}
                >
                <PalArt
                  creatureId={creature.id}
                  pose={pose}
                  variantArt={sitting && !sitting.classic ? sitting.art : undefined}
                  glimmer={glimmerVisible(game.state, sitting ? glimmerKeyFor(creature.id, sitting.id) : glimmerKeyFor(creature.id))}
                  dreamyFrame="glow"
                  accessoryId={game.state.accessories[creature.id]}
                  style={styles.pickArt}
                />
                <Text numberOfLines={1} style={[styles.pickName, { fontFamily: type.body }]}>
                  {creature.name}
                </Text>
                <Text style={[styles.pickState, { fontFamily: type.strong }]}>{on ? "Sitting" : "Add"}</Text>
                </Pressable>
                {flavors.length > 0 ? (
                  <View style={styles.flavorRow}>
                    {flavors.map((flavor) => {
                      const have = (game.state.variants[creature.id]?.[flavor.id] ?? 0) > 0;
                      const selected = sitting?.id === flavor.id;
                      return (
                        <Pressable
                          key={flavor.id}
                          accessibilityRole="button"
                          disabled={!have}
                          onPress={() => game.focusFlavor(creature.id, flavor.id)}
                          style={[styles.flavorChip, selected && styles.flavorChipOn, !have && styles.flavorOff]}
                        >
                          <Text style={[styles.flavorText, { fontFamily: type.strong }]}>{have ? flavor.name : "·"}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
        </View>
      )}
    </ScrollView>
  );
}

function couchFlavor(creatureId: string, focus: string | undefined, counts: Record<string, number> | undefined) {
  const flavors = PAL_VARIANTS[creatureId];
  if (!flavors) return undefined;
  if (focus && (counts?.[focus] ?? 0) > 0) return variantById(creatureId, focus);
  return flavors.find((flavor) => (counts?.[flavor.id] ?? 0) > 0);
}

function ShelfPal({
  creatureId,
  pose,
  variantArt,
  glimmer,
  accessoryId,
  onPress,
}: {
  creatureId: string;
  pose: Pose;
  variantArt?: string;
  glimmer?: boolean;
  accessoryId?: string;
  onPress: () => void;
}) {
  const [burst, setBurst] = useState(0);
  const y = useRef(new Animated.Value(0)).current;
  const squish = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (burst === 0) return;
    y.setValue(0);
    squish.setValue(1);
    Animated.sequence([
      Animated.parallel([
        Animated.timing(y, { toValue: -22, duration: 150, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(squish, { toValue: 1.08, duration: 150, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
      Animated.parallel([
        Animated.spring(y, { toValue: 0, friction: 4, tension: 160, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.sequence([
          Animated.timing(squish, { toValue: 0.88, duration: 70, useNativeDriver: USE_NATIVE_DRIVER }),
          Animated.spring(squish, { toValue: 1, friction: 4, useNativeDriver: USE_NATIVE_DRIVER }),
        ]),
      ]),
    ]).start();
  }, [burst, squish, y]);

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
      <View style={styles.contact} />
      <Animated.View style={{ transform: [{ translateY: y }, { scaleY: squish }] }}>
        <PalArt creatureId={creatureId} pose={pose} variantArt={variantArt} glimmer={glimmer} dreamyFrame="glow" accessoryId={accessoryId} style={styles.palArt} />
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

type RoomLook = {
  wall: string;
  sky: string;
  window: string;
  pane: string;
  couch: string;
  cushion: string;
  pillow: string;
  accent: string;
  rug: string;
  line: string;
  ink: string;
  frame: "panes" | "moon" | "round" | "sunset" | "snow" | "dream";
  decor: ReactNode;
};

function RoomWindow({ look }: { look: RoomLook }) {
  if (look.frame === "moon") {
    return (
      <View style={[styles.windowRound, { backgroundColor: look.window, borderColor: look.line }]}>
        <View style={styles.moonDisc} />
        <View style={[styles.moonBite, { backgroundColor: look.window }]} />
      </View>
    );
  }
  if (look.frame === "round") {
    return (
      <View style={[styles.windowRound, { backgroundColor: look.window, borderColor: look.line }]}>
        <View style={[styles.leaf, { left: -8, top: 22, backgroundColor: "#4E9A52" }]} />
        <View style={[styles.leaf, { right: -8, top: 10, backgroundColor: "#7DDE8A" }]} />
        <View style={[styles.leaf, { right: 8, bottom: -6, backgroundColor: "#3E8F5A" }]} />
      </View>
    );
  }
  if (look.frame === "sunset") {
    return (
      <View style={[styles.windowWide, { backgroundColor: look.window, borderColor: look.line }]}>
        <View style={styles.sun} />
        <View style={styles.horizon} />
      </View>
    );
  }
  return (
    <View style={[styles.window, { backgroundColor: look.window, borderColor: look.line }]}>
      <View style={styles.paneRow}>
        <View style={[styles.pane, { backgroundColor: look.pane }]} />
        <View style={[styles.pane, { backgroundColor: look.pane }]} />
      </View>
      <View style={styles.paneRow}>
        <View style={[styles.pane, { backgroundColor: look.pane }]} />
        <View style={[styles.pane, { backgroundColor: look.pane }]} />
      </View>
      {look.frame === "snow" ? (
        <>
          <View style={[styles.flake, { top: 8, left: 10 }]} />
          <View style={[styles.flake, { top: 22, right: 12 }]} />
          <View style={[styles.flake, { bottom: 10, left: 28 }]} />
        </>
      ) : null}
    </View>
  );
}

const dot = { position: "absolute" as const, width: 12, height: 12, borderRadius: 6 };

function roomLooks(): Record<string, RoomLook> {
  return {
  pastel: {
    wall: "#FFF1F6", sky: "#D9F1FF", window: "#C9E7FF", pane: "rgba(255,255,255,0.7)",
    couch: "#F4A7C0", cushion: "#FFD0E0", pillow: "#FFF6C8", accent: "#C9E7FF",
    rug: "#F7C3D4", line: "#6B3A2A", ink: "#6B3A2A", frame: "panes",
    decor: (
      <>
        <View style={[dot, { top: 22, left: 18, width: 16, height: 28, borderRadius: 8, backgroundColor: "#7DDE8A" }]} />
        <View style={[dot, { top: 36, left: 22, backgroundColor: "#F28AA4" }]} />
      </>
    ),
  },
  bakery: {
    wall: "#FFF3E0", sky: "#FFE0B8", window: "#FFF6E4", pane: "rgba(255,255,255,0.75)",
    couch: "#F0B56A", cushion: "#FFE3B0", pillow: "#F28AA4", accent: "#FFFFFF",
    rug: "#E7C07A", line: "#6B3A2A", ink: "#6B3A2A", frame: "panes",
    decor: (
      <>
        <View style={[styles.cupcake, { top: 18, left: 16 }]} />
        <View style={[styles.cupcake, { top: 28, left: 40, backgroundColor: "#F2C14E" }]} />
        <View style={[styles.check, { top: 78, left: 0 }]} />
        <View style={[styles.check, { top: 78, left: 16, backgroundColor: "#FFF6E4" }]} />
        <View style={[styles.check, { top: 78, left: 32 }]} />
        <View style={[styles.check, { top: 94, left: 0, backgroundColor: "#FFF6E4" }]} />
        <View style={[styles.check, { top: 94, left: 16 }]} />
        <View style={[styles.check, { top: 94, left: 32, backgroundColor: "#FFF6E4" }]} />
      </>
    ),
  },
  starry: {
    wall: "#2C2A55", sky: "#1B1840", window: "#14122E", pane: "rgba(255,246,200,0.35)",
    couch: "#E7E4FF", cushion: "#F7F4FF", pillow: "#C9B6F6", accent: "#FFF6C8",
    rug: "#4A4578", line: "#1A1638", ink: "#FFF6EE", frame: "moon",
    decor: (
      <>
        <View style={[dot, { top: 18, left: 22, width: 6, height: 6, backgroundColor: "#FFFFFF" }]} />
        <View style={[dot, { top: 34, left: 58, width: 5, height: 5, backgroundColor: "#FFF6C8" }]} />
        <View style={[dot, { top: 22, right: 78, width: 4, height: 4, backgroundColor: "#FFFFFF" }]} />
        <View style={[dot, { top: 48, right: 36, width: 5, height: 5, backgroundColor: "#FFF6C8" }]} />
      </>
    ),
  },
  garden: {
    wall: "#E7F6E4", sky: "#C9F0FF", window: "#D7F6FF", pane: "rgba(255,255,255,0.7)",
    couch: "#F2C9A0", cushion: "#FFE6C8", pillow: "#F28AA4", accent: "#C9A6FF",
    rug: "#A8D98A", line: "#3E6B3A", ink: "#3E5A32", frame: "panes",
    decor: (
      <>
        <View style={[styles.bloom, { top: 22, left: 14, backgroundColor: "#F28AA4" }]} />
        <View style={[styles.bloom, { top: 40, left: 34, backgroundColor: "#F2C14E" }]} />
        <View style={[styles.bloom, { top: 18, right: 18, backgroundColor: "#C9A6FF" }]} />
        <View style={[styles.trellis, { top: 16, right: 48 }]} />
      </>
    ),
  },
  beach: {
    wall: "#FFE4C8", sky: "#FFB07A", window: "#FFD2A8", pane: "rgba(255,255,255,0.55)",
    couch: "#FFF6E8", cushion: "#FFE8C8", pillow: "#7EC8C0", accent: "#F28AA4",
    rug: "#F2C48A", line: "#8A5A32", ink: "#6B3A2A", frame: "sunset",
    decor: (
      <>
        <View style={[styles.palm, { top: 8, left: 4 }]} />
        <View style={[styles.palm, { top: 18, right: 2, transform: [{ scaleX: -1 }] }]} />
      </>
    ),
  },
  treehouse: {
    wall: "#E7F2D8", sky: "#B7E08A", window: "#D8F5B0", pane: "rgba(255,255,255,0.45)",
    couch: "#C4844A", cushion: "#E7B07A", pillow: "#F2C14E", accent: "#F28AA4",
    rug: "#8FBF6A", line: "#5A3A22", ink: "#4A3018", frame: "round",
    decor: (
      <>
        <View style={[dot, { top: 14, left: 18, width: 8, height: 8, backgroundColor: "#F2C14E" }]} />
        <View style={[dot, { top: 26, right: 22, width: 7, height: 7, backgroundColor: "#FFF6C8" }]} />
        <View style={[dot, { top: 40, left: 46, width: 6, height: 6, backgroundColor: "#F28AA4" }]} />
        <View style={[dot, { top: 18, right: 64, width: 5, height: 5, backgroundColor: "#FFFFFF" }]} />
      </>
    ),
  },
  cabin: {
    wall: "#F4E6D4", sky: "#D5E4F2", window: "#E7F1FA", pane: "rgba(255,255,255,0.85)",
    couch: "#F7F1E6", cushion: "#FFF9F2", pillow: "#C45B4A", accent: "#E7C07A",
    rug: "#C9A27A", line: "#6B3A2A", ink: "#6B3A2A", frame: "snow",
    decor: (
      <>
        <View style={styles.hearth}>
          <View style={styles.flame} />
        </View>
        <View style={[styles.flake, { top: 12, right: 16 }]} />
        <View style={[styles.flake, { top: 28, right: 40 }]} />
        <View style={[styles.flake, { top: 16, left: 64 }]} />
      </>
    ),
  },
  rainbow: {
    wall: "#FDE8F6", sky: "#E7D4FF", window: "#F7E7FF", pane: "rgba(255,255,255,0.7)",
    couch: "#F7B6E2", cushion: "#FFF0C8", pillow: "#B7E0FF", accent: "#C8F5B0",
    rug: "#F7C6E8", line: "#6B3A2A", ink: "#6B3A2A", frame: "dream",
    decor: (
      <>
        <View style={[styles.floatHeart, { top: 16, left: 18, backgroundColor: "#F28AA4" }]} />
        <View style={[styles.floatHeart, { top: 32, right: 22, backgroundColor: "#F2C14E" }]} />
        <View style={[styles.floatHeart, { top: 14, right: 70, backgroundColor: "#9FD8FF" }]} />
      </>
    ),
  },
  };
}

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
  title: { color: "#6B3A2A", fontSize: 32, textAlign: "center" },
  copy: { color: "#6B3A2A", fontSize: 14, textAlign: "center", marginTop: 4, lineHeight: 20 },
  room: {
    marginTop: 14,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: chocolate,
    backgroundColor: "#FFF1F6",
    minHeight: 320,
    overflow: "hidden",
    ...sticker,
  },
  sky: { position: "absolute", top: 0, left: 0, right: 0, height: 92 },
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
  windowRound: {
    alignSelf: "center",
    marginTop: 14,
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 3,
    overflow: "hidden",
  },
  windowWide: {
    alignSelf: "center",
    marginTop: 18,
    width: 120,
    height: 64,
    borderRadius: 18,
    borderWidth: 3,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  sun: {
    position: "absolute",
    bottom: -16,
    alignSelf: "center",
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFE08A",
    borderWidth: 3,
    borderColor: "#E08A3A",
  },
  horizon: { height: 14, backgroundColor: "rgba(255,255,255,0.35)" },
  moonDisc: {
    position: "absolute",
    top: 16,
    left: 18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFF6C8",
  },
  moonBite: {
    position: "absolute",
    top: 10,
    left: 30,
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  leaf: { position: "absolute", width: 22, height: 14, borderRadius: 8 },
  flake: {
    position: "absolute",
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#FFFFFF",
  },
  plaid: { position: "absolute", left: 8, right: 8, height: 6, borderRadius: 3, opacity: 0.85 },
  hearth: {
    position: "absolute",
    top: 22,
    left: 12,
    width: 40,
    height: 52,
    borderRadius: 8,
    backgroundColor: "#6B3A2A",
    borderWidth: 3,
    borderColor: "#4A2818",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: 6,
  },
  flame: { width: 18, height: 22, borderRadius: 10, backgroundColor: "#F08A3C" },
  palm: {
    position: "absolute",
    width: 36,
    height: 48,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 8,
    backgroundColor: "#2F8F55",
  },
  cupcake: {
    position: "absolute",
    width: 16,
    height: 18,
    borderRadius: 8,
    backgroundColor: "#F28AA4",
    borderWidth: 2,
    borderColor: "#6B3A2A",
  },
  check: { position: "absolute", width: 16, height: 16, backgroundColor: "#C45B4A" },
  bloom: {
    position: "absolute",
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#3E6B3A",
  },
  trellis: {
    position: "absolute",
    width: 18,
    height: 48,
    borderWidth: 3,
    borderColor: "#6B4A32",
    borderRadius: 4,
  },
  floatHeart: { position: "absolute", width: 14, height: 14, borderRadius: 7 },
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
  couchShadow: {
    position: "absolute",
    bottom: 10,
    alignSelf: "center",
    width: "84%",
    height: 28,
    borderRadius: 20,
    opacity: 0.16,
  },
  couch: {
    marginTop: 78,
    paddingHorizontal: 10,
    paddingBottom: 18,
    shadowColor: "#6B3A2A",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 6,
  },
  backShine: {
    position: "absolute",
    top: 6,
    left: 16,
    right: 16,
    height: 12,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.38)",
  },
  cushionShine: {
    position: "absolute",
    top: 0,
    left: 8,
    right: 8,
    height: 14,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: "rgba(255,255,255,0.42)",
  },
  backrest: {
    height: 54,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 3,
    marginHorizontal: 18,
  },
  pillow: {
    position: "absolute",
    bottom: 6,
    width: 28,
    height: 22,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#6B3A2A",
  },
  seatRow: { flexDirection: "row", alignItems: "flex-end", marginTop: -8 },
  arm: {
    width: 22,
    height: 48,
    borderRadius: 12,
    borderWidth: 3,
  },
  seat: {
    flex: 1,
    minHeight: 78,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    borderWidth: 3,
    borderTopWidth: 0,
    justifyContent: "flex-end",
    paddingBottom: 4,
  },
  lineup: {
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "flex-end",
  },
  empty: { color: "#8D6B55", textAlign: "center", marginTop: 18, fontSize: 14, paddingHorizontal: 16 },
  legs: { flexDirection: "row", width: "70%", justifyContent: "space-between", marginTop: -2 },
  leg: { width: 12, height: 28, borderRadius: 4, backgroundColor: "#E2A322", borderWidth: 2, borderColor: chocolate },
  palHit: { width: 58, alignItems: "center", justifyContent: "flex-end" },
  palArt: { width: 56, height: 64 },
  contact: {
    position: "absolute",
    bottom: 2,
    width: 36,
    height: 10,
    borderRadius: 8,
    backgroundColor: "rgba(80, 40, 30, 0.22)",
  },
  hearts: { position: "absolute", top: 0, flexDirection: "row", gap: 2 },
  pickLabel: { color: chocolate, marginTop: 16, fontSize: 14 },
  note: { color: "#C45B74", marginTop: 4, fontSize: 13 },
  lane: { width: "100%", overflow: "hidden" },
  picker: { gap: 10, paddingVertical: 10, paddingRight: 8 },
  pick: {
    width: 108,
    backgroundColor: "#FFFCF8",
    borderRadius: 18,
    borderWidth: 3,
    borderColor: chocolate,
    padding: 6,
    alignItems: "center",
  },
  pickTap: { alignItems: "center", width: "100%" },
  flavorRow: { flexDirection: "row", flexWrap: "wrap", gap: 3, justifyContent: "center", marginTop: 4 },
  flavorChip: { borderRadius: 8, borderWidth: 1, borderColor: chocolate, paddingHorizontal: 4, paddingVertical: 1, backgroundColor: "#FFF6EE" },
  flavorChipOn: { backgroundColor: "#F8D0D8" },
  flavorOff: { opacity: 0.35 },
  flavorText: { color: chocolate, fontSize: 8 },
  pickArt: { width: 72, height: 72 },
  pickName: { color: chocolate, fontSize: 11, marginTop: 2 },
  pickState: { color: "#C45B74", fontSize: 11 },
});
