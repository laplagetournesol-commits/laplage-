import React, { createContext, useContext, useId } from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, View, Text as RNText, TextInput as RNTextInput, StyleSheet, type TextProps, type TextInputProps, type TextStyle } from 'react-native';

// Figtree dans toute l'app : une famille par graisse (obligatoire en natif).
export const figtree = (weight?: TextStyle['fontWeight']): string => {
  const w = weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (w >= 800) return 'Figtree_800ExtraBold';
  if (w >= 700) return 'Figtree_700Bold';
  if (w >= 600) return 'Figtree_600SemiBold';
  if (w >= 500) return 'Figtree_500Medium';
  return 'Figtree_400Regular';
};

const Nested = createContext(false);

function fontStyle(style: any, nested: boolean): TextStyle | null {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  if (flat.fontFamily) return null;
  // Texte imbriqué sans graisse : il hérite de son parent.
  if (nested && flat.fontWeight === undefined) return null;
  return { fontFamily: figtree(flat.fontWeight), fontWeight: 'normal' };
}

export function Text({ style, ...props }: TextProps & { ref?: React.Ref<RNText> }) {
  const nested = useContext(Nested);
  return (
    <Nested.Provider value={true}>
      <RNText {...props} style={[style, fontStyle(style, nested)]} />
    </Nested.Provider>
  );
}

const NO_RETURN_KEY = ['numeric', 'number-pad', 'decimal-pad', 'phone-pad'];

export function TextInput({ style, ...props }: TextInputProps & { ref?: React.Ref<RNTextInput> }) {
  const id = useId();
  // iOS : ces claviers n'ont aucune touche pour se fermer, on ajoute « OK ».
  const needsBar = Platform.OS === 'ios' && props.inputAccessoryViewID === undefined
    && (props.multiline || NO_RETURN_KEY.includes(props.keyboardType ?? ''));
  const input = (
    <RNTextInput {...props} {...(needsBar ? { inputAccessoryViewID: id } : null)} style={[{ minWidth: 0 }, style, fontStyle(style, false)]} />
  );
  if (!needsBar) return input;
  return (
    <>
      {input}
      <InputAccessoryView nativeID={id} backgroundColor="#FFF6EC">
        <View style={{ alignItems: 'flex-end', paddingHorizontal: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="OK" onPress={() => Keyboard.dismiss()} style={{ minWidth: 64, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <RNText style={{ fontFamily: 'Figtree_700Bold', fontSize: 17, color: '#D63A22' }}>OK</RNText>
          </Pressable>
        </View>
      </InputAccessoryView>
    </>
  );
}
export type TextInput = RNTextInput;
