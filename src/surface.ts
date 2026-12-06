export const normalizeSelector = (selector: string) => selector.replace(/\[\d+\]/g, '[*]')
export const pairKey = (action: string, selector: string) =>
  JSON.stringify([action, normalizeSelector(selector)])
