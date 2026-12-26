const scene = document.querySelector('main');
const sky = document.querySelector('.rain');
const stage = document.querySelector('.stage');
const avatar = document.querySelector('.jumper');
const shadow = document.querySelector('.shadow');
const messages = document.querySelector('.messages');
const score = document.querySelector('output');
const pause = document.querySelector('.pause');
let rain;
let burstPending = false;

// 慢网下先允许聊天、跳跃和进入游戏。切回黄瓜雨时再按当前尺寸创建刚体。
async function startRain() {
  let physics;
  try {
    physics = await import('./physics.js?v=3');
    await physics.loadMatter();
  } catch {
    // 网络恢复后，下一次跳跃或从游戏返回时重试。
    return;
  }
  if (rain || scene.hidden) return;
  rain = physics.createRain(sky, avatar, document.querySelector('header'));
  rain.setPaused(scene.classList.contains('paused'));
  if (burstPending) rain.burst();
}
startRain();

// 模拟 QQ 消息，左右交替冒泡，固定保留最近十条。
const lines = ['黄瓜酱~', '🥒', '黄瓜酱~ 🥒', '黄瓜酱~', '🥒🥒🥒', '黄瓜酱~'];
let messageIndex = 0;
function addMessage() {
  const row = document.createElement('div');
  row.className = messageIndex % 2 ? 'message sent' : 'message';
  const bubble = document.createElement('span');
  bubble.textContent = lines[messageIndex];
  row.append(bubble);
  messages.append(row);
  messageIndex = (messageIndex + 1) % lines.length;
  if (messages.childElementCount > 10) messages.firstElementChild.remove();
}

for (let i = 0; i < 7; i++) addMessage();
setInterval(() => {
  if (scene.classList.contains('paused') || document.hidden) return;
  addMessage();
  messages.animate([
    { transform: 'translateY(' + messages.lastElementChild.offsetHeight + 'px)' },
    { transform: 'translateY(0)' }
  ], { duration: 280, easing: 'ease-out' });
}, 1450);

let jumps = 0;
let jumpAnimations = [];
function jump() {
  if (scene.classList.contains('paused')) setPaused(false);
  score.value = ++jumps;
  for (const animation of jumpAnimations) animation.cancel();
  if (rain) rain.burst();
  else {
    burstPending = true;
    startRain();
  }
  const duration = 740;
  // 外层负责跳跃，内层头像的旋转在起跳和落地时都不会重置。
  const arc = avatar.animate([
    { transform: 'translateY(0) scale(1)' },
    { transform: 'translateY(1dvh) scale(1.09,.89)', offset: .08, easing: 'ease-out' },
    { transform: 'translateY(-16dvh) scale(.98,1.03)', offset: .46, easing: 'ease-in' },
    { transform: 'translateY(1dvh) scale(1.1,.88)', offset: .86, easing: 'ease-out' },
    { transform: 'translateY(0) scale(1)' }
  ], duration);
  const shade = shadow.animate([
    { transform: 'scale(1)', opacity: 1 },
    { transform: 'scale(.52)', opacity: .38, offset: .46 },
    { transform: 'scale(1.1)', opacity: 1, offset: .86 },
    { transform: 'scale(1)', opacity: 1 }
  ], duration);
  jumpAnimations = [arc, shade];
}

function setPaused(paused) {
  scene.classList.toggle('paused', paused);
  rain?.setPaused(paused);
  pause.title = paused ? '继续' : '暂停';
  pause.setAttribute('aria-label', pause.title);
  for (const animation of jumpAnimations) {
    if (animation.playState === 'running' && paused) animation.pause();
    if (animation.playState === 'paused' && !paused) animation.play();
  }
}

stage.addEventListener('click', jump);
pause.addEventListener('click', () => setPaused(!scene.classList.contains('paused')));
document.addEventListener('keydown', event => {
  if (!scene.hidden && event.target === document.body && (event.code === 'Space' || event.code === 'Enter')) {
    event.preventDefault();
    if (!event.repeat) jump();
  }
});

if (matchMedia('(prefers-reduced-motion: reduce)').matches) setPaused(true);

// 切换到游戏时停止物理模拟，返回时恢复此前的暂停状态和跳跃进度。
let pausedBeforeGame = false;
export function showJumpScene(visible) {
  if (visible) {
    scene.hidden = false;
    setPaused(pausedBeforeGame);
    if (!rain) startRain();
  } else {
    pausedBeforeGame = scene.classList.contains('paused');
    setPaused(true);
    scene.hidden = true;
  }
}
