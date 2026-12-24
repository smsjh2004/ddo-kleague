import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { formatWon } from '../../utils/format';
import { haptic } from '../../utils/motion';

const HEIGHT = 156;
const CHIP = 24;
const TOP = CHIP + 14; // the amount has this row to itself, so it never covers the line
const BOTTOM = 8; // keeps the line and dots on zero inside the canvas

// Spend per month as a line. One month is always picked and shows its amount.
// `amounts` has 12 numbers; `until` is the last month that has begun.
export default function SpendChart({ amounts, until = 12, initialMonth, colors }) {
  const [width, setWidth] = useState(0);
  const [chipWidth, setChipWidth] = useState(0);
  const [picked, setPicked] = useState(initialMonth);

  const max = Math.max(...amounts, 1);
  const x = (month) => (month - 0.5) * (width / 12);
  const y = (amount) => HEIGHT - BOTTOM - (amount / max) * (HEIGHT - TOP - BOTTOM);
  const months = amounts.map((amount, i) => ({ month: i + 1, amount }));
  const begun = months.filter((m) => m.month <= until);
  const amount = amounts[picked - 1];

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.plot}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {[0, max / 2, max].map((v) => (
              <Line key={v} x1={0} x2={width} y1={y(v)} y2={y(v)} stroke={colors.grid} strokeWidth={1} />
            ))}
            <Line x1={x(picked)} x2={x(picked)} y1={CHIP} y2={y(amount)} stroke={colors.line} strokeWidth={1} strokeDasharray="3 3" />
            <Polyline
              points={begun.map((m) => `${x(m.month)},${y(m.amount)}`).join(' ')}
              fill="none"
              stroke={colors.line}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {begun.filter((m) => m.amount > 0 && m.month !== picked).map((m) => (
              <Circle key={m.month} cx={x(m.month)} cy={y(m.amount)} r={3.5} fill={colors.line} />
            ))}
            <Circle cx={x(picked)} cy={y(amount)} r={6} fill={colors.line} stroke={colors.card} strokeWidth={2} />
          </Svg>
        )}
        {/* Free of the month column's width, and kept inside the card at both ends. */}
        <View
          style={[styles.chip, {
            backgroundColor: colors.line,
            left: Math.max(0, Math.min(x(picked) - chipWidth / 2, width - chipWidth)),
            opacity: width && chipWidth ? 1 : 0,
          }]}
          onLayout={(e) => setChipWidth(e.nativeEvent.layout.width)}
        >
          <Text style={styles.chipText} numberOfLines={1}>{formatWon(amount)}</Text>
        </View>
      </View>

      <View style={styles.columns}>
        {months.map((m) => (
          <TouchableOpacity
            key={m.month}
            style={styles.column}
            activeOpacity={0.6}
            disabled={m.month > until}
            onPress={() => { haptic.select(); setPicked(m.month); }}
            accessibilityRole="button"
            accessibilityState={{ selected: m.month === picked, disabled: m.month > until }}
            accessibilityLabel={`${m.month}월 지출 ${formatWon(m.amount)}`}
          >
            <Text style={[styles.month, { color: m.month === picked ? colors.line : colors.label, opacity: m.month > until ? 0.45 : 1 }]}>{m.month}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { height: HEIGHT, marginBottom: 22 },
  chip: { position: 'absolute', top: 0, height: CHIP, paddingHorizontal: 9, borderRadius: 8, justifyContent: 'center' },
  chipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  columns: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  column: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  month: { fontSize: 11, lineHeight: 16, fontWeight: '800' },
});
