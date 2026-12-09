import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal, Platform, Pressable, ScrollView, ScrollViewProps, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { C, F, MAXW } from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

type Kind = 'red' | 'dark' | 'outline' | 'white';
export function Btn({ title, onPress, kind = 'red', small, icon, style, disabled }: {
  title: string; onPress: () => void; kind?: Kind; small?: boolean; icon?: IconName; style?: ViewStyle; disabled?: boolean;
}) {
  const bg = { red: C.red, dark: C.dark, outline: 'transparent', white: C.white }[kind];
  const fg = { red: C.white, dark: C.white, outline: C.ink, white: C.ink }[kind];
  const bd = { red: C.red, dark: C.dark, outline: C.line, white: C.white }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        s.btn, small && s.btnSm, { backgroundColor: bg, borderColor: bd }, (pressed || hovered) && { opacity: 0.86 }, disabled && { opacity: 0.5 }, style,
      ]}
    >
      {icon && <Ionicons name={icon} size={small ? 15 : 17} color={fg} />}
      <Text style={[s.btnTxt, small && { fontSize: 13 }, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function IconBtn({ icon, onPress, label, on, size = 18, style }: {
  icon: IconName; onPress: () => void; label: string; on?: boolean; size?: number; style?: ViewStyle;
}) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} accessibilityRole="button" hitSlop={6} style={[s.iconBtn, style, on && { backgroundColor: C.red, borderColor: C.red }]}>
      <Ionicons name={icon} size={size} color={on ? C.white : C.ink} />
    </Pressable>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!on }} onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipTxt, on && { color: C.white }]}>{label}</Text>
    </Pressable>
  );
}
export const Chips = ({ children }: { children: React.ReactNode }) => <View style={s.chips}>{children}</View>;
export const ChipRow = ({ children }: { children: React.ReactNode }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 16 }}>{children}</ScrollView>
);

export function Check({ label, on, onPress }: { label: React.ReactNode; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={s.check} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
      <View style={[s.box, on && { backgroundColor: C.red, borderColor: C.red }]}>{on && <Ionicons name="checkmark" size={14} color={C.white} />}</View>
      <Text style={s.checkTxt}>{label}</Text>
    </Pressable>
  );
}

export function Label({ children, unit }: { children: React.ReactNode; unit?: string }) {
  return <Text style={s.label}>{children}{unit ? <Text style={s.unit}> {unit}</Text> : null}</Text>;
}

export function Field({ label, unit, style, ...rest }: TextInputProps & { label: string; unit?: string }) {
  return (
    // A multi-line box keeps its own height: with flex: 1 in a column it was squeezed and spilled over the next field.
    <View style={[{ flex: 1, minWidth: 140 }, rest.multiline && { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' }, style as ViewStyle]}>
      <Label unit={unit}>{label}</Label>
      <TextInput placeholderTextColor={C.mute} style={[s.input, rest.multiline && { minHeight: 96, textAlignVertical: 'top' }]} {...rest} />
    </View>
  );
}

export interface Opt<T extends string> { v: T; label: string }
/**
 * Dropdown. Long lists (more than 8 choices) get a search box.
 * custom: the person may also use what they typed when it is not in the list (such as a city with no listings yet).
 */
export function Select<T extends string>({ label, value, options, onChange, style, custom }: {
  label?: string; value: T; options: Opt<T>[]; onChange: (v: T) => void; style?: ViewStyle; custom?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const cur = options.find(o => o.v === value);
  const searchable = options.length > 8 || !!custom;
  const typed = q.trim().replace(/\s+/g, ' ');
  const shown = typed ? options.filter(o => o.label.toLowerCase().includes(typed.toLowerCase())) : options;
  const exact = options.some(o => o.v.toLowerCase() === typed.toLowerCase());
  // Capitalise each word of a typed city: "salem" -> "Salem".
  const own = typed.replace(/\b\w/g, ch => ch.toUpperCase()) as T;
  const choose = (v: T) => { onChange(v); setOpen(false); setQ(''); };
  const close = () => { setOpen(false); setQ(''); };
  return (
    <View style={[{ flex: 1, minWidth: 150 }, style]}>
      {label ? <Label>{label}</Label> : null}
      <Pressable style={s.select} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label ?? 'Choose'}: ${cur?.label ?? ''}`}>
        <Text style={s.selectTxt} numberOfLines={1}>{cur?.label ?? 'Choose'}</Text>
        <Ionicons name="chevron-down" size={16} color={C.mute} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={s.backdrop} onPress={close}>
          <Pressable style={s.sheet} onPress={() => {}}>
            {label ? <Text style={s.sheetT}>{label}</Text> : null}
            {searchable ? (
              <View style={s.search}>
                <Ionicons name="search" size={16} color={C.mute} />
                <TextInput value={q} onChangeText={setQ} autoFocus={Platform.OS === 'web'} placeholder={custom ? `Search or type a ${(label ?? 'name').toLowerCase()}` : 'Search'}
                  placeholderTextColor={C.mute} style={s.searchIn} autoCorrect={false} accessibilityLabel={`Search ${label ?? ''}`}
                  returnKeyType="done" onSubmitEditing={() => { if (shown.length === 1) choose(shown[0].v); else if (custom && typed && !exact) choose(own); }} />
                {q ? <Pressable onPress={() => setQ('')} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={18} color={C.mute} /></Pressable> : null}
              </View>
            ) : null}
            <ScrollView keyboardShouldPersistTaps="handled">
              {shown.map(o => (
                <Pressable key={o.v} style={s.opt} onPress={() => choose(o.v)}>
                  <Text style={[s.optTxt, o.v === value && { color: C.red, fontFamily: F.b }]}>{o.label}</Text>
                  {o.v === value && <Ionicons name="checkmark" size={18} color={C.red} />}
                </Pressable>
              ))}
              {/* After the matches: typing "mad" shows Madurai first, and "Use Mad" last. */}
              {custom && typed && !exact ? (
                <Pressable style={s.opt} onPress={() => choose(own)}>
                  <Text style={[s.optTxt, { color: C.red, fontFamily: F.m }]}>Use “{own}”{shown.length ? '' : ` (no listings there yet)`}</Text>
                  <Ionicons name="add" size={18} color={C.red} />
                </Pressable>
              ) : null}
              {!shown.length && !(custom && typed) ? <Text style={[s.optTxt, { padding: 14, color: C.mute }]}>No match for “{typed}”.</Text> : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export function Seg<T extends string>({ options, value, onChange }: { options: Opt<T>[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={s.seg}>
      {options.map(o => (
        <Pressable key={o.v} onPress={() => onChange(o.v)} style={[s.segBtn, value === o.v && s.segOn]} accessibilityRole="button" accessibilityState={{ selected: value === o.v }}>
          <Text style={[s.segTxt, value === o.v && { color: C.white }]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Centred column up to the site width. */
export const Wrap = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => (
  <View style={[{ width: '100%', maxWidth: MAXW, alignSelf: 'center', paddingHorizontal: 16 }, style]}>{children}</View>
);

export const Page = ({ children, contentContainerStyle, ...rest }: ScrollViewProps & { children: React.ReactNode }) => (
  <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[{ paddingBottom: 32 }, contentContainerStyle]} keyboardShouldPersistTaps="handled" {...rest}>
    {children}
  </ScrollView>
);

/** Responsive grid: as many columns of at least `min` px as fit. */
export function Grid({ children, min = 300, gap = 20 }: { children: React.ReactNode; min?: number; gap?: number }) {
  const [w, setW] = useState(0);
  const cols = Math.max(1, Math.floor((w + gap) / (min + gap)));
  const item = (w - gap * (cols - 1)) / cols;
  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {w > 0 && React.Children.map(children, c => (c ? <View style={{ width: item }}>{c}</View> : null))}
    </View>
  );
}

export function Title({ children, sub, action, onAction }: { children: React.ReactNode; sub?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.titleRow}>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>{children}</Text>
        {sub ? <Text style={s.sub}>{sub}</Text> : null}
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="link">
          <Text style={s.action}>{action} ›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export const Badge = ({ label, color = C.red }: { label: string; color?: string }) => (
  <Text style={[s.badge, { backgroundColor: color }]}>{label}</Text>
);

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <View style={s.empty}><Text style={{ color: C.text, textAlign: 'center', fontSize: 15, fontFamily: F.r }}>{children}</Text></View>
);
export const Panel = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => <View style={[s.panel, style]}>{children}</View>;
export const Note = ({ children }: { children: React.ReactNode }) => <Text style={s.note}>{children}</Text>;
export const P = ({ children }: { children: React.ReactNode }) => <Text style={s.p}>{children}</Text>;

export const s = StyleSheet.create({
  btn: { minHeight: 46, paddingHorizontal: 18, borderRadius: 4, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  btnSm: { minHeight: 38, paddingHorizontal: 12 },
  btnTxt: { fontFamily: F.m, fontSize: 15 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  chip: { paddingVertical: 8, paddingHorizontal: 13, borderRadius: 4, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg },
  chipOn: { backgroundColor: C.red, borderColor: C.red },
  chipTxt: { fontSize: 14, fontFamily: F.r, color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, marginTop: 10 },
  box: { width: 22, height: 22, borderRadius: 4, borderWidth: 1.5, borderColor: C.mute, alignItems: 'center', justifyContent: 'center' },
  checkTxt: { fontSize: 14, fontFamily: F.r, color: C.ink, flexShrink: 1 },
  label: { fontSize: 14, fontFamily: F.m, color: C.ink, marginTop: 14, marginBottom: 6 },
  unit: { fontFamily: F.r, color: C.mute },
  input: { minHeight: 46, borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontFamily: F.r, color: C.ink, backgroundColor: C.bg },
  select: { minHeight: 46, borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: C.bg },
  selectTxt: { fontSize: 15, fontFamily: F.r, color: C.ink, flex: 1 },
  backdrop: { flex: 1, backgroundColor: C.scrim, justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: C.bg, borderRadius: 8, paddingVertical: 8, maxHeight: '75%', width: '100%', maxWidth: 420, alignSelf: 'center' },
  sheetT: { fontSize: 13, fontFamily: F.m, color: C.mute, paddingHorizontal: 18, paddingVertical: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginBottom: 6, paddingHorizontal: 12, borderWidth: 1, borderColor: C.line, borderRadius: 6, backgroundColor: C.soft },
  searchIn: { flex: 1, height: 42, fontSize: 15, fontFamily: F.r, color: C.ink, outlineStyle: 'none' } as never,
  opt: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, minHeight: 48 },
  optTxt: { fontSize: 16, fontFamily: F.r, color: C.ink },
  seg: { flexDirection: 'row', borderWidth: 1, borderColor: C.line, borderRadius: 4, padding: 3, gap: 3, backgroundColor: C.bg },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 3, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  segOn: { backgroundColor: C.red },
  segTxt: { fontFamily: F.m, fontSize: 14, color: C.ink },
  titleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginBottom: 16 },
  title: { fontSize: 24, fontFamily: F.b, color: C.ink, letterSpacing: -0.3 },
  sub: { fontSize: 15, fontFamily: F.r, color: C.text, marginTop: 3 },
  action: { fontSize: 14, fontFamily: F.m, color: C.red },
  badge: { color: C.white, fontSize: 12, fontFamily: F.m, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 3, overflow: 'hidden', alignSelf: 'flex-start' },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, borderRadius: 6, padding: 24 },
  panel: { backgroundColor: C.soft, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 18 },
  note: { fontSize: 13, fontFamily: F.r, color: C.mute, marginTop: 10 },
  p: { fontSize: 16, lineHeight: 25, fontFamily: F.r, color: C.text, marginTop: 10 },
});
