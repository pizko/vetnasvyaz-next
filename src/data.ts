// Единый источник контента. Тексты, услуги, цены, статьи и отзывы — с действующего сайта vetnasvyaz.ru
// (собраны 19.10.2026, см. README). Используется и в браузере, и в Vite-плагине для пререндера HTML (SEO).
import servicesRaw from './content/services.json';
import newsRaw from './content/news.json';
import livePricesRaw from './content/live-prices.json';
import liveIndexRaw from './content/live-index.json';

// Базовый путь сайта: '/' локально, '/vetnasvyaz-next/' на GitHub Pages.
let BASE = '/';
export const setBase = (b: string) => { BASE = b.endsWith('/') ? b : b + '/'; };
/** Абсолютный путь с учётом базы: u('/img/x.webp') → '/base/img/x.webp' */
export const u = (p: string) => BASE + p.replace(/^\//, '');
/** Путь относительно базы: '/base/kardiologiya' → '/kardiologiya' */
export const rel = (p: string) => (p.startsWith(BASE) ? '/' + p.slice(BASE.length) : p);

export const CONTACT = {
  brand: 'Ветеринар на связи',
  phone: '+7 (495) 144-48-03',
  tel: 'tel:+74951444803',
  hours: 'Ежедневно, 24/7',
  hoursShort: '24/7',
  address: 'г. Раменское, ул. Красноармейская, д. 13Б',
  addressShort: 'Раменское, Красноармейская, 13Б',
  route: 'https://yandex.ru/maps/?text=' + encodeURIComponent('Раменское, улица Красноармейская, 13Б'),
  origin: 'https://vetnasvyaz.ru',
};

export type Group = 'visit' | 'diag' | 'surg' | 'spec' | 'care';
export const GROUPS: { id: Group | 'all'; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'visit', label: 'Приём и профилактика' },
  { id: 'diag', label: 'Диагностика' },
  { id: 'surg', label: 'Хирургия и стоматология' },
  { id: 'spec', label: 'Узкие специалисты' },
  { id: 'care', label: 'Уход и поддержка' },
];

export interface Block { h: string; p?: string[]; list?: string[]; cards?: [string, string][]; faq?: [string, string][] }
export interface PriceRow { n: string; v: number }
export interface Service {
  slug: string; group: Group; kicker: string; title: string; short: string;
  h1: string; lead: string; img: string; blocks: Block[]; prices: PriceRow[];
  /** Дополнительный текст с действующего сайта (очищенный HTML) */
  html?: string;
  /** false — страница есть, но в каталог 27 направлений не входит */
  catalog?: boolean;
  /** Title и Description действующего сайта */
  seoTitle?: string; seoDesc?: string;
}
/** Скрытые разделы (16.12.2026, просьба владельца): страницы раздела и его процедур не собираются,
 *  ссылки на них убираются, старые адреса ведут на «Услуги и цены». Контент в content/*.json не удалён —
 *  чтобы вернуть раздел, уберите его из списка. */
export const HIDDEN_SECTIONS = ['kardiologiya', 'rodentologiya'];
export const HIDDEN_SLUGS = new Set([...HIDDEN_SECTIONS,
  ...(liveIndexRaw as { slug: string; parent: string | null }[]).filter(p => p.parent && HIDDEN_SECTIONS.includes(p.parent)).map(p => p.slug)]);
export const HIDDEN_TO = '/uslugi-i-tseny';
const HIDDEN_RE = [...HIDDEN_SLUGS].map(s => s.replace(/[-]/g, '\\-')).join('|');
/** Убрать из HTML пункты списков со ссылками на скрытые страницы (и опустевшие списки с заголовком) */
export const stripHidden = (html: string) => html
  .replace(new RegExp(`<li>\\s*<a href="/(?:${HIDDEN_RE})/?"[^>]*>[\\s\\S]*?</li>`, 'g'), '')
  .replace(/<h2>[^<]*<\/h2>\s*<ul(?: class="[^"]*")?>\s*<\/ul>/g, '')
  .replace(/<ul(?: class="[^"]*")?>\s*<\/ul>/g, '');

/** Все страницы направлений (включая те, что не входят в каталог), кроме скрытых */
export const ALL_SERVICES = (servicesRaw as Service[]).filter(s => !HIDDEN_SLUGS.has(s.slug));
/** 27 направлений каталога — порядок как на действующем сайте */
export const SERVICES = ALL_SERVICES.filter(s => s.catalog !== false);
// Адреса — как на действующем vetnasvyaz.ru: без .html (/kardiologiya), статьи — /novosti/<slug>/
export const servicePath = (s: { slug: string }) => `/${s.slug}`;

/** 12 направлений для сетки на главной (фото подобраны без повторов) */
export const HOME_DIRECTIONS: { slug: string; label?: string; img?: string }[] = [
  { slug: 'vakcinaciya-priem-chipirovanie', label: 'Вакцинация', img: 'live/privivka' },
  { slug: 'gerpetologiya' },
  { slug: 'dermatologiya-endokrinologiya', label: 'Дерматология', img: 'svc-4' },
  { slug: 'travmatologiya', img: 'news/photo_2022-12-21_193535' },
  { slug: 'kastraciya-sterilizaciya', img: 'live/147852558_41413270' },
  { slug: 'onkologiya', img: 'live/164135082_48522741' },
  { slug: 'stacionar', img: 'vns/stationary' },
  { slug: 'uzi', img: 'vns/exam-cat' },
  { slug: 'hirurgiya', img: 'news/14' },
  { slug: 'stomatologiya', img: 'news/chistka_zubov' },
  { slug: 'laboratoriya-vns', img: 'news/166094096_157089372' },
  { slug: 'ritualnye-uslugi', img: 'svc-8' },
];

/** Страницы действующего сайта вне каталога: узкие процедуры, гео-страницы, справочные, документы */
export interface LivePage {
  slug: string; kind: 'procedure' | 'geo' | 'info' | 'hub' | 'legal' | 'redirect';
  title: string; desc?: string; h1?: string; lead?: string; body?: string; parent?: string | null;
  prices?: PriceRow[]; links?: [string, string][]; to?: string;
}
// Тексты этих страниц нужны только при пререндере (vite.config.ts вызывает setLivePages) — в клиентский бандл
// не попадают; в браузере переход на такую страницу — обычная загрузка готового HTML.
export let LIVE_PAGES: LivePage[] = [];
/** Лёгкий индекс тех же страниц (адрес, заголовок, родитель) — нужен и в браузере для блоков «Процедуры направления» */
export const LIVE_INDEX = (liveIndexRaw as { slug: string; kind: LivePage['kind']; title: string; parent: string | null }[])
  .filter(p => !HIDDEN_SLUGS.has(p.slug));
export const childrenOf = (slug: string) => LIVE_INDEX.filter(p => p.parent === slug && p.kind === 'procedure');
export const setLivePages = (p: LivePage[]) => { LIVE_PAGES = p.filter(x => !HIDDEN_SLUGS.has(x.slug)); };
export const livePath = (p: LivePage) => `/${p.slug}`;

export interface Article { slug: string; title: string; date: string; cover: string; body: [string, string][]; seoTitle?: string; seoDesc?: string }
export const NEWS = newsRaw as Article[];
export const articlePath = (a: Article) => `/novosti/${a.slug}/`;
export const NEWS_PATH = '/novosti/';

export const fmt = (v: number) => v.toLocaleString('ru-RU').replace(/ | /g, ' ') + ' ₽';

/** Все строки прайса с указанием услуги — для поиска на главной */
export const ALL_PRICES = [...SERVICES, ...(livePricesRaw as { slug: string; title: string; group: Group; prices: PriceRow[] }[]).filter(s => !HIDDEN_SLUGS.has(s.slug))]
  .flatMap(s => s.prices.map(p => ({ ...p, slug: s.slug, title: s.title, group: s.group })));

// Популярные позиции для первого экрана прайса (точные названия из прайса клиники)
const POPULAR_NAMES = [
  'Приём первичный ветврача общей практики', 'Приём повторный ветврача общей практики', 'Приём Главного ветеринарного врача',
  'Вакцинация животного (без стоимости вакцины)', 'Чипирование животного с занесением в эл.базу данных (без стоимости чипа)',
  'Кастрация кота (Полная стоимость)', 'ОВГЭ кошки "по белой линии живота" (Полная стоимость)',
  'Общий анализ крови в режиме Cito (1 исследование)', 'УЗИ брюшной/грудной полости обзорное',
  'Стационар до 12 часов (вес до 5 кг) -1 категории (стабильное животное)', 'Прием первичный ветврача-хирурга',
];
export const POPULAR = POPULAR_NAMES.map(n => ALL_PRICES.find(p => p.n === n)).filter(Boolean) as typeof ALL_PRICES;

export const REVIEWS = [
  { name: 'Ирина П.', text: 'Ветврач Илья очень любит животных, это чувствуется сразу — настоящий «доктор Айболит». Профессионал: на глаз определил проблему, которая подтвердилась по анализам. И цены не кусаются. Будем ходить теперь только к нему.' },
  { name: 'Юлия Ю.', text: 'Хочу выразить благодарность Илье Сергеевичу. Это лучший ветврач в нашем городе — он спас моего кота Тимофея от гибели. Грамотно поставил диагноз и назначил лечение.' },
  { name: 'Марк Д.', text: 'Илья Сергеевич буквально сутками был на связи, советовал, что делать. Это врач от Бога: он любит животных, и они ему доверяют. Если ищете ветеринара — только к нему!' },
  { name: 'Елена С.', text: 'Огромная благодарность нашему любимому ветврачу Илье Сергеевичу за многолетний труд, лечение, спасение, роды и внимание к моим любимым собачкам! Спасибо Вам!' },
  { name: 'Анна К.', text: 'Были первый раз, очень понравилось. Ветврач любит животных, это чувствуется сразу. Внимательное отношение и понятные объяснения. Будем ходить только сюда.' },
];

export const GALLERY = [
  { img: 'vns/team-shepherd', alt: 'Врачи клиники с немецкой овчаркой' },
  { img: 'vns/cat-hug', alt: 'Сотрудница клиники обнимает рыжего кота' },
  { img: 'vns/exam-cat', alt: 'Осмотр серой кошки на столе' },
  { img: 'vns/siamese', alt: 'Сотрудница клиники с сиамской кошкой' },
  { img: 'vns/team-records', alt: 'Врачи обсуждают историю болезни' },
  { img: 'vns/stationary', alt: 'Врач в зоне стационара' },
];

export const STEPS = [
  { n: '01', title: 'Звонок', text: 'Позвоните в клинику и опишите ситуацию администратору: что случилось, вид, возраст и вес питомца. Вам подскажут ближайшее удобное время приёма.', img: 'story-call', alt: 'Далматинец лежит на полу дома' },
  { n: '02', title: 'Подготовка', text: 'Уточните, нужна ли подготовка к анализам, УЗИ или визуальной диагностике, какие документы и результаты прошлых обследований взять и как безопасно привезти питомца.', img: 'story-prep', alt: 'Кошка спит под одеялом' },
  { n: '03', title: 'Приём', text: 'Ветеринар осматривает животное и по показаниям назначает диагностику: лаборатория, визуальная диагностика и УЗИ — в самой клинике.', img: 'vns/exam-cat', alt: 'Врач осматривает серую кошку' },
  { n: '04', title: 'Лечение', text: 'Вы получаете понятные рекомендации и план лечения. Если нужен контроль состояния — в клинике работает стационар 24/7.', img: 'vns/team-records', alt: 'Врачи клиники обсуждают план лечения' },
];

export const URGENT = [
  'Питомец лежит и не встаёт',
  'Не ест и не пьёт больше суток',
  'Нет мочеиспускания больше суток',
  'Ест и пьёт много, но стула нет',
  'Тяжёлая одышка, не может сделать вдох',
];

export const ABOUT = [
  'Ветеринарная клиника «Ветеринар на связи» осуществляет полноценное лечение и реабилитацию самых разнообразных животных и предлагает широкий спектр ветеринарных услуг. Наша ветклиника пользуется заслуженной известностью в г. Раменское, Раменском районе и близлежащих городах — ведь основой нашей деятельности являются: ответственное отношение к своей работе, профессионализм и опыт нашего персонала, применение в диагностировании, лечении и реабилитации животных самых современных методик и оборудования и, главное, любовь к животным и уважение к нашим посетителям и клиентам.',
  'Ежедневно высококвалифицированные специалисты нашей ветклиники с использованием самого современного лабораторного и клинического оборудования оперативно и точно диагностируют болезни животных, подбирают и реализуют оптимальные методики их лечения, успешно проводят сложнейшие операции и осуществляют комплексную профилактику заболеваний.',
];

export const VISIT_TIPS = [
  'свободное время приёма и срочность обращения',
  'нужна ли подготовка к анализам, УЗИ, визуальной диагностике или процедурам',
  'какие документы и результаты прошлых обследований взять с собой',
  'как безопасно привезти питомца в клинику',
];

export const VACANCIES = {
  intro: 'Ветеринарная клиника «Ветеринар на связи» ищет тех, кто любит животных и хочет делать мир лучше! Мы расширяем команду и будем рады видеть вас среди наших специалистов.',
  contacts: [
    { name: 'Илья Сергеевич', phone: '8 (917) 598-57-07', tel: 'tel:+79175985707' },
    { name: 'Кристина', phone: '8 (985) 553-37-41', tel: 'tel:+79855533741' },
  ],
  roles: [
    {
      title: 'Ассистент ветеринарного врача',
      sections: [
        ['Обязанности', ['Помощь ветеринарному врачу на приёме.', 'Выполнение манипуляций (в/в, в/м, п/к).', 'Подготовка операционной и инструментов к проведению операций.', 'Ассистирование при проведении хирургических операций.', 'Уход за стационарными животными.', 'Общение с владельцами пациентов и их консультация (в рамках компетенции).', 'Взаимодействие с врачами и администраторами: своевременная передача информации, помощь в организационных вопросах.']],
        ['Требования', ['Среднее специальное, неполное высшее или высшее ветеринарное/медицинское образование, в том числе студенты ветеринарных/медицинских вузов.', 'Опыт приветствуется, но не обязателен.', 'Грамотная устная и письменная речь, доброжелательный тон в любых ситуациях.', 'Высокий уровень эмпатии, стрессоустойчивость, умение работать с тревожными и эмоциональными клиентами.', 'Уверенный пользователь ПК, готовность быстро освоить ветеринарную информационную систему.', 'Любовь к животным и отсутствие страха/аллергии на кошек и собак.', 'Аккуратность, ответственность, пунктуальность, ориентация на помощь и командную работу.']],
        ['Условия', ['График 1/3, 1/2/2/2 или по договорённости.', 'Возможность работать по 12 часов или суточно.', 'Достойная заработная плата.', 'Современная клиника, оснащённая необходимым оборудованием (УЗИ, собственная лаборатория).', 'Лечение своих животных по льготным ценам.', 'Оформление по ТК РФ, самозанятые, ГПХ.', 'Оплата профессионального обучения (курсы, семинары).']],
      ],
    },
    {
      title: 'Ветеринарный врач (терапевт, офтальмолог, дерматолог, кардиолог и др.)',
      sections: [
        ['Требования', ['Высшее ветеринарное образование.', 'Опыт работы от 1 года и более.', 'Хорошие теоретические и практические знания.']],
        ['Условия', ['График 2/2, 1/2, 1/3 — рассмотрим ваши варианты; также возможны приёмы под запись (узкопрофильные врачи).', 'Достойная заработная плата без задержек (выход + % от услуг при переработке).', 'От ст. Раменское 7–10 минут пешком.', 'Дружный коллектив.', 'Современная клиника (УЗИ, собственная лаборатория и т. д.).', 'Лечение своих животных по льготным ценам.', 'Оформление по ТК РФ, ГПХ, самозанятые.', 'Возможность учиться: курсы, семинары, мастер-классы.']],
      ],
    },
    {
      title: 'Администратор',
      sections: [
        ['Обязанности', ['Встреча и регистрация пациентов и их владельцев, создание доброжелательной и спокойной атмосферы.', 'Консультирование по услугам, ценам, предстоящим процедурам (в рамках компетенций).', 'Ведение записи на приём, координация графика врачей.', 'Приём входящих звонков, мессенджеров, онлайн-заявок.', 'Оформление первичной документации, ведение базы пациентов в программе «Ветменеджер».', 'Расчёт клиентов, работа с кассой.', 'Взаимодействие с врачами и ассистентами.']],
      ],
    },
  ] as { title: string; sections: [string, string[]][] }[],
};

/** Отдельные страницы сайта (адреса — как на действующем сайте) */
export interface InfoPage { path: string; title: string; h1: string; desc: string; kind: 'about' | 'contacts' | 'catalog' | 'news' | 'vacancies' }
export const PAGES: InfoPage[] = [
  { path: '/o-kompanii', title: 'О компании', h1: 'О клинике', desc: 'Ветеринарная клиника «Ветеринар на связи» в Раменском: лечение, диагностика, хирургия и реабилитация животных.', kind: 'about' },
  { path: '/uslugi-i-tseny', title: 'Услуги и цены', h1: 'Услуги и цены', desc: 'Услуги и цены ветеринарной клиники в Раменском: диагностика, вакцинация, хирургия, стоматология, стационар и другие направления.', kind: 'catalog' },
  { path: '/novosti/', title: 'Новости', h1: 'Новости и полезные статьи', desc: 'Полезные материалы о здоровье, диагностике и уходе за питомцами от клиники «Ветеринар на связи».', kind: 'news' },
  { path: '/vakansii', title: 'Вакансии', h1: 'Вакансии', desc: 'Вакансии ветеринарной клиники «Ветеринар на связи» в Раменском: ассистент, ветеринарный врач, администратор.', kind: 'vacancies' },
  { path: '/contacts', title: 'Контакты', h1: 'Контакты клиники', desc: 'Адрес, телефон и круглосуточный режим работы ветеринарной клиники «Ветеринар на связи» в Раменском.', kind: 'contacts' },
];

/** Таблица маршрутов: путь → что показывать */
export type Route = { kind: 'home' } | { kind: 'service'; service: Service } | { kind: 'article'; article: Article }
  | { kind: 'info'; page: InfoPage } | { kind: 'live'; page: LivePage };
/** Старые адреса новой версии → действующие адреса сайта */
const ALIASES: Record<string, string> = { '/onkologiya-zhivotnykh-ramenskoe': '/onkologiya', '/novosti': '/novosti/' };
export function resolveRoute(path: string): Route | null {
  let p = rel(path).replace(/index\.html$/, '').replace(/\.html$/, '');
  if (p === '/' || p === '') return { kind: 'home' };
  p = ALIASES[p] ?? p;
  const bare = p.replace(/\/$/, '');
  const s = ALL_SERVICES.find(x => servicePath(x) === bare);
  if (s) return { kind: 'service', service: s };
  const a = NEWS.find(x => articlePath(x) === p || articlePath(x) === p + '/');
  if (a) return { kind: 'article', article: a };
  const page = PAGES.find(x => x.path === p || x.path === bare);
  if (page) return { kind: 'info', page };
  const lp = LIVE_PAGES.find(x => livePath(x) === bare && x.kind !== 'redirect');
  if (lp) return { kind: 'live', page: lp };
  return null;
}
