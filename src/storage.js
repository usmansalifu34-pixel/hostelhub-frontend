// localStorage throws when the browser blocks it. Then values are kept until the page is reloaded.
const memory = {}

export function getSaved(key) {
  try {
    return localStorage.getItem(key) ?? memory[key] ?? null
  } catch {
    return memory[key] ?? null
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    memory[key] = value
  }
}

export function removeSaved(key) {
  delete memory[key]
  try {
    localStorage.removeItem(key)
  } catch {
    // Nothing was saved there
  }
}
