import { useEffect, useRef, type ReactNode } from "react";
import { Animated, Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SPECIAL_VARIANT_NAME } from "@/config";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

/** Iridescent glow and a few twinkles around a transparent plush. */
export function GlimmerAura({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const twinkle = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, { toValue: 1, duration: 900, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(twinkle, { toValue: 0.25, duration: 900, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [twinkle]);

  return (
    <View style={[styles.frame, style]}>
      <LinearGradient
        colors={["#FFE27A", "#FFB6D9", "#B7F0FF", "#D4FFB0", "#FFE27A"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.inner}>{children}</View>
      <Animated.View pointerEvents="none" style={[styles.spark, styles.sparkA, { opacity: twinkle }]} />
      <Animated.View pointerEvents="none" style={[styles.spark, styles.sparkB, { opacity: twinkle }]} />
      <Animated.View pointerEvents="none" style={[styles.spark, styles.sparkC, { opacity: twinkle }]} />
    </View>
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
  frame: { overflow: "hidden", alignItems: "center", justifyContent: "center" },
  inner: { width: "92%", height: "92%", alignItems: "center", justifyContent: "center" },
  spark: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#FFFCF8",
  },
  sparkA: { top: 8, right: 10 },
  sparkB: { bottom: 12, left: 8, width: 6, height: 6 },
  sparkC: { top: 18, left: 14, width: 5, height: 5, backgroundColor: "#FFE27A" },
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
