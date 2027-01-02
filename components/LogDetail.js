import React, { useRef, useState } from 'react';
import { Animated, Image, Pressable, StatusBar, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../constants/Colors';
import { Accent } from '../constants/theme';
import { calculateOutcome } from '../utils/achievements';
import { photosOf } from '../utils/photoRefs';
import TeamBadge from './TeamBadge';
import LogFacts from './ui/LogFacts';
import PhotoViewer from './ui/PhotoViewer';

const NAVY = '#001C48';
const BAR = 56;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const RESULT = { 승: '승리', 무: '무승부', 패: '패배' };

const longDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : `${value.replace(/-/g, '.')} (${WEEKDAYS[date.getDay()]})`;
};
const tag = (name) => `#${(name || '').replace(/ FC.*$/, '').replace(/\s+/g, '')}`;

// Keeps white text readable on any photo: dark under the bar, darker at the foot.
function Shade({ from, to }) {
  const id = `shade${from}${to}`.replace(/\./g, '');
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000C20" stopOpacity={from} />
          <Stop offset="1" stopColor="#000C20" stopOpacity={to} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

// One diary entry, the fan's own or a friend's: the photo runs to the top edge
// with the result on it like a broadcast, then who wrote it, the review and the
// hashtags. The day's facts wait under 더보기.
// `author` is { nickname, avatarUrl }, `team` the writer's club. `onEdit` marks the fan's own entry.
export default function LogDetail({ theme = 'light', log, author, team, goods, expenses, menu, topInset = 0, transition, onBack, onEdit }) {
  const colors = Colors[theme];
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);
  const [page, setPage] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(null);
  const scroll = useRef(null);
  const scrollY = useRef(new Animated.Value(0)).current;

  const photos = photosOf(log);
  const outcome = calculateOutcome(log, team);
  const result = RESULT[outcome] || outcome;
  const height = photos.length > 0 ? Math.min(width * 1.5, window.height * 0.68) : topInset + BAR + 176;
  const side = team === log.homeTeam ? '#홈' : team === log.awayTeam ? '#원정' : '';
  const hashtags = [tag(log.homeTeam), tag(log.awayTeam), side, log.stadium && tag(log.stadium)]
    .filter((t) => t && t !== '#').join(' ');
  // The bar turns solid as the photo leaves from under it.
  const edge = height - topInset - BAR;
  const barFill = scrollY.interpolate({ inputRange: [Math.max(0, edge - 60), Math.max(1, edge)], outputRange: [0, 1], extrapolate: 'clamp' });

  const onPage = (e) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    setPage(next);
    transition.setPage(next);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgBody }}>
      {topInset > 0 && <StatusBar barStyle="light-content" />}
      <Animated.ScrollView
        ref={scroll}
        contentContainerStyle={styles.content}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
      >
        <View
          ref={transition.targetRef}
          collapsable={false}
          style={{ height, backgroundColor: photos.length > 0 ? colors.bgTag : theme === 'dark' ? NAVY : colors.brandNavy }}
          onLayout={(e) => { setWidth(e.nativeEvent.layout.width); transition.onTargetLayout(); }}
        >
          {photos.length > 0 && (
            <Animated.ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              style={{ opacity: transition.target }}
              onMomentumScrollEnd={onPage}
            >
              {photos.map((uri, i) => (
                <Pressable key={i} onPress={() => setPhotoIndex(i)} accessibilityRole="button" accessibilityLabel={`사진 ${i + 1}/${photos.length} 크게 보기`}>
                  <Image
                    source={{ uri }}
                    fadeDuration={i === 0 ? 0 : undefined}
                    onLoad={i === 0 ? transition.onTargetLoad : undefined}
                    style={{ width, height }}
                  />
                </Pressable>
              ))}
            </Animated.ScrollView>
          )}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: transition.overlay }]}>
            {photos.length > 0 && (
              <>
                <View style={[styles.topShade, { height: topInset + BAR + 40 }]}><Shade from={0.55} to={0} /></View>
                <View style={styles.footShade}><Shade from={0} to={0.88} /></View>
              </>
            )}
            <View
              style={styles.caption}
              accessible
              accessibilityLabel={`${log.homeTeam} ${log.homeScore} 대 ${log.awayScore} ${log.awayTeam}, ${result}, ${longDate(log.date)}, ${log.stadium || ''}`}
            >
              <View style={styles.metaRow}>
                <Text style={styles.meta} numberOfLines={1}>{[longDate(log.date), log.stadium].filter(Boolean).join(' · ')}</Text>
                {photos.length > 1 && <Text style={styles.count}>{Math.min(page, photos.length - 1) + 1}/{photos.length}</Text>}
              </View>
              <View style={styles.match}>
                <View style={styles.teams}>
                  {[log.homeTeam, log.awayTeam].map((name, i) => (
                    <View key={i} style={styles.team}>
                      <TeamBadge teamName={name} size={24} />
                      <Text style={styles.teamName} numberOfLines={1}>{name}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.result}>{result}</Text>
                <Text style={styles.score}>{log.homeScore}:{log.awayScore}</Text>
              </View>
            </View>
          </Animated.View>
        </View>

        <View style={styles.body}>
          <View style={styles.writer}>
            {author?.avatarUrl ? (
              <Image resizeMethod="resize" source={{ uri: author.avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.bgTag }]}>
                <Ionicons name="person" size={16} color={colors.textMuted} />
              </View>
            )}
            <Text style={[styles.nickname, { color: colors.textBody }]} numberOfLines={1}>{author?.nickname || '알 수 없음'}</Text>
            <View style={styles.stars} accessible accessibilityLabel={log.rating ? `별점 ${log.rating}점` : '별점 없음'}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Ionicons key={i} name="star" size={16} color={i < log.rating ? Accent.orange : colors.borderColor} />
              ))}
            </View>
          </View>
          {log.review ? (
            <Text style={[styles.review, { color: colors.textBody }]}>{log.review}</Text>
          ) : onEdit ? (
            <Text style={[styles.review, { color: colors.textMuted }]} onPress={onEdit} accessibilityRole="button">소감 쓰기</Text>
          ) : null}
          {!!hashtags && <Text style={[styles.tags, { color: theme === 'dark' ? '#84ADFF' : '#2E5AAC' }]}>{hashtags}</Text>}
          <LogFacts theme={theme} log={log} goods={goods} expenses={expenses} onExpand={() => scroll.current?.scrollToEnd({ animated: true })} />
        </View>
      </Animated.ScrollView>

      <Animated.View style={[styles.bar, { height: topInset + BAR, paddingTop: topInset, opacity: transition.overlay }]} pointerEvents="box-none">
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme === 'dark' ? colors.bgApp : colors.brandNavy, opacity: barFill }]} />
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="뒤로 가기" onPress={onBack} style={styles.back} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        {menu}
      </Animated.View>
      <PhotoViewer photos={photos} index={photoIndex} onClose={() => setPhotoIndex(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0 },
  footShade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 260 },
  caption: { position: 'absolute', left: 20, right: 20, bottom: 18, gap: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  meta: { flexShrink: 1, color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  count: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  match: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  teams: { flex: 1, gap: 7 },
  team: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  teamName: { flexShrink: 1, color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  result: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  score: { color: '#FFFFFF', fontSize: 48, lineHeight: 56, fontWeight: '900', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  body: { paddingHorizontal: 20, paddingTop: 16 },
  writer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  nickname: { flex: 1, fontSize: 15.5, fontWeight: '800' },
  stars: { flexDirection: 'row', gap: 2 },
  review: { fontSize: 15.5, lineHeight: 24, fontWeight: '500', marginTop: 12 },
  tags: { fontSize: 14, lineHeight: 21, fontWeight: '600', marginTop: 10 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 },
  back: { width: BAR, height: BAR, alignItems: 'center', justifyContent: 'center' },
});
