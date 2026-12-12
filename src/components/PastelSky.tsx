import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

const DOTS = [
  { top: "8%", left: "6%", size: 10, color: "rgba(255,255,255,0.7)" },
  { top: "14%", left: "78%", size: 8, color: "rgba(255, 182, 217, 0.55)" },
  { top: "22%", left: "18%", size: 6, color: "rgba(255,255,255,0.8)" },
  { top: "28%", left: "88%", size: 12, color: "rgba(186, 224, 255, 0.7)" },
  { top: "36%", left: "8%", size: 7, color: "rgba(255, 214, 160, 0.55)" },
  { top: "48%", left: "92%", size: 8, color: "rgba(255,255,255,0.65)" },
  { top: "62%", left: "4%", size: 11, color: "rgba(255, 182, 217, 0.4)" },
  { top: "70%", left: "84%", size: 6, color: "rgba(255,255,255,0.75)" },
  { top: "78%", left: "12%", size: 8, color: "rgba(186, 224, 255, 0.55)" },
  { top: "88%", left: "70%", size: 9, color: "rgba(255,255,255,0.55)" },
  { top: "18%", left: "46%", size: 5, color: "rgba(255,255,255,0.8)" },
  { top: "54%", left: "40%", size: 6, color: "rgba(255, 214, 232, 0.45)" },
];

const STARS = [
  { top: "10%", left: "62%", delay: 0 },
  { top: "24%", left: "30%", delay: 400 },
  { top: "40%", left: "72%", delay: 900 },
  { top: "16%", left: "12%", delay: 1400 },
  { top: "58%", left: "22%", delay: 600 },
  { top: "72%", left: "58%", delay: 1100 },
];

function Twinkle({ top, left, delay }: { top: string; left: string; delay: number }) {
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(drift, { toValue: 1, duration: 2800, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(drift, { toValue: 0, duration: 2800, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [delay, drift]);
  const translateY = drift.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const opacity = drift.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
  return (
    <Animated.View pointerEvents="none" style={[styles.star, { top, left, opacity, transform: [{ translateY }] }]}>
      <View style={styles.starArm} />
      <View style={styles.starArmFlat} />
    </Animated.View>
  );
}

/** Soft clouds, polka dots, and a few floating stars. Transforms only, so it stays light on a phone. */
export function PastelSky() {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.sky]}>
      <LinearGradient colors={["#FDE4F2", "#E7F3FF", "#FFF3D8"]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <View style={[styles.cloud, { top: "6%", left: "-8%", width: 180, height: 64 }]} />
      <View style={[styles.cloud, { top: "12%", left: "58%", width: 150, height: 52, opacity: 0.7 }]} />
      <View style={[styles.cloud, { top: "46%", right: "-12%", width: 200, height: 70, opacity: 0.55 }]} />
      <View style={[styles.cloud, { bottom: "8%", left: "8%", width: 160, height: 56, opacity: 0.45 }]} />
      {DOTS.map((dot, index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            top: dot.top,
            left: dot.left,
            width: dot.size,
            height: dot.size,
            borderRadius: dot.size,
            backgroundColor: dot.color,
          }}
        />
      ))}
      {STARS.map((star, index) => (
        <Twinkle key={index} top={star.top} left={star.left} delay={star.delay} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { overflow: "hidden" },
  cloud: {
    position: "absolute",
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: 40,
  },
  star: {
    position: "absolute",
    width: 12,
    height: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  starArm: {
    position: "absolute",
    width: 3,
    height: 12,
    borderRadius: 2,
    backgroundColor: "#FFF",
  },
  starArmFlat: {
    position: "absolute",
    width: 12,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#FFF",
  },
});
