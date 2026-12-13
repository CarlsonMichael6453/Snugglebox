import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SPECIAL_VARIANT_NAME, TIER_LABEL, TIERS, type Tier } from "@/config";
import { CREATURES, MOCHI_COLORS, MOCHI_ID } from "@/data/creatures";
import { PAL_VARIANTS, variantById } from "@/data/variants";
import { flavorCount, glimmerKeyFor, palHasGlimmer } from "@/game/collectibles";
import { HIDDEN_PAL_NAME, albumStats, glimmerVisible, type GameState } from "@/game/logic";
import { GlimmerBadge } from "@/components/GlimmerAura";
import { PalArt } from "@/components/PalArt";
import { useGame, useType } from "@/state/GameContext";
import { chocolate, colors, sticker, tierStyle } from "@/theme";

type Filter = "all" | Tier | "mochi";

export function CollectionPane({ showHeader = true }: { showHeader?: boolean }) {
  const game = useGame();
  const type = useType();
  const [filter, setFilter] = useState<Filter>("all");
  const [width, setWidth] = useState(0);
  const stats = albumStats(game.state);
  const columns = width >= 520 ? 4 : 3;
  const gap = 10;
  const cell = width > 0 ? (width - gap * (columns - 1)) / columns : 100;

  const creatures =
    filter === "mochi" || filter === "all"
      ? filter === "all"
        ? CREATURES
        : []
      : CREATURES.filter((creature) => creature.tier === filter);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width - 32)}
    >
      <Text accessibilityRole="header" style={[styles.screenTitle, { fontFamily: type.display }]}>
        My Pals
      </Text>
      <View style={styles.summary}>
        <Text style={[styles.summaryTitle, { fontFamily: type.display }]}>
          {stats.discovered}/{stats.creatureTotal} friends
        </Text>
        <Text style={[styles.summaryPct, { fontFamily: type.strong }]}>
          {stats.album >= stats.albumTotal ? "Album complete ✦" : `${Math.floor(stats.percent * 100)}% album`}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${stats.percent * 100}%` }]} />
        </View>
        <Text style={[styles.summaryMeta, { fontFamily: type.body }]}>
          {stats.album}/{stats.albumTotal} collectibles · ✨ {SPECIAL_VARIANT_NAME}: {stats.glimmers}
        </Text>
        <Text style={[styles.summaryMeta, { fontFamily: type.body }]}>
          {stats.poses}/{stats.poseTotal} looks · {stats.colors}/{stats.colorTotal} mochi colors
        </Text>
        {stats.discovered === 0 ? (
          <Text style={[styles.summaryMeta, { fontFamily: type.body }]}>The box already knows their names.</Text>
        ) : null}
      </View>

      <View style={styles.filters}>
        {(["all", ...TIERS, "mochi"] as Filter[]).map((item) => {
          const active = filter === item;
          const label = item === "all" ? "All" : item === "mochi" ? "Mochi" : TIER_LABEL[item];
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (!active) game.tap();
                setFilter(item);
              }}
              style={[styles.chip, active && styles.chipOn]}
            >
              <Text style={[styles.chipText, { fontFamily: type.body }, active && styles.chipTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {filter === "mochi" ? (
        <View style={styles.grid}>
          {MOCHI_COLORS.map((color) => {
            const count = game.state.mochiColors[color.id] ?? 0;
            const found = count > 0;
            return (
              <Pressable
                key={color.id}
                accessibilityRole="button"
                accessibilityLabel={found ? `${color.name} Mochi` : `${color.name} Mochi, not baked yet`}
                style={[styles.cell, { width: cell }]}
                onPress={() => {
                  if (!found) {
                    game.setOverlay({ kind: "mystery", colorId: color.id });
                    return;
                  }
                  game.markSeen(undefined, color.id);
                  game.setOverlay({ kind: "color", colorId: color.id });
                }}
              >
                <LinearGradient colors={found ? ["#FFF8F4", "#F6E4FF"] : ["#EFE2D4", "#E4D0BE"]} style={[styles.artWell, !found && styles.artLocked]}>
                  <PalArt
                    colorId={color.id}
                    locked={!found}
                    glimmer={found && glimmerVisible(game.state, glimmerKeyFor(MOCHI_ID, undefined, color.id))}
                    style={styles.art}
                  />
                  {found && glimmerVisible(game.state, glimmerKeyFor(MOCHI_ID, undefined, color.id)) ? (
                    <View style={styles.glimmerCorner}>
                      <GlimmerBadge compact />
                    </View>
                  ) : null}
                  {color.rare && found ? <Text style={styles.rareMark}>✦</Text> : null}
                  {count > 1 ? <Text style={[styles.count, { fontFamily: type.strong }]}>×{count}</Text> : null}
                </LinearGradient>
                <Text numberOfLines={1} style={[styles.cellName, { fontFamily: type.body }]}>
                  {color.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.grid}>
          {creatures.map((creature) => {
            const progress = game.state.creatures[creature.id];
            const found = (progress?.poses.length ?? 0) > 0;
            const pose = progress?.poses.includes(1) ? 1 : progress?.poses[0] ?? 1;
            const flavor = shownFlavor(game.state, creature.id);
            const flavorArt = flavor && !flavor.classic ? flavor.art : undefined;
            const flavorKey = flavor ? glimmerKeyFor(creature.id, flavor.id) : glimmerKeyFor(creature.id);
            const sparkling = found && glimmerVisible(game.state, flavorKey);
            const progressBadge = flavorCount(game.state, creature.id);
            const fresh = game.state.fresh.some((key) => key.startsWith(`c:${creature.id}`) || key.startsWith(`p:${creature.id}`));
            const frame = tierStyle[creature.tier].fg;
            const art = (
              <>
                <PalArt
                  creatureId={creature.id}
                  pose={pose}
                  variantArt={flavorArt}
                  glimmer={sparkling}
                  locked={!found}
                  accessoryId={game.state.accessories[creature.id]}
                  style={sparkling ? styles.artFill : styles.art}
                />
                {sparkling ? (
                  <View style={styles.glimmerCorner}>
                    <GlimmerBadge compact />
                  </View>
                ) : null}
                {!found ? (
                  <View style={styles.mysteryBadge}>
                    <Text style={[styles.mysteryMark, { fontFamily: type.display }]}>?</Text>
                  </View>
                ) : null}
                {fresh ? <View style={styles.fresh} /> : null}
                {(progress?.pulls ?? 0) > 1 ? (
                  <Text style={[styles.count, { fontFamily: type.strong }]}>×{progress?.pulls}</Text>
                ) : null}
              </>
            );
            return (
              <Pressable
                key={creature.id}
                accessibilityRole="button"
                accessibilityLabel={found ? creature.name : "Mystery pal, not met yet"}
                style={[styles.cell, { width: cell }]}
                onPress={() => {
                  if (!found) {
                    game.setOverlay({ kind: "mystery", creatureId: creature.id });
                    return;
                  }
                  game.markSeen(creature.id);
                  game.setOverlay({ kind: "detail", creatureId: creature.id });
                }}
              >
                {found && creature.tier === "legendary" ? (
                  <LinearGradient colors={["#FFE27A", "#FFB6D9", "#B7F0FF", "#FFE27A"]} style={styles.holo}>
                    <View style={styles.holoInner}>{art}</View>
                  </LinearGradient>
                ) : (
                  <LinearGradient
                    colors={found ? ["#FFF8F4", "#F4E6FF"] : ["#EFE2D4", "#E4D0BE"]}
                    style={[styles.artWell, !found && styles.artLocked, { borderColor: found ? frame : "#C4B4A4" }]}
                  >
                    {art}
                  </LinearGradient>
                )}
                <Text numberOfLines={1} style={[styles.cellName, { fontFamily: type.body }]}>
                  {found ? creature.name : HIDDEN_PAL_NAME}
                </Text>
                <View style={styles.pips}>
                  {[1, 2].map((look) => (
                    <View key={look} style={[styles.pip, progress?.poses.includes(look as 1 | 2) ? styles.pipOn : null]} />
                  ))}
                  {creature.id === MOCHI_ID ? (
                    <Text style={[styles.colorCount, { fontFamily: type.body }]}>
                      {stats.colors}/{stats.colorTotal}
                    </Text>
                  ) : null}
                  {progressBadge.total > 0 ? (
                    <Text style={[styles.colorCount, { fontFamily: type.body }]}>
                      {progressBadge.owned}/{progressBadge.total}
                    </Text>
                  ) : null}
                  {found && palHasGlimmer(game.state, creature.id) && !sparkling ? (
                    <Text style={[styles.colorCount, { fontFamily: type.body }]}>✨</Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
      {showHeader ? <View style={{ height: 12 }} /> : null}
    </ScrollView>
  );
}

function shownFlavor(state: GameState, creatureId: string) {
  const flavors = PAL_VARIANTS[creatureId];
  if (!flavors) return undefined;
  const picked = state.focus[creatureId];
  if (picked && (state.variants[creatureId]?.[picked] ?? 0) > 0) return variantById(creatureId, picked);
  return flavors.find((flavor) => (state.variants[creatureId]?.[flavor.id] ?? 0) > 0);
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 28 },
  screenTitle: { color: chocolate, fontSize: 32, textAlign: "center", marginBottom: 8 },
  summary: {
    backgroundColor: colors.card,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: chocolate,
    padding: 14,
    ...sticker,
  },
  summaryTitle: { color: colors.ink, fontSize: 24 },
  summaryPct: { color: colors.coralDeep, marginTop: 2, fontSize: 14 },
  track: { height: 8, borderRadius: 8, backgroundColor: "#F3E6D4", marginTop: 10, overflow: "hidden" },
  fill: { height: 8, backgroundColor: "#E9899A" },
  summaryMeta: { color: colors.inkSoft, marginTop: 8, fontSize: 13 },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingVertical: 14 },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: chocolate,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { color: colors.ink, fontSize: 13 },
  chipTextOn: { color: "#FFFCF8" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cell: { alignItems: "center" },
  artWell: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#FFF6EE",
    borderRadius: 18,
    borderWidth: 3,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  holo: { width: "100%", aspectRatio: 1, borderRadius: 20, padding: 3 },
  holoInner: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: "#FFF6EE",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  artLocked: { backgroundColor: "#E7D3C4", borderStyle: "dashed" },
  mysteryBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFCF8",
    borderWidth: 2,
    borderColor: chocolate,
    alignItems: "center",
    justifyContent: "center",
  },
  mysteryMark: { color: chocolate, fontSize: 14, marginTop: -1 },
  art: { width: "86%", height: "86%" },
  artFill: { width: "100%", height: "100%" },
  cellName: { color: colors.ink, fontSize: 12, marginTop: 6 },
  pips: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 },
  pip: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#E4D3C2" },
  pipOn: { backgroundColor: colors.coralDeep },
  count: {
    position: "absolute",
    right: 6,
    bottom: 6,
    backgroundColor: "#FFF4D2",
    color: "#8A5A00",
    overflow: "hidden",
    borderRadius: 8,
    paddingHorizontal: 5,
    fontSize: 11,
  },
  fresh: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.coralDeep,
  },
  rareMark: { position: "absolute", top: 6, left: 8, color: "#E2A322", fontSize: 12 },
  colorCount: { color: colors.inkSoft, fontSize: 10, marginLeft: 4 },
  glimmerCorner: { position: "absolute", top: 4, right: 4 },
});
