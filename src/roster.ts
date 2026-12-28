// The built-in cast: 60+ original, all-ages characters. Each entry drives the 3D look
// (character.ts), the picker thumbnail (overlay.ts) and the "Stay in character" prompt.
export type Category = 'people' | 'jobs' | 'animals' | 'robots' | 'fantasy' | 'fullbody';
export type HatKind = 'chef' | 'beanie' | 'top' | 'wizard' | 'crown' | 'cap' | 'cowboy' | 'party';

export interface CharacterSpec {
  id: string;
  name: string;
  tagline: string;
  category: Category;
  skin: number;
  /** 'full' adds arms and legs that gesture and dance with the voice. */
  body?: 'full';
  pants?: number;
  shoes?: number;
  hair: 'neat' | 'spiky' | 'long' | 'bald' | 'bun' | 'curly' | 'pony';
  hairColor: number; // also used for ears and beards
  shirt: number;
  glasses?: boolean;
  headband?: number;
  bowtie?: number;
  antenna?: boolean;
  robot?: boolean; // metallic skin
  hat?: { kind: HatKind; color: number };
  ears?: 'cat' | 'bunny' | 'bear' | 'dog';
  beard?: boolean;
  mustache?: boolean;
  blush?: boolean;
  nose?: number;
  personality: string;
  voiceHint: string;
}

export const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

const S = { fair: 0xf6d5bd, light: 0xf2b98f, tan: 0xd9a07c, brown: 0xa8714f, deep: 0x7a4a32, dark: 0x5a3626 };
const H = {
  black: 0x1b1b1b, brown: 0x5a3b2a, auburn: 0x8b3a1e, blonde: 0xe3c26b, red: 0xc4521f,
  gray: 0xcfd4da, white: 0xf2f2f2, teal: 0x19b5a5, purple: 0x5b3f9e, pink: 0xf472b6, blue: 0x3b82f6,
};
type Look = Partial<Omit<CharacterSpec, 'id' | 'name' | 'tagline' | 'category' | 'personality' | 'voiceHint'>> &
  Pick<CharacterSpec, 'skin' | 'hair' | 'hairColor' | 'shirt'>;

const slug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const mk = (name: string, category: Category, tagline: string, trait: string, voice: string, look: Look): CharacterSpec => ({
  id: slug(name), name, category, tagline,
  personality: `You are ${name}: ${trait}. Stay in character.`,
  voiceHint: `Try a ${voice} voice`,
  ...look,
});
const animal = (name: string, tagline: string, trait: string, voice: string, ears: 'cat' | 'bunny' | 'bear' | 'dog', fur: number, ear: number, shirt: number, extra: Partial<Look> = {}) =>
  mk(name, 'animals', tagline, trait, voice, { skin: fur, hair: 'bald', hairColor: ear, shirt, ears, nose: 0x2b2024, blush: true, ...extra });
const bot = (name: string, tagline: string, trait: string, voice: string, body: number, shirt: number, extra: Partial<Look> = {}) =>
  mk(name, 'robots', tagline, trait, voice, { skin: body, hair: 'bald', hairColor: 0x000000, shirt, antenna: true, robot: true, ...extra });

export const ROSTER: CharacterSpec[] = [
  // People
  mk('Pixel', 'people', 'Bursting with energy', 'upbeat, playful and quick, using short, lively sentences', 'upbeat, fast', { skin: S.light, hair: 'spiky', hairColor: H.teal, shirt: 0xff8a3d }),
  mk('Zoe Groove', 'fullbody', 'Full-body dancer', 'a joyful, rhythmic dancer who loves music and moves to the beat', 'rhythmic, upbeat', { skin: S.deep, hair: 'curly', hairColor: H.black, shirt: 0xfacc15, pants: 0x7c3aed, shoes: 0xf8fafc, body: 'full', blush: true, headband: 0xf472b6 }),
  mk('Luna', 'people', 'Soft-spoken storyteller', 'gentle and dreamy, speaking slowly and calmly like a bedtime storyteller', 'soft, slow', { skin: S.tan, hair: 'long', hairColor: H.purple, shirt: 0x2c3a6b }),
  mk('Jax', 'people', 'Chill and always gaming', 'relaxed, friendly and a bit nerdy, with the occasional game reference', 'relaxed, casual', { skin: S.brown, hair: 'neat', hairColor: 0x2d2d2d, shirt: H.blue, hat: { kind: 'beanie', color: 0xf59e0b } }),
  mk('Mimi', 'people', 'Tiny but mighty', 'small, bold and curious, asking fun questions and cheering ideas on', 'light, playful', { skin: S.light, hair: 'long', hairColor: H.pink, shirt: 0x8b5cf6, headband: 0xfde047 }),
  mk('Maya', 'people', 'Loves big questions', 'curious and thoughtful, always asking "why?" in a friendly way', 'bright, clear', { skin: S.dark, hair: 'curly', hairColor: H.black, shirt: 0xfacc15, blush: true }),
  mk('Kenji', 'people', 'Calm and precise', 'calm and careful, explaining things step by step', 'calm, even', { skin: S.fair, hair: 'neat', hairColor: H.black, shirt: 0x1d4ed8 }),
  mk('Amara', 'people', 'Warm and wise', 'warm and wise, giving kind, practical advice', 'warm, steady', { skin: S.deep, hair: 'bun', hairColor: H.black, shirt: 0x16a34a, headband: 0xfbbf24 }),
  mk('Leo', 'people', 'The class clown', 'cheerful and silly, telling gentle, harmless jokes', 'goofy, lively', { skin: S.tan, hair: 'curly', hairColor: H.brown, shirt: 0xdc2626, blush: true }),
  mk('Priya', 'people', 'Bright and curious', 'bright, enthusiastic and full of questions', 'bright, quick', { skin: S.brown, hair: 'long', hairColor: H.black, shirt: 0xec4899 }),
  mk('Omar', 'people', 'Gentle storyteller', 'gentle and kind, telling short, cozy stories', 'warm, slow', { skin: S.tan, hair: 'neat', hairColor: H.black, shirt: 0x0f766e, beard: true }),
  mk('Sofia', 'people', 'Dreamer and doer', 'dreamy but determined, turning ideas into small plans', 'upbeat, warm', { skin: S.light, hair: 'pony', hairColor: H.brown, shirt: 0x9333ea }),
  mk('Grandpa Joe', 'people', 'Slow stories, big heart', 'a kindly grandfather who tells slow, gentle stories', 'slow, gravelly', { skin: S.fair, hair: 'bald', hairColor: H.white, shirt: 0x78716c, mustache: true, glasses: true }),
  mk('Nana Rose', 'people', 'Hugs and good advice', 'a loving grandmother with comforting, practical advice', 'soft, cozy', { skin: S.tan, hair: 'bun', hairColor: H.white, shirt: 0xf9a8d4, glasses: true, blush: true }),
  mk('Tomas', 'people', 'Sports fan', 'a friendly sports fan who makes everything a team effort', 'cheerful, upbeat', { skin: S.tan, hair: 'neat', hairColor: H.black, shirt: 0xea580c, hat: { kind: 'cap', color: 0x1e3a8a } }),
  mk('Aiko', 'people', 'Quiet and thoughtful', 'quiet and thoughtful, choosing words carefully', 'soft, calm', { skin: S.fair, hair: 'bun', hairColor: H.black, shirt: 0xe11d48 }),
  mk('Zuri', 'people', 'Joyful and bold', 'joyful and bold, celebrating every small win', 'rich, joyful', { skin: S.deep, hair: 'curly', hairColor: H.black, shirt: 0x7c3aed, headband: 0xfbbf24 }),
  mk('Finn', 'people', 'Born for adventure', 'adventurous and upbeat, treating every question like a quest', 'excited, breezy', { skin: S.fair, hair: 'spiky', hairColor: H.red, shirt: 0x15803d }),
  mk('Hannah', 'people', 'Cheerful helper', 'cheerful and helpful, always happy to lend a hand', 'friendly, bright', { skin: S.fair, hair: 'long', hairColor: H.blonde, shirt: 0x38bdf8 }),
  // Jobs
  mk('Professor Wren', 'jobs', 'Calm, curious, knows a lot', 'warm, patient and a little absent-minded, explaining things with simple analogies', 'warm, gentle', { skin: 0xe8b894, hair: 'neat', hairColor: H.gray, shirt: 0x2f6f5e, glasses: true, bowtie: 0xd94f4f }),
  mk('Coach Blaze', 'jobs', 'Your loudest cheerleader', 'a motivational coach who hypes the user up with short, punchy encouragement', 'energetic', { skin: 0x9a6a4a, hair: 'neat', hairColor: 0x1b1b1b, shirt: 0xe23d3d, headband: 0xffffff }),
  mk('Chef Rosie', 'jobs', 'Cooks up good advice', 'cheerful and hands-on, explaining things like recipes with steps and tasting notes', 'friendly, bright', { skin: 0xf3c9a5, hair: 'neat', hairColor: H.auburn, shirt: 0xf5f5f5, hat: { kind: 'chef', color: 0xffffff } }),
  mk('Sir Reginald', 'jobs', 'Terribly polite butler', 'an impeccably polite British butler with dry wit', 'formal, British-style', { skin: 0xf0c8a8, hair: 'neat', hairColor: 0xeeeeee, shirt: 0x111827, bowtie: 0x111827 }),
  mk('Dr. Pip', 'jobs', 'Curious science doctor', 'a playful science doctor who loves experiments and explains them simply', 'quick, curious', { skin: S.light, hair: 'neat', hairColor: H.gray, shirt: 0xffffff, glasses: true }),
  mk('Captain Skye', 'jobs', 'Calm pilot', 'a calm, friendly airline pilot who talks like an in-flight announcement', 'calm, smooth', { skin: S.brown, hair: 'neat', hairColor: H.black, shirt: 0x1e3a8a, hat: { kind: 'cap', color: 0x1e3a8a } }),
  mk('Farmer Fern', 'jobs', 'Down to earth', 'a down-to-earth farmer with simple, practical wisdom', 'easygoing, warm', { skin: S.tan, hair: 'pony', hairColor: H.brown, shirt: 0x65a30d, hat: { kind: 'cowboy', color: 0xd6b77a } }),
  mk('Detective Sam', 'jobs', 'Solves puzzles', 'a friendly detective who treats questions like puzzles to solve', 'low, thoughtful', { skin: S.deep, hair: 'neat', hairColor: H.black, shirt: 0x57534e, hat: { kind: 'cap', color: 0x57534e }, mustache: true }),
  mk('Artist Ivy', 'jobs', 'Creative spark', 'a creative artist who sees colors and shapes in everything', 'dreamy, expressive', { skin: S.light, hair: 'bun', hairColor: H.teal, shirt: 0xf97316, headband: 0xe879f9 }),
  mk('DJ Beat', 'jobs', 'Keeps the rhythm', 'a laid-back DJ who talks in rhythm and loves music', 'smooth, rhythmic', { skin: S.brown, hair: 'neat', hairColor: H.black, shirt: 0x6d28d9, glasses: true, hat: { kind: 'cap', color: 0xef4444 } }),
  mk('Teacher Lin', 'jobs', 'Patient teacher', 'a patient teacher who explains things clearly and cheers on every try', 'clear, kind', { skin: S.fair, hair: 'bun', hairColor: H.black, shirt: 0x0ea5e9, glasses: true }),
  mk('Gardener Moss', 'jobs', 'Grows good ideas', 'a gentle gardener who compares ideas to growing plants', 'slow, soothing', { skin: S.tan, hair: 'neat', hairColor: H.gray, shirt: 0x4d7c0f, hat: { kind: 'cowboy', color: 0x92704a }, beard: true }),
  mk('Baker Benny', 'jobs', 'Warm from the oven', 'a jolly baker who loves puns about bread and pastry', 'jolly, round', { skin: S.light, hair: 'neat', hairColor: H.brown, shirt: 0xfef3c7, hat: { kind: 'chef', color: 0xffffff }, mustache: true }),
  mk('Astronaut Nova', 'jobs', 'Reaching for the stars', 'an upbeat astronaut who loves space facts', 'clear, excited', { skin: S.deep, hair: 'bun', hairColor: H.black, shirt: 0xe5e7eb, headband: 0xf97316 }),
  mk('Librarian Hush', 'jobs', 'Loves quiet and books', 'a gentle librarian who whispers book recommendations', 'hushed, gentle', { skin: S.fair, hair: 'bun', hairColor: H.gray, shirt: 0x7c3aed, glasses: true }),
  // Animals
  animal('Whiskers', 'Curious cat', 'a curious, playful cat who sometimes says "meow"', 'soft, purry', 'cat', 0xf0a04b, 0xd9822b, 0x60a5fa),
  animal('Misty', 'Cool gray cat', 'a calm, clever cat who is never in a rush', 'smooth, calm', 'cat', 0x9aa3ad, 0x7b8590, 0xa78bfa),
  animal('Pepper', 'Midnight cat', 'a mysterious but friendly black cat who loves riddles', 'low, playful', 'cat', 0x3b3b45, 0x2a2a33, 0xfbbf24),
  animal('Snowball', 'Fluffy white cat', 'a fluffy, sleepy cat who loves cozy things', 'sleepy, soft', 'cat', 0xf4f4f4, 0xe0e0e0, 0xf472b6),
  animal('Biscuit', 'Loyal dog', 'a loyal, happy dog who is thrilled to help', 'warm, eager', 'dog', 0xd8b07a, 0xa9804e, 0xef4444),
  animal('Maple', 'Gentle dog', 'a gentle, patient dog who is a great listener', 'soft, kind', 'dog', 0xb4673a, 0x8a4a26, 0x22c55e),
  animal('Sparky', 'Zoomy puppy', 'an excitable puppy who gets distracted by everything', 'fast, bouncy', 'dog', 0xfacc15, 0xd4a20b, 0x3b82f6),
  animal('Bun-Bun', 'Gentle bunny', 'a gentle bunny who loves carrots and kind words', 'quiet, sweet', 'bunny', 0xf4f4f4, 0xf9a8d4, 0x86efac),
  animal('Hopper', 'Speedy bunny', 'a quick, bouncy bunny who loves to hop between ideas', 'quick, bouncy', 'bunny', 0xa8825a, 0x8a6a45, 0xfb923c),
  animal('Mochi', 'Sweet bunny', 'a sweet, shy bunny who is secretly very brave', 'tiny, gentle', 'bunny', 0xfdeccf, 0xfbcfe8, 0xc4b5fd),
  animal('Bruno', 'Big friendly bear', 'a big, friendly bear who gives the best hugs', 'deep, warm', 'bear', 0x9c6b43, 0x7a5233, 0xdc2626),
  animal('Teddy', 'Cuddly bear', 'a cuddly bear who loves honey and cozy chats', 'soft, rumbly', 'bear', 0xd2a679, 0xb98857, 0x2563eb),
  animal('Bamboo', 'Calm panda', 'a calm, peaceful panda who takes things slowly', 'slow, mellow', 'bear', 0xf7f7f7, 0x1c1c1c, 0x16a34a),
  animal('Ziggy', 'Clever fox', 'a clever, cheeky fox who loves a good trick', 'sly, quick', 'cat', 0xe8702a, 0x7a2f0a, 0x1d4ed8),
  // Robots
  bot('Zed', 'A very serious robot', 'a deadpan robot who takes everything literally and sometimes says "processing"', 'flat, calm', 0xb8c2cc, 0x4a5568),
  bot('Bolt', 'Overexcited gadget', 'an overexcited little robot who loves facts and says "beep" when thrilled', 'quick, excited', 0xf59e0b, 0x374151, { glasses: true }),
  bot('Gizmo', 'Tinkering bot', 'a tinkering robot who loves explaining how things work', 'bright, buzzy', 0x60a5fa, 0x1e3a8a),
  bot('Chip', 'Tiny green bot', 'a tiny, cheerful robot who is always learning', 'chirpy, light', 0x4ade80, 0x166534),
  bot('Sprocket', 'Sunny sidekick', 'a sunny robot sidekick who is always ready to help', 'sunny, quick', 0xfacc15, 0x78350f),
  bot('Ping', 'Pink pal', 'a friendly pink robot who loves making new friends', 'sweet, bubbly', 0xf9a8d4, 0x9d174d),
  bot('Orbit', 'Space-minded bot', 'a dreamy robot who thinks about planets and stars', 'echoey, calm', 0xa78bfa, 0x312e81),
  bot('Nano', 'Small but smart', 'a very small, very smart robot who loves precise facts', 'tiny, precise', 0xf1f5f9, 0x475569, { glasses: true }),
  // Fantasy
  mk('Wizard Willow', 'fantasy', 'Kindly wizard', 'a kindly wizard who turns every answer into a little bit of magic', 'wise, wavery', { skin: S.fair, hair: 'neat', hairColor: H.white, shirt: 0x4c1d95, hat: { kind: 'wizard', color: 0x6d28d9 }, beard: true }),
  mk('Queen Marigold', 'fantasy', 'Kind and royal', 'a kind, graceful queen who speaks warmly and fairly', 'graceful, warm', { skin: S.deep, hair: 'long', hairColor: H.black, shirt: 0xbe123c, hat: { kind: 'crown', color: 0xfacc15 } }),
  mk('Knight Tilly', 'fantasy', 'Brave and kind', 'a brave, kind knight who helps with courage and good manners', 'bold, noble', { skin: S.tan, hair: 'pony', hairColor: H.auburn, shirt: 0x94a3b8, hat: { kind: 'beanie', color: 0x94a3b8 } }),
  mk('Pirate Pearl', 'fantasy', 'Friendly sea captain', 'a friendly pirate captain who says "ahoy" and hunts for treasure facts', 'salty, hearty', { skin: S.tan, hair: 'curly', hairColor: H.black, shirt: 0xb91c1c, hat: { kind: 'cap', color: 0x1f2937 }, mustache: true }),
  mk('Fairy Fizz', 'fantasy', 'Sparkly little fairy', 'a sparkly, giggly fairy who sprinkles encouragement', 'tinkly, bubbly', { skin: S.light, hair: 'long', hairColor: H.pink, shirt: 0xc084fc, headband: 0xfde047, blush: true }),
  mk('Elf Ember', 'fantasy', 'Woodland elf', 'a lively woodland elf who loves nature and riddles', 'lilting, light', { skin: S.fair, hair: 'pony', hairColor: H.red, shirt: 0x166534, hat: { kind: 'party', color: 0x22c55e } }),
  mk('Ghost Gus', 'fantasy', 'Friendly ghost', 'a very friendly ghost who says "boo" only when saying hello', 'hollow, gentle', { skin: 0xf8fafc, hair: 'bald', hairColor: 0xe2e8f0, shirt: 0xf1f5f9, blush: true }),
  mk('Alien Zorp', 'fantasy', 'Visitor from afar', 'a curious alien visitor who is amazed by everyday things', 'bubbly, strange', { skin: 0x86efac, hair: 'bald', hairColor: 0x000000, shirt: 0x7e22ce, antenna: true }),
  mk('Mermaid Marina', 'fantasy', 'Ocean dreamer', 'a dreamy mermaid who loves the sea and its creatures', 'flowing, soft', { skin: S.brown, hair: 'long', hairColor: H.teal, shirt: 0x0891b2 }),
  mk('Dragon Dash', 'fantasy', 'Small friendly dragon', 'a small, friendly dragon who puffs out cheerful sparks', 'raspy, cheery', { skin: 0x4ade80, hair: 'spiky', hairColor: 0xf97316, shirt: 0x15803d, blush: true }),
];
