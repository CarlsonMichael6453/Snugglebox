import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { CreatureArt } from "@/components/CreatureArt";
import type { Pose } from "@/game/logic";

/** A pal portrait with an optional wearable drawn on top. */
export function PalArt({
  creatureId,
  pose = 1,
  colorId,
  locked = false,
  accessoryId,
  style,
}: {
  creatureId?: string;
  pose?: Pose;
  colorId?: string;
  locked?: boolean;
  accessoryId?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <CreatureArt creatureId={creatureId} pose={pose} colorId={colorId} locked={locked} style={styles.fill} />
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
});
