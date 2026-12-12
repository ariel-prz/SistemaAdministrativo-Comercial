/**
 * Datos públicos del local. Verificados en fuentes públicas (Visit Ibarra,
 * Tripadvisor, Facebook) salvo el horario, que viene solo de Tripadvisor:
 * confírmalo con el local antes de publicar.
 */
export const BUSINESS = {
  name: "La Rosinelda",
  kind: "Heladería, cafetería y frutería",
  since: 1988,
  tagline: "Helados y fruta natural, hechos a mano en Ibarra desde 1988",
  street: "Bartolomé García 345 y Av. Teodoro Gómez",
  city: "Ibarra",
  postalCode: "100150",
  country: "EC",
  phoneDisplay: "(06) 264 0108",
  phoneHref: "tel:+59362640108",
  whatsappDisplay: "099 257 9079",
  whatsappHref: "https://wa.me/593992579079",
  facebookHref: "https://www.facebook.com/rosineldaec",
  mapsHref: "https://www.google.com/maps/search/?api=1&query=La%20Rosinelda%2C%20Bartolom%C3%A9%20Garc%C3%ADa%20y%20Teodoro%20G%C3%B3mez%2C%20Ibarra",
  hours: "Todos los días, de 9:00 a 19:45",
} as const;
