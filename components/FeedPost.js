import React, { useState } from 'react';
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../constants/Colors';
import { calculateOutcome } from '../utils/achievements';
import { daysAgoLabel } from '../utils/date';
import { photosOf } from '../utils/photoRefs';
import TeamBadge from './TeamBadge';

const RESULT = { 승: '승리', 무: '무승부', 패: '패배' };
const REVIEW_LINES = 3;
const shortName = (name) => (name || '').replace(/ FC.*$/, '');

// The words, cut at three lines until 더보기 is tapped.
function Review({ text, ink, muted, onPress }) {
  const [long, setLong] = useState(null); // null until measured
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
        <Text style={[styles.review, ink]} numberOfLines={expanded ? undefined : REVIEW_LINES}>{text}</Text>
        {/* A cut text does not report its real length, so an uncut copy is measured once. */}
        {long === null && (
          <Text
            style={[styles.review, styles.measure]}
            onTextLayout={(e) => setLong(e.nativeEvent.lines.length > REVIEW_LINES)}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {text}
          </Text>
        )}
      </TouchableOpacity>
      {long && !expanded && (
        <TouchableOpacity onPress={() => setExpanded(true)} hitSlop={{ top: 6, bottom: 6, left: 16, right: 24 }} style={styles.more} activeOpacity={0.6} accessibilityRole="button">
          <Text style={[styles.moreText, { color: muted }]}>더보기</Text>
        </TouchableOpacity>
      )}
    </>
  );
}

// One friend's diary in the feed: who, the photos edge to edge, the score, the words.
// `onOpen(page)` gets the photo on show, `onAuthor` opens the friend's profile.
// On that profile `showAuthor` is off, and the date moves down to the stadium.
export default function FeedPost({ theme = 'light', log, author: given, showAuthor = true, transition, onOpen, onAuthor }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);
  const [page, setPage] = useState(0);

  const author = given || log.author || {};
  const photos = photosOf(log);
  const height = Math.min(width * 1.12, window.height * 0.6);
  const outcome = calculateOutcome(log, author.my_team);
  const result = RESULT[outcome] || outcome;
  const resultColor = {
    승: isDark ? '#6CE9A6' : '#067647',
    패: isDark ? '#FDA29B' : '#D92D20',
  }[outcome] || colors.textMuted;
  const open = () => onOpen(page);
  const ink = { color: colors.textBody };
  const big = photos.length === 0;

  return (
    <View style={{ backgroundColor: colors.bgBody }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {showAuthor && (
      <TouchableOpacity style={styles.author} onPress={onAuthor} disabled={!author.id} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`${author.nickname || '알 수 없음'} 프로필`}>
        {author.avatar_url ? (
          <Image resizeMethod="resize" source={{ uri: author.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: colors.bgTag }]}>
            <Ionicons name="person" size={17} color={colors.textMuted} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={[styles.nickname, ink]} numberOfLines={1}>{author.nickname || '알 수 없음'}</Text>
          {!!author.my_team && <Text style={[styles.small, { color: colors.textMuted }]} numberOfLines={1}>{author.my_team}</Text>}
        </View>
        <Text style={[styles.small, { color: colors.textMuted }]}>{daysAgoLabel(log.date)}</Text>
      </TouchableOpacity>
      )}

      {photos.length > 0 && (
        <View style={{ height, backgroundColor: colors.bgTag }}>
          <ScrollView
            horizontal
            pagingEnabled
            scrollEnabled={photos.length > 1}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {photos.map((uri, i) => (
              <Pressable key={i} onPress={open} accessibilityRole="button" accessibilityLabel={`사진 ${i + 1}/${photos.length}, 일지 보기`}>
                {/* Only the first photo flies into the detail. */}
                <Animated.Image
                  resizeMethod="resize"
                  {...(i === 0 ? transition.thumbProps(log.id) : null)}
                  source={{ uri }}
                  style={{ width, height, opacity: i === 0 ? transition.thumbOpacity(log.id) : 1 }}
                />
              </Pressable>
            ))}
          </ScrollView>
          {photos.length > 1 && (
            <View style={styles.count} pointerEvents="none">
              <Text style={styles.countText}>{Math.min(page, photos.length - 1) + 1}/{photos.length}</Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.body}>
        {/* Without a photo the score takes its place. */}
        <TouchableOpacity
          onPress={open}
          activeOpacity={0.7}
          accessibilityRole="button"
          style={[styles.match, big && [styles.matchBig, showAuthor && styles.matchUnderAuthor, { backgroundColor: colors.bgTag }]]}
          accessibilityLabel={`${log.homeTeam} ${log.homeScore} 대 ${log.awayScore} ${log.awayTeam}, ${result}`}
        >
          <View style={[styles.side, big && styles.sideBig]}>
            <TeamBadge teamName={log.homeTeam} size={big ? 34 : 24} />
            <Text style={[styles.team, ink]} numberOfLines={1}>{shortName(log.homeTeam)}</Text>
          </View>
          <Text style={[styles.score, ink, big && styles.scoreBig]}>{log.homeScore} : {log.awayScore}</Text>
          <View style={[styles.side, big && styles.sideBig]}>
            {big && <TeamBadge teamName={log.awayTeam} size={34} />}
            <Text style={[styles.team, ink]} numberOfLines={1}>{shortName(log.awayTeam)}</Text>
            {!big && <TeamBadge teamName={log.awayTeam} size={24} />}
          </View>
          {!big && <Text style={[styles.result, { color: resultColor }]}>{result}</Text>}
        </TouchableOpacity>
        {!!log.review && <Review key={log.review} text={log.review} ink={ink} muted={colors.textMuted} onPress={open} />}
        <View style={styles.foot}>
          <Text style={[styles.small, { color: colors.textMuted, flexShrink: 1 }]} numberOfLines={1}>
            {[log.stadium, !showAuthor && daysAgoLabel(log.date)].filter(Boolean).join(' · ')}
          </Text>
          {big && <Text style={[styles.small, { color: resultColor }]}>{result}</Text>}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  author: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  nickname: { fontSize: 15, fontWeight: '800' },
  small: { fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
  count: { position: 'absolute', top: 12, right: 12, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.55)' },
  countText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  body: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 20 },
  match: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  matchBig: { justifyContent: 'center', paddingVertical: 22, paddingHorizontal: 12, borderRadius: 18 },
  matchUnderAuthor: { marginTop: -6 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  sideBig: { flex: 1, flexDirection: 'column' },
  team: { fontSize: 15.5, fontWeight: '800', flexShrink: 1 },
  score: { fontSize: 23, fontWeight: '900', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  scoreBig: { fontSize: 38 },
  result: { marginLeft: 'auto', fontSize: 14, fontWeight: '800' },
  review: { fontSize: 14.5, lineHeight: 22, fontWeight: '500', marginTop: 10 },
  measure: { position: 'absolute', left: 0, right: 0, opacity: 0 },
  more: { alignSelf: 'flex-start', paddingTop: 4 },
  moreText: { fontSize: 13.5, lineHeight: 20, fontWeight: '700' },
  foot: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 6 },
});
