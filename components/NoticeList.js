import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../constants/Colors';
import { noticeBlocks, noticeDate } from '../utils/noticeText';

// An update reads like a change log: what kind of change on the left, the
// changes on the right.
function Changes({ blocks, colors, ink, isDark }) {
  return blocks.map((block, i) => (
    <View key={i} style={styles.change}>
      <View style={styles.kindColumn}>
        <View style={[styles.kind, { backgroundColor: block.heading === '새 기능' ? ink : colors.bgTag }]}>
          <Text style={[styles.kindText, { color: block.heading === '새 기능' ? (isDark ? '#0B1F45' : '#FFFFFF') : colors.textBody }]}>{block.heading}</Text>
        </View>
      </View>
      <View style={styles.changeItems}>
        {block.items.map((item) => <Text key={item} style={[styles.body, { color: colors.textBody }]}>{item}</Text>)}
      </View>
    </View>
  ));
}

function Article({ blocks, colors, ink }) {
  return blocks.map((block, i) => (block.items ? (
    <View key={i} style={styles.section}>
      {block.heading ? <Text style={[styles.heading, { color: ink }]}>{block.heading}</Text> : null}
      {block.items.map((item) => (
        <View key={item} style={styles.bullet}>
          <View style={[styles.dot, { backgroundColor: colors.textMuted }]} />
          <Text style={[styles.body, styles.bulletText, { color: colors.textBody }]}>{item}</Text>
        </View>
      ))}
    </View>
  ) : <Text key={i} style={[styles.body, { color: colors.textBody }]}>{block.text}</Text>));
}

export default function NoticeList({ notices, theme = 'light' }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const [toggled, setToggled] = useState({});
  const latestUpdate = notices.find((n) => n.update);

  return notices.map((notice, i) => {
    const open = toggled[notice.id] ?? (i === 0 || notice === latestUpdate);
    const Body = notice.update ? Changes : Article;
    return (
      <View key={notice.id} style={i > 0 && { borderTopWidth: 1, borderTopColor: colors.borderColor }}>
        <TouchableOpacity
          style={styles.head}
          activeOpacity={0.6}
          onPress={() => setToggled((old) => ({ ...old, [notice.id]: !open }))}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
        >
          <View style={styles.headText}>
            <Text style={[notice.update ? styles.updateTitle : styles.title, { color: ink }]}>{notice.title}</Text>
            <Text style={[styles.date, { color: colors.textMuted }]}>{noticeDate(notice.date)}</Text>
          </View>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textMuted} />
        </TouchableOpacity>
        {open ? (
          <View style={styles.content}>
            <Body blocks={noticeBlocks(notice.body)} colors={colors} ink={ink} isDark={isDark} />
          </View>
        ) : null}
      </View>
    );
  });
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 18, paddingHorizontal: 4 },
  headText: { flex: 1, gap: 4 },
  title: { fontSize: 15, lineHeight: 21, fontWeight: '800' },
  updateTitle: { fontSize: 20, lineHeight: 27, fontWeight: '900' },
  date: { fontSize: 13, fontWeight: '600' },
  content: { gap: 16, paddingHorizontal: 4, paddingBottom: 26 },
  body: { fontSize: 14.5, lineHeight: 22, fontWeight: '500' },
  change: { flexDirection: 'row', gap: 12 },
  kindColumn: { width: 58, alignItems: 'flex-start' },
  kind: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  kindText: { fontSize: 12, lineHeight: 16, fontWeight: '800' },
  changeItems: { flex: 1, gap: 8 },
  section: { gap: 6 },
  heading: { fontSize: 14.5, lineHeight: 22, fontWeight: '800' },
  bullet: { flexDirection: 'row', gap: 9 },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 9 },
  bulletText: { flex: 1 },
});
