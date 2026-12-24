const rules = document.querySelector('#rules');
const mascot = document.querySelector('.mascot');
const sticker = document.querySelector('.sticker');
const shout = document.querySelector('.shout');
const quotes = [shout.textContent, '不要黄瓜！', '救命啊！', '别再丢啦！'];
let quote = 0;

document.querySelector('.help').addEventListener('click', () => rules.showModal());
rules.addEventListener('click', event => {
  if (event.target !== rules) return;
  const box = rules.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) rules.close();
});

mascot.addEventListener('click', () => {
  quote = (quote + 1) % quotes.length;
  shout.textContent = quotes[quote];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const animation of sticker.getAnimations()) animation.cancel();
  sticker.animate([
    { transform: 'translateY(0)', easing: 'ease-out' },
    { transform: 'translateY(-12%) rotate(-7deg)', offset: .42, easing: 'ease-in' },
    { transform: 'translateY(1%) scale(1.04, .95)', offset: .82 },
    { transform: 'translateY(0)' }
  ], 450);
});

// 从游戏返回时，浏览器可能直接恢复之前的页面。
window.addEventListener('pageshow', () => {
  const record = document.querySelector('#best');
  try {
    const seconds = Number(localStorage.getItem('hg-best-v1'));
    record.hidden = !Number.isFinite(seconds) || seconds <= 0;
    if (!record.hidden) record.querySelector('strong').textContent = seconds.toFixed(1);
  } catch {
    record.hidden = true;
  }
});
