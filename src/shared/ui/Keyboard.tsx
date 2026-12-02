import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, LayoutAnimation, Platform, ScrollView as RNScrollView, TextInput, TouchableOpacity, View, type KeyboardEvent, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { hasFinePointer, useWide } from '@/shared/web/responsive';

export function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const a = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const b = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return open;
}

/**
 * Remonte TOUT l'écran (barres fixes comprises) au-dessus du clavier.
 * La hauteur est mesurée dans la fenêtre : aucun décalage d'en-tête à régler.
 * Ne pas imbriquer deux KeyboardScreen dans la même fenêtre.
 */
export function KeyboardScreen({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const ref = useRef<View>(null);
  const kbTop = useRef<number | null>(null);
  const [pad, setPad] = useState(0);
  const measure = useCallback((done?: (value: number) => void) => {
    ref.current?.measureInWindow((_x, y, _w, h) => {
      if (kbTop.current === null) return;
      const value = Math.max(0, Math.round(y + h - kbTop.current));
      if (done) done(value); else setPad(value);
    });
  }, []);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const ios = Platform.OS === 'ios';
    const set = (value: number, e?: KeyboardEvent) => {
      if (ios && e?.duration) {
        LayoutAnimation.configureNext({ duration: Math.max(e.duration, 10), update: { duration: Math.max(e.duration, 10), type: 'keyboard' } });
      }
      setPad(value);
    };
    const show = (e: KeyboardEvent) => {
      kbTop.current = e.endCoordinates.screenY;
      measure((value) => set(value, e));
    };
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillChangeFrame' : 'keyboardDidShow', show),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => { kbTop.current = null; set(0, e); }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [measure]);
  return (
    // La barre d'onglets disparaît clavier ouvert : l'écran grandit, on remesure.
    <View ref={ref} onLayout={() => { if (kbTop.current !== null) measure(); }} collapsable={false} style={[{ flex: 1 }, style, { paddingBottom: pad }]}>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

/** Zone défilante de formulaire : un appui sur un bouton marche clavier ouvert, glisser ferme le clavier, le champ actif reste visible. */
export function ScrollView({ onScroll, horizontal, ref: outer, wrapOnWide, ...props }: ScrollViewProps & { ref?: React.Ref<RNScrollView>; wrapOnWide?: boolean }) {
  const inner = useRef<RNScrollView>(null);
  const y = useRef(0);
  const setRef = useCallback((node: RNScrollView | null) => {
    inner.current = node;
    if (typeof outer === 'function') outer(node);
    else if (outer) (outer as React.MutableRefObject<RNScrollView | null>).current = node;
  }, [outer]);

  useEffect(() => {
    if (Platform.OS === 'web' || horizontal) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reveal = (kbTop: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const field = TextInput.State.currentlyFocusedInput();
        const scroll = inner.current as any;
        if (!field || !scroll) return;
        scroll.measureInWindow((_x: number, sy: number, _w: number, sh: number) => {
          field.measureInWindow((_fx: number, fy: number, _fw: number, fh: number) => {
            // 130 pt sous le champ : le bouton qui suit reste entier au-dessus du clavier.
            const bottom = Math.min(sy + sh, kbTop) - 130;
            const over = fy + fh - bottom;
            // Champ d'une autre fenêtre (modale) ou déjà visible : ne rien faire.
            if (over > 0 && over < 2000) scroll.scrollTo({ y: y.current + Math.min(over, Math.max(fy - sy - 8, 0)), animated: true });
          });
        });
      }, 120);
    };
    const a = Keyboard.addListener('keyboardDidShow', (e) => reveal(e.endCoordinates.screenY));
    return () => { a.remove(); clearTimeout(timer); };
  }, [horizontal]);

  // Site sur grand écran : une rangée « wrapOnWide » devient une grille qui revient à la ligne.
  const wide = Platform.OS === 'web' ? useWide() : false; // eslint-disable-line react-hooks/rules-of-hooks
  if (horizontal && wrapOnWide && wide) {
    return (
      <View style={props.style}>
        <View style={[props.contentContainerStyle, { flexDirection: 'row', flexWrap: 'wrap' }]}>{props.children}</View>
      </View>
    );
  }
  if (Platform.OS === 'web' && horizontal) {
    return <WebHScroll {...props} setRef={setRef} onScroll={onScroll} />;
  }

  return (
    <RNScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      scrollEventThrottle={16}
      {...props}
      horizontal={horizontal}
      ref={setRef}
      onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; (onScroll as any)?.(e); }}
    />
  );
}

/**
 * Site uniquement : rangée horizontale utilisable à la souris. La molette fait
 * défiler la rangée, et des flèches apparaissent (ordinateur seulement) quand
 * il reste du contenu à gauche ou à droite.
 */
function WebHScroll({ setRef, onScroll, style, ...props }: ScrollViewProps & { setRef: (n: RNScrollView | null) => void }) {
  const node = useRef<RNScrollView | null>(null);
  const [fine] = useState(hasFinePointer);
  const [st, setSt] = useState({ x: 0, w: 0, cw: 0 });
  const el = () => (node.current as any)?.getScrollableNode?.() as HTMLElement | undefined;

  useEffect(() => {
    const n = el();
    if (!n) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const max = n.scrollWidth - n.clientWidth;
      const next = Math.max(0, Math.min(max, n.scrollLeft + e.deltaY));
      if (max <= 0 || next === n.scrollLeft) return;
      e.preventDefault();
      n.scrollLeft = next;
    };
    n.addEventListener('wheel', onWheel, { passive: false });
    return () => n.removeEventListener('wheel', onWheel);
  }, []);

  const step = (dir: 1 | -1) => {
    const n = el();
    if (!n) return;
    const by = props.pagingEnabled ? n.clientWidth : Math.max(n.clientWidth * 0.8, 120);
    n.scrollBy({ left: dir * by, behavior: 'smooth' });
  };
  const canLeft = fine && st.x > 4;
  const canRight = fine && st.cw > st.w + 4 && st.x < st.cw - st.w - 4;

  return (
    <View style={[style, { position: 'relative' }]}>
      <RNScrollView
        scrollEventThrottle={16}
        {...props}
        horizontal
        ref={(r) => { node.current = r; setRef(r); }}
        onLayout={(e) => { const w = e.nativeEvent.layout.width; setSt((s) => ({ ...s, w })); props.onLayout?.(e); }}
        onContentSizeChange={(cw, ch) => { setSt((s) => ({ ...s, cw })); props.onContentSizeChange?.(cw, ch); }}
        onScroll={(e) => { const x = e.nativeEvent.contentOffset.x; setSt((s) => ({ ...s, x })); (onScroll as any)?.(e); }}
      />
      {canLeft && <ArrowBtn dir={-1} onPress={() => step(-1)} />}
      {canRight && <ArrowBtn dir={1} onPress={() => step(1)} />}
    </View>
  );
}

function ArrowBtn({ dir, onPress }: { dir: 1 | -1; onPress: () => void }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? '◀' : '▶'}
      onPress={onPress}
      activeOpacity={0.8}
      style={[{
        position: 'absolute', top: '50%', marginTop: -20, width: 40, height: 40, borderRadius: 20,
        backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 4px 14px rgba(51,21,14,0.22)', cursor: 'pointer',
      } as any, dir < 0 ? { left: 6 } : { right: 6 }]}
    >
      <Ionicons name={dir < 0 ? 'chevron-back' : 'chevron-forward'} size={22} color="#33150E" />
    </TouchableOpacity>
  );
}
export type ScrollView = RNScrollView;
