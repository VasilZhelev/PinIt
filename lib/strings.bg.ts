import type { Status } from "./types";

export const t = {
  appTagline: "Сигнал за проблем в града — за 30 секунди.",
  extraTitle: "Снимки наоколо",
  extraOptional: "по желание",
  extraHint: "Снимай пътя около препятствието. AI ще прецени дали хората в количка или с кола могат да минат.",
  extraAdd: "Добави снимка наоколо",
  extraRemove: "Махни снимката",
  promise: "Нито един сигнал без отговор.",
  report: "Подай сигнал",
  mySignals: "Моите сигнали",
  mine: "Моите",
  noMySignals: "Още нямаш сигнали.",
  staffLink: "За служители",
  back: "Назад",
  close: "Затвори",
  next: "Напред",
  send: "Изпрати",
  sending: "Изпращане…",
  retry: "Опитай пак",
  loading: "Зареждане…",
  open: "Отвори",
  details: "Виж сигнала",
  step: (n: number, total: number) => `${n} от ${total}`,

  // map
  mapLoading: "Зареждане на картата…",
  mapEmpty: "Няма сигнали още. Бъди първият!",
  mapSatellite: "Сателитен изглед",
  mapStreets: "Карта с улици",
  map2d: "Плосък изглед (2D)",
  map3d: "Наклонен изглед (3D)",
  mapError: "Картата не се зареди. Провери връзката.",
  legend: "Легенда",

  // report step 1
  photoTitle: "Снимай проблема",
  aimHint: "Насочи камерата към проблема",
  camStarting: "Включвам камерата…",
  retakeShort: "Отново",
  camDenied: "Камерата е изключена",
  camDeniedHint: "Разреши достъпа до камерата в настройките на браузъра или натисни тук, за да снимаш.",
  camUnsupported: "Натисни, за да снимаш",
  photoTips: ["Отблизо и ясно", "С малко от улицата", "Без лица и номера"],
  gallery: "Галерия",
  photoHint: "Една ясна снимка стига.",
  takePhoto: "Снимай",
  choosePhoto: "Избери от галерията",
  retake: "Смени снимката",
  photoRequired: "Добави снимка, за да продължиш.",
  photoProcessing: "Обработка на снимката…",
  photoError: "Снимката не се зареди. Опитай с друга.",
  aiThinking: "Разпознаване…",
  aiSuggest: "Предложена категория",
  aiPeopleHint: "Опитай да снимаш без хора и номера.",
  aiNotIssue: "Не прилича на проблем в града",
  aiNotIssueHint: "Снимай самия проблем: дупка, лампа, контейнер…",
  aiSeen: "Вижда се",
  continueAnyway: "Продължи все пак",
  sendAnyway: "Изпрати все пак",
  whereWhat: "Премести картата под пина и избери вида.",
  addNote: "Добави бележка",
  photoFirstHint: "После само мястото и вида. Готово за 30 секунди.",

  // report step 2
  locTitle: "Къде е проблемът?",
  locHint: "Премести картата, за да е пинът точно на място.",
  locFinding: "Търсим местоположението ти…",
  locDenied: "Няма достъп до местоположението. Премести картата ръчно.",
  locOutside: "Извън града си. Премести картата ръчно.",
  locMe: "Моето място",
  locConfirm: "Тук е",

  // report step 3
  catTitle: "Какъв е проблемът?",
  catRequired: "Избери категория.",
  noteLabel: "Бележка (по желание)",
  notePlaceholder: "Напр. до входа на училището",
  sendError: "Не успяхме да изпратим. Провери интернета и опитай пак.",
  uploadError: "Снимката не се качи. Опитай пак.",

  // duplicate
  dupTitle: "Това ли е същият проблем?",
  dupBody: "Някой вече е подал сигнал наблизо.",
  peopleSee: (n: number) => `${n} ${n === 1 ? "човек го вижда" : "души го виждат"}`,
  yourSignal: "Твоят сигнал",
  dupConfirm: "+1 Потвърждавам",
  dupNew: "Не, нов е",
  dupThanks: "Благодарим! Сигналът стана по-важен.",
  metersAway: (m: number) => `на ${m} м`,

  // success
  successTitle: "Сигналът е изпратен",
  successBody: (dept: string, date: string) =>
    `${dept} ще отговори до ${date}.`,
  successTrack: "Следи сигнала",
  successHome: "Към картата",
  successNotify: "Следи статуса в „Моите сигнали“ на картата.",

  // signal page
  timeline: "История",
  deadline: (s: string) => `Срок за поправка: ${s}`,
  overdueBy: (d: number) => `Просрочен с ${d} ${d === 1 ? "ден" : "дни"}`,
  daysLeft: (d: number) =>
    d <= 0 ? "Срок: днес" : `Срок: ${d} ${d === 1 ? "ден" : "дни"}`,
  plusOne: "+1 И аз го виждам",
  plusOneDone: "Потвърдено от теб",
  confirmations: (n: number) =>
    n === 0 ? "Още никой не е потвърдил" : `${n} ${n === 1 ? "човек потвърди" : "души потвърдиха"}`,
  staffReply: "Отговор от общината",
  before: "Преди",
  after: "След",
  isItFixed: "Поправено ли е наистина?",
  yesFixed: "Да, поправено",
  notFixed: "Не е поправено",
  thanksConfirm: "Благодарим! Сигналът е затворен.",
  thanksReopen: "Сигналът е отворен отново.",
  notFound: "Сигналът не е намерен.",
  camera: "Камера",
  unverified: "непотвърден",
  unverifiedHint: "Засечен от камера. Потвърди, ако го виждаш.",
  share: "Сподели",
  copied: "Линкът е копиран",

  // toasts
  statusChanged: (cat: string, s: string) => `${cat}: ${s}`,
  fixedToast: "Поправено! Виж преди и след.",

  // errors
  offline: "Няма интернет. Опитай пак.",
  notConfigured: "Приложението още не е свързано с базата данни.",
  genericError: "Нещо се обърка. Опитай пак.",

  // admin
  adminTitle: "Табло на общината",
  staffLogin: "Влез като служител",
  staffLoginHint: "Демо достъп без парола.",
  logout: "Изход",
  filters: "Филтри",
  allDepartments: "Всички отдели",
  allNeighborhoods: "Всички квартали",
  allCategories: "Всички категории",
  allStatuses: "Всички статуси",
  openOnly: "Само отворени",
  search: "Търси",
  listEmpty: "Няма сигнали по тези филтри.",
  priority: "Приоритет",
  accept: "Приеми",
  startWork: "Започни работа",
  markFixed: "Поправено",
  restart: "Започни отново",
  replyLabel: "Отговор към гражданина",
  replyPlaceholder: "Напр. Екипът ще е на място утре сутрин.",
  saveReply: "Запази отговора",
  saved: "Запазено",
  afterPhoto: "Снимка „след“",
  afterPhotoRequired: "Добави снимка „след“, за да маркираш като поправено.",
  addAfterPhoto: "Добави снимка „след“",
  routedTo: "Отдел",
  reported: "Подаден",
  location: "Място",
  openMaps: "Отвори в карти",
  waitingCitizen: "Чака потвърждение от гражданина.",
  stats: {
    open: "Отворени",
    overdue: "Просрочени",
    today: "Днес",
    avgResponse: "Ср. време за поправка",
  },
};

export const statusLabel: Record<Status, string> = {
  new: "Нов",
  accepted: "Приет",
  in_progress: "В работа",
  fixed: "Поправен",
  confirmed: "Решен",
  reopened: "Отворен отново",
};

export const statusHint: Record<Status, string> = {
  new: "Сигналът е получен.",
  accepted: "Общината пое сигнала.",
  in_progress: "Екипът работи по него.",
  fixed: "Общината го отбеляза като поправен.",
  confirmed: "Гражданинът потвърди поправката.",
  reopened: "Гражданинът каза, че не е поправено.",
};

const MONTHS = ["яну", "фев", "мар", "апр", "май", "юни", "юли", "авг", "сеп", "окт", "ное", "дек"];

export function fmtDate(d: string | Date) {
  const x = new Date(d);
  return `${x.getDate()} ${MONTHS[x.getMonth()]}`;
}

export function fmtDateTime(d: string | Date) {
  const x = new Date(d);
  const hh = String(x.getHours()).padStart(2, "0");
  const mm = String(x.getMinutes()).padStart(2, "0");
  return `${fmtDate(x)}, ${hh}:${mm}`;
}

export function fmtAgo(d: string | Date) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "току-що";
  if (s < 3600) return `преди ${Math.floor(s / 60)} мин`;
  if (s < 86400) return `преди ${Math.floor(s / 3600)} ч`;
  const days = Math.floor(s / 86400);
  return days === 1 ? "вчера" : `преди ${days} дни`;
}

export const tOut = {
  title: "Ток и вода",
  subtitle: "Спирания по квартали. Съобщи, ако нямаш ток или вода.",
  link: "Ток и вода",
  power: "Ток",
  water: "Вода",
  noPower: "Нямам ток",
  noWater: "Нямам вода",
  hoodLabel: "Твоят квартал",
  chooseHood: "Избери квартал",
  current: "Сега",
  upcoming: "Предстоящи",
  none: "Няма планирани спирания за квартала.",
  noneAll: "Няма планирани спирания.",
  planned: "Планирано",
  outage: "Авария",
  restoreBy: (s: string) => `Ще се възстанови до ${s}`,
  unknownEnd: "Срокът за възстановяване се уточнява",
  from: (s: string) => `От ${s}`,
  reportThanks: "Благодарим! Общината вижда сигнала.",
  alreadyReported: "Вече съобщи. Благодарим!",
  neighbors: (n: number) => `${n} ${n === 1 ? "съсед съобщи" : "съседи съобщиха"} в последните 15 мин`,
  pickHoodFirst: "Първо избери квартал.",
  known: "Общината вече знае за това спиране.",
  // admin
  tabSignals: "Сигнали",
  tabOutages: "Спирания",
  alerts: "Сигнали от граждани",
  alertLine: (n: number, type: string, hood: string) => `${n} души без ${type} в ${hood}`,
  createFromAlert: "Обяви авария",
  add: "Добави спиране",
  type: "Вид",
  hoods: "Квартали",
  starts: "Начало",
  ends: "Край",
  description: "Описание",
  save: "Запази",
  end: "Приключи",
  remove: "Изтрий",
  activeList: "Активни и предстоящи",
  empty: "Няма активни спирания.",
  required: "Избери поне един квартал и начало.",
  // citizen tab
  liveIn: (h: string) => `Ток и вода · ${h}`,
  liveCity: "Ток и вода · Добрич",
  today: "Днес",
  findHood: "Открий квартала ми",
  findingHood: "Търся…",
  hoodNotFound: "Не те открих в квартал. Избери ръчно.",
  ok: "Има",
  off: "Няма",
  until: (s: string) => `до ${s}`,
  reportedBy: (n: number) => `${n} съобщ.`,
  inCity: "Сега в града",
  next: "Предстоящи",
  yourHood: "Твоят квартал",
  source: "Източник",
  sources: "Данни на живо от ЕРП Север (ток), ВиК Добрич (вода), НИМХ чрез MeteoAlarm (време) и съобщения на граждани. Обновява се на 30 мин.",
  weather: "Предупреждение за времето",
  weatherLevel: { yellow: "Жълт код", orange: "Оранжев код", red: "Червен код" } as Record<string, string>,
  nothingNow: "Няма спирания в града в момента.",
  nothingNext: "Няма обявени планирани спирания.",
  tapIfOff: "Няма ли ток или вода? Натисни долу.",
  pickHood: "Избери квартал",
  pickHoodHint: "За да видиш дали има ток и вода при теб.",
  noOutage: "Няма спиране",
  reportTitle: "Нямаш ток или вода?",
  reportHint: "Съобщи. Съседите и общината ще видят.",
  done: "Готово",
  updated: "Обновява се на живо",
  hood: "Квартал",
  normal: "Нормално подаване",
  outageUntil: (s: string) => `Спиране до ${s}`,
  statusOk: "Налично",
  statusOff: "Няма",
  filterAll: "Всички",
  now: "Сега",
  tomorrow: "Утре",
  allDay: "Цял ден",
  schedule: "График",
  nothingKind: "Няма спирания за този вид.",
  change: "Смени",
  choose: "Избери",
  noData: "Избери квартал отгоре",
  noDataShort: "Няма данни",
};

/** Short relative time for big numerals: "12 мин", "3 ч", "2 д". */
export function fmtAgoShort(d: string | Date) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} мин`;
  if (s < 86400) return `${Math.floor(s / 3600)} ч`;
  return `${Math.floor(s / 86400)} д`;
}

export const tNav = {
  map: "Карта",
  feed: "Сигнали",
  outages: "Ток и вода",
  navigate: "Навигация",
  account: "Акаунт",
  staff: "Служители",
  tabs: "Раздели",
};

export const tHome = {
  live: "На живо",
  openNow: "отворени",
  overdue: "Просрочени",
  fixed7: "Поправени · 7 дни",
  today: "Днес",
  reportSub: "Снимка и място · 30 секунди",
};

export const tFeed = {
  title: "Сигнали",
  subtitle: "Какво става в града сега",
  all: "Всички",
  open: "Отворени",
  fixed: "Поправени",
  overdue: "Просрочени",
  empty: "Няма сигнали тук.",
  deadline: "Срок",
  confirmed: "Потвърдили",
  reported: "Подаден",
  dayShort: "д",
  more: "Покажи още",
  share: "Сподели",
  linkCopied: "Линкът е копиран.",
  cameraUnverified: "Камера · непотвърден",
  overdueBy: (d: number) => `Просрочен с ${d} ${d === 1 ? "ден" : "дни"}`,
};

export const tAuth = {
  welcome: "Добре дошли в PinIt",
  subtitle: "Влез или си направи профил, за да подаваш и следиш сигнали.",
  signIn: "Вход",
  signUp: "Регистрация",
  citizen: "Гражданин",
  admin: "Администратор",
  email: "Имейл",
  password: "Парола",
  adminCode: "Код на общината",
  adminCodeHint: "Само за служители на общината.",
  submitSignIn: "Влез",
  submitSignUp: "Създай профил",
  or: "или",
  google: "Продължи с Google",
  googleAdminNote: "Администратор се регистрира с имейл, парола и кода на общината.",
  errors: {
    missing: "Попълни имейл и парола.",
    email: "Провери имейла.",
    weak: "Паролата трябва да е поне 6 знака.",
    exists: "Има профил с този имейл. Влез вместо това.",
    wrong: "Грешен имейл или парола.",
    code: "Грешен код на общината.",
    oauth: "Входът с Google не успя. Опитай пак.",
    server: "Нещо се обърка. Опитай пак.",
  } as Record<string, string>,
  profile: "Профил",
  role: { citizen: "Гражданин", admin: "Администратор" } as Record<string, string>,
  signOut: "Изход",
};

export const tNav2 = {
  route: "Маршрут",
  start: "Старт",
  end: "Край",
  car: "Кола",
  foot: "Пеша",
  close: "Затвори",
  arrival: (hhmm: string) => `Пристигане ${hhmm}`,
  then: "След това",
  locating: "Търся къде си…",
  routing: "Търся маршрут по улиците…",
  geoDenied: "Разреши достъпа до местоположението, за да видиш маршрута дотам.",
  geoUnavailable: "Не мога да намеря къде си. Излез на открито или опитай пак.",
  noRoute: "Не намерих маршрут дотук. Опитай пак или отвори в Google Maps.",
  retry: "Опитай пак",
  rerouting: "Нов маршрут…",
  arrived: "Пристигна!",
  arrivedHint: "Сигналът е тук.",
  done: "Готово",
  recenter: "Центрирай",
  voiceOn: "Гласови указания: включени",
  voiceOff: "Гласови указания: изключени",
  google: "Отвори в Google Maps",
  inMeters: (d: string) => `След ${d}`,
  outside: (region: string) => `Маршрут може да започне само от ${region}. Сега си извън нея.`,
};

export const tNeeds = {
  title: "Твоите нужди при придвижване",
  subtitle: "Опиши накратко как се придвижваш и има ли нещо, което ти пречи. AI ще избере какво да заобикаля маршрутът.",
  step: "Последна стъпка",
  placeholder: "Напр.: Движа се с инвалидна количка и не мога да минавам през дупки и високи бордюри.",
  chips: ["Инвалидна количка", "Бебешка количка", "Трудно ходя", "Слабо зрение", "Карам кола"],
  analyze: "Анализирай с AI",
  analyzing: "Анализирам…",
  aiResult: "AI предложи",
  keywordResult: "Предложение",
  avoidTitle: "Какво да заобикаля маршрутът",
  avoidHint: "Можеш да промениш избора на AI.",
  avoidAll: "Заобикаляй всички отбелязани препятствия",
  avoidAllHint: "Полезно и без здравословни проблеми, например за да пазиш колата от дупки.",
  preferMode: "Обикновено се придвижвам",
  modeFoot: "Пеша",
  modeCar: "С кола",
  modeAny: "Без значение",
  save: "Запази",
  skip: "Пропусни засега",
  privacy: "Виждаш го само ти. Ползваме го само за маршрутите. Текстът се изпраща на AI само за анализа.",
  emptyText: "Напиши няколко думи за себе си.",
  error: "Не успях да запазя. Опитай пак.",
  profileRow: "Моите нужди за навигация",
  notSet: "Не са описани",
  close: "Затвори",
};

export const tGo = {
  title: "Навигация",
  subtitle: "Маршрути, които заобикалят отбелязаните от хората препятствия.",
  search: "Къде отиваш?",
  searching: "Търся…",
  noResults: "Нищо не намерих. Опитай с улица или място.",
  searchError: "Търсенето не работи в момента. Опитай пак.",
  recent: "Последни",
  needsTitle: "Маршрут по твоя мярка",
  needsNone: "Опиши как се придвижваш и ще заобикаляме препятствията, които ти пречат.",
  needsSet: "Заобикаляме",
  needsAll: "Всички отбелязани препятствия",
  describe: "Опиши себе си",
  needsOn: "Включено",
  needsPitch: "Маршрут, съобразен с теб",
  edit: "Промени",
  avoidTrip: "Заобикаляй препятствия",
  avoidTripHint: "Само за този маршрут.",
  avoided: (n: number) => `Заобиколени ${n} ${n === 1 ? "препятствие" : "препятствия"} по пътя`,
  clear: "Без отбелязани препятствия по пътя",
  blocked: (n: number) => (n === 1 ? "1 препятствие не може да се заобиколи — внимавай" : `${n} препятствия не могат да се заобиколят — внимавай`),
  seeObstacle: "Виж какво е",
  passLevel: { yes: "Може да се мине", careful: "Минава се внимателно", no: "Не минавай оттук", unknown: "AI не може да прецени" } as Record<string, string>,
  passWho: { pedestrian: "пеша", wheelchair: "с количка", car: "с кола" } as Record<string, string>,
  passAi: "Преценка на AI",
  passNoPhotos: "Няма снимки наоколо, за да прецени AI.",
  passSummary: (ok: number, no: number) =>
    [ok ? `${ok} ${ok === 1 ? "може да се мине" : "могат да се минат"}` : "", no ? `${no} не` : ""].filter(Boolean).join(" · "),
  obstacle: "Препятствие",
  onTheWay: "По маршрута ти",
  nearTheWay: "Близо до маршрута",
  fromYou: (d: string) => `${d} от теб`,
  reported: "Подаден",
  details: "Подробности",
  of: (i: number, n: number) => `${i} от ${n}`,
  prev: "Предишно",
  next: "Следващо",
};

export const tAcc = {
  title: "Акаунт",
  stats: { all: "Подадени", open: "Отворени", done: "Решени" },
  mySignals: "Моите сигнали",
  showAll: (n: number) => `Виж всички (${n})`,
  showLess: "Покажи по-малко",
  empty: "Още нямаш подадени сигнали.",
  settings: "Настройки",
  privacy: "Поверителност",
  deviceNote: "Сигналите, подадени от това устройство.",
};
