import React from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export const colors = {
  background: '#F7F3FB', ink: '#251B32', muted: '#64576F', subtle: '#F0EAF6',
  border: '#EBE3F1', brand: '#603C87', panel: '#FFFFFF', selected: '#EEE5F8',
};
export const heart = require('../assets/marca-coracao.png');
const word = require('../assets/marca-nome.png');

export function Brand() {
  return <View style={styles.brand} accessibilityLabel="Stellardo, finanças com propósito">
    <Image source={heart} style={styles.mark} resizeMode="contain" />
    <View>
      <Image source={word} style={styles.word} resizeMode="contain" />
      <Text style={styles.tagline}>Finanças com propósito</Text>
    </View>
  </View>;
}

export function Label({ children, style, ...props }) {
  return <Text style={[styles.label, style]} {...props}>{children}</Text>;
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({ children, onPress, secondary = false, disabled = false }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, (pressed || disabled) && styles.pressed]}>
    <Text style={[styles.buttonLabel, secondary && styles.secondaryLabel]}>{children}</Text>
  </Pressable>;
}

export function Field({ title, ...props }) {
  return <View style={styles.field}>
    <Label style={styles.fieldLabel}>{title}</Label>
    <TextInput accessibilityLabel={title} autoCorrect={false} placeholderTextColor="#8A7C95"
      style={styles.input} {...props} />
  </View>;
}

const styles = StyleSheet.create({
  label: { color: colors.ink, fontSize: 14 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 37, height: 33 },
  word: { width: 105, height: 23 },
  tagline: { fontSize: 10, lineHeight: 14, color: colors.muted },
  card: { borderRadius: 21, backgroundColor: colors.panel, borderColor: colors.border, borderWidth: 1 },
  button: { minHeight: 48, paddingHorizontal: 16, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand },
  buttonLabel: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  secondary: { backgroundColor: colors.selected },
  secondaryLabel: { color: colors.brand },
  pressed: { opacity: 0.75 },
  field: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: '700' },
  input: { backgroundColor: '#FBF9FD', borderWidth: 1, borderColor: colors.border,
    borderRadius: 12, color: colors.ink, paddingHorizontal: 13, minHeight: 48, fontSize: 15 },
});
