// Per-site chat helpers. Selectors are best-effort: sites change their markup, so every
// step fails soft and the caller shows a message instead of breaking.
const COMPOSER = [
  '#prompt-textarea', // ChatGPT
  'div[contenteditable="true"].ProseMirror', // Claude
  '[data-testid="chat-input"] [contenteditable="true"]',
  'textarea', // Grok and others
  '[contenteditable="true"]',
];
const SEND = [
  'button[data-testid="send-button"]',
  'button[aria-label="Send message"]',
  'button[aria-label="Send Message"]',
  'button[aria-label="Submit"]',
  'button[type="submit"]',
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function findComposer(): HTMLElement | null {
  for (const sel of COMPOSER) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el && el.offsetParent !== null) return el;
  }
  return null;
}

const textOf = (el: HTMLElement) =>
  el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el.value : el.innerText;

export type SendResult = 'sent' | 'filled' | 'busy' | 'no-composer';

/** Types `text` into the site's message box and presses Send if it can find the button. */
export async function sendToChat(text: string): Promise<SendResult> {
  const el = findComposer();
  if (!el) return 'no-composer';
  if (textOf(el).trim()) return 'busy'; // never overwrite what the user is typing
  el.focus();
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
    setter?.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  } else {
    document.execCommand('insertText', false, text);
  }
  await sleep(450);
  for (const sel of SEND) {
    const btn = document.querySelector<HTMLButtonElement>(sel);
    if (btn && !btn.disabled && btn.getAttribute('aria-disabled') !== 'true') {
      btn.click();
      return 'sent';
    }
  }
  return 'filled';
}
