import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Image, Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SPECIAL_VARIANT_NAME } from "@/config";
import { dreamyBackdrop } from "@/data/images";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

/**
 * Dreamy presentation. Cards get the cotton-candy cloud painting.
 * The couch gets a soft round glow so the plush sits on the cushion, not in a box.
 */
export function GlimmerAura({
  children,
  style,
  frame = "card",
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  frame?: "card" | "glow";
}) {
  const twinkle = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, { toValue: 1, duration: 1100, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(twinkle, { toValue: 0.3, duration: 1100, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [twinkle]);

  const sparks = (
    <>
      <Animated.View pointerEvents="none" style={[styles.spark, styles.sparkA, { opacity: twinkle }]} />
      <Animated.View pointerEvents="none" style={[styles.spark, styles.sparkB, { opacity: twinkle }]} />
      <Animated.View pointerEvents="none" style={[styles.spark, styles.sparkC, { opacity: twinkle }]} />
    </>
  );

  if (frame === "glow") {
    return (
      <View style={[styles.glowHost, style]}>
        <View pointerEvents="none" style={styles.haloGold} />
        <View pointerEvents="none" style={styles.haloPink} />
        <View pointerEvents="none" style={styles.haloBlue} />
        <View style={styles.glowPal}>{children}</View>
        {sparks}
      </View>
    );
  }

  return (
    <LinearGradient
      colors={["#FFE27A", "#FFB6D9", "#B7F0FF", "#D4FFB0"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.cardRim, style]}
    >
      <View style={styles.cardInner}>
        <Image source={dreamyBackdrop} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.cardPal}>{children}</View>
        {sparks}
      </View>
    </LinearGradient>
  );
}

export function GlimmerBadge({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.badge, compact && styles.badgeCompact]}>
      <Text style={[styles.badgeText, compact && styles.badgeTextCompact]}>✨ {SPECIAL_VARIANT_NAME}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cardRim: { padding: 3, borderRadius: 24, overflow: "hidden" },
  cardInner: { flex: 1, borderRadius: 21, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  cardPal: { width: "88%", height: "88%" },
  glowHost: { alignItems: "center", justifyContent: "center", overflow: "visible" },
  glowPal: { width: "100%", height: "100%", zIndex: 1 },
  haloGold: {
    position: "absolute",
    width: "92%",
    height: "70%",
    borderRadius: 999,
    backgroundColor: "rgba(255, 214, 120, 0.55)",
  },
  haloPink: {
    position: "absolute",
    width: "70%",
    height: "78%",
    borderRadius: 999,
    backgroundColor: "rgba(255, 170, 210, 0.42)",
  },
  haloBlue: {
    position: "absolute",
    width: "54%",
    height: "54%",
    borderRadius: 999,
    backgroundColor: "rgba(170, 220, 255, 0.5)",
  },
  spark: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FFFCF8",
    zIndex: 2,
  },
  sparkA: { top: "8%", right: "10%" },
  sparkB: { bottom: "14%", left: "8%", width: 6, height: 6 },
  sparkC: { top: "22%", left: "16%", width: 5, height: 5, backgroundColor: "#FFE27A" },
  badge: {
    alignSelf: "center",
    backgroundColor: "#FFF6C8",
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "#E2A322",
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeCompact: { paddingHorizontal: 6, paddingVertical: 1, borderWidth: 1 },
  badgeText: { color: "#8A5A00", fontSize: 12, fontWeight: "800" },
  badgeTextCompact: { fontSize: 9 },
});
