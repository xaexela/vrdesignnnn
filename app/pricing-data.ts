export type Price = {
  id: string;
  name: string;
  amount: string;
  usd?: string | null;
  detail?: string | null;
  imageId?: string | null;
};

export type PricingCard = {
  id: string;
  kind: "twitch" | "steam" | "obs" | "panels" | "social" | "other";
  title: string;
  description?: string | null;
  prices: Price[];
};

export type PricingSheet = { revision: string | null; cards: PricingCard[]; rateOrder: string[] };
export const maxPriceLength = 100;
export const maxServiceLength = 120;
export const maxDescriptionLength = 320;

const defaults: (Omit<PricingCard, "id" | "prices"> & { prices: Omit<Price, "id">[] })[] = [
  {
    kind: "twitch",
    title: "Оформление Twitch",
    description: "Графика для канала и трансляции.",
    prices: [
      { name: "Полный комплект", detail: "Канал, эфир и панели", amount: "1 850 ₽", usd: "19,4 $" },
      { name: "Офлайн-экран", amount: "400 ₽", usd: "4,86 $" },
      { name: "Баннер", amount: "350 ₽", usd: "4,25 $" },
    ],
  },
  {
    kind: "steam",
    title: "Профиль Steam",
    description: "Иллюстрации и анимация для витрины.",
    prices: [
      { name: "Дизайн профиля", amount: "От 2 500 ₽", usd: "≈ 30 $" },
    ],
  },
  {
    kind: "obs",
    title: "Дизайн для OBS",
    description: "Графика и оформление сцен во время эфира.",
    prices: [
      { name: "Оверлей", amount: "500 ₽", usd: "6,08 $" },
      { name: "Переход", amount: "760–1 250 ₽", usd: "9,24–15,19 $" },
      { name: "Сцены стрима", detail: "Начало, конец и пауза", amount: "450 ₽", usd: "6 $" },
    ],
  },
  {
    kind: "panels",
    title: "Панели Twitch",
    description: "Дизайн блоков под стримом.",
    prices: [
      { name: "3 панели", amount: "500 ₽", usd: "6,08 $" },
      { name: "5 панелей", amount: "650 ₽", usd: "7,90 $" },
      { name: "10 панелей", amount: "800 ₽", usd: "9,72 $" },
    ],
  },
  {
    kind: "social",
    title: "Баннеры и обложки",
    description: "Для YouTube, ВКонтакте и других соцсетей.",
    prices: [
      { name: "Баннер", amount: "700 ₽", usd: "8,51 $" },
      { name: "Превью", amount: "800 ₽", usd: "9,72 $" },
      { name: "Аватар", amount: "700 ₽", usd: "8,51 $" },
    ],
  },
  {
    kind: "other",
    title: "Другие услуги",
    description: "Отдельные задачи по графике, фото и видео.",
    prices: [
      { name: "Аватар для любой платформы", amount: "150 ₽", usd: "2 $" },
      { name: "Превью", amount: "350 ₽", usd: "4,68 $" },
      { name: "Обработка фото", amount: "250–750 ₽", usd: "3,34–10,03 $" },
      { name: "Монтаж на заказ", amount: "По запросу" },
    ],
  },
];

export const defaultPricingCards: PricingCard[] = defaults.map((card) => ({
  ...card,
  id: card.kind,
  prices: card.prices.map((price, index) => ({ ...price, id: `${card.kind}-${index + 1}` })),
}));

export const defaultPricingSheet: PricingSheet = {
  revision: null,
  cards: defaultPricingCards,
  rateOrder: defaultPricingCards.flatMap(({ prices }) => prices.map(({ id }) => id)),
};
