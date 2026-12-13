import { Image, Platform, type ImageSourcePropType } from "react-native";
import { GAME_NAME, TIER_LABEL, type Tier } from "@/config";
import { creatureArt, dreamyBackdrop, mochiArt } from "@/data/images";
import type { Pose } from "@/game/logic";
import { shareText } from "@/game/share";
import { GAME_URL } from "@/config";
import { tierStyle } from "@/theme";

export type ShareCardResult = "shared" | "saved" | "cancelled" | "failed";

export type PalCardInput = {
  creatureId: string;
  pose: Pose;
  mochiColorId?: string;
  tier: Tier;
  name: string;
  look: string;
  owner: string;
  accessoryId?: string;
  variantArt?: string;
  glimmer?: boolean;
};

function absolutize(uri: string): string {
  if (Platform.OS === "web" && typeof window !== "undefined" && uri.startsWith("/")) {
    return new URL(uri, window.location.origin).href;
  }
  return uri;
}

/** Web image modules are `{ uri }` objects. resolveAssetSource is not always there. */
export function assetUri(source: ImageSourcePropType | undefined): string | null {
  if (!source) return null;
  if (typeof source === "string") return absolutize(source);
  if (typeof source === "object" && source && "uri" in source && typeof source.uri === "string") {
    return absolutize(source.uri);
  }
  const resolve = (Image as { resolveAssetSource?: (value: ImageSourcePropType) => { uri?: string } }).resolveAssetSource;
  if (typeof resolve !== "function") return null;
  const resolved = resolve(source);
  return resolved?.uri ? absolutize(resolved.uri) : null;
}

function cardSource(input: PalCardInput): ImageSourcePropType | undefined {
  if (input.mochiColorId) return mochiArt[input.mochiColorId];
  if (input.variantArt) return creatureArt[input.variantArt];
  return creatureArt[`${input.creatureId}-${input.pose}`];
}

function loadImage(uri: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(null);
      return;
    }
    const timer = window.setTimeout(() => resolve(null), 2500);
    const image = new window.Image();
    image.onload = () => {
      window.clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    image.src = uri;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.28, -r * 0.28);
  ctx.lineTo(r, 0);
  ctx.lineTo(r * 0.28, r * 0.28);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.28, r * 0.28);
  ctx.lineTo(-r, 0);
  ctx.lineTo(-r * 0.28, -r * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

async function drawCard(input: PalCardInput): Promise<HTMLCanvasElement | null> {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 980;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const palette = tierStyle[input.tier];
  const legendary = input.tier === "legendary";

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#FDE4F2");
  sky.addColorStop(0.55, "#E7F3FF");
  sky.addColorStop(1, "#FFF3D8");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  roundRect(ctx, 28, 28, 664, 924, 48);
  ctx.fillStyle = "#FFFCF8";
  ctx.fill();
  ctx.lineWidth = legendary ? 18 : 14;
  ctx.strokeStyle = legendary ? "#F2C14E" : palette.glow;
  ctx.stroke();
  if (legendary) {
    ctx.lineWidth = 6;
    ctx.strokeStyle = "#FFB6D9";
    ctx.stroke();
  }

  sparkle(ctx, 92, 96, 18, "#F2C14E");
  sparkle(ctx, 628, 120, 14, palette.glow);
  sparkle(ctx, 110, 860, 12, "#FFB6D9");
  sparkle(ctx, 610, 840, 16, "#F2C14E");

  const uri = assetUri(cardSource(input));
  if (uri) {
    const image = await loadImage(uri);
    if (image) {
      const size = 460;
      const x = (canvas.width - size) / 2;
      const y = 140;
      const cx = x + size / 2;
      const cy = y + size / 2;
      if (input.glimmer) {
        const backdropUri = assetUri(dreamyBackdrop);
        const backdrop = backdropUri ? await loadImage(backdropUri) : null;
        if (backdrop) {
          ctx.save();
          roundRect(ctx, x + 8, y + 8, size - 16, size - 16, 36);
          ctx.clip();
          ctx.drawImage(backdrop, x, y, size, size);
          ctx.restore();
          const rim = ctx.createLinearGradient(x, y, x + size, y + size);
          rim.addColorStop(0, "#FFE27A");
          rim.addColorStop(0.35, "#FFB6D9");
          rim.addColorStop(0.7, "#B7F0FF");
          rim.addColorStop(1, "#D4FFB0");
          ctx.strokeStyle = rim;
          ctx.lineWidth = 8;
          roundRect(ctx, x + 8, y + 8, size - 16, size - 16, 36);
          ctx.stroke();
        }
      } else {
        const glow = ctx.createRadialGradient(cx, cy, 30, cx, cy, size * 0.48);
        glow.addColorStop(0, palette.bg);
        glow.addColorStop(1, "rgba(255, 248, 244, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(image, x, y, size, size);
    }
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#6B3A2A";
  ctx.font = "700 64px Fredoka_700Bold, Fredoka, sans-serif";
  ctx.fillText(input.name, canvas.width / 2, 700);

  const badge = TIER_LABEL[input.tier];
  ctx.font = "800 28px Nunito_800ExtraBold, Nunito, sans-serif";
  const badgeWidth = Math.max(160, ctx.measureText(badge).width + 48);
  roundRect(ctx, (canvas.width - badgeWidth) / 2, 724, badgeWidth, 48, 24);
  ctx.fillStyle = palette.bg;
  ctx.fill();
  ctx.fillStyle = palette.fg;
  ctx.fillText(badge, canvas.width / 2, 756);

  if (input.glimmer) {
    sparkle(ctx, 180, 250, 16, "#FFFFFF");
    sparkle(ctx, 540, 220, 12, "#FFE27A");
    sparkle(ctx, 160, 520, 10, "#FFB6D9");
    sparkle(ctx, 560, 500, 14, "#B7F0FF");
  }
  ctx.fillStyle = "#8D6B55";
  ctx.font = "700 28px Nunito_700Bold, Nunito, sans-serif";
  ctx.fillText(input.look, canvas.width / 2, 820);
  ctx.fillStyle = "#6B3A2A";
  ctx.fillText(input.owner ? `${input.owner}'s pal` : GAME_NAME, canvas.width / 2, 868);
  ctx.fillStyle = "#C45B74";
  ctx.font = "700 24px Fredoka_700Bold, Fredoka, sans-serif";
  ctx.fillText(GAME_NAME, canvas.width / 2, 916);
  return canvas;
}

function slug(name: string): string {
  const clean = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return clean || "pal";
}

/**
 * Draws a collectible card and hands it to the device share sheet when that
 * sheet can take a picture. Otherwise the card is saved as a PNG.
 */
export async function sharePalCard(input: PalCardInput): Promise<ShareCardResult> {
  const caption = `${input.owner ? `${input.owner} met` : "I met"} ${input.name} in ${GAME_NAME}!`;
  if (Platform.OS !== "web" || typeof document === "undefined") {
    const result = await shareText(caption, GAME_URL);
    if (result === "shared") return "shared";
    if (result === "copied") return "saved";
    if (result === "cancelled") return "cancelled";
    return "failed";
  }
  try {
    const canvas = await drawCard(input);
    if (!canvas) return "failed";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((value) => resolve(value), "image/png"));
    if (!blob) return "failed";
    const file = new File([blob], `${GAME_NAME.toLowerCase()}-${slug(input.name)}.png`, { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
    if (typeof navigator.share === "function") {
      let filesOk = true;
      try {
        filesOk = !nav.canShare || nav.canShare({ files: [file] });
      } catch {
        filesOk = false;
      }
      if (filesOk) {
        try {
          await Promise.race([
            navigator.share({ files: [file], title: input.name, text: caption }),
            new Promise((_, reject) => {
              window.setTimeout(() => reject(new Error("share-timeout")), 1200);
            }),
          ]);
          return "shared";
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") return "cancelled";
        }
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return "saved";
  } catch {
    return "failed";
  }
}

export function shareCardNote(result: ShareCardResult): string | null {
  if (result === "saved") return "Card saved!";
  if (result === "shared") return "Shared!";
  if (result === "failed") return "Couldn't share this time";
  return null;
}
