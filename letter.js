'use strict';

const byId = id => document.getElementById(id);
const root = document.documentElement;
const cover = byId('cover');
const unseal = byId('unseal');
const invitation = byId('invitation');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const palette = byId('palette');
const ring = byId('ring');

history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
invitation.inert = true;

function animateChapters() {
  if (!('IntersectionObserver' in window)) return;
  const parts = invitation.querySelectorAll('[data-entry]');
  const replay = new Set(['ring', 'flower', 'swatches']);
  const enter = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting || target.classList.contains('passed') || target.classList.contains('entered')) continue;
      target.classList.add(boundingClientRect.top < 0 ? 'passed' : 'entered');
    }
  }, { rootMargin: '0px 0px -90px' });

  // Повторяем анимацию только после полного выхода из области просмотра.
  const leave = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (isIntersecting) continue;
      if (boundingClientRect.top > 0 || replay.has(target.dataset.entry)) {
        target.classList.remove('entered', 'passed');
      }
    }
  }, { rootMargin: '100px 0px' });

  function reset() {
    enter.disconnect();
    leave.disconnect();
    ring.disabled = motion.matches;
    invitation.classList.toggle('scroll-ready', !motion.matches);
    for (const part of parts) {
      part.classList.remove('entered', 'passed');
      if (!motion.matches) {
        enter.observe(part);
        leave.observe(part);
      }
    }
  }
  motion.addEventListener?.('change', reset);
  reset();
}

ring.addEventListener('click', () => {
  const seat = ring.parentElement;
  seat.classList.remove('entered', 'passed');
  void seat.offsetWidth;
  seat.classList.add('entered');
});

let finishTimer;
function finishOpening() {
  if (cover.hidden) return;
  clearTimeout(finishTimer);
  cover.hidden = true;
  root.classList.remove('sealed', 'departing');
  byId('theme').content = '#fffdf6';
  invitation.inert = false;
  byId('names').focus({ preventScroll: true });
  document.removeEventListener('keydown', envelopeKey);
  animateChapters();
}

function openEnvelope() {
  if (unseal.disabled) return;
  unseal.disabled = true;
  if (motion.matches) return finishOpening();
  cover.classList.add('unfold');
  root.classList.add('departing');
  byId('start').classList.add('arrive');
  finishTimer = setTimeout(finishOpening, 1800);
}

function envelopeKey(event) {
  if (event.key === 'Escape' && unseal.disabled) {
    byId('start').classList.remove('arrive');
    finishOpening();
  }
  if (event.target === document.body && ['Enter', ' '].includes(event.key)) {
    event.preventDefault();
    openEnvelope();
  }
}

unseal.addEventListener('click', openEnvelope);
document.addEventListener('keydown', envelopeKey);

const wax = cover.querySelector('.wax');
unseal.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || motion.matches || unseal.disabled) return;
  const rect = wax.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  const nearby = Math.hypot(x - .5, y - .5) < .87;
  wax.classList.toggle('reflecting', nearby);
  if (nearby) {
    wax.style.setProperty('--light-x', x * 100 + '%');
    wax.style.setProperty('--light-y', y * 100 + '%');
  }
});
unseal.addEventListener('pointerleave', () => wax.classList.remove('reflecting'));

const swatches = [...palette.querySelectorAll('button')];
const outfits = document.querySelectorAll('#outfits [data-tones]');
let selected = null;
let gesture;

function showTone(swatch) {
  const tone = swatch?.dataset.tone;
  for (const item of swatches) {
    item.classList.toggle('is-current', item === swatch);
    item.setAttribute('aria-pressed', String(item === selected));
  }
  for (const outfit of outfits) {
    const match = outfit.dataset.tones.split(' ').includes(tone);
    outfit.classList.toggle('is-match', match);
    outfit.classList.toggle('is-muted', Boolean(tone) && !match);
  }
}

function chooseTone(swatch) {
  selected = swatch;
  showTone(swatch);
}

function spreadPalette() {
  palette.classList.remove('entered');
  palette.classList.add('passed');
}

for (const swatch of swatches) {
  swatch.disabled = false;
  swatch.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') showTone(swatch);
  });
  swatch.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse') showTone(selected);
  });
  swatch.addEventListener('focus', () => {
    spreadPalette();
    if (swatch.matches(':focus-visible')) showTone(swatch);
  });
  swatch.addEventListener('blur', () => showTone(selected));
  swatch.addEventListener('click', () => chooseTone(swatch === selected ? null : swatch));
}
byId('palette-hint').hidden = false;
palette.addEventListener('keydown', event => {
  if (event.key === 'Escape') chooseTone(null);
});

// Захватываем только горизонтальный жест. Вертикальная прокрутка остаётся нативной.
palette.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' || !event.isPrimary) return;
  spreadPalette();
  gesture = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    bounds: palette.getBoundingClientRect()
  };
});
palette.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId) return;
  if (!gesture.swatch) {
    const dx = Math.abs(event.clientX - gesture.x);
    const dy = Math.abs(event.clientY - gesture.y);
    if (Math.max(dx, dy) < 9) return;
    if (dy >= dx) {
      gesture = null;
      return;
    }
    palette.setPointerCapture(event.pointerId);
  }
  const { left, width } = gesture.bounds;
  const index = Math.floor((event.clientX - left) / width * swatches.length);
  const next = swatches[Math.max(0, Math.min(index, swatches.length - 1))];
  if (gesture.swatch === next) return;
  gesture.swatch = next;
  showTone(next);
});
palette.addEventListener('pointerup', event => {
  if (gesture?.id !== event.pointerId) return;
  if (gesture.swatch) chooseTone(gesture.swatch);
  gesture = null;
});
palette.addEventListener('pointercancel', () => {
  gesture = null;
  showTone(selected);
});

const music = byId('music');
const song = byId('song');
song.volume = .43;
music.hidden = false;
function indicateMusic() {
  const active = !song.paused && !song.error;
  music.title = active ? 'Выключить музыку' : 'Включить музыку';
  music.setAttribute('aria-label', music.title);
  music.setAttribute('aria-pressed', String(active));
}
for (const event of ['playing', 'pause', 'ended', 'error']) song.addEventListener(event, indicateMusic);
music.addEventListener('click', () => {
  if (song.paused) song.play().catch(indicateMusic);
  else song.pause();
});

const photo = byId('photo');
const portrait = byId('portrait');
let movingPhoto;
function movePrint(closing) {
  if (motion.matches || !photo.animate) {
    if (closing) photo.close();
    return;
  }
  const a = portrait.getBoundingClientRect();
  const b = photo.getBoundingClientRect();
  const scale = portrait.offsetWidth / b.width;
  const dx = a.left + a.width / 2 - b.left - b.width / 2;
  const dy = a.top + a.height / 2 - b.top - b.height / 2;
  const folded = { transform: `translate(${dx}px, ${dy}px) rotate(12deg) scale(${scale})` };
  movingPhoto = photo.animate([folded, { transform: 'none' }], {
    direction: closing ? 'reverse' : 'normal',
    duration: closing ? 385 : 579,
    easing: 'cubic-bezier(.16,.85,.20,1)'
  });
  movingPhoto.onfinish = () => {
    movingPhoto = null;
    if (photo.classList.contains('closing')) photo.close();
  };
}

portrait.disabled = !photo.showModal;
portrait.addEventListener('click', () => {
  if (photo.open) return;
  photo.classList.remove('closing');
  photo.showModal();
  movePrint(false);
});
function closePhoto(event) {
  event.preventDefault();
  if (photo.classList.contains('closing')) return;
  photo.classList.add('closing');
  if (movingPhoto) movingPhoto.reverse();
  else movePrint(true);
}
photo.addEventListener('click', closePhoto);
photo.addEventListener('cancel', closePhoto);

const response = byId('response');
const otherName = byId('other');
const ride = byId('ride');
const thanks = byId('thanks');
function updateFields() {
  const visit = response.elements.visit.value;
  byId('extra').hidden = otherName.disabled = visit !== 'two';
  otherName.required = visit === 'two';
  ride.hidden = ride.disabled = visit === 'no';
}
response.addEventListener('change', updateFields);
updateFields();

function showAnswer(done) {
  response.hidden = done;
  thanks.hidden = !done;
  const focus = done ? thanks : byId('person');
  const target = done ? thanks : byId('guest-title');
  focus.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'center', behavior: motion.matches ? 'instant' : 'smooth' });
}

response.addEventListener('submit', event => {
  event.preventDefault();
  const guest = byId('person').value.trim();
  const visit = response.elements.visit.value;
  const names = visit === 'two' ? guest + ' и ' + otherName.value.trim() : guest;
  let message = visit === 'no'
    ? `Спасибо за ответ, ${guest}! Будем скучать.`
    : `${names}, до встречи 14 августа!`;
  if (visit !== 'no' && response.elements.bus.value === 'yes') {
    message += ' Автобус отправится от вокзала в 15:10.';
  }
  byId('confirmation').textContent = message;
  showAnswer(true);
});
byId('change').addEventListener('click', () => showAnswer(false));
response.closest('.reply').hidden = false;
