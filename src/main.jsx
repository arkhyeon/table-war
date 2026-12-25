import React from 'react';
import { start } from './gl/host.js';
import App from './App.jsx';
import { initStorage } from './storage.js';
import { toast } from './toast.js';
import css from './styles.css?raw';
import skin from './gl/skin.css?raw';

// 크롬(안드로이드·PC)의 「앱 설치」 신호를 잡아 두었다가 첫 화면의 설치 버튼에서 씀
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installEvt = e; window.dispatchEvent(new Event('tw-install')); });
window.addEventListener('appinstalled', () => { window.__installEvt = null; window.dispatchEvent(new Event('tw-install')); });

// 폰에 저장된 판을 먼저 읽고 그림 (못 읽어도 게임은 열림)
initStorage().catch(() => {}).then(() => start(<App />, css + skin));

// 웹앱(홈 화면에 추가)으로 설치했을 때 오프라인에서도 열리도록
// 안드로이드 앱(APK) 안에선 파일이 이미 폰에 있으므로 서비스워커 필요 없음
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext && !window.Capacitor) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready; // 게임 파일을 다 받은 뒤
      navigator.storage?.persist?.().catch(() => {}); // 저장이 저절로 지워지지 않게 부탁
      // 아이폰은 사파리와 홈 화면 앱의 저장 공간이 따로라, 홈 화면 앱에서 받기가 끝난 때를 한 번 알려 줌
      if (localStorage.getItem('tw-offline-ok') === '1') return;
      localStorage.setItem('tw-offline-ok', '1');
      toast('✅ 이제 인터넷 없이도 열려요');
    } catch { /* 저장 공간을 못 쓰는 곳은 온라인으로만 */ }
  });
}
