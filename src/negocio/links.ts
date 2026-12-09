/**
 * Links de contato do negócio. O banco guarda o link completo; a tela mostra e aceita
 * só o número (WhatsApp) ou o @usuario (Instagram). O front converte nos dois sentidos.
 */

/** https://wa.me/55 + DDD (2 dígitos) + número (8 ou 9 dígitos). */
export const FORMATO_LINK_WHATSAPP = /^https:\/\/wa\.me\/55[1-9]\d{9,10}$/;

/** https://www.instagram.com/<usuario> (letras, números, ponto e sublinhado; até 30). */
export const FORMATO_LINK_INSTAGRAM = /^https:\/\/www\.instagram\.com\/[A-Za-z0-9._]{1,30}$/;
