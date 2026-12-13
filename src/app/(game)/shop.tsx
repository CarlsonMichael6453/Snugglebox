import { StyleSheet, View } from "react-native";
import { ShopPane } from "@/components/ShopPane";
import { TopBar } from "@/components/TopBar";

export default function ShopScreen() {
  return (
    <View style={styles.screen}>
      <TopBar />
      <ShopPane />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "rgba(255, 243, 228, 0.9)" },
});
