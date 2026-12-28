// Built-in portrait characters (your own artwork). Data lives in characters/characters.json;
// `npm run build` embeds the images into src/portraits.generated.ts.
export interface PortraitSpec {
  id: string;
  name: string;
  tagline: string;
  voiceHint: string;
  personality: string;
  /** Normalised 0..1 from the top-left of the image; w = mouth width / image width. */
  mouth?: { x: number; y: number; w: number };
  /** Picker thumbnail (the portrait itself for photo characters). */
  dataUrl: string;
}
