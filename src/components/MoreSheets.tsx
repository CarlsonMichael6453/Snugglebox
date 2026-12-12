import { useMemo, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { GAME_NAME, RATES, TIER_LABEL } from "@/config";
import { creatureById, mochiById } from "@/data/creatures";
import { GOALS, albumStats, goalById, goalProgress, type GameState, type Goal } from "@/game/logic";
import { decodeSave, encodeSave, saveCodeProblem } from "@/game/saveCode";
import { copyText, shareText, webHome, type WebHome } from "@/game/share";
import { CreatureArt } from "@/components/CreatureArt";
import { useGame, useType } from "@/state/GameContext";
import { colors, tierStyle } from "@/theme";

function Scrim({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <View style={styles.scrim}>
      <Pressable style={styles.scrimHit} onPress={onClose} accessibilityLabel="Close" />
      {children}
    </View>
  );
}

function goalCount(goal: Goal, progress: number): string {
  return goal.measure === "album" ? `${progress}% of ${goal.target}%` : `${progress}/${goal.target}`;
}

/** One-time goals with their rewards. Reached goals sit on top, waiting to be collected. */
export function GoalsSheet() {
  const game = useGame();
  const type = useType();
  const state = game.state;
  const rows = GOALS.map((goal, index) => {
    const claimed = state.goalsClaimed.includes(goal.id);
    const progress = goalProgress(goal, state);
    const ready = !claimed && progress >= goal.target;
    return { goal, claimed, progress, ready, order: (ready ? 0 : claimed ? 2000 : 1000) + index };
  }).sort((a, b) => a.order - b.order);
  const collected = rows.filter((row) => row.claimed).length;

  return (
    <Scrim onClose={() => game.setOverlay(null)}>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheet}>
        <Text style={[styles.title, { fontFamily: type.display }]}>Goals</Text>
        <Text style={[styles.copy, { fontFamily: type.body }]}>
          Little wins that pay stardust. {collected} of {GOALS.length} collected.
        </Text>
        {rows.map(({ goal, claimed, progress, ready }) => (
          <View key={goal.id} style={[styles.goal, ready && styles.goalReady, claimed && styles.goalDone]}>
            <View style={styles.goalTop}>
              <Text style={[styles.goalTitle, { fontFamily: type.strong }]}>{goal.title}</Text>
              <Text style={[styles.goalReward, { fontFamily: type.strong }]}>✦ {goal.reward}</Text>
            </View>
            {claimed ? (
              <Text style={[styles.goalMeta, { fontFamily: type.body }]}>Collected</Text>
            ) : ready ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Collect ${goal.reward} stardust for ${goal.title}`}
                onPress={() => game.claimGoal(goal.id)}
                style={styles.collect}
              >
                <Text style={[styles.collectText, { fontFamily: type.display }]}>Collect ✦ {goal.reward}</Text>
              </Pressable>
            ) : (
              <View style={styles.goalProgress}>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${(progress / goal.target) * 100}%` }]} />
                </View>
                <Text style={[styles.goalMeta, { fontFamily: type.body }]}>{goalCount(goal, progress)}</Text>
              </View>
            )}
          </View>
        ))}
        <Pressable accessibilityRole="button" style={styles.primary} onPress={() => game.setOverlay(null)}>
          <Text style={[styles.primaryText, { fontFamily: type.display }]}>Done</Text>
        </Pressable>
      </ScrollView>
    </Scrim>
  );
}

const MILESTONES: Record<string, { title: string; body: string }> = {
  "album-25": { title: "A quarter of the album!", body: "The box is proud of you. Here is a little thank-you." },
  "album-50": { title: "Halfway there!", body: "Half of the album is full of friends." },
  "album-75": { title: "Three quarters full!", body: "Only the shyest friends are still hiding." },
  "album-100": {
    title: "Album complete!",
    body: "Every friend, every look, every Mochi color. You found them all.",
  },
};

/** The little party when a pull fills the album to a quarter, half, three quarters or all the way. */
export function MilestoneSheet({ goalId }: { goalId: string }) {
  const game = useGame();
  const type = useType();
  const goal = goalById(goalId);
  if (!goal) return null;
  const words = MILESTONES[goal.id] ?? { title: goal.title, body: "A goal is ready to collect." };
  const claimed = game.state.goalsClaimed.includes(goal.id);
  return (
    <Scrim onClose={() => game.setOverlay(null)}>
      <View style={[styles.sheet, styles.party]}>
        <Text style={[styles.sparkRow, { fontFamily: type.display }]}>✦  ✦  ✦</Text>
        <Text style={[styles.title, { fontFamily: type.display }]}>{words.title}</Text>
        <Text style={[styles.copy, { fontFamily: type.body }]}>{words.body}</Text>
        <Pressable
          accessibilityRole="button"
          style={styles.primary}
          onPress={() => {
            if (!claimed) game.claimGoal(goal.id);
            game.setOverlay(null);
          }}
        >
          <Text style={[styles.primaryText, { fontFamily: type.display }]}>
            {claimed ? "Lovely" : `Collect ✦ ${goal.reward}`}
          </Text>
        </Pressable>
      </View>
    </Scrim>
  );
}

/** What a locked album square says when it is tapped. */
export function MysterySheet({ creatureId, colorId }: { creatureId?: string; colorId?: string }) {
  const game = useGame();
  const type = useType();
  const creature = creatureId ? creatureById(creatureId) : undefined;
  const color = colorId ? mochiById(colorId) : undefined;
  if (!creature && !color) return null;
  const rate = creature ? RATES.find((item) => item.tier === creature.tier) : undefined;
  const palette = creature ? tierStyle[creature.tier] : undefined;
  return (
    <Scrim onClose={() => game.setOverlay(null)}>
      <View style={styles.sheet}>
        {creature && palette ? (
          <View style={[styles.badge, { backgroundColor: palette.bg }]}>
            <Text style={[styles.badgeText, { color: palette.fg, fontFamily: type.strong }]}>
              {TIER_LABEL[creature.tier]}
            </Text>
          </View>
        ) : null}
        {creature ? (
          <CreatureArt creatureId={creature.id} pose={1} locked style={styles.mysteryArt} />
        ) : (
          <CreatureArt colorId={color?.id} locked style={styles.mysteryArt} />
        )}
        <Text style={[styles.title, { fontFamily: type.display }]}>{creature ? "Not met yet" : "Not baked yet"}</Text>
        <Text style={[styles.copy, { fontFamily: type.body }]}>
          {creature
            ? `${creature.name} is still in the box. ${TIER_LABEL[creature.tier]} friends come out of about ${Math.round(
                (rate?.chance ?? 0) * 100,
              )} in every 100 boxes.`
            : color?.rare
              ? `${color.name} is a rare Mochi color. Every Mochi Bun rolls a color, and this one doesn't come along often.`
              : `Every Mochi Bun rolls a color. ${color?.name ?? "This one"} hasn't come out of the oven yet.`}
        </Text>
        <Pressable accessibilityRole="button" style={styles.primary} onPress={() => game.setOverlay(null)}>
          <Text style={[styles.primaryText, { fontFamily: type.display }]}>Okay</Text>
        </Pressable>
      </View>
    </Scrim>
  );
}

function homeTip(home: WebHome): string {
  if (home === "iphone") {
    return (
      "For the safest spot, add " +
      GAME_NAME +
      " to your Home Screen: tap the Share button in Safari, then Add to Home Screen. " +
      "It opens like an app. The Home Screen copy starts empty, so copy your save code first and paste it in there."
    );
  }
  if (home === "android") {
    return (
      "For the safest spot, add " +
      GAME_NAME +
      " to your Home screen: open the browser menu and tap Add to Home screen or Install app. It opens like an app."
    );
  }
  if (home === "computer") {
    return "Your pals live in this browser. Clearing the browser's site data clears them too, and a save code brings them back.";
  }
  if (home === "installed") {
    return `${GAME_NAME} is on your Home Screen, which keeps your pals safe. A save code moves them to a new phone.`;
  }
  return "Your pals live on this device. A save code brings them back on a new one.";
}

/** Save code out, save code in. Everything stays on the device; nothing is sent anywhere. */
export function BackupSheet() {
  const game = useGame();
  const type = useType();
  const code = useMemo(() => encodeSave(game.state), [game.state]);
  const [note, setNote] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState<GameState | null>(null);
  const home = useMemo(() => webHome(), []);
  const web = Platform.OS === "web";

  const handOver = () => {
    if (web) {
      void copyText(code).then((ok) =>
        setNote(ok ? "On your clipboard. Paste it somewhere safe." : "Couldn't copy it. Select the code above and copy it by hand."),
      );
      return;
    }
    void shareText(code).then((result) => {
      if (result === "shared") setNote("Keep it somewhere safe, like a note to yourself.");
      else if (result === "failed") setNote("Couldn't open the share sheet. Try again in a moment.");
    });
  };

  const check = () => {
    const result = decodeSave(draft);
    if (!result.ok) {
      setProblem(saveCodeProblem(result.reason));
      return;
    }
    setProblem(null);
    setPending(result.state);
  };

  if (pending) {
    const stats = albumStats(pending);
    const owner = pending.playerName || game.state.playerName;
    return (
      <Scrim>
        <View style={styles.sheet}>
          <Text style={[styles.title, { fontFamily: type.display }]}>Bring these pals back?</Text>
          <Text style={[styles.copy, { fontFamily: type.body }]}>
            {owner}'s box has {stats.discovered} of {stats.creatureTotal} friends and ✦ {pending.stardust}. It replaces
            the collection on this device, and that can't be undone.
          </Text>
          <Pressable accessibilityRole="button" style={styles.primary} onPress={() => game.restoreSave(pending)}>
            <Text style={[styles.primaryText, { fontFamily: type.display }]}>Bring them back</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => setPending(null)}>
            <Text style={[styles.secondaryText, { fontFamily: type.strong }]}>Keep what's here</Text>
          </Pressable>
        </View>
      </Scrim>
    );
  }

  return (
    <Scrim onClose={() => game.setOverlay(null)}>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheet} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { fontFamily: type.display }]}>Keep your pals safe</Text>
        <Text style={[styles.copy, { fontFamily: type.body }]}>{homeTip(home)}</Text>

        <Text style={[styles.label, { fontFamily: type.strong }]}>Your save code</Text>
        <TextInput
          value={code}
          editable={false}
          multiline
          selectTextOnFocus
          accessibilityLabel="Your save code"
          style={[styles.codeBox, { fontFamily: type.body }]}
        />
        <Pressable accessibilityRole="button" style={styles.secondary} onPress={handOver}>
          <Text style={[styles.secondaryText, { fontFamily: type.strong }]}>{web ? "Copy code" : "Share code"}</Text>
        </Pressable>
        {note ? <Text style={[styles.note, { fontFamily: type.body }]}>{note}</Text> : null}

        <Text style={[styles.label, { fontFamily: type.strong }]}>Have a code already?</Text>
        <TextInput
          value={draft}
          onChangeText={(value) => {
            setDraft(value);
            if (problem) setProblem(null);
          }}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste a save code"
          placeholderTextColor="#C4A894"
          accessibilityLabel="Paste a save code"
          style={[styles.codeBox, styles.codeInput, { fontFamily: type.body }]}
        />
        {problem ? <Text style={[styles.problem, { fontFamily: type.body }]}>{problem}</Text> : null}
        <Pressable
          accessibilityRole="button"
          disabled={!draft.trim()}
          style={[styles.secondary, !draft.trim() && styles.off]}
          onPress={check}
        >
          <Text style={[styles.secondaryText, { fontFamily: type.strong }]}>Bring my pals back</Text>
        </Pressable>

        <Pressable accessibilityRole="button" style={styles.primary} onPress={() => game.setOverlay(null)}>
          <Text style={[styles.primaryText, { fontFamily: type.display }]}>Done</Text>
        </Pressable>
      </ScrollView>
    </Scrim>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(74, 49, 40, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    zIndex: 20,
  },
  scrimHit: { ...StyleSheet.absoluteFill },
  sheet: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: colors.card,
    borderRadius: 28,
    padding: 18,
  },
  sheetScroll: { width: "100%", maxWidth: 440, maxHeight: "86%" },
  party: { alignItems: "center", borderWidth: 3, borderColor: "#FFD15C" },
  sparkRow: { color: colors.gold, fontSize: 30, textAlign: "center" },
  title: { color: colors.ink, fontSize: 28, textAlign: "center", marginTop: 4 },
  copy: { color: colors.inkSoft, fontSize: 15, textAlign: "center", marginTop: 8, lineHeight: 21 },
  label: { color: colors.ink, fontSize: 15, marginTop: 16 },
  note: { color: "#3E6B4A", fontSize: 13, textAlign: "center", marginTop: 8 },
  problem: { color: "#8E3A4A", fontSize: 13, textAlign: "center", marginTop: 8 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" },
  badgeText: { fontSize: 12, letterSpacing: 0.4 },
  mysteryArt: { width: 180, height: 180, alignSelf: "center" },
  primary: {
    width: "100%",
    backgroundColor: colors.coralDeep,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 14,
  },
  primaryText: { color: "#FFFCF8", fontSize: 18 },
  secondary: {
    width: "100%",
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#F6EFE6",
    marginTop: 10,
  },
  secondaryText: { color: colors.ink, fontSize: 16 },
  off: { opacity: 0.55 },
  codeBox: {
    marginTop: 8,
    backgroundColor: "#FFF9F4",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    // 16 or bigger, or an iPhone zooms the whole page in when the box is tapped.
    fontSize: 16,
    lineHeight: 20,
    color: colors.ink,
    height: 96,
    textAlignVertical: "top",
  },
  codeInput: { borderWidth: 2, borderColor: "#F3C9D4", height: 76 },
  goal: {
    marginTop: 10,
    backgroundColor: "#FFF9F4",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  goalReady: { backgroundColor: "#FFF4D2", borderColor: "#F0D48A" },
  goalDone: { opacity: 0.6 },
  goalTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  goalTitle: { color: colors.ink, fontSize: 15, flexShrink: 1 },
  goalReward: { color: "#8A5A00", fontSize: 14 },
  goalProgress: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
  goalMeta: { color: colors.inkSoft, fontSize: 12, marginTop: 4 },
  track: { flex: 1, height: 8, borderRadius: 8, backgroundColor: "#F3E6D4", overflow: "hidden" },
  fill: { height: 8, borderRadius: 8, backgroundColor: colors.coral },
  collect: {
    marginTop: 8,
    backgroundColor: "#3E6B4A",
    borderRadius: 14,
    paddingVertical: 9,
    alignItems: "center",
  },
  collectText: { color: "#FFFCF8", fontSize: 16 },
});
