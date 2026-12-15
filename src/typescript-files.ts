export const isTsxFile = (file: string): boolean => file.endsWith('.tsx')
export const isTypeScriptFile = (file: string): boolean => /\.(?:[cm]?ts|tsx)$/.test(file)
export const isTypeScriptDeclaration = (file: string): boolean => /\.d\.[cm]?ts$/.test(file)
