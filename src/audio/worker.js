// 소리 재료를 뒤에서 만드는 일꾼: 화면이 멈칫하지 않게 따로 돎
import { bake } from './bank.js';

self.onmessage = (e) => {
  const { job } = e.data; let r;
  try { r = bake(job); } catch (err) { r = { err: String(err) }; }
  self.postMessage({ job, r }, [...(r.list || []).map((q) => q.x.buffer), ...(r.stereo || []).map((x) => x.buffer)]);
};
