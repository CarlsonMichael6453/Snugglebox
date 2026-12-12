import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import type { Tier } from "@/config";

const sources = {
  tap: require("../../assets/sounds/tap.wav"),
  shake: require("../../assets/sounds/shake.wav"),
  pop: require("../../assets/sounds/pop.wav"),
  common: require("../../assets/sounds/common.wav"),
  rare: require("../../assets/sounds/rare.wav"),
  epic: require("../../assets/sounds/epic.wav"),
  legendary: require("../../assets/sounds/legendary.wav"),
  dupe: require("../../assets/sounds/dupe.wav"),
  sparkle: require("../../assets/sounds/sparkle.wav"),
  snuggle: require("../../assets/sounds/snuggle.wav"),
  ui: require("../../assets/sounds/ui.wav"),
} as const;

/** The lullaby is a longer file, so it is only loaded if the player turns music on. */
const musicSource = require("../../assets/sounds/lullaby.mp3");
const MUSIC_VOLUME = 0.22;

export type SoundName = keyof typeof sources;

let players: Partial<Record<SoundName, AudioPlayer>> | null = null;
let ready = false;
let music: AudioPlayer | null = null;
let musicWanted = false;
/** On the web nothing may play until the player has tapped once. */
let tapped = Platform.OS !== "web";

export async function initFeedback(): Promise<void> {
  if (ready) return;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers",
    });
    const next: Partial<Record<SoundName, AudioPlayer>> = {};
    for (const name of Object.keys(sources) as SoundName[]) {
      const player = createAudioPlayer(sources[name]);
      player.volume = name === "ui" || name === "tap" ? 0.35 : 0.55;
      next[name] = player;
    }
    players = next;
    ready = true;
    unlockOnFirstTap();
  } catch {
    ready = false;
  }
}

/**
 * On the web each sound is its own <audio> element. iPhone Safari only lets an
 * element play from a timer (the pop and the reveal jingle) if that element has
 * already played once during a tap. So the first tap anywhere quietly starts
 * every sound muted, which unlocks them all for the rest of the visit.
 */
function unlockOnFirstTap(): void {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const events = ["touchend", "pointerup", "click", "keydown"] as const;
  const unlock = () => {
    if (!players) return;
    for (const player of Object.values(players)) {
      if (!player) continue;
      try {
        player.muted = true;
        player.play();
      } catch {
        // Nothing to unlock on this browser.
      }
    }
    for (const event of events) document.removeEventListener(event, unlock, true);
    tapped = true;
    if (musicWanted) startMusic();
  };
  for (const event of events) document.addEventListener(event, unlock, true);
  // Music stops when the game is put away and picks up when it comes back.
  document.addEventListener("visibilitychange", () => {
    if (!music) return;
    try {
      if (document.hidden) music.pause();
      else if (musicWanted && tapped) music.play();
    } catch {
      // Music is a treat, never a blocker.
    }
  });
}

function startMusic(): void {
  try {
    if (!music) {
      music = createAudioPlayer(musicSource);
      music.loop = true;
      music.volume = MUSIC_VOLUME;
    }
    music.play();
  } catch {
    // Music is a treat, never a blocker.
  }
}

/**
 * Turns the lullaby on or off. Pass fromTap when the player just flipped the
 * switch; a saved "on" from an earlier visit waits for their first tap, because
 * browsers refuse to start music by themselves.
 */
export function setMusic(on: boolean, fromTap = false): void {
  musicWanted = on;
  if (!on) {
    try {
      music?.pause();
    } catch {
      // Already quiet.
    }
    return;
  }
  if (fromTap) tapped = true;
  if (tapped) startMusic();
}

export function playSound(name: SoundName, enabled: boolean): void {
  if (!enabled || !players) return;
  const player = players[name];
  if (!player) return;
  try {
    void Promise.resolve(player.seekTo(0))
      .then(() => {
        // Unmute here, after the seek, in case the first-tap unlock left it muted.
        player.muted = false;
        player.play();
      })
      .catch(() => undefined);
  } catch {
    // Sound is a treat, never a blocker.
  }
}

export async function buzz(
  kind: "light" | "medium" | "success" | "selection",
  enabled: boolean,
): Promise<void> {
  if (!enabled) return;
  try {
    if (kind === "light") await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    else if (kind === "medium") await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else if (kind === "success") await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else await Haptics.selectionAsync();
  } catch {
    // Web vibration can be unavailable. That's fine.
  }
}

/**
 * The tune for a reveal. Each tier has its own, one note longer than the last,
 * and a duplicate below Epic gets the short chime instead.
 */
export function revealSound(tier: Tier, duplicate: boolean): SoundName {
  if (tier === "legendary" || tier === "epic") return tier;
  return duplicate ? "dupe" : tier;
}
