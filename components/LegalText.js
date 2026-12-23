import React from 'react';
import { StyleSheet, Text } from 'react-native';

export default function LegalText({ text, color }) {
  return (
    <Text style={[styles.text, { color }]}>
      {text.split('\n').map((line, i) => (
        <Text key={i} style={/^(제\d+조 |부칙)/.test(line) ? styles.heading : null}>{line}{'\n'}</Text>
      ))}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 13, fontWeight: '500', lineHeight: 21 },
  heading: { fontSize: 14, fontWeight: '900' },
});
