import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fingerprint, inventory } from './inventory.ts'
import type { Config } from './model.ts'
import {
  packageFingerprint,
  verifyFilePackageReceipt,
  type FilePackageReceipt,
} from './file-package-receipt.ts'

/** Internal execution boundary: load only the measured registry of this project snapshot. */
export function projectBindingTarget(
  root: string,
  config: Config,
  expectedFingerprint: string,
  filePackages?: FilePackageReceipt,
) {
  const files = inventory(root, config.maintained, config.exclude)
  if (packageFingerprint(fingerprint(root, files, config), filePackages) !== expectedFingerprint)
    throw new Error('Maintained files changed before binding import')
  if (filePackages) verifyFilePackageReceipt(root, filePackages)
  const file = realpathSync(resolve(root, config.bindings))
  return Object.freeze({
    url: pathToFileURL(file).href + `?snapshot=${expectedFingerprint}`,
    adapter: 'project-bindings-v1' as const,
    file: config.bindings,
    fingerprint: expectedFingerprint,
  })
}
