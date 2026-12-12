import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { TIERS, TIER_LABEL } from "@/config";
import { CREATURES, MOCHI_COLORS, MOCHI_ID } from "@/data/creatures";
import { PAL_VARIANTS } from "@/data/variants";
import { VARIANT_CRAFT_COST } from "@/game/shop";
import { SHOP_ACCESSORIES } from "@/game/accessories";
import { bonusBoxesLeft } from "@/game/logic";
import { BONUS_BOX_CAP, CRAFT_COST, ROOM_THEMES, STARDUST_PACKS } from "@/game/shop";
import { PalArt } from "@/components/PalArt";
import { useGame, useType } from "@/state/GameContext";
import { chocolate, colors, sticker, tierStyle } from "@/theme";

function MissingFlavors() {
  const game = useGame();
  const type = useType();
  const rows: { key: string; creatureId: string; variantId: string; title: string; cost: number }[] = [];
  for (const creature of CREATURES) {
    if ((game.state.creatures[creature.id]?.poses.length ?? 0) === 0) continue;
    if (creature.id === MOCHI_ID) {
      for (const color of MOCHI_COLORS) {
        if ((game.state.mochiColors[color.id] ?? 0) > 0) continue;
        rows.push({
          key: `${creature.id}:${color.id}`,
          creatureId: creature.id,
          variantId: color.id,
          title: `${creature.name} · ${color.name}`,
          cost: VARIANT_CRAFT_COST.common,
        });
      }
      continue;
    }
    for (const flavor of PAL_VARIANTS[creature.id] ?? []) {
      if ((game.state.variants[creature.id]?.[flavor.id] ?? 0) > 0) continue;
      rows.push({
        key: `${creature.id}:${flavor.id}`,
        creatureId: creature.id,
        variantId: flavor.id,
        title: `${creature.name} · ${flavor.name}`,
        cost: VARIANT_CRAFT_COST[creature.tier],
      });
    }
  }
  if (rows.length === 0) {
    return <Text style={[styles.copy, { fontFamily: type.body }]}>Meet a pal with flavors, then the missing ones show up here.</Text>;
  }
  return (
    <>
      {rows.map((row) => {
        const affordable = game.state.stardust >= row.cost;
        return (
          <View key={row.key} style={styles.row}>
            <View style={styles.rowText}>
              <Text style={[styles.rowName, { fontFamily: type.strong }]}>{row.title}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={!affordable}
              onPress={() => game.craftFlavor(row.creatureId, row.variantId)}
              style={[styles.buy, !affordable && styles.buyOff]}
            >
              <Text style={[styles.buyText, { fontFamily: type.strong }]}>{`✦${row.cost}`}</Text>
            </Pressable>
          </View>
        );
      })}
    </>
  );
}

export function ShopPane() {
  const game = useGame();
  const type = useType();
  const [tier, setTier] = useState<(typeof TIERS)[number] | "all">("all");
  const [count, setCount] = useState<number | null>(null);
  const left = bonusBoxesLeft(game.state, game.now);
  const pals = CREATURES.filter((creature) => tier === "all" || creature.tier === tier);

  const openBonus = game.openBonusBox;
  useEffect(() => {
    if (count == null) return;
    if (count <= 0) {
      setCount(null);
      openBonus();
      return;
    }
    const timer = setTimeout(() => setCount((value) => (value == null ? value : value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [count, openBonus]);

  const startBonus = () => {
    if (left <= 0 || count != null) return;
    if (game.state.cozyPass) {
      game.openBonusBox();
      return;
    }
    setCount(2);
  };

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={[styles.title, { fontFamily: type.display }]}>Cozy Shop</Text>
      <Text style={[styles.copy, { fontFamily: type.body }]}>
        Spend stardust on a missing pal, a room, or a little wearable. Nothing here charges real money on the web.
      </Text>

      <Text style={[styles.section, { fontFamily: type.display }]}>Wish Craft</Text>
      <Text style={[styles.copy, { fontFamily: type.body }]}>
        Craft any FuzPal you have not met yet. You get Look 1. Mochi Bun comes as Classic Mochi.
      </Text>
      <View style={styles.filters}>
        {(["all", ...TIERS] as const).map((item) => {
          const on = tier === item;
          const label = item === "all" ? "All" : TIER_LABEL[item];
          return (
            <Pressable key={item} accessibilityRole="button" onPress={() => setTier(item)} style={[styles.chip, on && styles.chipOn]}>
              <Text style={[styles.chipText, { fontFamily: type.strong }, on && styles.chipTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {pals.map((creature) => {
        const owned = (game.state.creatures[creature.id]?.poses.length ?? 0) > 0;
        const cost = CRAFT_COST[creature.tier];
        const affordable = game.state.stardust >= cost;
        return (
          <View key={creature.id} style={styles.row}>
            <PalArt creatureId={creature.id} pose={1} locked={!owned} style={styles.thumb} />
            <View style={styles.rowText}>
              <Text style={[styles.rowName, { fontFamily: type.strong }]}>{creature.name}</Text>
              <Text style={[styles.rowMeta, { fontFamily: type.body, color: tierStyle[creature.tier].fg }]}>
                {TIER_LABEL[creature.tier]}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={owned || !affordable}
              onPress={() => game.craft(creature.id)}
              style={[styles.buy, (owned || !affordable) && styles.buyOff]}
            >
              <Text style={[styles.buyText, { fontFamily: type.strong }]}>{owned ? "Owned" : `✦${cost}`}</Text>
            </Pressable>
          </View>
        );
      })}

      <Text style={[styles.section, { fontFamily: type.display }]}>Missing flavors</Text>
      <Text style={[styles.copy, { fontFamily: type.body }]}>
        Once you have met a pal, craft a color or flavor you still need. Common flavors are ✦{VARIANT_CRAFT_COST.common}, rare flavors are ✦{VARIANT_CRAFT_COST.rare}.
      </Text>
      <MissingFlavors />

      <Text style={[styles.section, { fontFamily: type.display }]}>Room themes & accessories</Text>
      <Text style={[styles.tag, { fontFamily: type.body }]}>Also lovely as $0.99–$1.99 cosmetic packs on mobile.</Text>
      {ROOM_THEMES.map((room) => {
        const owned = room.cost === 0 || game.state.rooms.includes(room.id);
        const wearing = game.state.room === room.id;
        return (
          <View key={room.id} style={styles.row}>
            <View style={[styles.swatch, { backgroundColor: swatch(room.id) }]} />
            <View style={styles.rowText}>
              <Text style={[styles.rowName, { fontFamily: type.strong }]}>{room.name}</Text>
              <Text style={[styles.rowMeta, { fontFamily: type.body }]}>{room.detail}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={wearing || (!owned && game.state.stardust < room.cost)}
              onPress={() => (owned ? game.selectRoom(room.id) : game.buyRoom(room.id))}
              style={[styles.buy, wearing && styles.buyOn]}
            >
              <Text style={[styles.buyText, { fontFamily: type.strong }]}>
                {wearing ? "Using" : owned ? "Use" : `✦${room.cost}`}
              </Text>
            </Pressable>
          </View>
        );
      })}
      {SHOP_ACCESSORIES.map((item) => {
        const owned = game.state.cosmetics.includes(item.id);
        return (
          <View key={item.id} style={styles.row}>
            <View style={styles.swatch}>
              <PalArt creatureId="mochi-bun" accessoryId={owned ? item.id : undefined} style={styles.thumb} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowName, { fontFamily: type.strong }]}>{item.name}</Text>
              <Text style={[styles.rowMeta, { fontFamily: type.body }]}>Wear it on any pal you have met.</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={owned || game.state.stardust < item.cost}
              onPress={() => game.buyCosmetic(item.id)}
              style={[styles.buy, owned && styles.buyOn]}
            >
              <Text style={[styles.buyText, { fontFamily: type.strong }]}>{owned ? "Owned" : `✦${item.cost}`}</Text>
            </Pressable>
          </View>
        );
      })}

      <Text style={[styles.section, { fontFamily: type.display }]}>Bonus perks & fair packs</Text>
      <Text style={[styles.copy, { fontFamily: type.body }]}>Web prototype preview. Nothing here takes a real payment.</Text>
      <View style={styles.card}>
        <Text style={[styles.rowName, { fontFamily: type.strong }]}>Opt-in Bonus Box</Text>
        <Text style={[styles.rowMeta, { fontFamily: type.body }]}>
          Free, and only if you ask. {left} of {BONUS_BOX_CAP} left today.
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={left <= 0 || count != null}
          onPress={startBonus}
          style={[styles.wide, (left <= 0 || count != null) && styles.buyOff]}
        >
          <Text style={[styles.buyText, { fontFamily: type.display }]}>
            {count != null
              ? `Ad playing… ${count}`
              : left <= 0
                ? "Come back tomorrow"
                : game.state.cozyPass
                  ? "Free Classic Box"
                  : "Watch short ad → Free Classic Box"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <View style={styles.passRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowName, { fontFamily: type.strong }]}>Cozy Supporter Pass</Text>
            <Text style={[styles.rowMeta, { fontFamily: type.body }]}>$3.99 one-time · Demo toggle on web</Text>
          </View>
          <Switch
            accessibilityLabel="Cozy Pass preview"
            value={game.state.cozyPass}
            onValueChange={game.setCozyPass}
            trackColor={{ true: colors.coral, false: "#E4D3C2" }}
            thumbColor="#FFFCF8"
          />
        </View>
        <Text style={[styles.rowMeta, { fontFamily: type.body }]}>
          Free box wait drops from 4h to 2h, the shelf grows from 5 pals to 6, and Bonus Boxes skip the countdown.
        </Text>
      </View>

      <Text style={[styles.previewLabel, { fontFamily: type.strong }]}>Mobile IAP Preview (no real charge)</Text>
      {STARDUST_PACKS.map((pack) => (
        <View key={pack.dust} style={styles.pack}>
          <Text style={[styles.rowName, { fontFamily: type.strong }]}>✦{pack.dust}</Text>
          <Text style={[styles.rowMeta, { fontFamily: type.body }]}>{pack.price}</Text>
          <Text style={[styles.previewNote, { fontFamily: type.body }]}>Mobile IAP Preview (no real charge)</Text>
        </View>
      ))}
    </ScrollView>
  );
}

function swatch(id: string): string {
  if (id === "bakery") return "#F6C98A";
  if (id === "starry") return "#6D63C8";
  if (id === "garden") return "#8FCB8A";
  if (id === "beach") return "#F7A36A";
  if (id === "treehouse") return "#8FBF6A";
  if (id === "cabin") return "#E7EEF6";
  if (id === "rainbow") return "#F7B6E2";
  return "#F8C9D4";
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 36 },
  title: { color: chocolate, fontSize: 32, textAlign: "center" },
  section: { color: chocolate, fontSize: 24, marginTop: 18 },
  copy: { color: colors.ink, fontSize: 14, lineHeight: 20, marginTop: 4 },
  tag: { color: "#8A5A00", fontSize: 13, marginTop: 4 },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 10 },
  chip: { borderRadius: 999, borderWidth: 2, borderColor: chocolate, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: "#FFFCF8" },
  chipOn: { backgroundColor: chocolate },
  chipText: { color: chocolate, fontSize: 13 },
  chipTextOn: { color: "#FFFCF8" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFCF8",
    borderRadius: 16,
    borderWidth: 3,
    borderColor: chocolate,
    padding: 8,
    marginTop: 8,
    ...sticker,
  },
  thumb: { width: 52, height: 52 },
  swatch: { width: 52, height: 52, borderRadius: 14, borderWidth: 2, borderColor: chocolate },
  rowText: { flex: 1, minWidth: 0 },
  rowName: { color: chocolate, fontSize: 15 },
  rowMeta: { color: colors.inkSoft, fontSize: 12, marginTop: 2 },
  buy: {
    minWidth: 72,
    borderRadius: 12,
    backgroundColor: colors.coralDeep,
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  buyOn: { backgroundColor: "#3E8F5A" },
  buyOff: { backgroundColor: "#CDB8A8" },
  buyText: { color: "#FFFCF8", fontSize: 13, textAlign: "center" },
  card: {
    marginTop: 10,
    backgroundColor: "#FFFCF8",
    borderRadius: 18,
    borderWidth: 3,
    borderColor: chocolate,
    padding: 12,
    ...sticker,
  },
  wide: { marginTop: 10, borderRadius: 14, backgroundColor: "#3E8F5A", paddingVertical: 12, paddingHorizontal: 10, alignItems: "center" },
  passRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  previewLabel: { color: "#8A5A00", marginTop: 16, fontSize: 14 },
  pack: {
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "#E2A322",
    backgroundColor: "#FFF6D8",
    padding: 12,
  },
  previewNote: { color: "#8A5A00", fontSize: 12, marginTop: 4 },
});
