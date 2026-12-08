import { createHash } from 'node:crypto'
import { readFileSync, statSync, writeFileSync } from 'node:fs'

const usage = [
  'Save and verify the decision rule for a trial handoff.',
  '',
  '  bun trial-rule.ts save <rule-file> <saved-file>',
  '  bun trial-rule.ts read <saved-file> <sha256>',
  '',
  'Save creates a new copy and prints its SHA-256. Read prints the verified rule bytes.',
].join('\n')

function run(args: string[]) {
  const [command, file, target] = args
  if (args.length === 1 && (command === '--help' || command === '-h')) {
    process.stdout.write(usage + '\n')
    return 0
  }
  if (args.length !== 3 || !file || !target || (command !== 'save' && command !== 'read')) {
    process.stderr.write('Error: Specify save or read and both arguments.\n\n' + usage + '\n')
    return 2
  }
  if (command === 'read' && !/^[a-f0-9]{64}$/i.test(target)) {
    process.stderr.write('Error: Use the SHA-256 printed when the rule was saved.\n')
    return 2
  }

  let bytes: Buffer
  try {
    if (!statSync(file).isFile()) throw new Error('Expected a regular file')
    bytes = readFileSync(file)
  } catch (error) {
    process.stderr.write(
      `Error: Can't read ${JSON.stringify(file)}. ${(error as Error).message}\n` +
        'Use the original rule file or recover the recorded copy.\n',
    )
    return 1
  }

  const sha256 = createHash('sha256').update(bytes).digest('hex')
  if (command === 'read') {
    if (sha256 !== target.toLowerCase()) {
      process.stderr.write(
        'Error: The saved rule differs from the recorded SHA-256. Recover the original copy.\n',
      )
      return 1
    }
    process.stdout.write(bytes)
    return 0
  }

  try {
    writeFileSync(target, bytes, { flag: 'wx' })
  } catch (error) {
    process.stderr.write(
      `Error: Can't save a new copy at ${JSON.stringify(target)}. ${(error as Error).message}\n` +
        'Choose an unused path in an existing writable directory.\n',
    )
    return 1
  }
  process.stdout.write(sha256 + '\n')
  return 0
}

process.exitCode = run(process.argv.slice(2))
