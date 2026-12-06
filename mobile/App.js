import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { ResizeMode, Video } from "expo-av";
import { fetchTodayNews } from "./news.mjs";

const logo = require("./assets/briefly-logo.png");
const animation = require("./assets/briefly-logo-animation.mp4");
const NEWS_API_URL = process.env.EXPO_PUBLIC_NEWS_API_URL?.trim()
  || "https://fr.euronews.com/rss?format=mrss&level=theme&name=news";

function formattedToday() {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [animationFailed, setAnimationFailed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.82)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleOffset = useRef(new Animated.Value(14)).current;

  const loadNews = useCallback(async () => {
    if (!NEWS_API_URL) {
      setArticles([]);
      setError("");
      return;
    }

    setError("");
    setLoading(true);
    try {
      setArticles(await fetchTodayNews(NEWS_API_URL));
    } catch (loadError) {
      setError(loadError.message || "Impossible de charger l’actualité pour le moment.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (!active) return;
      setReduceMotion(enabled);
      if (enabled) setShowIntro(false);
    });

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        setReduceMotion(enabled);
        if (enabled) setShowIntro(false);
      },
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (showIntro && !reduceMotion) {
      Animated.sequence([
        Animated.parallel([
          Animated.timing(logoOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
          Animated.spring(logoScale, { toValue: 1, friction: 5, useNativeDriver: true }),
        ]),
        Animated.delay(180),
        Animated.parallel([
          Animated.timing(titleOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
          Animated.spring(titleOffset, { toValue: 0, friction: 8, useNativeDriver: true }),
        ]),
      ]).start();
      const timer = setTimeout(() => setShowIntro(false), 2700);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [logoOpacity, logoScale, reduceMotion, showIntro, titleOffset, titleOpacity]);

  useEffect(() => {
    if (!showIntro) loadNews();
  }, [loadNews, showIntro]);

  const showAnimation = !animationFailed && !reduceMotion;

  if (showIntro) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <View style={styles.intro}>
          <Animated.View
            style={[
              styles.introLogoFrame,
              { opacity: logoOpacity, transform: [{ scale: logoScale }] },
            ]}
          >
            {showAnimation ? (
              <Video
                source={animation}
                style={styles.logo}
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay
                isLooping={false}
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
          </Animated.View>
          <Animated.View
            style={[
              styles.introText,
              { opacity: titleOpacity, transform: [{ translateY: titleOffset }] },
            ]}
          >
            <Text style={styles.wordmark} accessibilityRole="header">Briefly</Text>
            <View style={styles.accent} />
            <Text style={styles.introGreeting}>Bonjour</Text>
            <Text style={styles.introTagline}>Toute l’actualité. À l’essentiel.</Text>
          </Animated.View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Passer l’introduction"
            onPress={() => setShowIntro(false)}
            style={styles.skipButton}
          >
            <Text style={styles.skipText}>Passer</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const refresh = () => {
    setRefreshing(true);
    loadNews();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.newsHeader}>
        <View style={styles.headerBrand}>
          <Image source={logo} style={styles.headerLogo} accessible accessibilityLabel="Logo Briefly" />
          <Text style={styles.headerWordmark}>Briefly</Text>
        </View>
        <Text style={styles.headerDate}>{formattedToday()}</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.newsContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={COLORS.coral}
            colors={[COLORS.coral]}
          />
        }
      >
        <Text style={styles.eyebrow}>LE JOURNAL DU JOUR</Text>
        <Text style={styles.newsTitle} accessibilityRole="header">L’essentiel aujourd’hui.</Text>
        <Text style={styles.newsIntro}>Les nouvelles importantes, réunies au même endroit.</Text>

        {loading && articles.length === 0 ? (
          <View style={styles.stateCard} accessibilityLiveRegion="polite">
            <ActivityIndicator color={COLORS.coral} size="large" />
            <Text style={styles.stateTitle}>On prépare votre édition…</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.stateCard} accessibilityLiveRegion="polite">
            <Text style={styles.stateTitle}>L’actualité ne répond pas.</Text>
            <Text style={styles.stateCopy}>{error}</Text>
            <Pressable onPress={loadNews} style={styles.retryButton} accessibilityRole="button">
              <Text style={styles.retryText}>Réessayer</Text>
            </Pressable>
          </View>
        ) : null}

        {!loading && !error && NEWS_API_URL && articles.length === 0 ? (
          <View style={styles.stateCard} accessibilityLiveRegion="polite">
            <Text style={styles.stateTitle}>Pas encore d’articles pour aujourd’hui.</Text>
            <Text style={styles.stateCopy}>Tirez vers le bas pour actualiser.</Text>
          </View>
        ) : null}

        {articles[0] ? (
          <View key={articles[0].id} style={styles.featuredCard}>
            {articles[0].imageUrl ? (
              <Image
                source={{ uri: articles[0].imageUrl }}
                style={styles.featuredImage}
                resizeMode="cover"
                accessible
                accessibilityLabel={`Image : ${articles[0].title}`}
              />
            ) : null}
            <View style={styles.featuredBody}>
              <Text style={styles.featuredKicker}>À LA UNE · EURONEWS</Text>
              <Text style={styles.featuredTitle}>{articles[0].title}</Text>
              {articles[0].summary ? (
                <Text style={styles.articleSummary}>{articles[0].summary}</Text>
              ) : null}
              {articles[0].publishedAt ? (
                <Text style={styles.articleDate}>{articles[0].publishedAt}</Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {articles.slice(1).map((article) => (
          <View key={article.id} style={styles.articleCard}>
            {article.source ? <Text style={styles.articleSource}>{article.source}</Text> : null}
            <Text style={styles.articleTitle}>{article.title}</Text>
            {article.summary ? <Text style={styles.articleSummary}>{article.summary}</Text> : null}
            {article.publishedAt ? (
              <Text style={styles.articleDate}>{article.publishedAt}</Text>
            ) : null}
          </View>
        ))}
        <Text style={styles.footerNote}>
          {Platform.OS === "ios" ? "Une édition, chaque jour." : "L’essentiel, chaque jour."}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const COLORS = {
  navy: "#14213d",
  cream: "#f5f1e8",
  coral: "#ff5a36",
  muted: "#aeb7c8",
  panel: "#1d2b48",
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.navy,
  },
  intro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    backgroundColor: COLORS.navy,
  },
  introLogoFrame: {
    width: 218,
    height: 218,
    marginBottom: 28,
    overflow: "hidden",
    borderRadius: 999,
  },
  logo: {
    width: "100%",
    height: "100%",
  },
  introText: {
    alignItems: "center",
  },
  wordmark: {
    color: COLORS.cream,
    fontSize: 54,
    fontWeight: "700",
    letterSpacing: -2.5,
    lineHeight: 64,
  },
  accent: {
    width: 42,
    height: 5,
    marginTop: 20,
    marginBottom: 19,
    borderRadius: 4,
    backgroundColor: COLORS.coral,
  },
  introGreeting: {
    color: COLORS.cream,
    fontSize: 30,
    fontWeight: "600",
  },
  introTagline: {
    marginTop: 11,
    color: "#c7cbd4",
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },
  skipButton: {
    position: "absolute",
    right: 22,
    bottom: 18,
    minWidth: 64,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  skipText: {
    color: COLORS.muted,
    fontSize: 14,
    textDecorationLine: "underline",
    textUnderlineOffset: 3,
  },
  newsHeader: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#ffffff22",
  },
  headerBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  headerLogo: {
    width: 37,
    height: 37,
    borderRadius: 20,
  },
  headerWordmark: {
    color: COLORS.cream,
    fontSize: 21,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  headerDate: {
    color: COLORS.muted,
    fontSize: 13,
    textTransform: "capitalize",
  },
  newsContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 32,
    paddingBottom: 34,
  },
  eyebrow: {
    marginBottom: 9,
    color: COLORS.coral,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.7,
  },
  newsTitle: {
    color: COLORS.cream,
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -1,
    lineHeight: 42,
  },
  newsIntro: {
    marginTop: 8,
    marginBottom: 25,
    color: COLORS.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  stateCard: {
    alignItems: "center",
    paddingHorizontal: 22,
    paddingVertical: 28,
    borderWidth: 1,
    borderColor: "#ffffff1c",
    borderRadius: 18,
    backgroundColor: COLORS.panel,
  },
  stateSymbol: {
    marginBottom: 10,
    color: COLORS.coral,
    fontSize: 32,
  },
  stateTitle: {
    marginTop: 12,
    color: COLORS.cream,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  stateCopy: {
    marginTop: 8,
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  featuredCard: {
    marginBottom: 15,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#ffffff1c",
    borderRadius: 18,
    backgroundColor: COLORS.panel,
  },
  featuredImage: {
    width: "100%",
    height: 190,
    backgroundColor: "#263653",
  },
  featuredBody: {
    padding: 18,
  },
  featuredKicker: {
    marginBottom: 10,
    color: COLORS.coral,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  featuredTitle: {
    color: COLORS.cream,
    fontSize: 22,
    fontWeight: "700",
    lineHeight: 29,
  },
  retryButton: {
    minHeight: 46,
    justifyContent: "center",
    marginTop: 17,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: COLORS.coral,
  },
  retryText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  articleCard: {
    marginBottom: 13,
    padding: 18,
    borderWidth: 1,
    borderColor: "#ffffff1c",
    borderRadius: 16,
    backgroundColor: COLORS.panel,
  },
  articlePressed: {
    opacity: 0.78,
  },
  articleSource: {
    marginBottom: 9,
    color: COLORS.coral,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.1,
    textTransform: "uppercase",
  },
  articleTitle: {
    color: COLORS.cream,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 25,
  },
  articleSummary: {
    marginTop: 8,
    color: "#c7cbd4",
    fontSize: 14,
    lineHeight: 21,
  },
  articleDate: {
    marginTop: 12,
    color: COLORS.muted,
    fontSize: 12,
  },
  footerNote: {
    marginTop: 27,
    color: "#8792a8",
    fontSize: 12,
    textAlign: "center",
  },
});
