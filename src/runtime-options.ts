export function defaultBunOptions(checkResolution = false): boolean {
  const argumentOverride =
    /^(?:--(?:tsconfig-override|config|define|drop|loader|jsx[^\s=]*|preload|require|import)(?:[=\s:]|$)|-[rdc])/
  const environmentOverride =
    /(?:^|\s)["']?(?:--(?:tsconfig-override|config|define|drop|loader|jsx[^\s="']*|preload|require|import)(?=["']?(?:[=\s:]|$))|-[rdc])/
  const conditions = /(?:^|\s)["']?(?:--conditions|-C)(?=["']?(?:[=\s:]|$))/
  return (
    ![process.env.BUN_OPTIONS ?? '', process.env.NODE_OPTIONS ?? ''].some(
      (value) => environmentOverride.test(value) || (checkResolution && conditions.test(value)),
    ) &&
    !process.execArgv.some(
      (value) => argumentOverride.test(value) || (checkResolution && conditions.test(value)),
    )
  )
}
