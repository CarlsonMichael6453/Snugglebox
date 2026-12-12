import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { Tier } from "@/config";
import type { BoxId } from "@/game/boxes";
import type { Phase } from "@/state/GameContext";
import { tierStyle } from "@/theme";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

const SPARKS = Array.from({ length: 18 }, (_, index) => ({
  angle: (index / 18) * Math.PI * 2 + 0.2,
  distance: 86 + (index % 5) * 16,
  size: 7 + (index % 3) * 4,
  square: index % 3 === 0,
}));

const BEAMS = [0, 45, 90, 135, 180, 225, 270, 315];

const SKINS: Record<
  BoxId,
  {
    lid: readonly [string, string];
    body: readonly [string, string];
    ribbon: string;
    knot: string;
    face: string;
    blush: string;
  }
> = {
  classic: {
    lid: ["#FFE4EE", "#F7B3C6"],
    body: ["#F48EAA", "#E15D7C"],
    ribbon: "#FFF8EE",
    knot: "#C94568",
    face: "#6B3A2A",
    blush: "#FF8FAB",
  },
  bakery: {
    lid: ["#FFF7E6", "#F8D7A2"],
    body: ["#F6C98A", "#E39A55"],
    ribbon: "#FFFFFF",
    knot: "#E15B7A",
    face: "#6B3A2A",
    blush: "#F4A0B0",
  },
  starlight: {
    lid: ["#E7DEFF", "#CDBEF6"],
    body: ["#6D63C8", "#3C3A7A"],
    ribbon: "#FFE9A0",
    knot: "#FFE9A0",
    face: "#FFF6E8",
    blush: "#F2B6D0",
  },
  golden: {
    lid: ["#FFF8D2", "#F6D35A"],
    body: ["#F2C63A", "#D99A12"],
    ribbon: "#FFFDF6",
    knot: "#FFFFFF",
    face: "#6B3A2A",
    blush: "#F0A0A8",
  },
};

export function MysteryBox({
  phase,
  tier,
  skin = "classic",
  broke,
  scale = 1,
  onPress,
}: {
  phase: Phase;
  tier: Tier | null;
  skin?: BoxId;
  /** Not enough stardust and no free box. Tapping explains how to get more. */
  broke: boolean;
  /** Below 1 on short screens. The box keeps its shape and just takes less room. */
  scale?: number;
  onPress: () => void;
}) {
  const busy = phase === "shake" || phase === "pop";
  const paint = SKINS[skin];
  const bob = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const lid = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  const orbit = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(bob, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    const spin = Animated.loop(
      Animated.timing(orbit, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }),
    );
    const eyes = Animated.loop(
      Animated.sequence([
        Animated.delay(2400),
        Animated.timing(blink, { toValue: 0.12, duration: 70, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(blink, { toValue: 1, duration: 90, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.delay(160),
        Animated.timing(blink, { toValue: 0.12, duration: 60, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(blink, { toValue: 1, duration: 80, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    spin.start();
    eyes.start();
    return () => {
      loop.stop();
      spin.stop();
      eyes.stop();
    };
  }, [blink, bob, orbit]);

  useEffect(() => {
    if (phase === "idle") {
      wobble.setValue(0);
      glow.setValue(skin === "golden" ? 0.35 : 0);
      lid.setValue(0);
      burst.setValue(0);
      return;
    }
    if (phase === "shake") {
      lid.setValue(0);
      burst.setValue(0);
      Animated.timing(glow, { toValue: 1, duration: 780, useNativeDriver: USE_NATIVE_DRIVER }).start();
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(wobble, { toValue: 1, duration: 48, useNativeDriver: USE_NATIVE_DRIVER }),
          Animated.timing(wobble, { toValue: -1, duration: 48, useNativeDriver: USE_NATIVE_DRIVER }),
        ]),
        { iterations: 10 },
      );
      loop.start();
      return () => loop.stop();
    }
    if (phase === "pop" || phase === "reveal") {
      wobble.setValue(0);
      glow.setValue(1);
      Animated.parallel([
        Animated.timing(lid, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(burst, { toValue: 1, duration: 640, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
      ]).start();
    }
  }, [burst, glow, lid, phase, skin, wobble]);

  const sparks = useMemo(
    () =>
      SPARKS.map((spark) => ({
        ...spark,
        x: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(spark.angle) * spark.distance] }),
        y: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(spark.angle) * spark.distance] }),
        opacity: burst.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 0] }),
        spin: burst.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "160deg"] }),
      })),
    [burst],
  );

  const beamScale = burst.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1.15] });
  const beamOpacity = burst.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.85, 0] });
  const glowColor = tier ? tierStyle[tier].glow : skin === "golden" ? "#FFE27A" : skin === "starlight" ? "#CDB6F6" : "#F4B8C6";
  const confetti = tier === "legendary" ? ["#FFE27A", "#FFB6D9", "#B7F0FF", "#FFFFFF"] : [glowColor, "#FFE7A8", "#FFFFFF"];
  const bobY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const idleRot = bob.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["-2.5deg", "2.5deg", "-2.5deg"] });
  const rotate = wobble.interpolate({ inputRange: [-1, 1], outputRange: ["-9deg", "9deg"] });
  const lidY = lid.interpolate({ inputRange: [0, 1], outputRange: [0, -92] });
  const lidSpin = lid.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "-18deg"] });
  const orbitSpin = orbit.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  return (
    <View style={[styles.room, { height: BOX_HEIGHT * scale }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          busy ? "Skip the animation" : broke ? "Not enough stardust. Show how to get more" : "Open the mystery box"
        }
        accessibilityState={{ busy }}
        onPress={onPress}
        style={[styles.hit, scale === 1 ? null : { transform: [{ scale }] }]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glow,
            {
              backgroundColor: glowColor,
              opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.16, 0.95] }),
            },
          ]}
        />
        {phase === "pop" || phase === "reveal" ? (
          <View pointerEvents="none" style={styles.beamPivot}>
            {BEAMS.map((angle) => (
              <Animated.View
                key={angle}
                style={[
                  styles.beam,
                  {
                    backgroundColor: glowColor,
                    opacity: beamOpacity,
                    transform: [{ rotate: `${angle}deg` }, { scaleY: beamScale }],
                  },
                ]}
              />
            ))}
          </View>
        ) : null}
        {phase === "idle" ? (
          <Animated.View pointerEvents="none" style={[styles.orbit, { transform: [{ rotate: orbitSpin }] }]}>
            <View style={[styles.spark, { top: 6, left: 112, backgroundColor: skin === "starlight" ? "#FFF" : "#F2C14E" }]} />
            <View style={[styles.spark, { bottom: 28, left: 14 }]} />
            <View style={[styles.spark, { bottom: 22, right: 16, backgroundColor: skin === "golden" ? "#FFF" : "#F2C14E" }]} />
            {skin === "golden" || skin === "starlight" ? <View style={[styles.spark, { top: 40, right: 8 }]} /> : null}
          </Animated.View>
        ) : null}
        <View style={styles.shadow} />
        <Animated.View style={{ transform: [{ translateY: phase === "idle" ? bobY : 0 }, { rotate: phase === "idle" ? idleRot : rotate }] }}>
          <Animated.View style={[styles.lidWrap, { transform: [{ translateY: lidY }, { rotate: lidSpin }] }]}>
            <View style={styles.bowRow}>
              <View style={[styles.bow, { backgroundColor: paint.ribbon, borderColor: paint.face }]} />
              {skin === "bakery" ? <View style={styles.cherry} /> : null}
              <View style={[styles.knot, { backgroundColor: paint.knot, borderColor: paint.face }]} />
              <View style={[styles.bow, { backgroundColor: paint.ribbon, borderColor: paint.face }]} />
            </View>
            <LinearGradient colors={[paint.lid[0], paint.lid[1]]} style={styles.lid}>
              <View style={styles.gloss} />
            </LinearGradient>
            <View style={[styles.lidRibbon, { backgroundColor: paint.ribbon }]} />
          </Animated.View>
          <LinearGradient colors={[paint.body[0], paint.body[1]]} style={styles.body}>
            <View style={styles.bodyGloss} />
            <View style={[styles.ribbon, { backgroundColor: paint.ribbon }]} />
            {skin === "starlight" ? (
              <>
                <View style={[styles.dot, { top: 16, left: 22 }]} />
                <View style={[styles.dot, { top: 28, right: 26 }]} />
                <View style={[styles.dot, { bottom: 22, left: 36 }]} />
              </>
            ) : null}
            <View style={styles.face}>
              <View style={styles.eyes}>
                <Animated.View style={[styles.eye, { backgroundColor: paint.face, transform: [{ scaleY: blink }] }]} />
                <Animated.View style={[styles.eye, { backgroundColor: paint.face, transform: [{ scaleY: blink }] }]} />
              </View>
              <View style={styles.blushRow}>
                <View style={[styles.blush, { backgroundColor: paint.blush }]} />
                <View style={[styles.blush, { backgroundColor: paint.blush }]} />
              </View>
              <View style={[styles.smile, { borderColor: paint.face }]} />
            </View>
          </LinearGradient>
        </Animated.View>
        {sparks.map((spark, index) => (
          <Animated.View
            key={index}
            pointerEvents="none"
            style={[
              spark.square ? styles.square : styles.particle,
              {
                width: spark.size,
                height: spark.size,
                borderRadius: spark.square ? 2 : spark.size / 2,
                backgroundColor: confetti[index % confetti.length],
                opacity: spark.opacity,
                transform: [{ translateX: spark.x }, { translateY: spark.y }, { rotate: spark.spin }],
              },
            ]}
          />
        ))}
      </Pressable>
    </View>
  );
}

const BOX_HEIGHT = 286;

const styles = StyleSheet.create({
  room: { alignItems: "center", justifyContent: "center", overflow: "hidden", width: "100%" },
  hit: {
    width: 260,
    height: BOX_HEIGHT,
    alignItems: "center",
    justifyContent: "flex-end",
    alignSelf: "center",
  },
  glow: {
    position: "absolute",
    width: 220,
    height: 220,
    borderRadius: 110,
    bottom: 24,
    left: 20,
  },
  beamPivot: {
    position: "absolute",
    width: 200,
    height: 200,
    bottom: 36,
    left: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  beam: {
    position: "absolute",
    width: 14,
    height: 150,
    borderRadius: 8,
  },
  orbit: {
    position: "absolute",
    width: 240,
    height: 240,
    bottom: 12,
    left: 10,
  },
  spark: {
    position: "absolute",
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#F2C14E",
  },
  shadow: {
    position: "absolute",
    bottom: 8,
    width: 160,
    height: 22,
    borderRadius: 20,
    backgroundColor: "rgba(107, 58, 42, 0.18)",
  },
  lidWrap: { alignItems: "center", zIndex: 2, marginBottom: -16 },
  bowRow: { flexDirection: "row", alignItems: "flex-end", marginBottom: -8 },
  bow: {
    width: 36,
    height: 28,
    borderRadius: 16,
    borderWidth: 2,
    marginHorizontal: -2,
  },
  knot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    marginBottom: 6,
    zIndex: 1,
  },
  cherry: {
    position: "absolute",
    top: -6,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#E15B7A",
    borderWidth: 2,
    borderColor: "#6B3A2A",
    zIndex: 2,
  },
  lid: {
    width: 208,
    height: 62,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    borderWidth: 3,
    borderColor: "#6B3A2A",
    overflow: "hidden",
  },
  gloss: {
    position: "absolute",
    top: 6,
    left: 18,
    width: 74,
    height: 14,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.55)",
  },
  lidRibbon: {
    position: "absolute",
    bottom: 3,
    width: 30,
    height: 56,
  },
  body: {
    width: 196,
    height: 138,
    borderRadius: 26,
    borderWidth: 3,
    borderColor: "#6B3A2A",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  bodyGloss: {
    position: "absolute",
    top: 10,
    left: 16,
    width: 54,
    height: 18,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  ribbon: { position: "absolute", width: 28, top: 0, bottom: 0 },
  dot: {
    position: "absolute",
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFF6C8",
  },
  face: { alignItems: "center", zIndex: 1 },
  eyes: { flexDirection: "row", gap: 22 },
  eye: { width: 11, height: 14, borderRadius: 6 },
  blushRow: { flexDirection: "row", gap: 28, marginTop: -2 },
  blush: { width: 12, height: 7, borderRadius: 6, opacity: 0.85 },
  smile: {
    marginTop: 2,
    width: 18,
    height: 9,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    borderBottomWidth: 2.5,
    borderLeftWidth: 2.5,
    borderRightWidth: 2.5,
  },
  particle: { position: "absolute", bottom: 130 },
  square: { position: "absolute", bottom: 130 },
});
