import { registerRootComponent } from 'expo';
import React, { useEffect, useState } from 'react';
import {
  BackHandler, Pressable, StatusBar, StyleSheet, Text, View, requireNativeComponent,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const StellardoScreens = requireNativeComponent('StellardoScreens');

function App() {
  const [reloadCount, setReloadCount] = useState(0);
  const [backCount, setBackCount] = useState(0);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setBackCount((count) => count + 1);
      return true;
    });
    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.toolbar}>
          <Text style={styles.title}>Stellardo</Text>
          <Pressable accessibilityRole="button" onPress={() => setReloadCount((count) => count + 1)}
            style={styles.action}>
            <Text style={styles.title}>Recarregar</Text>
          </Pressable>
        </View>
        <StellardoScreens style={styles.screens} reloadCount={reloadCount} backCount={backCount} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8f6fc' },
  toolbar: { height: 48, paddingLeft: 16, alignItems: 'center', flexDirection: 'row' },
  title: { color: '#2a2134', fontSize: 16 },
  action: { marginLeft: 'auto', paddingHorizontal: 16, justifyContent: 'center', height: 48 },
  screens: { flex: 1 },
});

registerRootComponent(App);
