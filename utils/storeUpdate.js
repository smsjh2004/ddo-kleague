import { Linking } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { storage } from './storage';
import { showAlert } from './appAlert';
import { promptUpdate } from './updatePrompt';

// modules/play-update. Missing on iOS, web and builds made before it existed.
const play = requireOptionalNativeModule('PlayUpdate');

const APP_ID = 'com.kleaguediary.app';
const openStore = () => Linking.openURL(`market://details?id=${APP_ID}`)
  .catch(() => Linking.openURL(`https://play.google.com/store/apps/details?id=${APP_ID}`))
  .catch(() => {});

export async function askForStoreUpdate() {
  if (play) await promptUpdate({ newVersion: () => play.newVersion(), storage, showAlert, openStore });
}
