import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../constants/Colors';
import TeamBadge from './TeamBadge';

// Room under the match for the stamp, which hangs over the ticket's edge.
export const ticketStyle = { width: '100%', maxWidth: 340, borderRadius: 18, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 78 };
export const stampStyle = { right: 14, bottom: -24 };

// What is printed on the ticket that gets stamped: date, stadium, teams, score.
export default function StampTicket({ log, theme = 'light' }) {
  const colors = Colors[theme];
  const ink = theme === 'dark' ? '#F2F4F7' : '#001C48';
  const team = (name) => (
    <View style={styles.team}>
      <TeamBadge teamName={name} size={36} />
      <Text style={[styles.name, { color: colors.textBody }]} numberOfLines={1}>{name}</Text>
    </View>
  );
  return (
    <>
      <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>{[log.date.replace(/-/g, '.'), log.stadium].filter(Boolean).join(' · ')}</Text>
      <View style={styles.match}>
        {team(log.homeTeam)}
        <Text style={[styles.score, { color: ink }]}>{log.homeScore} : {log.awayScore}</Text>
        {team(log.awayTeam)}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  meta: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  match: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  team: { flex: 1, alignItems: 'center', gap: 8 },
  name: { fontSize: 13, fontWeight: '800' },
  score: { fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'] },
});
