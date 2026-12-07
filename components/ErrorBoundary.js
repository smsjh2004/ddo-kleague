import React from 'react';
import { Appearance, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { reportError } from '../utils/reportError';

// Catches a render error anywhere below it and shows a way back instead of a
// blank screen. The diary data lives in storage and the outbox, not in this
// tree, so starting over loses nothing that was saved.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, attempt: 0 };
    this.restart = this.restart.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    reportError(error, { source: 'render', componentStack: info && info.componentStack });
  }

  restart() {
    this.setState((s) => ({ error: null, attempt: s.attempt + 1 }));
  }

  render() {
    if (!this.state.error) {
      return <React.Fragment key={this.state.attempt}>{this.props.children}</React.Fragment>;
    }
    const dark = Appearance.getColorScheme() === 'dark';
    const c = dark
      ? { bg: '#0E1116', title: '#F2F4F7', body: '#98A2B3', btn: '#F2F4F7', btnText: '#0E1116' }
      : { bg: '#F5F6F8', title: '#0B1F45', body: '#475467', btn: '#0B1F45', btnText: '#FFFFFF' };
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
        <View style={styles.box}>
          <Text style={[styles.title, { color: c.title }]}>화면을 그리다 문제가 생겼어요</Text>
          <Text style={[styles.body, { color: c.body }]}>
            저장한 일지는 그대로 있어요. 아직 보내지 못한 기록도 기기에 남아 있다가 연결되면 다시 보내져요.
          </Text>
          <TouchableOpacity style={[styles.btn, { backgroundColor: c.btn }]} onPress={this.restart} accessibilityRole="button">
            <Text style={[styles.btnText, { color: c.btnText }]}>다시 시작</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center' },
  box: { paddingHorizontal: 28, gap: 12 },
  title: { fontSize: 22, fontWeight: '900' },
  body: { fontSize: 15, lineHeight: 23, fontWeight: '600' },
  btn: { marginTop: 12, minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '800' },
});
