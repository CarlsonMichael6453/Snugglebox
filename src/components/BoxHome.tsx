import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { DAILY_GIFT, PITY_THRESHOLD, TIER_LABEL } from "@/config";
import { CREATURES, creatureById } from "@/data/creatures";
import { BOXES, type BoxId } from "@/game/boxes";
import {
  formatDuration,
  freeBoxReady,
  giftReady,
  goalsReady,
  msUntilFreeBox,
  openTerms,
  streakView,
  STREAK_REWARDS,
} from "@/game/logic";
import { CuteIcon } from "@/components/CuteIcon";
import { MysteryBox } from "@/components/MysteryBox";
import { PalArt } from "@/components/PalArt";
import { TopBar } from "@/components/TopBar";
import { useGame, useType } from "@/state/GameContext";
import { chocolate, colors, sticker, tierStyle, useWide } from "@/theme";
import { CollectionPane } from "@/components/CollectionPane";

export function BoxHome() {
  const game = useGame();
  const type = useType();
  const wide = useWide();
  const terms = openTerms(game.state, game.now);
  const ready = terms.freeClassic;
  const affordable = terms.ok;
  const busy = game.phase === "shake" || game.phase === "pop";
  const pityRatio = Math.min(1, game.state.pity / PITY_THRESHOLD);
  const wait = msUntilFreeBox(game.state, game.now);
  const gift = giftReady(game.state, game.now);
  const goals = goalsReady(game.state).length;
  const streak = streakView(game.state, game.now);
  const { height } = useWindowDimensions();
  const boxScale = height >= 820 ? 0.92 : height >= 700 ? 0.8 : 0.68;
  const showBackupTip = !busy && game.state.totalPulls >= 10 && !game.state.backupTipSeen;
  const [lane, setLane] = useState(0);
  const classicWaiting = game.state.selectedBox !== "classic" && freeBoxReady(game.state, game.now);

  const openLabel = busy
    ? "Skip"
    : ready
      ? "Open a free box"
      : terms.ticket
        ? "Open a free Golden Box"
        : affordable
          ? `Open  ·  ✦ ${terms.cost}`
          : `Need ✦ ${terms.cost}`;

  const stage = (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {game.saveError ? <Text style={[styles.banner, { fontFamily: type.body }]}>{game.saveError}</Text> : null}
      <Pressable accessibilityRole="button" onPress={() => game.setOverlay({ kind: "rates" })} style={styles.pityCard}>
        <View style={styles.pityLabelRow}>
          <Text style={[styles.pityLabel, { fontFamily: type.body }]}>Guaranteed Epic</Text>
          <Text style={[styles.pityCount, { fontFamily: type.strong }]}>
            {game.state.pity}/{PITY_THRESHOLD}
          </Text>
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${pityRatio * 100}%` }]} />
        </View>
        <Text style={[styles.pityHint, { fontFamily: type.body }]}>
          {game.state.pity >= PITY_THRESHOLD - 1
            ? "Your next box holds an Epic or Legendary!"
            : `Find an Epic or Legendary within ${PITY_THRESHOLD} opens. Either one resets the counter.`}
        </Text>
      </Pressable>

      <View style={styles.lane} onLayout={(event) => setLane(event.nativeEvent.layout.width)}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.pickerScroll, lane > 0 ? { width: lane } : null]} contentContainerStyle={styles.picker}>
        {BOXES.map((box) => {
          const on = game.state.selectedBox === box.id;
          return (
            <Pressable
              key={box.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => game.setBox(box.id)}
              style={[styles.boxCard, on && styles.boxCardOn]}
            >
              <MiniBox id={box.id} />
              <Text style={[styles.boxName, { fontFamily: type.strong }]}>{box.short}</Text>
              <Text style={[styles.boxCost, { fontFamily: type.body }]}>
                {box.freeEveryCooldown ? `✦${box.cost} · free 4h` : box.takesGoldenTicket ? `✦${box.cost} · ticket` : `✦${box.cost}`}
              </Text>
              <Text style={[styles.boxOdds, { fontFamily: type.body }]}>
                {box.rates.map((rate) => `${Math.round(rate.chance * 100)}%`).join(" ")}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      </View>

      <MysteryBox
        phase={game.phase}
        tier={game.phase === "idle" ? null : (game.presentation?.tier ?? null)}
        skin={game.state.selectedBox}
        broke={!affordable}
        scale={boxScale}
        onPress={() => {
          if (busy) game.skipAnimation();
          else if (!affordable) game.setOverlay({ kind: "rates" });
          else game.openBox();
        }}
      />

      <Squish
        label={openLabel}
        disabled={!busy && !affordable}
        tone={!busy && !affordable ? "off" : ready || terms.ticket ? "free" : "coral"}
        fontFamily={type.display}
        onPress={() => (busy ? game.skipAnimation() : game.openBox())}
      />
      <Text style={[styles.helper, { fontFamily: type.body }]}>
        {busy
          ? "Tap the box or Skip to see your friend now."
          : ready
            ? "This one is on the house."
            : terms.ticket
              ? "A streak ticket opens this Golden Box."
              : affordable
                ? classicWaiting
                  ? "A free Classic Box is also waiting."
                  : `Next free Classic Box in ${formatDuration(wait)}`
                : gift
                  ? `Today's check-in is waiting below. Free Classic Box in ${formatDuration(wait)}.`
                  : `Duplicates turn into stardust. Free Classic Box in ${formatDuration(wait)}.`}
      </Text>
      <Text style={[styles.oddsText, { fontFamily: type.body }]}>
        {terms.box.name}
        {" · "}
        {terms.box.pool ? `${terms.box.pool.length} pals` : `all ${CREATURES.length} pals`}
        {" · "}
        {terms.box.rates.map((rate) => `${Math.round(rate.chance * 100)}% ${TIER_LABEL[rate.tier].toLowerCase()}`).join("  ·  ")}
      </Text>

      <View style={styles.streakCard}>
        <View style={styles.pityLabelRow}>
          <Text style={[styles.pityLabel, { fontFamily: type.strong }]}>
            Daily streak{game.state.streak > 0 ? ` · ${game.state.streak}` : ""}
          </Text>
          <Text style={[styles.pityCount, { fontFamily: type.body }]}>{streak.claimedToday ? "See you tomorrow" : `Day ${streak.focusDay}`}</Text>
        </View>
        <View style={styles.days}>
          {STREAK_REWARDS.map((reward) => {
            const filled = reward.day <= streak.filled;
            const focus = !streak.claimedToday && reward.day === streak.focusDay;
            return (
              <View key={reward.day} style={[styles.day, filled && styles.dayOn, focus && styles.dayNext]}>
                <Text style={[styles.dayNum, { fontFamily: type.strong }]}>{reward.day}</Text>
                <Text style={[styles.dayPay, { fontFamily: type.body }]}>{reward.golden ? "Gold" : `✦${reward.stardust}`}</Text>
              </View>
            );
          })}
        </View>
        <Text style={[styles.pityHint, { fontFamily: type.body }]}>
          Day 1 is ✦ {DAILY_GIFT}. Each day grows, and day 7 gives a free Golden Box.
        </Text>
        <Squish
          label={streak.claimedToday ? "Come back tomorrow" : `Collect day ${streak.focusDay}`}
          disabled={!gift || busy}
          tone={gift && !busy ? "gold" : "off"}
          fontFamily={type.display}
          onPress={game.claimGift}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={goals > 0 ? `Goals. ${goals} ready to collect` : "Goals"}
        onPress={() => game.setOverlay({ kind: "goals" })}
        style={[styles.extra, goals > 0 && styles.extraReady]}
      >
        <Text style={[styles.extraText, { fontFamily: type.strong }]}>{goals > 0 ? `Goals  ·  ${goals} ready` : "Goals"}</Text>
      </Pressable>

      {showBackupTip ? (
        <View style={styles.tip}>
          <Text style={[styles.tipTitle, { fontFamily: type.strong }]}>Keep your pals safe</Text>
          <Text style={[styles.tipCopy, { fontFamily: type.body }]}>
            Your collection lives on this device. A save code is your backup.
          </Text>
          <View style={styles.tipRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                game.dismissBackupTip();
                game.setOverlay({ kind: "backup" });
              }}
              style={[styles.tipButton, styles.tipButtonMain]}
            >
              <Text style={[styles.tipButtonText, { fontFamily: type.strong }]}>Show me how</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={game.dismissBackupTip} style={styles.tipButton}>
              <Text style={[styles.tipButtonText, { fontFamily: type.strong }]}>Maybe later</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {game.state.recent.length > 0 ? (
        <View style={styles.recent}>
          <Text style={[styles.recentLabel, { fontFamily: type.body }]}>Just met</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={lane > 0 ? { width: lane } : styles.pickerScroll} contentContainerStyle={styles.recentRow}>
            {game.state.recent.map((pull, index) => {
              const creature = creatureById(pull.creatureId);
              return (
                <Pressable
                  key={`${pull.at}-${index}`}
                  accessibilityRole="button"
                  onPress={() => game.setOverlay({ kind: "detail", creatureId: pull.creatureId })}
                  style={[styles.recentChip, { borderColor: tierStyle[pull.tier].fg }]}
                >
                  <PalArt
                    creatureId={pull.creatureId}
                    pose={pull.pose}
                    colorId={pull.mochiColorId}
                    accessoryId={game.state.accessories[pull.creatureId]}
                    style={styles.recentArt}
                  />
                  <Text numberOfLines={1} style={[styles.recentName, { fontFamily: type.body }]}>
                    {creature?.name ?? "Friend"}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : (
        <Text style={[styles.emptyHint, { fontFamily: type.body }]}>No friends yet. The box is waiting.</Text>
      )}
    </ScrollView>
  );

  if (wide) {
    return (
      <View style={styles.wide}>
        <TopBar />
        <View style={styles.wideRow}>
          <View style={styles.wideBox}>{stage}</View>
          <View style={styles.wideDex}>
            <CollectionPane showHeader={false} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <TopBar />
      {stage}
    </View>
  );
}

function MiniBox({ id }: { id: BoxId }) {
  const color = id === "golden" ? "#F2C14E" : id === "starlight" ? "#6D63C8" : id === "bakery" ? "#F6C98A" : "#F48EAA";
  return (
    <View style={[styles.mini, { backgroundColor: color }]}>
      <View style={styles.miniRibbon} />
      <CuteIcon name={id === "starlight" ? "star" : id === "golden" ? "star" : "gift"} size={18} color="#6B3A2A" />
    </View>
  );
}

function Squish({
  label,
  onPress,
  disabled,
  tone,
  fontFamily,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone: "coral" | "free" | "gold" | "off";
  fontFamily?: string;
}) {
  const [down, setDown] = useState(false);
  const background = tone === "free" ? "#3E8F5A" : tone === "gold" ? "#E2A322" : tone === "off" ? "#CDB8A8" : colors.coralDeep;
  const lip = tone === "free" ? "#1E5A34" : tone === "gold" ? "#8A5A00" : tone === "off" ? "#A89080" : "#8E3A4A";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      style={[
        styles.squish,
        {
          backgroundColor: background,
          borderBottomColor: lip,
          borderBottomWidth: down ? 3 : 8,
          transform: [{ translateY: down ? 5 : 0 }],
        },
      ]}
    >
      <View pointerEvents="none" style={styles.squishGloss} />
      <Text style={[styles.squishText, { fontFamily }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "rgba(255, 246, 236, 0.88)" },
  wide: { flex: 1 },
  wideRow: { flex: 1, flexDirection: "row" },
  wideBox: { flex: 1.15, minWidth: 0 },
  wideDex: { width: 440, borderLeftWidth: 3, borderLeftColor: chocolate, backgroundColor: "rgba(255,252,248,0.88)" },
  scroll: { paddingHorizontal: 16, paddingBottom: 28, alignItems: "stretch" },
  banner: {
    backgroundColor: "#FFF1D6",
    color: colors.ink,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: chocolate,
    padding: 12,
    marginBottom: 12,
    overflow: "hidden",
  },
  pityCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: chocolate,
    padding: 12,
    marginBottom: 8,
    ...sticker,
  },
  pityLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pityLabel: { color: colors.inkSoft, fontSize: 13 },
  pityCount: { color: colors.ink, fontSize: 13 },
  track: { height: 10, borderRadius: 8, backgroundColor: "#F3E6D4", marginTop: 8, overflow: "hidden", borderWidth: 1, borderColor: "#E4CDB8" },
  fill: { height: 10, borderRadius: 8, backgroundColor: "#C9A0E8" },
  pityHint: { color: colors.inkSoft, fontSize: 12, marginTop: 6 },
  lane: { width: "100%", overflow: "hidden" },
  pickerScroll: { flexGrow: 0, maxWidth: "100%" },
  picker: { gap: 8, paddingVertical: 6, paddingRight: 8 },
  boxCard: {
    width: 108,
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: "#E4CDB8",
    padding: 8,
    alignItems: "center",
  },
  boxCardOn: { borderColor: chocolate, backgroundColor: "#FFF4F8", ...sticker },
  boxName: { color: chocolate, fontSize: 13, marginTop: 4 },
  boxCost: { color: colors.ink, fontSize: 11, marginTop: 1 },
  boxOdds: { color: colors.inkSoft, fontSize: 10, marginTop: 2, textAlign: "center" },
  mini: {
    width: 36,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: chocolate,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  miniRibbon: { position: "absolute", width: 6, top: 0, bottom: 0, backgroundColor: "rgba(255,255,255,0.7)" },
  helper: { textAlign: "center", color: colors.ink, marginTop: 8, fontSize: 14 },
  oddsText: { textAlign: "center", color: colors.inkSoft, fontSize: 12, marginTop: 6, lineHeight: 18 },
  streakCard: {
    marginTop: 14,
    backgroundColor: "#FFFCF8",
    borderRadius: 22,
    borderWidth: 3,
    borderColor: chocolate,
    padding: 12,
    ...sticker,
  },
  days: { flexDirection: "row", gap: 4, marginTop: 10 },
  day: {
    flex: 1,
    minWidth: 0,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E4CDB8",
    backgroundColor: "#FFF6EE",
    alignItems: "center",
    paddingVertical: 6,
  },
  dayOn: { backgroundColor: "#F8D0D8", borderColor: "#E9899A" },
  dayNext: { borderColor: chocolate, backgroundColor: "#FFF4D2" },
  dayNum: { color: chocolate, fontSize: 13 },
  dayPay: { color: colors.inkSoft, fontSize: 9, marginTop: 1 },
  extra: {
    marginTop: 10,
    minHeight: 44,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: chocolate,
    backgroundColor: colors.card,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  extraReady: { backgroundColor: "#FFF4D2" },
  extraText: { color: colors.ink, fontSize: 14, textAlign: "center" },
  tip: {
    marginTop: 12,
    backgroundColor: "#E3F2FC",
    borderRadius: 18,
    borderWidth: 3,
    borderColor: "#1D6394",
    padding: 12,
  },
  tipTitle: { color: "#1D6394", fontSize: 15 },
  tipCopy: { color: colors.ink, fontSize: 13, marginTop: 4, lineHeight: 18 },
  tipRow: { flexDirection: "row", gap: 8, marginTop: 10 },
  tipButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: "center",
    backgroundColor: "rgba(255, 252, 248, 0.7)",
  },
  tipButtonMain: { backgroundColor: colors.card },
  tipButtonText: { color: colors.ink, fontSize: 14 },
  recent: { marginTop: 16 },
  recentLabel: { color: colors.inkSoft, fontSize: 13, marginBottom: 8 },
  recentRow: { gap: 8, paddingRight: 8 },
  recentChip: {
    width: 84,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 3,
    padding: 6,
    alignItems: "center",
  },
  recentArt: { width: 64, height: 64 },
  recentName: { color: colors.ink, fontSize: 11, marginTop: 2 },
  emptyHint: { textAlign: "center", color: colors.inkSoft, marginTop: 22, fontSize: 14 },
  squish: {
    marginTop: 10,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: chocolate,
    paddingVertical: 12,
    alignItems: "center",
    overflow: "hidden",
  },
  squishGloss: {
    position: "absolute",
    top: 4,
    left: 18,
    right: 18,
    height: 10,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.28)",
  },
  squishText: { color: "#FFFCF8", fontSize: 18 },
});
