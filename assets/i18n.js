const englishCopy = {
  pageTitle: "vrdesign. — Graphic Design for Streamers",
  pageDescription: "vrdesign. portfolio. Twitch and Steam design, overlays, thumbnails, banners, avatars, and photo editing.",
  socialDescription: "Graphic design for streamers, creators, and communities.",
  socialLocale: "en_US",
  skipToContent: "Skip to content",
  openForWork: "Open for commissions",
  replyTime: "I reply on Telegram during the day",
  mainNavigation: "Main navigation",
  home: "vrdesign. Home",
  navWork: "Work",
  services: "Services & Pricing",
  socials: "Socials",
  contact: "Discuss a project",
  heroTitle: "Graphic design",
  heroAudience: "for streamers",
  heroDescription: "I design channels and profiles for streamers, creators, and communities. I make overlays, thumbnails, banners, and avatars, and edit photos.",
  viewWork: "View portfolio",
  motion: "Page animations",
  portfolio: "Portfolio",
  pickCategory: "Choose a category to explore my work.",
  twitchCount: "30+ projects",
  steamCount: "50+ projects",
  otherCount: "99+ projects",
  other: "Other",
  twitchPanels2ddch: "Panels for 2ddch",
  twitchBanner2ddch: "Banner for 2ddch",
  twitchOfflineLennypai: "Offline screen for lennypai",
  twitchBannerVirtux: "Banner for vr_virtux",
  twitchBannerVirtuxAlt: "Banner for vr_virtux, version 2",
  twitchOfflineVirtux: "Offline screen for vr_virtux",
  steamArtworkVirtux: "Artwork for vr_virtux",
  steamArtworkStilsus: "Artwork for STILSUS",
  steamAnimation: "Steam animation",
  steamArtwork: "Steam artwork",
  steamXaexelaAlt: "xaexela, version 2",
  artworkInProgress: "Artwork in progress",
  inProgress: "In progress",
  avatar2014: "2k14 avatar",
  meetupBanner: "VK banner",
  archivedAvatar: "Archived avatar",
  archivedAvatarAlt: "Archived avatar, version 2",
  youtubeThumbnail: "YouTube thumbnail",
  moreWork: "More work on Telegram",
  about: "About me",
  specialties: "Specialties",
  specialtiesDescription: "Twitch and Steam design, channel branding, thumbnails, banners, and animated overlays.",
  tools: "Tools",
  toolsList: "Photoshop and After Effects",
  completedProjects: "completed projects",
  designExperience: "in design",
  designYears: "12 years",
  referrals: "of clients come through referrals",
  referralRate: "98.4%",
  servicesDescription: "Get a full Twitch package or order individual items. The final price depends on complexity, revisions, and turnaround time.",
  twitchDesign: "Twitch channel design",
  twitchStartingPrice: "From ₽3,500",
  fullPackage: "Full design package",
  packageDescription: "A cohesive look for your channel, stream, and panels.",
  obsDesign: "OBS design",
  panelDesign: "Stream panel design",
  discussPackage: "Discuss the package",
  individualItems: "Individual items",
  offlineScreen: "Offline screen",
  banner: "Banner",
  overlay: "Overlay",
  transition: "Transition",
  streamScenes: "Stream scenes",
  streamSceneTypes: "Starting, ending, and break screens",
  panels: "Panels",
  threePanels: "3 panels",
  fivePanels: "5 panels",
  tenPanels: "10 panels",
  bannersAndCovers: "Banners and covers",
  bannerPlatforms: "For YouTube, VK, and other social platforms.",
  thumbnail: "Thumbnail",
  avatar: "Avatar",
  otherServices: "Other services",
  anyPlatform: "For any platform",
  photoEditing: "Photo editing",
  commissionedEdit: "Commissioned edit",
  onRequest: "On request",
  steamDesign: "Steam profile design",
  steamDesignDescription: "Artwork and animation for your profile showcase.",
  steamStartingPrice: "From ₽2,500",
  discussSteam: "Discuss your profile",
  customOrder: "Custom commission",
  customOrderDescription: "Tell me what you need and I’ll put together a quote.",
  discussCustomOrder: "Discuss your idea",
  haveAnIdea: "Have an idea?",
  messageOnTelegram: "Message me on Telegram",
  support: "Support the project",
  copyWallet: "Copy USDT/TON address",
  walletAddress: "USDT/TON address",
  footerTagline: "© 2026 vrdesign. Digital design for streamers & gamers.",
  thanks: "Thanks to BAD. and devmustbeawesome for their help.",
  gallery: "Artwork gallery",
  closeGallery: "Close gallery",
  galleryWorks: "Artwork in the selected category",
  galleryThumbnails: "Artwork thumbnails",
  rub1850: "₽1,850",
  rub400: "₽400",
  rub350: "₽350",
  rub500: "₽500",
  rub760To1250: "₽760–₽1,250",
  rub450: "₽450",
  rub650: "₽650",
  rub800: "₽800",
  rub700: "₽700",
  rub150: "₽150",
  rub250To750: "₽250–₽750",
  usd19p4: "$19.4",
  usd4p86: "$4.86",
  usd4p25: "$4.25",
  usd6p08: "$6.08",
  usd9p24To15p19: "$9.24–$15.19",
  usd6: "$6",
  usd7p90: "$7.90",
  usd9p72: "$9.72",
  usd8p51: "$8.51",
  usd2: "$2",
  usd4p68: "$4.68",
  usd3p34To10p03: "$3.34–$10.03",
};

const interfaceCopy = {
  ru: {
    switchLanguage: 'Переключить на английский',
    portfolioCategories: 'Категории портфолио',
    expandArtwork: title => `Увеличить: ${title}`,
    artworkPosition: (title, position, total) => `${title}, ${position} из ${total}`,
    imageError: 'Изображение не загрузилось.',
    pauseMotion: 'Приостановить анимацию',
    playMotion: 'Включить анимацию',
    addressCopied: 'Адрес скопирован.',
    copyManually: 'Скопируйте выделенный адрес вручную.',
  },
  en: {
    switchLanguage: 'Switch to Russian',
    portfolioCategories: 'Portfolio categories',
    expandArtwork: title => `Enlarge: ${title}`,
    artworkPosition: (title, position, total) => `${title}, ${position} of ${total}`,
    imageError: 'The image couldn’t be loaded.',
    pauseMotion: 'Pause animations',
    playMotion: 'Enable animations',
    addressCopied: 'Address copied.',
    copyManually: 'Copy the selected address manually.',
  },
};

const i18n = (() => {
  const root = document.documentElement;
  const toggle = document.querySelector('#language-toggle');
  const storageKey = 'vrdesign-language';
  let language = 'ru';

  // The original HTML supplies the Russian copy and works without JavaScript.
  const textBindings = Array.from(document.querySelectorAll('[data-i18n]'), element => {
    const node = element.firstChild;
    const russian = node.data;
    const english = englishCopy[element.dataset.i18n];
    return { node, russian, english: russian.replace(russian.trim(), () => english) };
  });
  const attributeBindings = [
    ['data-i18n-label', 'aria-label'],
    ['data-i18n-content', 'content'],
  ].flatMap(([key, attribute]) => Array.from(
    document.querySelectorAll(`[${key}]`),
    element => ({
      element,
      attribute,
      russian: element.getAttribute(attribute),
      english: englishCopy[element.getAttribute(key)],
    }),
  ));
  const previews = Array.from(document.querySelectorAll('.work-card'), card => ({
    link: card.querySelector('.work-preview'),
    title: card.querySelector('h4'),
  }));

  function message(key, ...values) {
    const copy = interfaceCopy[language][key];
    return typeof copy === 'function' ? copy(...values) : copy;
  }

  function applyLanguage(nextLanguage) {
    language = nextLanguage;
    root.lang = language;
    const copy = language === 'en' ? 'english' : 'russian';

    textBindings.forEach(binding => { binding.node.data = binding[copy]; });
    attributeBindings.forEach(binding => binding.element.setAttribute(binding.attribute, binding[copy]));
    previews.forEach(({ link, title }) => link.setAttribute('aria-label', message('expandArtwork', title.textContent)));

    toggle.textContent = language === 'ru' ? 'EN' : 'RU';
    toggle.title = message('switchLanguage');
    toggle.setAttribute('aria-label', `${toggle.textContent} — ${toggle.title}`);
    document.dispatchEvent(new Event('site:languagechange'));
  }

  function detectLanguage() {
    const preferences = navigator.languages?.length ? navigator.languages : [navigator.language];
    return preferences
      .map(tag => tag?.toLowerCase().split('-')[0])
      .find(locale => Object.hasOwn(interfaceCopy, locale)) ?? 'ru';
  }

  let savedLanguage;
  try {
    savedLanguage = localStorage.getItem(storageKey);
  } catch {
    // Use browser preferences when storage is blocked.
  }
  applyLanguage(Object.hasOwn(interfaceCopy, savedLanguage) ? savedLanguage : detectLanguage());
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    applyLanguage(language === 'ru' ? 'en' : 'ru');
    try {
      localStorage.setItem(storageKey, language);
    } catch {
      // The visible language has already changed.
    }
  });

  return { message };
})();
