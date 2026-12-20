import { Stack, useTheme } from 'expo-router';
import { PlatformColor, StyleSheet, Text, View } from 'react-native';

/**
 * The large title of a tab's first screen, in the navigation bar's own row. The system's large title
 * goes under that row, which would stay empty: these screens have no buttons there.
 */
export function TabTitle({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <>
      {/* Without a background of its own, the bar would show what scrolls under it behind the title. */}
      <Stack.Screen
        options={{
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
        }}
      />
      {/* The back button of the next screen reads the plain title; the empty one hides it here. */}
      <Stack.Title>{children}</Stack.Title>
      <Stack.Title asChild>
        <View />
      </Stack.Title>
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.View hidesSharedBackground>
          {/* The bar's row has one height, whatever the text size: a title that grew would be cut. */}
          <Text accessibilityRole="header" allowFontScaling={false} style={styles.title}>
            {children}
          </Text>
        </Stack.Toolbar.View>
      </Stack.Toolbar>
    </>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 34, fontWeight: '700', color: PlatformColor('label') },
});
