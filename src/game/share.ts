import { Platform, Share } from "react-native";
import { GAME_NAME } from "@/config";

export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

/** Web only. Other platforms share through the system sheet instead. */
export async function copyText(text: string): Promise<boolean> {
  if (Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens the phone's share sheet. On a browser without one (most computers)
 * the words go to the clipboard instead, so there is always something to paste.
 */
export async function shareText(message: string, url?: string): Promise<ShareResult> {
  const whole = url ? `${message} ${url}` : message;
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share(url ? { title: GAME_NAME, text: message, url } : { title: GAME_NAME, text: message });
        return "shared";
      } catch (error) {
        // Closing the share sheet is a choice, not a problem.
        if (error instanceof Error && error.name === "AbortError") return "cancelled";
      }
    }
    return (await copyText(whole)) ? "copied" : "failed";
  }
  try {
    const result = await Share.share({ message: whole });
    return result.action === Share.dismissedAction ? "cancelled" : "shared";
  } catch {
    return "failed";
  }
}

/** Some devices can't buzz at all (an iPhone in Safari, most computers). */
export function canBuzz(): boolean {
  if (Platform.OS !== "web") return true;
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

export type WebHome = "not-web" | "installed" | "iphone" | "android" | "computer";

/** Where the game is running, for the "add to home screen" tip. */
export function webHome(): WebHome {
  if (Platform.OS !== "web" || typeof window === "undefined" || typeof navigator === "undefined") return "not-web";
  const standalone =
    (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  const agent = navigator.userAgent || "";
  // An iPad says it is a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return "iphone";
  if (/Android/.test(agent)) return "android";
  return "computer";
}
