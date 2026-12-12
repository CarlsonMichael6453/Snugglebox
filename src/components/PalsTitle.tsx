import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { palsTitle } from "@/game/logic";
import { useType } from "@/state/GameContext";
import { chocolate } from "@/theme";

const BLUE = "#9FD8FF";
const PINK = "#FFB6D9";

const HALO: { x: number; y: number; color: string }[] = [
  { x: -2, y: 0, color: chocolate },
  { x: 2, y: 0, color: chocolate },
  { x: 0, y: -2, color: chocolate },
  { x: 0, y: 2, color: chocolate },
  { x: -1.5, y: -1.5, color: chocolate },
  { x: 1.5, y: -1.5, color: chocolate },
  { x: -1.5, y: 1.5, color: chocolate },
  { x: 1.5, y: 1.5, color: chocolate },
  { x: -1, y: 0, color: "#FFFFFF" },
  { x: 1, y: 0, color: "#FFFFFF" },
  { x: 0, y: -1, color: "#FFFFFF" },
  { x: 0, y: 1, color: "#FFFFFF" },
];

const TAB_HALO: { x: number; y: number; color: string }[] = [
  { x: -1.5, y: 0, color: chocolate },
  { x: 1.5, y: 0, color: chocolate },
  { x: 0, y: -1.5, color: chocolate },
  { x: 0, y: 1.5, color: chocolate },
  { x: -1, y: 0, color: "#FFFFFF" },
  { x: 1, y: 0, color: "#FFFFFF" },
  { x: 0, y: -1, color: "#FFFFFF" },
  { x: 0, y: 1, color: "#FFFFFF" },
];

const USE_NATIVE_DRIVER = Platform.OS !== "web";

function fittedSize(available: number, chars: number, preferred: number, min: number): number {
  if (available <= 0 || chars <= 0) return preferred;
  // Fredoka is wide. Estimating high keeps a long name on one line instead of wrapping letters.
  const widthFactor = 0.92;
  const natural = chars * preferred * widthFactor;
  if (natural <= available) return preferred;
  return Math.max(min, Math.floor(available / (chars * widthFactor)));
}

function coloredLetters(label: string, fontSize: number) {
  return Array.from(label).map((char, index) => (
    <Text key={`${char}-${index}`} style={{ color: index % 2 === 0 ? BLUE : PINK, fontSize }}>
      {char}
    </Text>
  ));
}

export function PalsTitle({ name, variant }: { name: string; variant: "tab" | "screen" }) {
  const type = useType();
  const { width: windowWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const label = palsTitle(name);
  const letters = Array.from(label);
  const clock = useRef(new Animated.Value(0)).current;
  const preferred = variant === "tab" ? 13 : 32;
  const min = variant === "tab" ? 11 : 16;
  const amplitude = variant === "screen" ? 6 : 0;
  const available = variant === "tab" ? Math.min(windowWidth, 520) / 3 - 36 : measured;
  const fontSize = fittedSize(available, letters.length, preferred, min);

  useEffect(() => {
    if (variant !== "screen") return;
    const loop = Animated.loop(
      Animated.timing(clock, {
        toValue: 1,
        duration: 1700,
        easing: Easing.linear,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [clock, variant]);

  const offsets = useMemo(
    () =>
      Array.from(label).map((_, index) => {
        const phase = index * 0.09;
        return clock.interpolate({
          inputRange: [0, 0.25, 0.5, 0.75, 1],
          outputRange: [0, 0.25, 0.5, 0.75, 1].map((t) => -Math.sin((t + phase) * Math.PI * 2) * amplitude),
        });
      }),
    [amplitude, clock, label],
  );

  if (variant === "tab") {
    const textStyle = {
      fontFamily: type.display,
      fontSize,
      lineHeight: Math.round(fontSize * 1.15),
      textAlign: "center" as const,
      ...(Platform.OS === "android" ? { includeFontPadding: false } : null),
    };
    return (
      <View style={styles.tabSlot}>
        {TAB_HALO.map((halo, index) => (
          <Text
            key={index}
            numberOfLines={1}
            ellipsizeMode="tail"
            style={[textStyle, styles.tabLayer, { color: halo.color, transform: [{ translateX: halo.x }, { translateY: halo.y }] }]}
          >
            {label}
          </Text>
        ))}
        <Text numberOfLines={1} ellipsizeMode="tail" style={textStyle}>
          {coloredLetters(label, fontSize)}
        </Text>
      </View>
    );
  }

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, styles.screenRow, { paddingTop: amplitude + 2 }]}
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
    >
      {letters.map((char, index) => {
        if (char === " ") return <View key={`space-${index}`} style={{ width: fontSize * 0.34 }} />;
        const textStyle = {
          fontFamily: type.display,
          fontSize,
          lineHeight: Math.round(fontSize * 1.05),
          ...(Platform.OS === "android" ? { includeFontPadding: false } : null),
        };
        return (
          <Animated.View key={`${char}-${index}`} style={{ transform: [{ translateY: offsets[index] }] }}>
            <View>
              {HALO.map((halo, haloIndex) => (
                <Text key={haloIndex} accessible={false} style={[textStyle, styles.halo, { left: halo.x, top: halo.y, color: halo.color }]}>
                  {char}
                </Text>
              ))}
              <Text accessible={false} style={[textStyle, { color: index % 2 === 0 ? BLUE : PINK }]}>
                {char}
              </Text>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabSlot: {
    width: "100%",
    minWidth: 0,
    height: 22,
    justifyContent: "center",
  },
  tabLayer: {
    position: "absolute",
    left: 0,
    right: 0,
  },
  row: {
    flexDirection: "row",
    flexWrap: "nowrap",
    justifyContent: "center",
    alignItems: "flex-end",
    maxWidth: "100%",
    overflow: "hidden",
  },
  screenRow: {
    width: "100%",
    marginBottom: 8,
  },
  halo: {
    position: "absolute",
  },
});
