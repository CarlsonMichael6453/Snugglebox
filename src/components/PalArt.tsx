import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { CreatureArt } from "@/components/CreatureArt";
import { GlimmerAura } from "@/components/GlimmerAura";
import type { Pose } from "@/game/logic";

/** A pal portrait with an optional wearable drawn on top. */
export function PalArt({
  creatureId,
  pose = 1,
  colorId,
  variantArt,
  glimmer = false,
  dreamyFrame = "card",
  locked = false,
  accessoryId,
  style,
}: {
  creatureId?: string;
  pose?: Pose;
  colorId?: string;
  variantArt?: string;
  glimmer?: boolean;
  /** Cards use the cloud painting. The couch uses a round glow. */
  dreamyFrame?: "card" | "glow";
  locked?: boolean;
  accessoryId?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const art = (
    <CreatureArt
      creatureId={creatureId}
      pose={pose}
      colorId={colorId}
      variantArt={variantArt}
      locked={locked}
      style={styles.fill}
    />
  );
  return (
    <View style={style}>
      {glimmer && !locked ? (
        <GlimmerAura frame={dreamyFrame} style={styles.fill}>
          {art}
        </GlimmerAura>
      ) : (
        art
      )}
      {!locked && accessoryId ? <AccessoryOverlay id={accessoryId} /> : null}
    </View>
  );
}

export function AccessoryOverlay({ id }: { id: string }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.overlay]}>
      {id === "tiny-bow" ? <TinyBow /> : null}
      {id === "mini-sprout" ? <MiniSprout /> : null}
      {id === "cozy-scarf" ? <CozyScarf /> : null}
      {id === "heart-glasses" ? <HeartGlasses /> : null}
      {id === "star-crown" ? <StarCrown /> : null}
      {id === "flower-crown" ? <FlowerCrown /> : null}
      {id === "tiny-headphones" ? <Headphones /> : null}
      {id === "angel-halo" ? <Halo /> : null}
      {id === "cozy-beanie" ? <Beanie /> : null}
    </View>
  );
}

function FlowerCrown() {
  return (
    <View style={styles.flowerRow}>
      <View style={[styles.flower, { backgroundColor: "#F28AA4" }]} />
      <View style={[styles.flower, styles.flowerTall, { backgroundColor: "#F2C14E" }]} />
      <View style={[styles.flower, { backgroundColor: "#C9A6FF" }]} />
    </View>
  );
}

function Headphones() {
  return (
    <View style={styles.phones}>
      <View style={styles.phoneBand} />
      <View style={[styles.phoneCup, { left: "8%" }]} />
      <View style={[styles.phoneCup, { right: "8%" }]} />
    </View>
  );
}

function Halo() {
  return <View style={styles.halo} />;
}

function Beanie() {
  return (
    <View style={styles.beanie}>
      <View style={styles.pom} />
      <View style={styles.beanieCap} />
    </View>
  );
}

function TinyBow() {
  return (
    <View style={styles.bowRow}>
      <View style={styles.bowLoop} />
      <View style={styles.bowKnot} />
      <View style={styles.bowLoop} />
    </View>
  );
}

function MiniSprout() {
  return (
    <View style={styles.sprout}>
      <View style={styles.leafLeft} />
      <View style={styles.stem} />
      <View style={styles.leafRight} />
    </View>
  );
}

function CozyScarf() {
  return (
    <View style={styles.scarfWrap}>
      <View style={styles.scarf} />
      <View style={styles.fringeRow}>
        <View style={styles.fringe} />
        <View style={styles.fringe} />
        <View style={styles.fringe} />
      </View>
    </View>
  );
}

function HeartGlasses() {
  return (
    <View style={styles.glasses}>
      <View style={styles.lens} />
      <View style={styles.bridge} />
      <View style={styles.lens} />
    </View>
  );
}

function StarCrown() {
  return (
    <View style={styles.crown}>
      <View style={styles.crownStar} />
      <View style={[styles.crownStar, styles.crownStarTall]} />
      <View style={styles.crownStar} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: "100%", height: "100%" },
  overlay: { alignItems: "center" },
  bowRow: {
    position: "absolute",
    top: "4%",
    flexDirection: "row",
    alignItems: "center",
  },
  bowLoop: {
    width: "18%",
    aspectRatio: 1.3,
    borderRadius: 999,
    backgroundColor: "#F28AA4",
    borderWidth: 1.5,
    borderColor: "#A33B58",
  },
  bowKnot: {
    width: "8%",
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: "#FFE7A8",
    borderWidth: 1.5,
    borderColor: "#A33B58",
    marginHorizontal: "-2%",
    zIndex: 1,
  },
  sprout: {
    position: "absolute",
    top: "2%",
    width: "28%",
    height: "22%",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  stem: {
    width: "14%",
    height: "70%",
    borderRadius: 4,
    backgroundColor: "#3E8F5A",
  },
  leafLeft: {
    position: "absolute",
    left: "8%",
    top: "18%",
    width: "42%",
    height: "38%",
    borderRadius: 8,
    backgroundColor: "#7DDE8A",
    transform: [{ rotate: "-30deg" }],
  },
  leafRight: {
    position: "absolute",
    right: "8%",
    top: "10%",
    width: "42%",
    height: "38%",
    borderRadius: 8,
    backgroundColor: "#5CC56E",
    transform: [{ rotate: "28deg" }],
  },
  scarfWrap: {
    position: "absolute",
    top: "58%",
    width: "78%",
    alignItems: "center",
  },
  scarf: {
    width: "100%",
    height: 12,
    borderRadius: 8,
    backgroundColor: "#F28AA4",
    borderWidth: 1.5,
    borderColor: "#A33B58",
  },
  fringeRow: { flexDirection: "row", gap: 4, marginTop: -1 },
  fringe: { width: 3, height: 7, borderRadius: 2, backgroundColor: "#F28AA4" },
  glasses: {
    position: "absolute",
    top: "40%",
    flexDirection: "row",
    alignItems: "center",
  },
  lens: {
    width: 16,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#E15B7A",
    backgroundColor: "rgba(255, 182, 200, 0.45)",
  },
  bridge: { width: 6, height: 2, backgroundColor: "#E15B7A" },
  crown: {
    position: "absolute",
    top: "0%",
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
  },
  crownStar: {
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: "#F2C14E",
    borderWidth: 1,
    borderColor: "#A56B00",
    transform: [{ rotate: "45deg" }],
  },
  crownStarTall: { width: 11, height: 11, marginBottom: 3 },
  flowerRow: { position: "absolute", top: "2%", flexDirection: "row", alignItems: "flex-end", gap: 2 },
  flower: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: "#6B3A2A" },
  flowerTall: { width: 12, height: 12, marginBottom: 2 },
  phones: { position: "absolute", top: "18%", width: "84%", height: "36%" },
  phoneBand: {
    position: "absolute",
    top: 0,
    left: "18%",
    right: "18%",
    height: 8,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderWidth: 3,
    borderColor: "#6B3A2A",
    borderBottomWidth: 0,
  },
  phoneCup: {
    position: "absolute",
    top: 8,
    width: 14,
    height: 16,
    borderRadius: 6,
    backgroundColor: "#6B3A2A",
  },
  halo: {
    position: "absolute",
    top: "1%",
    width: "36%",
    height: "14%",
    borderRadius: 20,
    borderWidth: 3,
    borderColor: "#F2C14E",
    backgroundColor: "rgba(255, 226, 122, 0.35)",
  },
  beanie: { position: "absolute", top: "0%", width: "46%", alignItems: "center" },
  pom: { width: 10, height: 10, borderRadius: 5, backgroundColor: "#F28AA4", borderWidth: 1, borderColor: "#6B3A2A", zIndex: 1 },
  beanieCap: {
    marginTop: -4,
    width: "100%",
    height: 16,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    backgroundColor: "#7EB6E8",
    borderWidth: 2,
    borderColor: "#6B3A2A",
  },
});
