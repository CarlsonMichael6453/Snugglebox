import { StyleSheet, View } from "react-native";
import { ShelfPane } from "@/components/ShelfPane";
import { TopBar } from "@/components/TopBar";

export default function ShelfScreen() {
  return (
    <View style={styles.screen}>
      <TopBar />
      <ShelfPane />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "rgba(255, 236, 242, 0.9)" },
});
