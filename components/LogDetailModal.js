import React from 'react';
import { Animated, View } from 'react-native';
import Modal from './ui/AppModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../constants/Colors';
import { webContentWidth } from '../constants/sharedStyles';
import FlyingPhoto from './ui/FlyingPhoto';
import LogDetail from './LogDetail';

// The fan's own diary entry over whatever screen opened it, so Back returns there.
export default function LogDetailModal({ theme = 'light', log, author, team, goods, goodsLogLinks, expenses, transition, onBack, onEdit, menu }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="none" transparent visible={!!log} onRequestClose={onBack}>
      <Animated.View style={{ flex: 1, backgroundColor: Colors[theme].bgApp, opacity: transition.screen }}>
        {/* The app's own insets: a new window reports its insets late, which made the page jump. */}
        <View style={[webContentWidth, { flex: 1, paddingBottom: insets.bottom }]}>
          {log && (
            <LogDetail
              key={log.id}
              theme={theme}
              log={log}
              author={author}
              team={team}
              goods={goodsLogLinks
                .filter((l) => l.diary_log_id === log.id)
                .map((l) => goods.find((g) => g.id === l.goods_id))
                .filter(Boolean)}
              expenses={expenses.filter((e) => e.matchId === log.id)}
              topInset={insets.top}
              transition={transition}
              onBack={onBack}
              onEdit={onEdit}
              menu={menu}
            />
          )}
        </View>
      </Animated.View>
      <FlyingPhoto {...transition.flying} />
    </Modal>
  );
}
