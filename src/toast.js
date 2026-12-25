import { document } from './gl/host.js';
// 화면 아래에 잠깐 뜨는 알림 (어느 화면에서나)
export function toast(text, ms = 5000) {
  document.querySelector('.app-toast')?.remove();
  const el = document.createElement('div');
  el.className = 'app-toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}
