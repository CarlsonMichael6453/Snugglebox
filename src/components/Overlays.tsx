import { useRef, useState, type ReactNode } from "react";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  BOX_COST,
  DAILY_GIFT,
  DUPE_STARDUST,
  FREE_BOX_COOLDOWN_MS,
  GAME_NAME,
  MOCHI_COLOR_PITY,
  NEW_FRIEND_BONUS,
  PITY_THRESHOLD,
  RATES,
  SNUGGLE_DUST,
  SNUGGLES_PER_DAY,
  SPARKLE_DUST,
  SPECIAL_VARIANT_NAME,
  TIER_LABEL,
  TIERS,
} from "@/config";
import { MOCHI_COLORS, creatureById, mochiById } from "@/data/creatures";
import { PAL_VARIANTS, variantById } from "@/data/variants";
import { glimmerKeyFor } from "@/game/collectibles";
import { GlimmerBadge } from "@/components/GlimmerAura";
import { ACCESSORIES, SHOP_ACCESSORIES, accessoryUnlocked, isShopAccessory } from "@/game/accessories";
import { clampName, glimmerVisible, openTerms, rareColorShare, sanitizeName, snugglesLeft, type Pose } from "@/game/logic";
import { shareCardNote, sharePalCard } from "@/game/shareCard";
import { canBuzz } from "@/game/share";
import { CuteIcon } from "@/components/CuteIcon";
import { PalArt } from "@/components/PalArt";
import { CreatureArt } from "@/components/CreatureArt";
import { EnjoyPrompt, FeedbackSheet } from "@/components/FeedbackSheet";
import { BackupSheet, GoalsSheet, MilestoneSheet, MysterySheet } from "@/components/MoreSheets";
import { useGame, useType } from "@/state/GameContext";
import { chocolate, colors, sticker, tierStyle } from "@/theme";

const USE_NATIVE_DRIVER = Platform.OS !== "web";

// On the web the switch thumb is teal unless it is told otherwise.
const switchLook = {
  trackColor: { true: colors.coral, false: "#E4D3C2" },
  thumbColor: "#FFFCF8",
  ...(Platform.OS === "web" ? ({ activeThumbColor: "#FFFCF8" } as object) : null),
};

function Scrim({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <View style={styles.scrim}>
      <Pressable style={styles.scrimHit} onPress={onClose} accessibilityLabel="Close" />
      {children}
    </View>
  );
}

export function GameOverlays() {
  const game = useGame();
  return (
    <>
      {game.phase === "reveal" && game.presentation ? <RevealCard /> : null}
      {game.overlay?.kind === "detail" ? <DetailSheet creatureId={game.overlay.creatureId} /> : null}
      {game.overlay?.kind === "color" ? <ColorSheet colorId={game.overlay.colorId} /> : null}
      {game.overlay?.kind === "settings" ? <SettingsSheet /> : null}
      {game.overlay?.kind === "rates" ? <RatesSheet /> : null}
      {game.overlay?.kind === "reset" ? <ResetSheet /> : null}
      {game.overlay?.kind === "enjoy" ? <EnjoyPrompt /> : null}
      {game.overlay?.kind === "feedback" ? <FeedbackSheet initialThumb={game.overlay.thumb} /> : null}
      {game.overlay?.kind === "goals" ? <GoalsSheet /> : null}
      {game.overlay?.kind === "backup" ? <BackupSheet /> : null}
      {game.overlay?.kind === "milestone" ? <MilestoneSheet goalId={game.overlay.goalId} /> : null}
      {game.overlay?.kind === "mystery" ? (
        <MysterySheet creatureId={game.overlay.creatureId} colorId={game.overlay.colorId} />
      ) : null}
    </>
  );
}

function RevealCard() {
  const game = useGame();
  const type = useType();
  const card = game.presentation;
  const { height } = useWindowDimensions();
  const [shareNote, setShareNote] = useState<string | null>(null);
  if (!card) return null;
  const creature = creatureById(card.creatureId);
  const color = card.mochiColorId ? mochiById(card.mochiColorId) : undefined;
  const flavor = card.variantId ? variantById(card.creatureId, card.variantId) : undefined;
  const flavorArt = flavor && !flavor.classic ? flavor.art : undefined;
  const flavorLabel = color?.name ?? flavor?.name;
  const style = tierStyle[card.tier];
  const duplicate = !card.isNewCreature && !card.isNewPose && !card.isNewColor;
  const terms = openTerms(game.state, game.now);
  const affordable = terms.ok;
  // Keep the actions outside the scroll area, even after rotation or text scaling.
  const artSize = Math.round(Math.max(110, Math.min(220, height - 350)));

  const share = () => {
    game.tap();
    void sharePalCard({
      creatureId: card.creatureId,
      pose: card.pose,
      mochiColorId: card.mochiColorId,
      tier: card.tier,
      name: creature?.name ?? "Friend",
      look: [
        card.glimmer ? `✨ ${SPECIAL_VARIANT_NAME}` : "",
        flavorLabel ?? `Look ${card.pose} of 2`,
      ].filter(Boolean).join(" · "),
      variantArt: flavorArt,
      glimmer: card.glimmer,
      owner: game.state.playerName,
      accessoryId: game.state.accessories[card.creatureId],
    }).then((result) => setShareNote(shareCardNote(result)));
  };

  return (
    <View style={styles.scrim}>
      <View style={[styles.reveal, { borderColor: style.glow }]}>
        <ScrollView style={styles.revealScroll} contentContainerStyle={styles.revealContent}>
          <View style={[styles.badge, { backgroundColor: style.bg }]}>
            <Text style={[styles.badgeText, { color: style.fg, fontFamily: type.strong }]}>{TIER_LABEL[card.tier]}</Text>
          </View>
          {card.glimmer ? (
            <PalArt
              creatureId={card.creatureId}
              pose={card.pose}
              colorId={card.mochiColorId}
              variantArt={flavorArt}
              glimmer
              accessoryId={game.state.accessories[card.creatureId]}
              style={{ width: artSize, height: artSize, borderRadius: 24 }}
            />
          ) : (
            <LinearGradient
              colors={["#FFF8F4", style.glow, "#F6E8FF"]}
              style={[styles.glowWell, { width: artSize, height: artSize }]}
            >
              <PalArt
                creatureId={card.creatureId}
                pose={card.pose}
                colorId={card.mochiColorId}
                variantArt={flavorArt}
                accessoryId={game.state.accessories[card.creatureId]}
                style={styles.revealArtFill}
              />
            </LinearGradient>
          )}
          {card.glimmer ? <GlimmerBadge /> : null}
          <Text style={[styles.revealName, { fontFamily: type.display }]}>{creature?.name}</Text>
          <Text style={[flavorLabel ? styles.colorName : styles.look, { fontFamily: flavorLabel ? type.strong : type.body }]}>
            {flavorLabel ? `${flavorLabel}${color?.rare ? "  ✦" : ""}` : `Look ${card.pose} of 2`}
          </Text>
          <Text style={[styles.description, { fontFamily: type.body }]}>{creature?.description}</Text>
          <View style={[styles.banner, { backgroundColor: duplicate ? "#FFF4D2" : "#E7F2E6" }]}>
            <Text style={[styles.bannerText, { fontFamily: type.strong, color: duplicate ? "#8A5A00" : "#3E6B4A" }]}>
              {card.headline}   ✦ +{card.stardustGained}
            </Text>
          </View>
        </ScrollView>
        <View style={styles.revealActions}>
          <Pressable accessibilityRole="button" style={styles.secondary} onPress={game.dismissReveal}>
            <Text style={[styles.secondaryText, { fontFamily: type.strong }]}>Sweet</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={[styles.primary, !affordable && styles.ctaOff]}
            disabled={!affordable}
            onPress={game.openAnother}
          >
            <Text style={[styles.primaryText, { fontFamily: type.display }]}>
              {affordable ? "Open another" : `Need ✦ ${terms.cost}`}
            </Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Share this friend" onPress={share} style={styles.shareLink}>
          <Text style={[styles.shareText, { fontFamily: type.strong }]}>{shareNote ?? "Share"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function FlavorRow({ creatureId }: { creatureId: string }) {
  const game = useGame();
  const type = useType();
  const flavors = PAL_VARIANTS[creatureId] ?? [];
  if (flavors.length === 0) return null;
  const ownedFocus = flavors.find((item) => item.id === game.state.focus[creatureId] && (game.state.variants[creatureId]?.[item.id] ?? 0) > 0)
    ?? flavors.find((item) => (game.state.variants[creatureId]?.[item.id] ?? 0) > 0);
  const sparkKey = glimmerKeyFor(creatureId, ownedFocus?.id);
  const canSpark = game.state.glimmers.includes(sparkKey);
  const regular = !glimmerVisible(game.state, sparkKey);
  return (
    <View style={styles.flavorBlock}>
      <View style={styles.poseRow}>
        {flavors.map((flavor) => {
          const owned = (game.state.variants[creatureId]?.[flavor.id] ?? 0) > 0;
          const on = ownedFocus?.id === flavor.id;
          return (
            <Pressable
              key={flavor.id}
              accessibilityRole="button"
              disabled={!owned}
              onPress={() => game.focusFlavor(creatureId, flavor.id)}
              style={[styles.poseButton, on && styles.poseButtonOn, !owned && styles.accessoryLocked]}
            >
              <Text style={[styles.poseText, { fontFamily: type.body }]}>
                {flavor.name}
                {owned ? "" : " · hidden"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {canSpark ? (
        <View style={styles.poseRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => game.showRegular(sparkKey, false)}
            style={[styles.poseButton, !regular && styles.poseButtonOn]}
          >
            <Text style={[styles.poseText, { fontFamily: type.body }]}>✨ {SPECIAL_VARIANT_NAME}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => game.showRegular(sparkKey, true)}
            style={[styles.poseButton, regular && styles.poseButtonOn]}
          >
            <Text style={[styles.poseText, { fontFamily: type.body }]}>Regular</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function DetailSheet({ creatureId }: { creatureId: string }) {
  const game = useGame();
  const type = useType();
  const creature = creatureById(creatureId);
  const progress = game.state.creatures[creatureId];
  const [pose, setPose] = useState<Pose>(progress?.poses.includes(1) ? 1 : 2);
  const [mochiPick, setMochiPick] = useState<string | null>(null);
  const [thanks, setThanks] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const squish = useRef(new Animated.Value(1)).current;
  if (!creature || !progress) return null;
  const owned = progress.poses.includes(pose);
  const flavors = PAL_VARIANTS[creature.id] ?? [];
  const focused = flavors.find((item) => item.id === game.state.focus[creature.id] && (game.state.variants[creature.id]?.[item.id] ?? 0) > 0)
    ?? flavors.find((item) => (game.state.variants[creature.id]?.[item.id] ?? 0) > 0);
  const flavorArt = focused && !focused.classic ? focused.art : undefined;
  const mochiColorId = creature.id === "mochi-bun"
    ? mochiPick ?? MOCHI_COLORS.find((color) => (game.state.mochiColors[color.id] ?? 0) > 0)?.id
    : undefined;
  const sparkKey = mochiColorId
    ? glimmerKeyFor(creature.id, undefined, mochiColorId)
    : focused
      ? glimmerKeyFor(creature.id, focused.id)
      : glimmerKeyFor(creature.id);
  const sparkling = glimmerVisible(game.state, sparkKey);
  const palette = tierStyle[creature.tier];
  const left = snugglesLeft(game.state, game.now);

  const snuggle = () => {
    const gained = game.snuggle(creature.id);
    setThanks(gained > 0 ? `${creature.name} loved that. ✦ +${gained}` : `${creature.name} loved that.`);
    squish.setValue(1);
    Animated.sequence([
      Animated.timing(squish, { toValue: 0.9, duration: 90, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.spring(squish, { toValue: 1, friction: 3, tension: 140, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  };

  const wearables = [...ACCESSORIES, ...SHOP_ACCESSORIES]
    .map((item) => {
      const unlocked = isShopAccessory(item.id)
        ? game.state.cosmetics.includes(item.id)
        : accessoryUnlocked(item.id, game.state.bonds[creature.id] ?? 0);
      const wearing = game.state.accessories[creature.id] === item.id;
      const lockedLabel = "hearts" in item ? `${item.hearts} ${item.hearts === 1 ? "heart" : "hearts"}` : "Shop";
      return { item, unlocked, wearing, lockedLabel };
    })
    .sort((a, b) => Number(b.unlocked) - Number(a.unlocked));

  return (
    <Scrim onClose={() => game.setOverlay(null)}>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheet}>
        <Animated.View style={{ transform: [{ scale: squish }], alignSelf: "center" }}>
          {sparkling ? (
            <PalArt
              creatureId={creature.id}
              pose={pose}
              colorId={mochiColorId}
              variantArt={flavorArt}
              glimmer
              locked={!owned && !focused}
              accessoryId={game.state.accessories[creature.id]}
              style={styles.detailGlow}
            />
          ) : (
            <LinearGradient colors={["#FFF8F4", palette.glow, "#F6E8FF"]} style={styles.detailGlow}>
              <PalArt
                creatureId={creature.id}
                pose={pose}
                colorId={mochiColorId}
                variantArt={flavorArt}
                locked={!owned && !focused}
                accessoryId={game.state.accessories[creature.id]}
                style={styles.detailArt}
              />
            </LinearGradient>
          )}
        </Animated.View>
        {sparkling ? <GlimmerBadge /> : null}
        <View style={[styles.badge, { backgroundColor: palette.bg, alignSelf: "center", marginTop: 8 }]}>
          <Text style={[styles.badgeText, { color: palette.fg, fontFamily: type.strong }]}>{TIER_LABEL[creature.tier]}</Text>
        </View>
        <Text style={[styles.revealName, { fontFamily: type.display }]}>{creature.name}</Text>
        <FlavorRow creatureId={creature.id} />
        {creature.id === "mochi-bun" ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.accessoryStrip}>
            {MOCHI_COLORS.map((color) => {
              const count = game.state.mochiColors[color.id] ?? 0;
              const on = mochiColorId === color.id;
              return (
                <Pressable
                  key={color.id}
                  accessibilityRole="button"
                  disabled={count === 0}
                  onPress={() => setMochiPick(color.id)}
                  style={[styles.accessoryChip, on && styles.accessoryOn, count === 0 && styles.accessoryLocked]}
                >
                  <Text numberOfLines={1} style={[styles.accessoryName, { fontFamily: type.strong }]}>{color.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
        {mochiColorId && game.state.glimmers.includes(glimmerKeyFor(creature.id, undefined, mochiColorId)) ? (
          <View style={styles.poseRow}>
            <Pressable accessibilityRole="button" onPress={() => game.showRegular(sparkKey, false)} style={[styles.poseButton, sparkling && styles.poseButtonOn]}>
              <Text style={[styles.poseText, { fontFamily: type.body }]}>✨ {SPECIAL_VARIANT_NAME}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => game.showRegular(sparkKey, true)} style={[styles.poseButton, !sparkling && styles.poseButtonOn]}>
              <Text style={[styles.poseText, { fontFamily: type.body }]}>Regular</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.poseRow}>
          {([1, 2] as Pose[]).map((look) => (
            <Pressable
              key={look}
              accessibilityRole="button"
              accessibilityState={{ selected: pose === look }}
              onPress={() => {
                if (pose !== look) game.tap();
                setPose(look);
              }}
              style={[styles.poseButton, pose === look && styles.poseButtonOn]}
            >
              <Text style={[styles.poseText, { fontFamily: type.body }]}>
                Look {look}
                {progress.poses.includes(look) ? "" : " · hidden"}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.description, { fontFamily: type.body }]}>{creature.description}</Text>
        <Text style={[styles.look, { fontFamily: type.body }]}>Found {progress.pulls} {progress.pulls === 1 ? "time" : "times"}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Snuggle ${creature.name}`}
          onPress={snuggle}
          style={styles.snuggle}
        >
          <Text style={[styles.snuggleText, { fontFamily: type.display }]}>♥  Snuggle</Text>
        </Pressable>
        <View style={styles.hearts}>
          {ACCESSORIES.map((item) => (
            <CuteIcon key={item.id} name="heart" size={18} color={(game.state.bonds[creature.id] ?? 0) >= item.hearts ? "#E15B7A" : "#E4D3C2"} />
          ))}
        </View>
        <Text style={[styles.snuggleNote, { fontFamily: type.body }]}>
          {thanks ??
            (left > 0
              ? `Your first ${SNUGGLES_PER_DAY} snuggles each day give ✦ ${SNUGGLE_DUST} each.`
              : "Snuggles are always free. The stardust comes back tomorrow.")}
          {thanks && left > 0 ? `  ${left} more with stardust today.` : ""}
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.accessoryStrip}>
          {wearables.map(({ item, unlocked, wearing, lockedLabel }) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={unlocked ? `${wearing ? "Take off" : "Wear"} ${item.name}` : `${item.name}, ${lockedLabel}`}
              disabled={!unlocked}
              onPress={() => game.equipAccessory(creature.id, wearing ? null : item.id)}
              style={[styles.accessoryChip, wearing && styles.accessoryOn, !unlocked && styles.accessoryLocked]}
            >
              <Text numberOfLines={1} style={[styles.accessoryName, { fontFamily: type.strong }]}>{item.name}</Text>
              <Text style={[styles.accessoryMeta, { fontFamily: type.body }]}>
                {unlocked ? (wearing ? "Wearing" : "Wear") : lockedLabel}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Share this friend"
          onPress={() => {
            game.tap();
            void sharePalCard({
              creatureId: creature.id,
              pose,
              tier: creature.tier,
              name: creature.name,
              look: sparkling ? `✨ ${SPECIAL_VARIANT_NAME}` : focused ? focused.name : `Look ${pose} of 2`,
              variantArt: flavorArt,
              glimmer: sparkling,
              owner: game.state.playerName,
              accessoryId: game.state.accessories[creature.id],
            }).then((result) => setShareNote(shareCardNote(result)));
          }}
          style={styles.shareLink}
        >
          <Text style={[styles.shareText, { fontFamily: type.strong }]}>{shareNote ?? "Share"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.primary} onPress={() => game.setOverlay(null)}>
          <Text style={[styles.primaryText, { fontFamily: type.display }]}>Close</Text>
        </Pressable>
      </ScrollView>
    </Scrim>
  );
}

function ColorSheet({ colorId }: { colorId: string }) {
  const game = useGame();
  const type = useType();
  const color = mochiById(colorId);
  const count = game.state.mochiColors[colorId] ?? 0;
  if (!color || count === 0) return null;
  return (
    <Scrim onClose={() => game.setOverlay(null)}>
      <View style={styles.sheet}>
        <LinearGradient colors={["#FFF8F4", "#F6E4FF"]} style={styles.detailGlow}>
          <CreatureArt colorId={color.id} style={styles.detailArt} />
        </LinearGradient>
        <Text style={[styles.revealName, { fontFamily: type.display }]}>{color.name} Mochi</Text>
        <Text style={[styles.description, { fontFamily: type.body }]}>
          {color.rare ? "A rare bake of Mochi Bun." : "One of Mochi Bun's everyday colors."} Found {count}{" "}
          {count === 1 ? "time" : "times"}.
        </Text>
        <Pressable accessibilityRole="button" style={styles.primary} onPress={() => game.setOverlay(null)}>
          <Text style={[styles.primaryText, { fontFamily: type.display }]}>Close</Text>
        </Pressable>
      </View>
    </Scrim>
  );
}

function SettingsSheet() {
  const game = useGame();
  const type = useType();
  const [draft, setDraft] = useState(game.state.playerName);
  const nextName = sanitizeName(draft);
  const canSave = Boolean(nextName) && nextName !== game.state.playerName;
  const saveName = () => {
    if (!canSave) return;
    game.setPlayerName(draft);
    game.setOverlay(null);
  };
  // An iPhone in Safari and most computers can't buzz, so the switch would do nothing there.
  const buzzes = canBuzz();
  return (
    <Scrim onClose={() => game.setOverlay(null)}>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheet} keyboardShouldPersistTaps="handled">
        <Text style={[styles.revealName, { fontFamily: type.display }]}>Settings</Text>
        <Text style={[styles.rowLabel, { fontFamily: type.body, marginTop: 12 }]}>Your name</Text>
        <TextInput
          value={draft}
          onChangeText={(value) => setDraft(clampName(value))}
          onSubmitEditing={saveName}
          maxLength={40}
          placeholder="Your name"
          placeholderTextColor="#C4A894"
          autoCapitalize="words"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="done"
          accessibilityLabel="Your name"
          style={[styles.nameInput, { fontFamily: type.display }]}
        />
        <Pressable
          accessibilityRole="button"
          disabled={!canSave}
          onPress={saveName}
          style={[styles.nameSave, !canSave && styles.ctaOff]}
        >
          <Text style={[styles.primaryText, { fontFamily: type.display }]}>Save name</Text>
        </Pressable>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { fontFamily: type.body }]}>Sound</Text>
          <Switch accessibilityLabel="Sound" value={game.state.soundOn} onValueChange={game.setSound} {...switchLook} />
        </View>
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { fontFamily: type.body }]}>Music</Text>
          <Switch accessibilityLabel="Music" value={game.state.musicOn} onValueChange={game.setMusic} {...switchLook} />
        </View>
        {buzzes ? (
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { fontFamily: type.body }]}>Haptics</Text>
            <Switch accessibilityLabel="Haptics" value={game.state.hapticsOn} onValueChange={game.setHaptics} {...switchLook} />
          </View>
        ) : null}
        <Text style={[styles.description, { fontFamily: type.body }]}>
          {GAME_NAME} keeps everything on this device. A save code is your backup, and it moves your pals to a new
          phone.
        </Text>
        <Pressable accessibilityRole="button" onPress={() => game.setOverlay({ kind: "backup" })} style={styles.backup}>
          <Text style={[styles.secondaryText, { fontFamily: type.strong }]}>Back up your pals</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Feedback"
          onPress={() => game.setOverlay({ kind: "feedback", thumb: null })}
          style={styles.feedback}
        >
          <Text style={[styles.feedbackText, { fontFamily: type.strong }]}>Feedback</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.danger} onPress={() => game.setOverlay({ kind: "reset" })}>
          <Text style={[styles.dangerText, { fontFamily: type.strong }]}>Reset collection</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => game.setOverlay(null)}>
          <Text style={[styles.secondaryText, { fontFamily: type.strong }]}>Done</Text>
        </Pressable>
      </ScrollView>
    </Scrim>
  );
}

function RatesSheet() {
  const game = useGame();
  const type = useType();
  const rareShare = rareColorShare();
  const repeats = MOCHI_COLOR_PITY - 1;
  return (
    <Scrim onClose={() => game.setOverlay(null)}>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheet}>
        <Text style={[styles.revealName, { fontFamily: type.display }]}>Drop rates</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cozy Shop"
          onPress={() => {
            game.setOverlay(null);
            router.push("/shop");
          }}
          style={styles.backup}
        >
          <Text style={[styles.secondaryText, { fontFamily: type.strong }]}>Cozy Shop</Text>
        </Pressable>
        <Text style={[styles.description, { fontFamily: type.body }]}>
          A box costs ✦ {BOX_COST}. Every open sprinkles ✦ {SPARKLE_DUST}, a new friend adds ✦ {NEW_FRIEND_BONUS}, and a
          duplicate adds the amount below. A free box is ready every {Math.round(FREE_BOX_COOLDOWN_MS / 3_600_000)} hours.
        </Text>
        {RATES.map((rate) => (
          <View key={rate.tier} style={styles.rateRow}>
            <Text style={[styles.rateLabel, { fontFamily: type.strong, color: tierStyle[rate.tier].fg }]}>
              {TIER_LABEL[rate.tier]}
            </Text>
            <View style={styles.rateTrack}>
              <View style={[styles.rateFill, { width: `${rate.chance * 100}%`, backgroundColor: tierStyle[rate.tier].glow }]} />
            </View>
            <Text style={[styles.ratePct, { fontFamily: type.body }]}>{Math.round(rate.chance * 100)}%</Text>
          </View>
        ))}
        <Text style={[styles.description, { fontFamily: type.body }]}>
          An Epic or Legendary is promised at least once every {PITY_THRESHOLD} opens. Each Mochi Bun also rolls a color.
          Rainbow, Midnight, and Sakura are about {Math.round(rareShare * 1000) / 10}% of Mochi Buns each. If{" "}
          {repeats === 1 ? "a Mochi Bun brings a color" : `${repeats} Mochi Buns in a row bring colors`} you already have,
          the next one bakes a new color.
        </Text>
        <Text style={[styles.look, { fontFamily: type.body }]}>Duplicate stardust</Text>
        {TIERS.map((tier) => (
          <Text key={tier} style={[styles.rateLine, { fontFamily: type.body }]}>
            {TIER_LABEL[tier]} duplicate · ✦ {DUPE_STARDUST[tier]}
          </Text>
        ))}
        <Text style={[styles.look, { fontFamily: type.body }]}>More ways to get stardust</Text>
        <Text style={[styles.rateLine, { fontFamily: type.body }]}>Today's gift · ✦ {DAILY_GIFT} once a day</Text>
        <Text style={[styles.rateLine, { fontFamily: type.body }]}>Goals · paid once each as your album grows</Text>
        <Text style={[styles.rateLine, { fontFamily: type.body }]}>
          Snuggles · ✦ {SNUGGLE_DUST} each, for the first {SNUGGLES_PER_DAY} a day
        </Text>
        <Pressable accessibilityRole="button" style={styles.primary} onPress={() => game.setOverlay(null)}>
          <Text style={[styles.primaryText, { fontFamily: type.display }]}>Got it</Text>
        </Pressable>
      </ScrollView>
    </Scrim>
  );
}

function ResetSheet() {
  const game = useGame();
  const type = useType();
  return (
    <Scrim>
      <View style={styles.sheet}>
        <Text style={[styles.revealName, { fontFamily: type.display }]}>Send every friend home?</Text>
        <Text style={[styles.description, { fontFamily: type.body }]}>
          This clears your name, the collection, stardust, goals, Epic progress, and the free-box timer. It can't be undone,
          unless you copy your save code first.
        </Text>
        <Pressable accessibilityRole="button" style={styles.backup} onPress={() => game.setOverlay({ kind: "backup" })}>
          <Text style={[styles.secondaryText, { fontFamily: type.strong }]}>Get my save code first</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.danger} onPress={game.resetGame}>
          <Text style={[styles.dangerText, { fontFamily: type.strong }]}>Reset</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => game.setOverlay({ kind: "settings" })}>
          <Text style={[styles.secondaryText, { fontFamily: type.strong }]}>Keep them</Text>
        </Pressable>
      </View>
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
  revealScroll: { width: "100%", flexGrow: 0, flexShrink: 1 },
  revealContent: { alignItems: "center", paddingVertical: 2 },
  reveal: {
    maxHeight: "100%",
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: chocolate,
    padding: 18,
    alignItems: "center",
    ...sticker,
  },
  sheet: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: colors.card,
    borderRadius: 28,
    borderWidth: 4,
    borderColor: chocolate,
    padding: 18,
    ...sticker,
  },
  hearts: { flexDirection: "row", gap: 4, marginTop: 8, justifyContent: "center" },
  accessoryRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 10 },
  accessory: {
    width: "47%",
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#E4CDB8",
    backgroundColor: "#FFF6EE",
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  accessoryStrip: { gap: 8, paddingVertical: 8, paddingRight: 8 },
  accessoryChip: {
    width: 108,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#E4CDB8",
    backgroundColor: "#FFF6EE",
    paddingVertical: 8,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  accessoryOn: { borderColor: chocolate, backgroundColor: "#F8D0D8" },
  accessoryLocked: { opacity: 0.45 },
  accessoryName: { color: colors.ink, fontSize: 13 },
  accessoryMeta: { color: colors.inkSoft, fontSize: 11, marginTop: 2 },
  sheetScroll: { width: "100%", maxWidth: 440, maxHeight: "86%" },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontSize: 12, letterSpacing: 0.4 },
  glowWell: { borderRadius: 28, marginTop: 6, overflow: "hidden" },
  revealArtFill: { width: "100%", height: "100%" },
  detailGlow: { width: 220, height: 220, borderRadius: 28, alignSelf: "center", overflow: "hidden" },
  detailArt: { width: "100%", height: "100%" },
  revealName: { color: colors.ink, fontSize: 30, textAlign: "center", marginTop: 4 },
  colorName: { color: colors.coralDeep, fontSize: 16, marginTop: 2 },
  description: { color: colors.inkSoft, fontSize: 15, textAlign: "center", marginTop: 8, lineHeight: 21 },
  look: { color: colors.ink, fontSize: 13, marginTop: 8 },
  banner: { marginTop: 12, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  bannerText: { fontSize: 15 },
  revealActions: { flexDirection: "row", gap: 10, marginTop: 16, width: "100%" },
  primary: {
    flex: 1,
    backgroundColor: colors.coralDeep,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 12,
    overflow: "hidden",
    borderTopWidth: 3,
    borderTopColor: "rgba(255,255,255,0.45)",
  },
  primaryText: { color: "#FFFCF8", fontSize: 18 },
  ctaOff: { opacity: 0.55 },
  secondary: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#F6EFE6",
    marginTop: 12,
  },
  secondaryText: { color: colors.ink, fontSize: 16 },
  feedback: {
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#F8D0D8",
    marginTop: 12,
  },
  feedbackText: { color: colors.coralDeep, fontSize: 16 },
  backup: {
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#F6EFE6",
    marginTop: 12,
  },
  shareLink: { marginTop: 10, paddingVertical: 6, paddingHorizontal: 16 },
  shareText: { color: colors.coralDeep, fontSize: 15 },
  snuggle: {
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#F8D0D8",
    marginTop: 14,
    overflow: "hidden",
    borderTopWidth: 3,
    borderTopColor: "rgba(255,255,255,0.65)",
  },
  snuggleText: { color: colors.coralDeep, fontSize: 18 },
  snuggleNote: { color: colors.inkSoft, fontSize: 13, textAlign: "center", marginTop: 6 },
  danger: {
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#F8D7DC",
    marginTop: 12,
  },
  dangerText: { color: "#8E3A4A", fontSize: 16 },
  poseRow: { flexDirection: "row", gap: 8, justifyContent: "center", marginTop: 8, flexWrap: "wrap" },
  flavorBlock: { marginTop: 4 },
  poseButton: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: "#F6EFE6" },
  poseButtonOn: { backgroundColor: "#F8D0D8" },
  poseText: { color: colors.ink, fontSize: 13 },
  colorWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center", marginTop: 12 },
  mini: { width: 42, height: 42 },
  miniArt: { width: 42, height: 42 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  rowLabel: { color: colors.ink, fontSize: 16 },
  nameInput: {
    marginTop: 8,
    backgroundColor: "#FFF9F4",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#F3C9D4",
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 20,
    color: colors.ink,
    textAlign: "center",
  },
  nameSave: {
    width: "100%",
    backgroundColor: colors.coralDeep,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 12,
  },
  rateRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  rateLabel: { width: 88, fontSize: 14 },
  rateTrack: { flex: 1, height: 8, borderRadius: 8, backgroundColor: "#F3E6D4", overflow: "hidden" },
  rateFill: { height: 8 },
  ratePct: { width: 40, textAlign: "right", color: colors.ink },
  rateLine: { color: colors.ink, fontSize: 14, marginTop: 4 },
});
