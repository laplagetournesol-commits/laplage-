// Site sur ordinateur : mise en page de site (barre du haut, contenu centré,
// grilles). Tout est conditionné au web ET à une fenêtre large : sur iPhone et
// Android, ces outils ne changent rien (useWide() vaut toujours false).
import React from 'react';
import { Platform, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';

/** À partir de cette largeur, le site passe en mise en page « ordinateur ». */
export const WIDE_MIN = 900;
/** Largeur maximale du contenu centré. */
export const CONTENT_MAX = 1180;
/** Marge latérale du contenu sur grand écran. */
export const WIDE_PAD = 32;
/** Hauteur de la barre de navigation du haut. */
export const WEB_NAV_H = 72;

const IS_WEB = Platform.OS === 'web';

/** Vrai seulement sur le site, fenêtre d'au moins WIDE_MIN px. */
export function useWide(): boolean {
  const { width } = useWindowDimensions();
  return IS_WEB && width >= WIDE_MIN;
}

/** Largeur utile du contenu centré (marges comprises) ; sur téléphone : largeur de l'écran. */
export function useContentWidth(max: number = CONTENT_MAX): number {
  const { width } = useWindowDimensions();
  const wide = IS_WEB && width >= WIDE_MIN;
  return wide ? Math.min(width, max + WIDE_PAD * 2) - WIDE_PAD * 2 : width;
}

/** Vrai si la souris est l'outil principal (ordinateur) : flèches de défilement, etc. */
export function hasFinePointer(): boolean {
  if (!IS_WEB || typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

/**
 * Contenu centré à largeur maximale sur grand écran. Sur téléphone (et sur
 * iPhone / Android), rend ses enfants tels quels, sans vue supplémentaire.
 */
export function Center({ children, max = CONTENT_MAX, pad = WIDE_PAD, style }: {
  children: React.ReactNode; max?: number; pad?: number; style?: StyleProp<ViewStyle>;
}) {
  const wide = useWide();
  if (!wide) return <>{children}</>;
  return (
    <View style={[{ width: '100%', maxWidth: max + pad * 2, alignSelf: 'center', paddingHorizontal: pad }, style]}>
      {children}
    </View>
  );
}

/** Rangée de colonnes sur grand écran ; rien du tout sur téléphone. */
export function WideRow({ children, gap = 32, style }: { children: React.ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  const wide = useWide();
  if (!wide) return <>{children}</>;
  return <View style={[{ flexDirection: 'row', alignItems: 'flex-start', gap }, style]}>{children}</View>;
}

/** Colonne d'une WideRow ; rien du tout sur téléphone. */
export function WideCol({ children, flex = 1, style }: { children: React.ReactNode; flex?: number; style?: StyleProp<ViewStyle> }) {
  const wide = useWide();
  if (!wide) return <>{children}</>;
  return <View style={[{ flex, minWidth: 0 }, style]}>{children}</View>;
}

/**
 * Écran entier en colonne centrée sur grand écran (formulaires, pages de
 * texte) : lisible, jamais étiré sur toute la largeur. Sur téléphone : rien.
 */
export function WebColumn({ children, max = 820, bg }: { children: React.ReactNode; max?: number; bg?: string }) {
  const wide = useWide();
  if (!wide) return <>{children}</>;
  const col = <View style={{ flex: 1, width: '100%', maxWidth: max, alignSelf: 'center' }}>{children}</View>;
  // bg : fond autour de la colonne (sinon le fond gris par défaut des onglets apparaît).
  return bg ? <View style={{ flex: 1, backgroundColor: bg }}>{col}</View> : col;
}

/**
 * Site : image de fond (ImageBackground) qui remplit vraiment son cadre. Sans
 * ça, react-native-web lui garde la largeur du fichier (photo coupée ou qui
 * déborde sur grand écran). Sur iPhone / Android : undefined, rien ne change.
 */
export const WEB_FILL: { width: '100%'; height: '100%' } | undefined = IS_WEB ? { width: '100%', height: '100%' } : undefined;
