import { archive, quiz } from './archive.js';
import { createSky } from './sky.js';

const $ = selector => document.querySelector(selector);
const pages = [...document.querySelectorAll('main > section')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dateName = (month, day) => month + ' 月 ' + day + ' 日';
const format = n => n.toLocaleString('en-US');
const pad = n => String(n).padStart(2, '0');
const days = archive.days.flatMap((month, m) => month.map((count, d) => ({ month: m + 1, day: d + 1, count })));
const months = archive.days.map(month => month.reduce((a, b) => a + b));
const wishes = [
  '愿你戴上耳机，刚好听到喜欢的那一段。', '星星替你值班，今晚就放心睡吧。',
  '黄瓜酱今天也要脆生生的，别让烦恼皱巴巴。', '愿你随手一拍，云朵刚好摆好姿势。',
  '愿你练了好久的和弦，今天一下子就按对。', '愿你的耳机线永远一拉就解开。',
  '祝你今天的好心情，比一串感叹号还长。', '愿你每次翻开聊天框，都有个想笑的理由。',
  '路边的小猫今天会不会主动和你打招呼呢？', '愿每一个冷笑话，都有人肯接下一句。',
  '希望你一抬头，就能看见一朵像黄瓜的云。', '月亮今晚有点圆，适合配上一句不正经的晚安。',
  '想偷懒就歇一会儿。星星还要等到晚上才上班呢。', '希望你单曲循环的时候，耳机刚好满电。',
  '愿你随手点开的那首歌，前奏就让你舍不得切。', '今天把最脆的那一口黄瓜留给你。',
  '希望下一次没绷住，是因为笑得太开心。', '愿你走到路口时，刚好赶上绿灯。',
  '雨点在窗户上打鼓，今天的伴奏有着落了。', '愿你发出去的每个问号，都能等到一个好答案。',
  '今天想听什么？把点歌权交给你啦。', '愿你想分享的那朵云，等到你打开相机。',
  '有些小事，光是想起就会笑。愿你今天也遇见一件。', '愿你每次说「再来一局」，都能快乐收场。'
];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, action) {
  const control = element('button', label);
  control.addEventListener('click', action);
  return control;
}

function bubble(text) {
  const row = element('div', undefined, 'chat');
  row.append(element('span', text, 'bubble'));
  return row;
}

function shuffled(values) {
  const list = [...values];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function showDay(index) {
  const { month, day, count } = days[index];
  const card = $('#day-card');
  const heading = element('h2', dateName(month, day));
  heading.id = 'date-title';
  card.replaceChildren(element('p', '2026  ·  第 ' + (index + 1) + ' 颗星', 'eyebrow'), heading);
  const quotes = archive.memories.filter(([m, d]) => m === month && d === day);
  if (count) {
    card.append(element('p', '这一天，留存了你的 ' + count + ' 条消息。'));
    for (const [, , quote] of quotes) card.append(bubble(quote));
    if (month === 12 && day === 5) card.append(element('p', '其中两条，摆了整整 93 把椅子。'));
  }
  if (!count || !quotes.length) {
    let wish = wishes[index * 7 % wishes.length];
    if (month === 12 && day === 25) wish = '圣诞快乐，黄瓜酱。最后一页有一封信在等你。';
    if (index === 364) wish = '明年再碰到好看的云，也记得叫我一声。';
    card.append(element('p', '送给你的祝福', 'small'), element('p', wish, 'wish'));
  }
  if (!$('#day').open) $('#day').showModal();
}

let bag = [];
function pickStar() {
  if (!bag.length) bag = shuffled(days.keys());
  showDay(bag.pop());
}
$('#wish').onclick = $('#another').onclick = pickStar;
for (const photo of document.querySelectorAll('[data-date]')) {
  photo.onclick = () => showDay(days.findIndex(d => d.month + '-' + d.day === photo.dataset.date));
}

// 日历里每个日期都有入口，深浅仅表示留存量。
function selectMonth(index) {
  $('#month-name').textContent = '2026 年 ' + (index + 1) + ' 月';
  $('#month-total').textContent = '留存 ' + format(months[index]) + ' 条';
  const grid = $('#days');
  grid.replaceChildren();
  for (const name of '一二三四五六日') grid.append(element('span', name));
  const weekday = new Date(2026, index, 1).getDay();
  days.forEach(({ month, day, count }, i) => {
    if (month !== index + 1) return;
    const cell = button(day, () => showDay(i));
    if (day === 1) cell.style.gridColumnStart = weekday || 7;
    cell.title = dateName(month, day) + (count ? ' · 留存 ' + count + ' 条' : ' · 一份祝福');
    cell.setAttribute('aria-label', cell.title);
    if (count) cell.style.setProperty('--heat', (.13 + .84 * Math.sqrt(count / 227)).toFixed(2));
    if (count > 50) cell.className = 'warm';
    grid.append(cell);
  });
}

function plot(chart, values, initial, label, select) {
  const peak = Math.max(...values);
  values.forEach((value, i) => {
    const bar = button('', () => {
      for (const other of chart.children) other.setAttribute('aria-pressed', other === bar);
      select(i);
    });
    bar.style.setProperty('--bar', Math.max(2, value / peak * 100) + '%');
    const isHour = chart.id === 'hours';
    bar.title = i + (isHour ? 0 : 1) + (isHour ? ' 时' : ' 月') + ' · 留存 ' + format(value) + ' 条';
    bar.setAttribute('aria-label', bar.title);
    bar.append(element('span', label(i)));
    chart.append(bar);
  });
  chart.children[initial].click();
}
plot($('#months'), months, 6, i => i + 1, selectMonth);
plot($('#hours'), archive.hours, 22, i => i % 6 === 0 || i === 22 ? pad(i) : '', i => {
  $('#hour-text').textContent = pad(i) + ':00 – ' + pad(i + 1) + ':00  ·  留存 ' + format(archive.hours[i]) + ' 条' + (i === 22 ? '，在各时段中最多' : '');
});

function ranking(target, rows) {
  target.hidden = false;
  rows.forEach(([text, count], i) => {
    const row = bubble(text);
    row.style.animationDelay = i * 110 + 'ms';
    row.append(element('strong', count + ' 次'));
    target.append(row);
  });
}
for (const option of ['没绷住', '😱😱😱', '？']) {
  $('#guesses').append(button(option, () => {
    $('#guesses').hidden = true;
    ranking($('#phrase-ranks'), archive.phrases);
    const lead = option === archive.phrases[0][0] ? '猜对了！' : '冠军是三连😱！';
    $('#phrase-result').textContent = lead + '只看两个字以上的纯中文整句，「没绷住」排第一。';
  }));
}

$('#ask').onclick = () => {
  if ($('#reply-ranks').hidden) {
    $('.mystery').hidden = true;
    ranking($('#reply-ranks'), archive.replies);
    $('#ask').textContent = '再回一个 ？';
  }
  if (reduced.matches) return;
  for (let i = 0; i < 12; i++) {
    const mark = element('i', '？', 'floating');
    document.body.append(mark);
    const x = (Math.random() - .5) * 90;
    const y = 35 + Math.random() * 60;
    const flight = mark.animate([
      { transform: 'scale(.2)', opacity: 0 }, { opacity: 1, offset: .2 },
      { transform: 'translate(' + x + 'vw, -' + y + 'vh) rotate(' + x * 3 + 'deg)', opacity: 0 }
    ], { duration: 1050, delay: i * 45, fill: 'both', easing: 'ease-out' });
    flight.onfinish = () => mark.remove();
  }
};

for (const [face, count] of archive.emoji) {
  const item = element('div', face);
  item.append(element('span', count + ' 次'));
  $('#emoji-list').append(item);
}

// 仅在进入表情章节时预热，封面和其他章节都无需等待物理引擎。
async function prepareRain() {
  const { loadMatter, createRain } = await import('../huanggua/physics.js?v=3');
  await loadMatter();
  return createRain;
}

const pour = $('#pour');
let rain, stopTimer;
let rainRequest = 0;
function endRain() {
  rainRequest++;
  clearTimeout(stopTimer);
  rain?.setPaused(true);
  $('#rain').classList.remove('show');
  if (pour.disabled) {
    pour.disabled = false;
    pour.lastChild.textContent = '再来一场黄瓜雨';
  }
}
pour.onclick = async () => {
  $('#cucumber-count').textContent = '8,716 条留存消息里，🥒 一共出现了 0 次。现在补上！';
  if (reduced.matches) {
    pour.lastChild.textContent = '再来一场黄瓜雨';
    return;
  }
  const request = ++rainRequest;
  pour.disabled = true;
  pour.lastChild.textContent = '黄瓜雨加载中…';
  const createRain = await prepareRain().catch(() => null);
  if (request !== rainRequest) return;
  pour.disabled = false;
  pour.lastChild.textContent = createRain ? '再来一场黄瓜雨' : '加载失败，点此重试';
  if (!createRain || reduced.matches) return;
  $('#rain').classList.add('show');
  rain ??= createRain($('#rain'), pour, $('header'), '../huanggua/');
  rain.setPaused(false);
  clearTimeout(stopTimer);
  stopTimer = setTimeout(endRain, 6000);
};

let laughs = 0;
$('#spin').onclick = () => {
  laughs = laughs % 5 + 1;
  const burst = laughs === 5;
  $('.meter i').style.width = laughs * 20 + '%';
  $('#spin span').hidden = !burst;
  $('#reaction').textContent = burst ? '100% · 没绷住！有 40 条消息里都写着「没绷住」。' : '再点几下 · ' + laughs * 20 + '%';
  if (reduced.matches) return;
  const img = $('#spin img');
  img.getAnimations().forEach(a => a.cancel());
  img.animate([
    { transform: 'rotate(0) scale(1)' },
    { transform: burst ? 'rotate(2turn) scale(1.15)' : 'rotate(' + laughs * 12 + 'deg) scale(.9)', offset: .7 },
    { transform: burst ? 'rotate(2turn)' : 'rotate(0)' }
  ], { duration: burst ? 780 : 270, easing: 'ease-out' });
};

// 关键词、日期和原话复用同一份精选记录。
for (const [word, count] of Object.entries(archive.topics)) {
  const matches = archive.memories.filter(([, , text]) => text.toLowerCase().includes(word.toLowerCase()));
  let position = 0;
  const planet = button(word, () => {
    const [month, day, quote] = matches[position++ % matches.length];
    for (const other of $('.orbit').children) other.setAttribute('aria-pressed', other === planet);
    $('#excerpt').replaceChildren(
      element('strong', count + ' 条留存消息提到「' + word + '」'),
      bubble(quote), element('time', dateName(month, day))
    );
  });
  planet.style.setProperty('--size', (12 + count / 9) + '%');
  $('.orbit').append(planet);
}
$('.orbit button').click();

for (let i = 1; i <= 93; i++) {
  const chair = button('💺', () => {
    const old = $('#chairs [aria-pressed="true"]');
    if (old) {
      old.textContent = '💺';
      old.setAttribute('aria-pressed', 'false');
    }
    chair.textContent = '🥒';
    chair.setAttribute('aria-pressed', 'true');
    $('#ticket').textContent = '第 ' + i + ' 号座位 · 黄瓜酱已入座！';
  });
  chair.setAttribute('aria-label', '第 ' + i + ' 号座位');
  chair.setAttribute('aria-pressed', 'false');
  $('#chairs').append(chair);
}
for (const trigger of document.querySelectorAll('.seats')) trigger.onclick = () => $('#theater').showModal();

let question = 0;
let score = 0;
const quizHeading = $('#identity h2').textContent;
function showQuestion() {
  const [index, ...imitations] = quiz[question];
  const [month, day, original] = archive.memories[index];
  $('#question').textContent = '第 ' + (question + 1) + ' / 10 题 · 一句留存原话，两句仿写';
  $('#feedback').textContent = '';
  $('#again').hidden = true;
  const answers = $('#answers');
  answers.replaceChildren();
  for (const text of shuffled([original, ...imitations])) {
    const option = button(text, () => {
      const right = text === original;
      if (right) score++;
      for (const answer of answers.children) {
        answer.disabled = true;
        if (answer.textContent === original) answer.classList.add('correct');
      }
      if (!right) option.classList.add('incorrect');
      $('#feedback').textContent = (right ? '答对了！' : '差一点。') + dateName(month, day) + '的原话是「' + original + '」。';
      $('#again').hidden = false;
      $('#again').textContent = question === quiz.length - 1 ? '查看结果' : '下一题';
    });
    answers.append(option);
  }
}
$('#again').onclick = () => {
  question++;
  if (question === quiz.length) {
    const title = score === 10 ? '黄瓜酱本瓜' : score >= 7 ? '资深黄瓜研究员' : score >= 4 ? '疑似黄瓜酱' : '建议重新认识自己';
    $('#identity h2').textContent = title;
    $('#question').textContent = '答对 ' + score + ' / 10 题';
    $('#answers').replaceChildren();
    $('#feedback').textContent = '';
    $('#again').textContent = '重新挑战';
    return;
  }
  if (question > quiz.length) {
    question = score = 0;
    $('#identity h2').textContent = quizHeading;
  }
  showQuestion();
};
showQuestion();

let cards = [];
function draw() {
  if (!cards.length) cards = shuffled(archive.memories);
  const [m, d, quote] = cards.pop();
  $('#capsule-note').replaceChildren(
    element('time', '2026 · ' + pad(m) + ' · ' + pad(d)),
    bubble(quote), element('p', '这一天留存了 ' + archive.days[m - 1][d - 1] + ' 条消息。', 'small')
  );
}
$('#draw').onclick = draw;
draw();

for (const [m, d, quote] of archive.memories.filter(([, , text]) => text === '诶，云朵？')) {
  const row = bubble(quote);
  row.append(element('time', dateName(m, d)));
  $('#two-clouds').append(row);
}
$('.envelope').onclick = $('#unseal').onclick = () => {
  $('#sealed').hidden = true;
  $('#letter').hidden = false;
  $('main').scrollTop = 0;
};
$('#poster').onclick = async () => {
  $('#souvenir').showModal();
  if ($('#preview').src) return;
  $('#save-status').textContent = '正在把回忆装进海报…';
  try {
    const { makePoster } = await import('./poster.js');
    const image = await makePoster($('#avatar'), $('#night'));
    $('#save').href = $('#preview').src = image;
    $('#preview').hidden = $('#save').hidden = false;
    $('#save-status').textContent = '在手机上，也可以长按图片保存。';
  } catch {
    $('#save-status').textContent = '图片加载失败，关闭后可以重试。';
  }
};

const sky = createSky(showDay);
const main = $('main');
let current = 0;
function go(index) {
  if (index < 0 || index >= pages.length) return;
  if (pages[current].id === 'faces') endRain();
  const section = pages[index];
  if (section.id === 'faces' && !reduced.matches) prepareRain().catch(() => {});
  const cover = index === 0;
  const last = index === pages.length - 1;
  current = index;
  document.body.classList.toggle('cover', cover);
  document.body.classList.toggle('gather', section.id === 'clouds');
  pages.forEach((page, i) => {
    page.hidden = i !== index;
    $('#chapters').children[i].setAttribute('aria-current', i === index ? 'page' : 'false');
  });
  $('#wish').hidden = !cover;
  $('#method').hidden = cover;
  $('#forward').hidden = $('#back').hidden = cover;
  $('#forward').setAttribute('aria-label', last ? '回到封面' : '下一页');
  $('#forward').classList.toggle('restart', last);
  $('#position').textContent = pad(index + 1);
  $('.track i').style.width = (index + 1) * 100 / pages.length + '%';
  main.scrollTop = 0;
  sky(section.id);
}
$('#begin').onclick = () => go(1);
$('#back').onclick = () => go(current - 1);
$('#forward').onclick = () => go((current + 1) % pages.length);
$('.menu').onclick = () => $('#contents').showModal();
$('#method').onclick = $('.about').onclick = () => $('#info').showModal();
pages.forEach((page, i) => {
  const entry = button(page.dataset.title, () => {
    $('#contents').close();
    go(i);
  });
  entry.prepend(element('span', pad(i + 1)));
  $('#chapters').append(entry);
});
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  };
}

function atBoundary(direction) {
  return direction < 0 ? main.scrollTop <= 1 : main.scrollHeight - main.clientHeight - main.scrollTop <= 1;
}
window.addEventListener('keydown', event => {
  if ($('dialog[open]') || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1, PageUp: -1, PageDown: 1 }[event.key];
  if (!direction) return;
  event.preventDefault();
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key) && !atBoundary(direction)) {
    main.scrollBy(0, direction * main.clientHeight * .65);
  } else if (!event.repeat) go(current + direction);
});
let lastWheel = -Infinity;
let wheelDistance = 0;
let flipped = false;
window.addEventListener('wheel', event => {
  if (event.ctrlKey || $('dialog[open]') || !event.deltaY) return;
  const direction = Math.sign(event.deltaY);
  if (event.timeStamp - lastWheel > 175 || Math.sign(wheelDistance) !== direction) {
    wheelDistance = 0;
    flipped = false;
  }
  lastWheel = event.timeStamp;
  wheelDistance += event.deltaY * (event.deltaMode ? 28 : 1);
  if (!atBoundary(direction)) {
    flipped = true;
    return;
  }
  event.preventDefault();
  if (flipped || Math.abs(wheelDistance) < 48) return;
  flipped = true;
  go(current + direction);
}, { passive: false });
let touch;
window.addEventListener('touchstart', event => {
  if (event.touches.length !== 1 || $('dialog[open]')) {
    touch = null;
    return;
  }
  const point = event.touches[0];
  touch = { x: point.clientX, y: point.clientY, top: atBoundary(-1), bottom: atBoundary(1) };
}, { passive: true });
window.addEventListener('touchend', event => {
  if (!touch || $('dialog[open]')) return;
  const point = event.changedTouches[0];
  const dx = touch.x - point.clientX;
  const dy = touch.y - point.clientY;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) go(current + Math.sign(dx));
  else if (Math.abs(dy) > 60 && (dy > 0 ? touch.bottom : touch.top)) go(current + Math.sign(dy));
  touch = null;
}, { passive: true });
go(0);
