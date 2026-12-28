# Built-in portrait characters

1. Make a portrait image (see the prompt below). Save it here as JPEG/PNG/WebP, about 512x680 px, under 300 KB.
2. Open `tools/mouth-picker.html` in Chrome, drop the image in, tap the middle of the lips, adjust the width,
   and copy the JSON it prints.
3. Add an entry to `characters.json` (see `characters.example.json`) and paste the `mouth` values.
4. `npm run build`, then reload the extension. The character appears at the top of the picker.

## Image prompt template (swap the bracketed parts)
"Stylized 3D animated-film portrait of [an original character: age, look, clothing, accessories],
head and shoulders, facing the camera straight on, gentle closed-mouth smile, neutral relaxed expression,
mouth and eyes fully visible and unobstructed, soft studio lighting, plain softly blurred [color] background,
3:4 portrait framing. Original character, not based on any real person or existing franchise."

Tips: keep the mouth closed and clearly visible, no hands or microphones covering the face, no text in the
image, and keep the face large (it should fill about half the image). Make the five or six look clearly different.

## Rights
Check your image tool's terms allow commercial use before publishing, and never use a real person's face
without their permission.
