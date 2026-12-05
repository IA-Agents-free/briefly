import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Image,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { ResizeMode, Video } from "expo-av";

const logo = require("./assets/briefly-logo.png");
const animation = require("./assets/briefly-logo-animation.mp4");

export default function App() {
  const { width } = useWindowDimensions();
  const [animationFailed, setAnimationFailed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const markSize = Math.min(256, Math.max(168, width * 0.58));

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(enabled);
    });

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const showAnimation = !animationFailed && !reduceMotion;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        alwaysBounceVertical={false}
      >
        <View style={styles.content}>
          <View style={[styles.logoFrame, { width: markSize, height: markSize }]}>
            {showAnimation ? (
              <Video
                source={animation}
                style={styles.logo}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay
                isLooping
                isMuted
                useNativeControls={false}
                onError={() => setAnimationFailed(true)}
                accessibilityLabel="Animation du logo Briefly"
              />
            ) : (
              <Image
                source={logo}
                style={styles.logo}
                resizeMode="contain"
                accessible
                accessibilityLabel="Logo Briefly"
              />
            )}
          </View>
          <Text style={styles.wordmark} accessibilityRole="header">
            Briefly
          </Text>
          <View style={styles.accent} />
          <Text style={styles.welcome} accessibilityRole="header">
            Bonjour
          </Text>
          <Text style={styles.tagline}>Toute l’actualité. À l’essentiel.</Text>
        </View>
        <Text style={styles.platformNote}>
          {Platform.OS === "ios" ? "Disponible sur iOS" : "Disponible sur Android et iOS"}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#14213d",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
    paddingVertical: 36,
  },
  content: {
    alignItems: "center",
    width: "100%",
  },
  logoFrame: {
    marginBottom: 26,
    overflow: "hidden",
    borderRadius: 999,
  },
  logo: {
    width: "100%",
    height: "100%",
  },
  wordmark: {
    color: "#f5f1e8",
    fontSize: 54,
    fontWeight: "700",
    letterSpacing: -2.5,
    lineHeight: 64,
  },
  accent: {
    width: 42,
    height: 5,
    marginTop: 24,
    marginBottom: 22,
    borderRadius: 4,
    backgroundColor: "#ff5a36",
  },
  welcome: {
    color: "#f5f1e8",
    fontSize: 29,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  tagline: {
    marginTop: 12,
    color: "#c7cbd4",
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },
  platformNote: {
    position: "absolute",
    bottom: 12,
    color: "#aeb7c8",
    fontSize: 12,
  },
});
