// Turns "0801 234 5678" or "+234-801-234-5678" into "2348012345678".
// Returns '' for an empty field and throws if the number isn't valid.
export function cleanWhatsapp(text = '') {
  // The \u codes are odd dashes and invisible marks that come along when pasting from contacts.
  const number = text.replace(/[\s+()\-\u2010-\u2015\u200b-\u200f\u202a-\u202e]/g, '').replace(/^0/, '234')
  if (number && !/^234[789]\d{9}$/.test(number)) {
    throw new Error('Enter a valid WhatsApp number, like 08012345678 or +234 801 234 5678.')
  }
  return number
}

export function whatsappLink(number, message) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}
