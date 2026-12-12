import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  albumGoalCrossed,
  claimGift as takeGift,
  claimGoal as takeGoal,
  buyCosmetic,
  buyRoom,
  craftPal,
  craftVariant,
  focusVariant,
  setRegularView,
  equipAccessory as wearAccessory,
  forgetFresh,
  healClock,
  initialState,
  performPull,
  sanitizeName,
  selectBox,
  selectRoom,
  setCozyPass as applyCozyPass,
  snuggle as snugglePal,
  toggleShelf as toggleShelfPal,
  type GameState,
  type Presentation,
} from "@/game/logic";
import type { BoxId } from "@/game/boxes";
import {
  defaultFeedbackPrefs,
  shouldOfferRating,
  withPromptShown,
  withSilenced,
  type FeedbackPrefs,
  type Thumb,
} from "@/game/playerFeedback";
import { clearGame, loadFeedbackPrefs, loadGame, saveFeedbackPrefs, saveGame } from "@/game/storage";
import { buzz, initFeedback, playSound, revealSound, setMusic as playMusic } from "@/game/feedback";

export type Phase = "idle" | "shake" | "pop" | "reveal";

export type Overlay =
  | null
  | { kind: "settings" }
  | { kind: "rates" }
  | { kind: "reset" }
  | { kind: "detail"; creatureId: string }
  | { kind: "color"; colorId: string }
  | { kind: "enjoy" }
  | { kind: "feedback"; thumb: Thumb | null }
  | { kind: "goals" }
  | { kind: "backup" }
  | { kind: "milestone"; goalId: string }
  | { kind: "mystery"; creatureId?: string; colorId?: string };

type GameContextValue = {
  ready: boolean;
  saveError: string | null;
  state: GameState;
  phase: Phase;
  presentation: Presentation | null;
  fontsOn: boolean;
  now: number;
  overlay: Overlay;
  setOverlay: (overlay: Overlay) => void;
  /** The soft tap sound, for small presses that have no sound of their own. */
  tap: () => void;
  openBox: () => void;
  skipAnimation: () => void;
  dismissReveal: () => void;
  openAnother: () => void;
  setSound: (on: boolean) => void;
  setHaptics: (on: boolean) => void;
  setMusic: (on: boolean) => void;
  setPlayerName: (name: string) => void;
  resetGame: () => void;
  /** Collects today's gift. Does nothing if it is already collected. */
  claimGift: () => void;
  /** Collects a reached goal. Does nothing if there is nothing to collect. */
  claimGoal: (goalId: string) => void;
  /** Snuggles a friend. Returns the stardust it paid, which is 0 once the day's snuggles are used up. */
  snuggle: (creatureId: string) => number;
  /** Swaps this device's collection for one read from a save code. */
  restoreSave: (incoming: GameState) => void;
  dismissBackupTip: () => void;
  /** Puts a different box on the desk. */
  setBox: (id: BoxId) => void;
  /** Adds or removes a met pal from the playroom shelf. */
  toggleShelf: (creatureId: string) => void;
  /** Wears an unlocked accessory, or clears it when the id is null. */
  equipAccessory: (creatureId: string, accessoryId: string | null) => void;
  /** The little hop sound from the playroom shelf. */
  chirp: () => void;
  craft: (creatureId: string) => void;
  /** Craft one missing flavor of a pal the player has already met. */
  craftFlavor: (creatureId: string, variantId: string) => void;
  focusFlavor: (creatureId: string, variantId: string) => void;
  /** regular true shows the plain finish; false shows the sparkle finish. */
  showRegular: (key: string, regular: boolean) => void;
  buyCosmetic: (id: string) => void;
  buyRoom: (id: string) => void;
  selectRoom: (id: string) => void;
  setCozyPass: (on: boolean) => void;
  /** Opt-in bonus classic box. Does not spend the 4-hour free box. */
  openBonusBox: () => void;
  markSeen: (creatureId?: string, colorId?: string) => void;
  rememberFeedbackSent: () => void;
  dismissRatingForever: () => void;
};

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children, fontsOn }: { children: ReactNode; fontsOn: boolean }) {
  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [state, setState] = useState<GameState>(initialState);
  // While the box shakes and pops, the screens keep showing the game as it
  // was before the pull, so the friend, the stardust and the pity count
  // can't give the surprise away ahead of the reveal card. The pull itself
  // is still saved the moment the box is tapped.
  const [held, setHeld] = useState<GameState | null>(null);
  // Pity, stardust, and the album stay on the pre-pull snapshot until the
  // reveal card has painted. Clearing them in the same tick as Skip made the
  // counter tick a beat before the card was on screen.
  const [economyLive, setEconomyLive] = useState(true);
  const [phase, setPhase] = useState<Phase>("idle");
  const [presentation, setPresentation] = useState<Presentation | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [now, setNow] = useState(() => Date.now());

  const stateRef = useRef(state);
  const phaseRef = useRef(phase);
  const presentationRef = useRef(presentation);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const feedbackPrefsRef = useRef<FeedbackPrefs | null>(null);
  // An album goal reached by a pull waits here until the reveal card is closed.
  const milestoneRef = useRef<string | null>(null);
  // Saving stays off until the load came back clean or the player changes
  // something, so a failed read can never overwrite a good save with a
  // fresh state (see loadGame in src/game/storage.ts).
  const maySaveRef = useRef(false);
  stateRef.current = state;
  phaseRef.current = phase;
  presentationRef.current = presentation;

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  useEffect(() => {
    let cancelled = false;
    void initFeedback();
    void Promise.all([loadGame(), loadFeedbackPrefs()]).then(([loaded, prefs]) => {
      if (cancelled) return;
      feedbackPrefsRef.current = prefs;
      setState(healClock(loaded.state, Date.now()));
      playMusic(loaded.state.musicOn);
      setSaveError(loaded.error);
      maySaveRef.current = loaded.error == null;
      setReady(true);
    });
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cancelled = true;
      clearInterval(clock);
      clearTimers();
    };
  }, [clearTimers]);

  useEffect(() => {
    if (phase !== "reveal") return;
    setEconomyLive(true);
  }, [phase]);

  useEffect(() => {
    if (!ready || !maySaveRef.current) return;
    const handle = setTimeout(() => {
      void saveGame(stateRef.current).catch(() => undefined);
    }, 180);
    return () => clearTimeout(handle);
  }, [state, ready]);

  const playReveal = useCallback((card: Presentation) => {
    const prefs = stateRef.current;
    const duplicate = !card.isNewCreature && !card.isNewPose && !card.isNewColor && !card.isNewVariant && !card.isNewGlimmer;
    playSound(revealSound(card.tier, duplicate), prefs.soundOn);
    if (!duplicate && card.tier !== "common") {
      setTimeout(() => playSound(card.isNewCreature ? "sparkle" : "dupe", stateRef.current.soundOn), 280);
    } else if (duplicate && card.tier === "legendary") {
      setTimeout(() => playSound("dupe", stateRef.current.soundOn), 360);
    }
    void buzz(card.tier === "legendary" || card.isNewCreature ? "success" : "selection", prefs.hapticsOn);
  }, []);

  const openBox = useCallback(() => {
    if (phaseRef.current === "shake" || phaseRef.current === "pop") return;
    maySaveRef.current = true;
    const outcome = performPull(stateRef.current, Math.random, Date.now());
    if (!outcome) {
      playSound("ui", stateRef.current.soundOn);
      return;
    }
    clearTimers();
    const reached = albumGoalCrossed(stateRef.current, outcome.state);
    if (reached) milestoneRef.current = reached.id;
    setEconomyLive(false);
    setHeld(stateRef.current);
    setState(outcome.state);
    setPresentation(outcome.presentation);
    presentationRef.current = outcome.presentation;
    phaseRef.current = "shake";
    setPhase("shake");
    setOverlay(null);
    playSound("shake", outcome.state.soundOn);
    void buzz("light", outcome.state.hapticsOn);

    timers.current.push(
      setTimeout(() => {
        phaseRef.current = "pop";
        setPhase("pop");
        playSound("pop", stateRef.current.soundOn);
        void buzz("medium", stateRef.current.hapticsOn);
      }, 880),
    );
    timers.current.push(
      setTimeout(() => {
        phaseRef.current = "reveal";
        setPhase("reveal");
        const card = presentationRef.current;
        if (card) playReveal(card);
      }, 1280),
    );
  }, [clearTimers, playReveal]);

  const skipAnimation = useCallback(() => {
    if (phaseRef.current !== "shake" && phaseRef.current !== "pop") return;
    clearTimers();
    phaseRef.current = "reveal";
    setPhase("reveal");
    const card = presentationRef.current;
    if (card) playReveal(card);
  }, [clearTimers, playReveal]);

  const persistFeedbackPrefs = useCallback((prefs: FeedbackPrefs) => {
    feedbackPrefsRef.current = prefs;
    void saveFeedbackPrefs(prefs).catch(() => undefined);
  }, []);

  const dismissReveal = useCallback(() => {
    const card = presentationRef.current;
    clearTimers();
    phaseRef.current = "idle";
    setPhase("idle");
    // A freshly reached album goal gets its celebration first. The rating
    // question can wait for another day.
    const goalId = milestoneRef.current;
    milestoneRef.current = null;
    if (goalId && !stateRef.current.goalsClaimed.includes(goalId)) {
      playSound(goalId === "album-100" ? "legendary" : "epic", stateRef.current.soundOn);
      void buzz("success", stateRef.current.hapticsOn);
      setOverlay({ kind: "milestone", goalId });
      return;
    }
    const prefs = feedbackPrefsRef.current;
    if (!card || !prefs) return;
    const now = Date.now();
    if (!shouldOfferRating({ tier: card.tier, totalPulls: stateRef.current.totalPulls, prefs, now })) return;
    persistFeedbackPrefs(withPromptShown(prefs, now));
    setOverlay({ kind: "enjoy" });
  }, [clearTimers, persistFeedbackPrefs]);

  const openAnother = useCallback(() => {
    clearTimers();
    phaseRef.current = "idle";
    setPhase("idle");
    openBox();
  }, [clearTimers, openBox]);

  const setSound = useCallback((on: boolean) => {
    maySaveRef.current = true;
    setState((current) => ({ ...current, soundOn: on }));
    if (on) playSound("ui", true);
  }, []);

  const setHaptics = useCallback((on: boolean) => {
    maySaveRef.current = true;
    setState((current) => ({ ...current, hapticsOn: on }));
    if (on) void buzz("selection", true);
  }, []);

  const setMusic = useCallback((on: boolean) => {
    maySaveRef.current = true;
    setState((current) => ({ ...current, musicOn: on }));
    playMusic(on, true);
  }, []);

  const setPlayerName = useCallback((name: string) => {
    const clean = sanitizeName(name);
    if (!clean) return;
    maySaveRef.current = true;
    setState((current) => ({ ...current, playerName: clean }));
    playSound("ui", stateRef.current.soundOn);
  }, []);

  const resetGame = useCallback(() => {
    maySaveRef.current = true;
    clearTimers();
    phaseRef.current = "idle";
    setPhase("idle");
    setPresentation(null);
    setOverlay(null);
    setHeld(null);
    setEconomyLive(true);
    milestoneRef.current = null;
    // A reset sends the friends home. It doesn't touch how the game sounds.
    const current = stateRef.current;
    const fresh: GameState = {
      ...initialState(),
      soundOn: current.soundOn,
      hapticsOn: current.hapticsOn,
      musicOn: current.musicOn,
    };
    setState(fresh);
    void clearGame();
  }, [clearTimers]);

  const busyNow = () => phaseRef.current === "shake" || phaseRef.current === "pop";

  const claimGift = useCallback(() => {
    if (busyNow()) return;
    const next = takeGift(stateRef.current, Date.now());
    if (!next) return;
    maySaveRef.current = true;
    stateRef.current = next;
    setState(next);
    playSound("sparkle", next.soundOn);
    void buzz("success", next.hapticsOn);
  }, []);

  const claimGoal = useCallback((goalId: string) => {
    if (busyNow()) return;
    const next = takeGoal(stateRef.current, goalId);
    if (!next) return;
    maySaveRef.current = true;
    stateRef.current = next;
    setState(next);
    playSound("sparkle", next.soundOn);
    void buzz("success", next.hapticsOn);
  }, []);

  const snuggle = useCallback((creatureId: string) => {
    // No stardust changes hands while a box is mid-open, so the reveal can't be spoiled.
    if (busyNow()) return 0;
    const result = snugglePal(stateRef.current, creatureId, Date.now());
    playSound("snuggle", stateRef.current.soundOn);
    void buzz("light", stateRef.current.hapticsOn);
    if (result.gained === 0) return 0;
    maySaveRef.current = true;
    stateRef.current = result.state;
    setState(result.state);
    return result.gained;
  }, []);

  const restoreSave = useCallback(
    (incoming: GameState) => {
      maySaveRef.current = true;
      clearTimers();
      phaseRef.current = "idle";
      setPhase("idle");
      setPresentation(null);
      setHeld(null);
      setEconomyLive(true);
      milestoneRef.current = null;
      const current = stateRef.current;
      const next = healClock(
        {
          ...incoming,
          playerName: incoming.playerName || current.playerName,
          soundOn: current.soundOn,
          hapticsOn: current.hapticsOn,
          musicOn: current.musicOn,
          backupTipSeen: true,
        },
        Date.now(),
      );
      stateRef.current = next;
      setState(next);
      setOverlay(null);
      playSound("sparkle", next.soundOn);
    },
    [clearTimers],
  );

  const setBox = useCallback((id: BoxId) => {
    if (busyNow()) return;
    maySaveRef.current = true;
    setState((current) => selectBox(current, id));
    playSound("tap", stateRef.current.soundOn);
  }, []);

  const toggleShelf = useCallback((creatureId: string) => {
    if (busyNow()) return;
    maySaveRef.current = true;
    setState((current) => toggleShelfPal(current, creatureId));
    playSound("tap", stateRef.current.soundOn);
  }, []);

  const equipAccessory = useCallback((creatureId: string, accessoryId: string | null) => {
    if (busyNow()) return;
    maySaveRef.current = true;
    setState((current) => wearAccessory(current, creatureId, accessoryId));
    playSound("tap", stateRef.current.soundOn);
  }, []);

  const chirp = useCallback(() => {
    playSound("snuggle", stateRef.current.soundOn);
    void buzz("light", stateRef.current.hapticsOn);
  }, []);

  const craft = useCallback((creatureId: string) => {
    if (phaseRef.current === "shake" || phaseRef.current === "pop") return;
    const outcome = craftPal(stateRef.current, creatureId, Date.now());
    if (!outcome) return;
    maySaveRef.current = true;
    clearTimers();
    stateRef.current = outcome.state;
    setState(outcome.state);
    setHeld(null);
    setEconomyLive(true);
    setPresentation(outcome.presentation);
    presentationRef.current = outcome.presentation;
    phaseRef.current = "reveal";
    setPhase("reveal");
    setOverlay(null);
    playReveal(outcome.presentation);
  }, [clearTimers, playReveal]);

  const craftFlavor = useCallback((creatureId: string, variantId: string) => {
    if (phaseRef.current === "shake" || phaseRef.current === "pop") return;
    const outcome = craftVariant(stateRef.current, creatureId, variantId, Date.now());
    if (!outcome) return;
    maySaveRef.current = true;
    clearTimers();
    stateRef.current = outcome.state;
    setState(outcome.state);
    setHeld(null);
    setEconomyLive(true);
    setPresentation(outcome.presentation);
    presentationRef.current = outcome.presentation;
    phaseRef.current = "reveal";
    setPhase("reveal");
    setOverlay(null);
    playReveal(outcome.presentation);
  }, [clearTimers, playReveal]);

  const focusFlavor = useCallback((creatureId: string, variantId: string) => {
    maySaveRef.current = true;
    setState((current) => focusVariant(current, creatureId, variantId));
    playSound("tap", stateRef.current.soundOn);
  }, []);

  const showRegular = useCallback((key: string, regular: boolean) => {
    maySaveRef.current = true;
    setState((current) => setRegularView(current, key, regular));
    playSound("tap", stateRef.current.soundOn);
  }, []);

  const purchaseCosmetic = useCallback((id: string) => {
    if (phaseRef.current === "shake" || phaseRef.current === "pop") return;
    const next = buyCosmetic(stateRef.current, id);
    if (!next) return;
    maySaveRef.current = true;
    stateRef.current = next;
    setState(next);
    playSound("sparkle", next.soundOn);
  }, []);

  const purchaseRoom = useCallback((id: string) => {
    if (phaseRef.current === "shake" || phaseRef.current === "pop") return;
    const next = buyRoom(stateRef.current, id);
    if (!next) return;
    maySaveRef.current = true;
    stateRef.current = next;
    setState(next);
    playSound("sparkle", next.soundOn);
  }, []);

  const chooseRoom = useCallback((id: string) => {
    maySaveRef.current = true;
    setState((current) => selectRoom(current, id));
    playSound("tap", stateRef.current.soundOn);
  }, []);

  const setPass = useCallback((on: boolean) => {
    maySaveRef.current = true;
    setState((current) => applyCozyPass(current, on));
    playSound("ui", stateRef.current.soundOn);
  }, []);

  const openBonusBox = useCallback(() => {
    if (phaseRef.current === "shake" || phaseRef.current === "pop") return;
    maySaveRef.current = true;
    const outcome = performPull(stateRef.current, Math.random, Date.now(), { bonus: true });
    if (!outcome) {
      playSound("ui", stateRef.current.soundOn);
      return;
    }
    clearTimers();
    const reached = albumGoalCrossed(stateRef.current, outcome.state);
    if (reached) milestoneRef.current = reached.id;
    setEconomyLive(false);
    setHeld(stateRef.current);
    setState(outcome.state);
    setPresentation(outcome.presentation);
    presentationRef.current = outcome.presentation;
    phaseRef.current = "shake";
    setPhase("shake");
    setOverlay(null);
    playSound("shake", outcome.state.soundOn);
    void buzz("light", outcome.state.hapticsOn);
    timers.current.push(
      setTimeout(() => {
        phaseRef.current = "pop";
        setPhase("pop");
        playSound("pop", stateRef.current.soundOn);
        void buzz("medium", stateRef.current.hapticsOn);
      }, 880),
    );
    timers.current.push(
      setTimeout(() => {
        phaseRef.current = "reveal";
        setPhase("reveal");
        const card = presentationRef.current;
        if (card) playReveal(card);
      }, 1280),
    );
  }, [clearTimers, playReveal]);

  const dismissBackupTip = useCallback(() => {
    maySaveRef.current = true;
    setState((current) => (current.backupTipSeen ? current : { ...current, backupTipSeen: true }));
  }, []);

  const rememberFeedbackSent = useCallback(() => {
    const now = Date.now();
    persistFeedbackPrefs(withSilenced(feedbackPrefsRef.current ?? defaultFeedbackPrefs(), now));
  }, [persistFeedbackPrefs]);

  const dismissRatingForever = useCallback(() => {
    const now = Date.now();
    persistFeedbackPrefs(withSilenced(feedbackPrefsRef.current ?? defaultFeedbackPrefs(), now));
    setOverlay(null);
  }, [persistFeedbackPrefs]);

  const tap = useCallback(() => {
    playSound("tap", stateRef.current.soundOn);
  }, []);

  // What the screens call to show or hide a sheet. Opening one gets the tap
  // sound; closing stays quiet. The game's own calls above use the plain
  // setter, so the rating prompt and a new pull don't tap by themselves.
  const showOverlay = useCallback((next: Overlay) => {
    if (next) playSound("tap", stateRef.current.soundOn);
    setOverlay(next);
  }, []);

  const markSeen = useCallback((creatureId?: string, colorId?: string) => {
    maySaveRef.current = true;
    const keys = [
      creatureId ? `c:${creatureId}` : "",
      creatureId ? `p:${creatureId}:1` : "",
      creatureId ? `p:${creatureId}:2` : "",
      colorId ? `m:${colorId}` : "",
      ...(creatureId ? ["classic", "mango", "matcha", "berry", "gold", "blue", "galaxy", "cinnamon", "toasted", "strawberry", "smore"].map((id) => `f:${creatureId}:${id}`) : []),
    ].filter(Boolean);
    setState((current) => forgetFresh(current, keys));
  }, []);

  // Settings and the name always come from the live state, so a switch
  // flipped mid-shake still shows as flipped.
  const shown = useMemo<GameState>(() => {
    const conceal = Boolean(held) && !economyLive && phase !== "idle";
    return conceal && held
      ? {
          ...held,
          soundOn: state.soundOn,
          hapticsOn: state.hapticsOn,
          musicOn: state.musicOn,
          playerName: state.playerName,
        }
      : state;
  }, [economyLive, held, phase, state]);

  const value = useMemo<GameContextValue>(
    () => ({
      ready,
      saveError,
      state: shown,
      phase,
      presentation,
      fontsOn,
      now,
      overlay,
      setOverlay: showOverlay,
      tap,
      openBox,
      skipAnimation,
      dismissReveal,
      openAnother,
      setSound,
      setHaptics,
      setMusic,
      setPlayerName,
      resetGame,
      claimGift,
      claimGoal,
      snuggle,
      restoreSave,
      dismissBackupTip,
      setBox,
      toggleShelf,
      equipAccessory,
      chirp,
      craft,
      craftFlavor,
      focusFlavor,
      showRegular,
      buyCosmetic: purchaseCosmetic,
      buyRoom: purchaseRoom,
      selectRoom: chooseRoom,
      setCozyPass: setPass,
      openBonusBox,
      markSeen,
      rememberFeedbackSent,
      dismissRatingForever,
    }),
    [
      ready,
      saveError,
      shown,
      phase,
      presentation,
      fontsOn,
      now,
      overlay,
      showOverlay,
      tap,
      openBox,
      skipAnimation,
      dismissReveal,
      openAnother,
      setSound,
      setHaptics,
      setMusic,
      setPlayerName,
      resetGame,
      claimGift,
      claimGoal,
      snuggle,
      restoreSave,
      dismissBackupTip,
      setBox,
      toggleShelf,
      equipAccessory,
      chirp,
      craft,
      craftFlavor,
      focusFlavor,
      showRegular,
      purchaseCosmetic,
      purchaseRoom,
      chooseRoom,
      setPass,
      openBonusBox,
      markSeen,
      rememberFeedbackSent,
      dismissRatingForever,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const value = useContext(GameContext);
  if (!value) throw new Error("useGame must be used inside GameProvider");
  return value;
}

export function useType() {
  const { fontsOn } = useGame();
  return {
    display: fontsOn ? "Fredoka_700Bold" : undefined,
    title: fontsOn ? "Fredoka_600SemiBold" : undefined,
    body: fontsOn ? "Nunito_700Bold" : undefined,
    strong: fontsOn ? "Nunito_800ExtraBold" : undefined,
  };
}
