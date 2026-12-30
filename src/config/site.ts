/**
 * PlayDock — Site & Contact Configuration
 *
 * Update your real WhatsApp number (with country code, e.g. +8801712345678)
 * and email address right here. Both the Contact section and WhatsApp links
 * update automatically.
 */

export const SITE_CONFIG = {
  brandFirst: 'Play',
  brandSecond: 'Dock',
  /** Display format shown on the Contact card */
  whatsappDisplay: '+880 1XXX-XXXXXX',
  /** Digits only with country code for https://wa.me/<digits> (update with your real number) */
  whatsappLinkDigits: '8801XXXXXXXXX',
  /** Pre-filled greeting sent when a user taps WhatsApp */
  whatsappMessage: 'Hello! I want to get in touch regarding PlayDock.',
  /** Direct email contact */
  contactEmail: 'gameghor45@gmail.com',
} as const;

export function getWhatsAppUrl(): string {
  const cleanDigits = SITE_CONFIG.whatsappLinkDigits.replace(/\D/g, '');
  const text = encodeURIComponent(SITE_CONFIG.whatsappMessage);
  return `https://wa.me/${cleanDigits}?text=${text}`;
}

export function isWhatsAppConfigured(): boolean {
  return !SITE_CONFIG.whatsappLinkDigits.includes('X');
}
