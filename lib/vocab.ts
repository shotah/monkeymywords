export type VocabWord = {
  id: string;
  zh: string;
  en: string;
};

export type VocabDeck = {
  id: string;
  words: VocabWord[];
};

export const ANIMALS_DECK: VocabDeck = {
  id: "animals",
  words: [
    { id: "cat", zh: "猫", en: "cat" },
    { id: "dog", zh: "狗", en: "dog" },
    { id: "bird", zh: "鸟", en: "bird" },
    { id: "fish", zh: "鱼", en: "fish" },
    { id: "horse", zh: "马", en: "horse" },
    { id: "cow", zh: "牛", en: "cow" },
    { id: "pig", zh: "猪", en: "pig" },
    { id: "rabbit", zh: "兔子", en: "rabbit" },
    { id: "duck", zh: "鸭", en: "duck" },
    { id: "monkey", zh: "猴", en: "monkey" },
  ],
};

export const STARTER_DECKS: VocabDeck[] = [ANIMALS_DECK];

export function getStarterDeck(id: string): VocabDeck | undefined {
  return STARTER_DECKS.find((deck) => deck.id === id);
}
