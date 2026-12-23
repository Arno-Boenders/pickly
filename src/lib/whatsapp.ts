/** Opens WhatsApp (the app on phones, WhatsApp Web elsewhere) with `text`
 * ready to send, after picking the chat. */
export function whatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
