import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { adjacentMonth } from '../../../wallet-data.mjs';
import { colors } from '../ui';

export const palette = {
  paper: colors.background, surface: colors.panel, ink: colors.ink, muted: colors.muted,
  accent: colors.brand, tint: colors.selected, border: colors.border, danger: '#9c2046',
};

export function Title({ children, small = false }) {
  return <Text accessibilityRole="header" style={small ? styles.subtitle : styles.title}>{children}</Text>;
}

export function Copy({ children, error, strong }) {
  return <Text accessibilityLiveRegion={error ? 'polite' : 'none'}
    style={[styles.copy, strong && styles.strong, error && styles.error]}>{children}</Text>;
}

export function Card({ children }) {
  return <View style={styles.card}>{children}</View>;
}

export function Button({ label, onPress, secondary, disabled, selected, danger }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled, selected: !!selected }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [
      styles.button, secondary && styles.secondary, selected && styles.selected, danger && styles.danger,
      (disabled || pressed) && styles.dim,
    ]}>
    <Text style={[styles.buttonText, secondary && styles.secondaryText, selected && styles.selectedText]}>{label}</Text>
  </Pressable>;
}

export function Row({ children }) {
  return <View style={styles.row}>{children}</View>;
}

export function Field({ label, multiline, ...props }) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor={palette.muted} autoCorrect={false}
      style={[styles.input, multiline && styles.multiline]} multiline={multiline} {...props} />
  </View>;
}

export function Choices({ options, value, onChange }) {
  return <Row>{options.map(item => {
    const option = typeof item === 'string' ? { value: item, label: item } : item;
    return <Button key={option.value} label={option.label} secondary selected={value === option.value}
      onPress={() => onChange(option.value)} />;
  })}</Row>;
}

const monthDays = Array.from({ length: 31 }, (_, index) => String(index + 1));
const weekDays = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const monthTitle = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });

export const displayDate = date => date.split('-').reverse().join('/');

function CalendarField({ label, value, onChange, monthly, defaultMonth, required }) {
  const [expanded, setExpanded] = useState(false);
  const firstMonth = defaultMonth || isoDate().slice(0, 7);
  const [month, setMonth] = useState(value && !monthly ? value.slice(0, 7) : firstMonth);
  const [year, monthNumber] = month.split('-').map(Number);
  const first = new Date(year, monthNumber - 1, 1);
  const days = monthly ? monthDays : monthDays.slice(0, new Date(year, monthNumber, 0).getDate());
  const displayed = value && (monthly ? 'Dia ' + value : displayDate(value));
  function choose(day) {
    onChange(day);
    setExpanded(false);
  }
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={displayed ? label + ', ' + displayed : label}
      accessibilityState={{ expanded }} onPress={() => {
        Keyboard.dismiss();
        if (!expanded && !monthly) setMonth(value ? value.slice(0, 7) : firstMonth);
        setExpanded(!expanded);
      }}
      style={[styles.input, styles.dayTrigger]}>
      <Text style={value ? styles.dayText : styles.copy}>{displayed || (monthly ? 'Escolher dia' : 'Escolher data')}</Text>
      <CalendarDays size={19} color={palette.accent} />
    </Pressable>
    {expanded && <View style={styles.dayPicker}>
      {monthly ? <Copy>Escolha o dia de vencimento de cada mês.</Copy> : <>
        <View style={styles.dayTrigger}>
          <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" accessibilityState={{ disabled: month === '2000-01' }}
            disabled={month === '2000-01'} onPress={() => setMonth(adjacentMonth(month, -1))} style={styles.monthArrow}>
            <ChevronLeft size={20} color={palette.accent} />
          </Pressable>
          <Text accessibilityLiveRegion="polite" style={styles.dayText}>{monthTitle.format(first)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" accessibilityState={{ disabled: month === '2099-12' }}
            disabled={month === '2099-12'} onPress={() => setMonth(adjacentMonth(month, 1))} style={styles.monthArrow}>
            <ChevronRight size={20} color={palette.accent} />
          </Pressable>
        </View>
        <View style={styles.dayGrid} importantForAccessibility="no-hide-descendants">
          {weekDays.map((day, index) => <Text key={index} style={styles.weekDay}>{day}</Text>)}
        </View>
      </>}
      <View style={styles.dayGrid}>
        {!monthly && weekDays.slice(0, first.getDay()).map((_, index) => <View key={'gap' + index} style={styles.dayCell} />)}
        {days.map(day => {
          const candidate = monthly ? day : month + '-' + day.padStart(2, '0');
          const selected = candidate === value;
          return <View key={day} style={styles.dayCell}>
            <Pressable accessibilityRole="button" accessibilityLabel={'Dia ' + day}
              accessibilityState={{ selected }} style={[styles.dayButton, selected && styles.selected]}
              onPress={() => choose(candidate)}>
              <Text style={[styles.dayText, selected && styles.buttonText]}>{day}</Text>
            </Pressable>
          </View>;
        })}
      </View>
      {!required && value && <Button label="Limpar vencimento" secondary onPress={() => choose('')} />}
    </View>}
  </View>;
}

export function Form({ fields, initial = {}, label = 'Salvar', onSubmit, onCancel, renderDetails }) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const lock = useRef(false);
  const activeFields = typeof fields === 'function' ? fields(values) : fields;
  const set = (name, value) => setValues(old => ({ ...old, [name]: value }));
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setLoading(true);
    setError('');
    try {
      const missing = activeFields.find(field => field.required && !String(values[field.name] ?? '').trim());
      if (missing) throw new Error('Preencha ' + missing.label.toLowerCase() + '.');
      await onSubmit(values);
    } catch (cause) {
      setError(cause.message);
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }
  return <>
    {activeFields.map(({ name, options, calendar, defaultMonth, label: title, required, ...input }) => {
      const value = values[name] ?? '';
      const onChange = next => set(name, next);
      if (calendar) return <CalendarField key={name} label={title} value={value} onChange={onChange}
        monthly={calendar === 'monthly'} defaultMonth={defaultMonth} required={required} />;
      if (options) return <View key={name}><Copy strong>{title}</Copy>
        <Choices options={options} value={value} onChange={onChange} />
      </View>;
      return <Field key={name} label={title} value={value} onChangeText={onChange} {...input} />;
    })}
    {renderDetails?.(values)}
    {!!error && <Copy error>{error}</Copy>}
    <Row><Button label={loading ? 'Aguarde…' : label} onPress={submit} disabled={loading} />
      {!!onCancel && <Button label="Cancelar" secondary onPress={onCancel} disabled={loading} />}</Row>
  </>;
}

export function useResource(api, path, delay = 0) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const version = useRef(0);
  const busy = useRef(false);
  const refresh = useCallback(async () => {
    if (!path || busy.current) return;
    const id = ++version.current;
    try {
      const response = await api(path);
      if (id === version.current) { setData(response); setError(''); }
    } catch (cause) {
      if (id === version.current) setError(cause.message);
    }
  }, [api, path]);
  useEffect(() => {
    refresh();
    const timer = delay ? setInterval(refresh, delay) : null;
    return () => { ++version.current; if (timer) clearInterval(timer); };
  }, [refresh, delay]);
  async function write(body) {
    if (busy.current) throw new Error('Aguarde a operação anterior.');
    busy.current = true;
    ++version.current;
    try {
      const result = await api(path, body);
      setData(result);
      setError('');
      return result;
    } catch (cause) {
      setError(cause.message);
      throw cause;
    } finally {
      busy.current = false;
    }
  }
  return { data, refresh, error, write };
}

export function Status({ resource }) {
  if (resource.error) return <Card><Copy error>{resource.error}</Copy><Button secondary label="Atualizar" onPress={resource.refresh} /></Card>;
  return resource.data ? null : <ActivityIndicator color={palette.accent} />;
}

export const field = (name, label, props = {}) => ({ name, label, ...props });
export const moneyField = (name, label) => field(name, label, { keyboardType: 'decimal-pad', placeholder: '0,00', required: true });
export const dateField = (name, label) => field(name, label, { placeholder: 'AAAA-MM-DD', maxLength: 10 });
export const monthField = field('month', 'Mês', { placeholder: 'AAAA-MM', maxLength: 7, required: true });
export const countField = (name, label) => field(name, label, { keyboardType: 'number-pad', required: true });
export const money = cents => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
export const isoDate = (date = new Date()) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
  String(date.getDate()).padStart(2, '0')].join('-');
export function cents(value) {
  const raw = String(value ?? '').trim();
  if (!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(raw) && !/^-?\d+\.\d{1,2}$/.test(raw)) {
    throw new Error('Informe um valor válido, como 120,50.');
  }
  const brazilian = raw.includes(',') || /^-?\d{1,3}(?:\.\d{3})+$/.test(raw);
  return Math.round(100 * Number(brazilian ? raw.replace(/\./g, '').replace(',', '.') : raw));
}
export const amountInput = value => (value / 100).toFixed(2).replace('.', ',');
export const option = (value, label) => ({ value, label });

const styles = StyleSheet.create({
  title: { color: palette.ink, fontSize: 29, fontWeight: '800', marginBottom: 8 },
  subtitle: { color: palette.ink, fontSize: 19, fontWeight: '700', marginVertical: 4 },
  copy: { color: palette.muted, fontSize: 15, lineHeight: 22 },
  strong: { color: palette.ink, fontWeight: '700' },
  error: { color: palette.danger },
  card: { backgroundColor: palette.surface, borderRadius: 21, borderColor: palette.border, borderWidth: 1, padding: 15, gap: 9 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  button: { paddingHorizontal: 13, minHeight: 44, justifyContent: 'center', borderRadius: 12, backgroundColor: palette.accent },
  secondary: { backgroundColor: palette.tint },
  selected: { backgroundColor: palette.accent },
  danger: { backgroundColor: palette.danger },
  dim: { opacity: 0.65 },
  buttonText: { color: 'white', fontWeight: '700', fontSize: 14 },
  secondaryText: { color: palette.accent },
  selectedText: { color: 'white' },
  field: { gap: 4 },
  label: { color: palette.ink, fontSize: 14, fontWeight: '700' },
  input: { color: palette.ink, backgroundColor: palette.paper, borderColor: palette.border, borderWidth: 1,
    borderRadius: 11, paddingHorizontal: 11, minHeight: 46, fontSize: 16 },
  multiline: { minHeight: 86, textAlignVertical: 'top', paddingTop: 10 },
  dayTrigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayPicker: { borderRadius: 11, backgroundColor: palette.paper, borderWidth: 1, borderColor: palette.border, padding: 8 },
  dayGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.28%', paddingVertical: 2, paddingHorizontal: 1 },
  weekDay: { width: '14.28%', textAlign: 'center', color: palette.muted, fontSize: 13 },
  monthArrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dayButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: palette.tint },
  dayText: { color: palette.ink, fontSize: 15, fontWeight: '700' },
});
