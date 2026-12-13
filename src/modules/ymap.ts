// Живая карта Яндекса в стиле сайта: тёмная подложка, лаймовый маркер с пульсом, «наезд» камеры при появлении.
// Скрипт API грузится только когда блок подъезжает к экрану (не мешает открытию сайта).
// Если API не загрузился — показывается обычный виджет-конструктор (та же карта владельца).
import { CONTACT } from '../data';

const CLINIC: [number, number] = [55.572546, 38.233434];          // Красноармейская, 13Б (из конструктора владельца)
const CONSTRUCTOR = 'fe7b1375e04b745189a66a6dc40362b1b542db044a398cae7a2a86bb98d2d5c8';
const API = 'https://api-maps.yandex.ru/2.1/?lang=ru_RU';

type YMaps = any; // eslint-disable-line @typescript-eslint/no-explicit-any
let apiPromise: Promise<YMaps> | null = null;
function loadApi(): Promise<YMaps> {
  const w = window as unknown as { ymaps?: YMaps };
  if (w.ymaps) return new Promise(r => w.ymaps.ready(() => r(w.ymaps)));
  return (apiPromise ??= new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = API; s.async = true;
    s.onload = () => (w.ymaps ? w.ymaps.ready(() => res(w.ymaps)) : rej(new Error('ymaps')));
    s.onerror = () => rej(new Error('ymaps load'));
    document.head.append(s);
    setTimeout(() => rej(new Error('ymaps timeout')), 12000);
  }));
}

function fallback(box: HTMLElement) {
  box.classList.add('is-fallback');
  box.innerHTML = `<iframe src="https://yandex.ru/map-widget/v1/?um=constructor%3A${CONSTRUCTOR}&amp;source=constructor" title="«Ветеринар на связи» на карте" loading="lazy"></iframe>`;
}

async function mount(box: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  let ymaps: YMaps;
  try { ymaps = await loadApi(); } catch { fallback(box); return; }
  const canvas = document.createElement('div');
  canvas.className = 'ymap__canvas';
  box.prepend(canvas);
  const map = new ymaps.Map(canvas, { center: CLINIC, zoom: reduce ? 16 : 13, controls: [] }, { suppressMapOpenBlock: true, yandexMapDisablePoiInteractivity: true });
  map.behaviors.disable('scrollZoom');          // колесо мыши прокручивает страницу, а не карту
  if (touch) map.behaviors.disable('drag');     // на телефоне карту двигают двумя пальцами — страница листается свободно
  map.controls.add('zoomControl', { size: 'small', position: { right: 14, top: 14 } });

  const Layout = ymaps.templateLayoutFactory.createClass(
    `<div class="ymk"><i class="ymk__pulse"></i><i class="ymk__pulse ymk__pulse--2"></i><b class="ymk__dot"></b>
      <span class="ymk__label"><strong>Ветеринар на связи</strong><span>${CONTACT.addressShort} · 24/7</span></span></div>`);
  map.geoObjects.add(new ymaps.Placemark(CLINIC, { hintContent: CONTACT.address }, {
    iconLayout: Layout, iconShape: { type: 'Circle', coordinates: [0, 0], radius: 26 },
  }));
  box.classList.add('is-ready');

  // «наезд» камеры, когда карта действительно на экране
  if (!reduce) {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setTimeout(() => map.setZoom(16, { duration: 1400 }), 250);
    }, { threshold: .5 });
    io.observe(box);
  }
}

export function initYMaps(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-ymap]:not([data-ready])').forEach(box => {
    box.dataset.ready = '1';
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      mount(box);
    }, { rootMargin: '600px 0px' });
    io.observe(box);
  });
}
