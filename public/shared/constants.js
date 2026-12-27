// Shared by the server, the online client and both score keepers.
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 20;
export const MAX_VOICE = 8;   // peer-to-peer mesh voice stays smooth up to 8 talkers
export const MAX_CARDS = 13;      // max cards per player in a round
export const MAX_DECKS = 6;       // shoes can be up to 6 decks (312 cards)
export const DECK_SIZE = 52;
export const EXACT_BONUS = 10;

export const SUITS = ['♠', '♦', '♣', '♥'];
export const TRUMP_NAMES = ['Kali', 'Charkat', 'Fuli', 'Lali'];
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

export const AVATARS = ['🧔', '👩‍🦰', '👨‍🦱', '👩‍🦳', '🧑‍🎤', '🤠', '🧙', '🥷', '🕵️', '👸',
  '🧑‍🚀', '👨‍🍳', '🦸', '🧛', '🧑‍🌾', '👳', '🧕', '🤴', '🧑‍🏫', '🧑‍🔧'];
export const BOT_NAMES = ['Ace', 'Raja', 'Rani', 'Jack', 'Joker', 'Teka', 'Gulam', 'Spade', 'Queen', 'King',
  'Badshah', 'Begum', 'Ikka', 'Dukki', 'Tikki', 'Chokka', 'Panja', 'Chhakka', 'Sattu', 'Atthu'];
