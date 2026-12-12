import { StyleSheet, View } from "react-native";

export type CuteIconName = "gift" | "paw" | "gear" | "star" | "heart" | "face-up" | "face-down" | "shelf" | "bag";

/** Small illustrated icons drawn from shapes, so the tabs and buttons stay cute without extra fonts. */
export function CuteIcon({
  name,
  size = 26,
  color = "#6B3A2A",
}: {
  name: CuteIconName;
  size?: number;
  color?: string;
}) {
  if (name === "gift") return <Gift size={size} color={color} />;
  if (name === "paw") return <Paw size={size} color={color} />;
  if (name === "gear") return <Gear size={size} color={color} />;
  if (name === "star") return <Star size={size} color={color} />;
  if (name === "heart") return <Heart size={size} color={color} />;
  if (name === "shelf") return <Shelf size={size} color={color} />;
  if (name === "bag") return <Bag size={size} color={color} />;
  return <Face size={size} color={color} up={name === "face-up"} />;
}

function Gift({ size, color }: { size: number; color: string }) {
  const u = size / 28;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "flex-end" }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", marginBottom: -u * 0.5 }}>
        <View style={{ width: u * 8, height: u * 6, borderRadius: u * 4, backgroundColor: color, transform: [{ rotate: "-28deg" }] }} />
        <View
          style={{
            width: u * 5,
            height: u * 5,
            borderRadius: u * 2.5,
            backgroundColor: "#FFF",
            borderWidth: Math.max(1, u),
            borderColor: color,
            marginHorizontal: -u,
            marginBottom: u,
            zIndex: 1,
          }}
        />
        <View style={{ width: u * 8, height: u * 6, borderRadius: u * 4, backgroundColor: color, transform: [{ rotate: "28deg" }] }} />
      </View>
      <View style={{ width: u * 18, height: u * 5, backgroundColor: color, borderTopLeftRadius: u * 2, borderTopRightRadius: u * 2 }} />
      <View style={{ width: u * 16, height: u * 11, backgroundColor: color, borderBottomLeftRadius: u * 3, borderBottomRightRadius: u * 3, overflow: "hidden", alignItems: "center" }}>
        <View style={{ width: u * 3.2, flex: 1, backgroundColor: "#FFF6EA" }} />
      </View>
    </View>
  );
}

function Paw({ size, color }: { size: number; color: string }) {
  const u = size / 28;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: u }}>
        <View style={[styles.toe, { width: u * 5, height: u * 6, borderRadius: u * 3, backgroundColor: color }]} />
        <View style={[styles.toe, { width: u * 5, height: u * 7, borderRadius: u * 3, backgroundColor: color, marginBottom: u * 2 }]} />
        <View style={[styles.toe, { width: u * 5, height: u * 6, borderRadius: u * 3, backgroundColor: color }]} />
      </View>
      <View
        style={{
          width: u * 14,
          height: u * 11,
          borderRadius: u * 7,
          backgroundColor: color,
          marginTop: -u,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Heart size={u * 7} color="#FFF" />
      </View>
    </View>
  );
}

function Gear({ size, color }: { size: number; color: string }) {
  const u = size / 28;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {[0, 45, 90, 135].map((deg) => (
        <View
          key={deg}
          style={{
            position: "absolute",
            width: u * 5,
            height: u * 22,
            borderRadius: u * 2,
            backgroundColor: color,
            transform: [{ rotate: `${deg}deg` }],
          }}
        />
      ))}
      <View
        style={{
          width: u * 12,
          height: u * 12,
          borderRadius: u * 6,
          backgroundColor: "#FFFCF8",
          borderWidth: u * 3,
          borderColor: color,
        }}
      />
    </View>
  );
}

function Star({ size, color }: { size: number; color: string }) {
  const u = size / 28;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View style={{ position: "absolute", width: u * 8, height: u * 22, borderRadius: u * 4, backgroundColor: color }} />
      <View style={{ position: "absolute", width: u * 22, height: u * 8, borderRadius: u * 4, backgroundColor: color }} />
      <View
        style={{
          position: "absolute",
          width: u * 8,
          height: u * 18,
          borderRadius: u * 4,
          backgroundColor: color,
          transform: [{ rotate: "45deg" }],
        }}
      />
      <View style={{ width: u * 7, height: u * 7, borderRadius: u * 4, backgroundColor: "#FFF" }} />
    </View>
  );
}

function Heart({ size, color }: { size: number; color: string }) {
  const u = size / 28;
  return (
    <View style={{ width: size, height: size, alignItems: "center" }}>
      <View style={{ flexDirection: "row", marginTop: u * 4 }}>
        <View style={{ width: u * 12, height: u * 12, borderRadius: u * 6, backgroundColor: color, marginRight: -u * 3 }} />
        <View style={{ width: u * 12, height: u * 12, borderRadius: u * 6, backgroundColor: color }} />
      </View>
      <View
        style={{
          width: u * 14,
          height: u * 14,
          backgroundColor: color,
          transform: [{ rotate: "45deg" }],
          marginTop: -u * 9,
          borderRadius: u,
        }}
      />
    </View>
  );
}

function Shelf({ size, color }: { size: number; color: string }) {
  const u = size / 28;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "flex-end" }}>
      <Heart size={u * 10} color="#F28AA4" />
      <View style={{ width: u * 22, height: u * 4, borderRadius: u * 2, backgroundColor: color, marginTop: u }} />
      <View style={{ flexDirection: "row", width: u * 16, justifyContent: "space-between" }}>
        <View style={{ width: u * 3, height: u * 6, borderRadius: u, backgroundColor: color }} />
        <View style={{ width: u * 3, height: u * 6, borderRadius: u, backgroundColor: color }} />
      </View>
    </View>
  );
}

function Bag({ size, color }: { size: number; color: string }) {
  const u = size / 28;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "flex-end" }}>
      <View
        style={{
          width: u * 10,
          height: u * 6,
          borderTopLeftRadius: u * 6,
          borderTopRightRadius: u * 6,
          borderWidth: Math.max(1.5, u * 1.4),
          borderColor: color,
          borderBottomWidth: 0,
          marginBottom: -u,
        }}
      />
      <View
        style={{
          width: u * 20,
          height: u * 14,
          borderRadius: u * 4,
          backgroundColor: color,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View style={{ width: u * 6, height: u * 6, borderRadius: u * 3, backgroundColor: "#FFF" }} />
      </View>
    </View>
  );
}

function Face({ size, color, up }: { size: number; color: string; up: boolean }) {
  const u = size / 28;
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: u * 24,
          height: u * 24,
          borderRadius: u * 12,
          backgroundColor: "#FFE7A8",
          borderWidth: Math.max(1.5, u * 1.6),
          borderColor: color,
          alignItems: "center",
        }}
      >
        <View style={{ flexDirection: "row", gap: u * 5, marginTop: u * 6 }}>
          <View style={{ width: u * 2.4, height: u * 3.4, borderRadius: u * 2, backgroundColor: color }} />
          <View style={{ width: u * 2.4, height: u * 3.4, borderRadius: u * 2, backgroundColor: color }} />
        </View>
        <View
          style={{
            marginTop: u * 2,
            width: u * 8,
            height: u * 4,
            borderColor: color,
            borderBottomWidth: up ? u * 1.6 : 0,
            borderTopWidth: up ? 0 : u * 1.6,
            borderBottomLeftRadius: u * 5,
            borderBottomRightRadius: u * 5,
            borderTopLeftRadius: up ? 0 : u * 5,
            borderTopRightRadius: up ? 0 : u * 5,
          }}
        />
        <View style={{ position: "absolute", left: u * 3, top: u * 11, width: u * 3.5, height: u * 2.2, borderRadius: u * 2, backgroundColor: "#F4A4B8", opacity: 0.9 }} />
        <View style={{ position: "absolute", right: u * 3, top: u * 11, width: u * 3.5, height: u * 2.2, borderRadius: u * 2, backgroundColor: "#F4A4B8", opacity: 0.9 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toe: {},
});
