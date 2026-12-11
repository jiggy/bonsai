#!/usr/bin/env bun
import { parseArgs } from 'node:util'
import { resolve, join, relative, sep, basename, isAbsolute } from 'node:path'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { execFile } from 'node:child_process'
import { createInterface } from 'node:readline/promises'
import type { CheckTiming, Contracts, Snapshot } from './model.ts'
import {
  CliError,
  colorEnabled,
  commandFlags,
  commands,
  flags,
  helpData,
  helpText,
  markdownHelp,
  suggest,
  version,
  renderHelp,
  renderError,
  renderHuman,
  type CommandName,
} from './cli-interface.ts'
import { completion } from './cli-completion.ts'
import {
  checkReport,
  duration,
  guardrailLine,
  lifecycleMessage,
  productEvidenceLines,
  timingLines,
  upstreamReviewLines,
  withTiming,
} from './check-report.ts'
import { projectProductReview } from './product-review.ts'
import { Timer } from './timing.ts'
import type { HumanLine } from './cli-interface.ts'

const invokedAt = Date.now()
const args = process.argv.slice(2)
const options = Object.fromEntries(
  Object.entries(flags).map(([name, flag]) => [
    name,
    { type: flag.type, ...('short' in flag ? { short: flag.short } : {}) },
  ]),
)
// Tolerant parsing identifies output preferences before strict validation can fail.
// Use the same flag definitions so clusters, attached values, and -- stay consistent.
const preliminary = parseArgs({
  args,
  options,
  allowPositionals: true,
  tokens: true,
  strict: false,
})
const checkTimer =
  preliminary.positionals[0] === 'check' && !preliminary.values.help && !preliminary.values.version
    ? new Timer(0)
    : undefined
checkTimer?.start('setup')
let candidateTimer: Timer | undefined
let candidateTiming: CheckTiming | undefined
let baseTimer: Timer | undefined
let feedbackLimitMs: number | undefined
const timingQuiet = preliminary.values.quiet === true && preliminary.values.verbose !== true
const timingVerbose = preliminary.values.verbose === true
function commandTiming(interrupted = false): CheckTiming | undefined {
  if (!checkTimer) return undefined
  const timing: CheckTiming = checkTimer.report(interrupted)
  for (const stage of timing.stages) {
    if (stage.name === 'candidate' && candidateTimer)
      stage.stages = (candidateTiming ?? candidateTimer.report(interrupted)).stages
    if (stage.name === 'base' && baseTimer) stage.stages = baseTimer.report(interrupted).stages
  }
  if (candidateTimer && feedbackLimitMs !== undefined)
    timing.feedback = candidateTiming?.feedback ?? {
      elapsedMs: candidateTimer.report(interrupted).elapsedMs,
      limitMs: feedbackLimitMs,
    }
  return timing
}
let json = preliminary.values.json === true || preliminary.values.output === 'json'
let debug = preliminary.values.debug === true
let noColor = preliminary.values['no-color'] === true
const cancellation = new AbortController()
let stopping = false
let temporary: string | undefined
let deadline: ReturnType<typeof setTimeout> | undefined
let expiresAt = 0

const clean = () => {
  if (deadline) clearTimeout(deadline)
  if (temporary) {
    rmSync(temporary, { recursive: true, force: true })
    temporary = undefined
  }
}
const width = (stream: NodeJS.WriteStream = process.stdout) => {
  const configured = Number(process.env.COLUMNS)
  return Math.max(
    20,
    Number.isFinite(configured) && configured > 0 ? configured : stream.columns || 80,
  )
}
const write = (text: string, stream: NodeJS.WriteStream = process.stdout) =>
  stream.write(text.trimEnd() + '\n')
const ascii = () =>
  process.env.TERM === 'dumb' || /^(C|POSIX)$/.test(process.env.LC_ALL || process.env.LANG || '')
const symbol = (glyph: string, fallback: string) => (ascii() ? fallback : glyph)

function reportError(error: unknown): void {
  const problem =
    error instanceof CliError
      ? error
      : new CliError(
          error instanceof Error ? error.message : String(error),
          'INCOMPLETE',
          'bonsai help check',
        )
  const timing = commandTiming(true)
  // Preserve the established error/status fields; new metadata is additive.
  if (json)
    write(
      JSON.stringify({
        status: 'incomplete',
        error: problem.message,
        code: problem.code,
        exit_code: problem.exitCode,
        run: problem.run,
        retryable: false,
        ...(timing ? { timing } : {}),
        ...(debug && error instanceof Error ? { stack: error.stack } : {}),
      }),
      process.stderr,
    )
  else {
    write(
      renderError(problem.message, problem.run, {
        width: width(process.stderr),
        color: colorEnabled(process.stderr.isTTY, noColor),
        ascii: ascii(),
      }),
      process.stderr,
    )
    if (debug && error instanceof Error) write(error.stack ?? error.message, process.stderr)
    if (timing && !timingQuiet)
      write(
        renderHuman(
          'check',
          [
            '',
            ...(timingVerbose ? [...timingLines(timing), ''] : []),
            { text: `${duration(timing.elapsedMs)} elapsed`, role: 'summary' },
          ],
          {
            width: width(process.stderr),
            color: colorEnabled(process.stderr.isTTY, noColor),
            ascii: ascii(),
          },
        ),
        process.stderr,
      )
  }
  process.exitCode = problem.exitCode
}

function stop(error: CliError): void {
  if (stopping) process.exit()
  if (error.code === 'TIMEOUT' && typeof process.exitCode === 'number' && process.exitCode !== 0)
    error = new CliError(error.message, error.code, error.run, process.exitCode)
  stopping = true
  process.exitCode = error.exitCode
  reportError(error)
  clean()
  cancellation.abort()
  setTimeout(() => process.exit(error.exitCode), 1000).unref()
}

for (const [signal, code] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
] as const) {
  process.on(signal, () => {
    stop(new CliError('Command interrupted', signal, 'Rerun the command when ready', code))
  })
}
function streamError(error: NodeJS.ErrnoException): void {
  if (stopping) return
  if (error.code === 'EPIPE') {
    clean()
    process.exit(0)
  }
  reportError(error)
  clean()
  process.exit(1)
}
for (const stream of [process.stdout, process.stderr]) stream.on('error', streamError)
process.on('SIGPIPE', () => {
  if (stopping) return
  clean()
  process.exit(0)
})

function checkDeadline(): void {
  if (expiresAt && Date.now() >= expiresAt)
    throw new CliError('Command deadline expired', 'TIMEOUT', 'Rerun with a longer --timeout', 1)
}

async function writeReport(
  text: string,
  stream: NodeJS.WriteStream = process.stdout,
): Promise<void> {
  const output = text.trimEnd() + '\n'
  checkDeadline()
  await new Promise<void>((resolveWrite, reject) => {
    const abort = () => {
      cancellation.signal.removeEventListener('abort', abort)
      if (stream === process.stdout) stream.destroy()
      reject(new Error('Output interrupted'))
    }
    if (cancellation.signal.aborted) {
      abort()
      return
    }
    cancellation.signal.addEventListener('abort', abort, { once: true })
    const finish = (error?: Error | null) => {
      cancellation.signal.removeEventListener('abort', abort)
      if (error) {
        streamError(error)
        reject(error)
      } else resolveWrite()
    }
    try {
      stream.write(output, finish)
    } catch (error) {
      finish(error instanceof Error ? error : new Error(String(error)))
    }
  })
  checkDeadline()
}

async function stdinBytes(): Promise<Buffer> {
  if (process.stdin.isTTY)
    throw new CliError(
      'Standard input needs piped data',
      'USAGE',
      'Pipe input into the command or provide a file path',
    )
  checkDeadline()
  return new Promise((resolveInput, reject) => {
    const chunks: Buffer[] = []
    const cleanup = () => {
      process.stdin.removeListener('data', data)
      process.stdin.removeListener('end', end)
      process.stdin.removeListener('error', error)
      cancellation.signal.removeEventListener('abort', abort)
    }
    const data = (chunk: Buffer | string) =>
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    const end = () => {
      cleanup()
      resolveInput(Buffer.concat(chunks))
    }
    const error = (cause: Error) => {
      cleanup()
      reject(cause)
    }
    const abort = () => {
      cleanup()
      process.stdin.destroy()
      reject(new Error('Input interrupted'))
    }
    process.stdin.on('data', data).once('end', end).once('error', error)
    cancellation.signal.addEventListener('abort', abort, { once: true })
    if (cancellation.signal.aborted) abort()
    else process.stdin.resume()
  })
}

const stdin = async () => (await stdinBytes()).toString('utf8')

const shellWord = (value: string) =>
  /^[A-Za-z0-9_./:@=-]+$/.test(value) ? value : "'" + value.replaceAll("'", "'\\''") + "'"
const plainField = (field: string) => JSON.stringify(field).slice(1, -1)

async function tool(file: string, parameters: string[], input?: Buffer): Promise<Buffer> {
  checkDeadline()
  try {
    const result = await new Promise<Buffer>((resolveOutput, reject) => {
      const child = execFile(
        file,
        parameters,
        {
          encoding: 'buffer',
          maxBuffer: 64 * 1024 * 1024,
          signal: cancellation.signal,
          timeout: expiresAt ? Math.max(1, expiresAt - Date.now()) : undefined,
          killSignal: 'SIGKILL',
        },
        (error, stdout) => (error ? reject(error) : resolveOutput(stdout)),
      )
      child.stdin?.on('error', () => {})
      child.stdin?.end(input)
    })
    checkDeadline()
    return result
  } catch (error) {
    checkDeadline()
    throw error
  }
}

async function git(root: string, parameters: string[], baseFlag = '--base'): Promise<string> {
  try {
    return (await tool('git', ['-C', root, ...parameters])).toString('utf8').trim()
  } catch (error) {
    if (error instanceof CliError) throw error
    throw new CliError(
      `Can't read Git revision in ${root}`,
      'GIT_BASE',
      `Check ${baseFlag} and --root with git rev-parse --show-toplevel`,
    )
  }
}

async function main(): Promise<void> {
  const wantsHelp = preliminary.values.help === true
  let parsed: ReturnType<typeof parseArgs>
  try {
    parsed = parseArgs({ args, allowPositionals: true, options, tokens: true, strict: !wantsHelp })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message.includes('ambiguous')) {
      for (const token of preliminary.tokens) {
        if (token.kind !== 'option' || token.inlineValue !== false || !token.value?.startsWith('-'))
          continue
        const requested = parseArgs({
          args: [token.value],
          options,
          strict: false,
          allowPositionals: true,
        }).values
        json ||= requested.json === true || requested.output === 'json'
      }
    }
    const unknown = message.match(/Unknown option '(.*?)'/)?.[1]
    throw new CliError(
      unknown ? `Unknown flag '${unknown}'` : message,
      'USAGE',
      unknown
        ? `${suggest(
            unknown,
            Object.keys(flags).map((name) => `--${name}`),
          )} Run bonsai --help`
        : 'bonsai --help',
    )
  }
  const { values, positionals, tokens } = parsed
  const text = (name: string) =>
    typeof values[name] === 'string' ? (values[name] as string) : undefined
  const enabled = (name: string) => values[name] === true
  json ||= enabled('json') || text('output') === 'json'
  debug ||= enabled('debug')
  noColor ||= enabled('no-color')
  let [command, ...operands] = positionals
  const helpTarget = command === 'help' ? operands[0] : command
  const helpRequest =
    wantsHelp ||
    (!command && !enabled('version')) ||
    command === 'help' ||
    (command === 'config' && !operands.length)
  if (enabled('version') && !helpRequest) command = 'version'
  if (helpRequest && enabled('serial') && !flags.serial.scope.includes(helpTarget ?? ''))
    throw new CliError('--serial applies to check and impact', 'USAGE', 'bonsai help check')
  if (!helpRequest && !Object.hasOwn(commands, command))
    throw new CliError(
      `Unknown command '${command}'`,
      'USAGE',
      `${suggest(command, Object.keys(commands))} Run bonsai --help`,
    )
  if (!helpRequest) {
    const allowed = new Set(commandFlags(command as CommandName).map(([flag]) => flag))
    for (const token of tokens ?? [])
      if (token.kind === 'option' && !allowed.has(token.name))
        throw new CliError(
          `--${token.name} doesn't apply to ${command}`,
          'USAGE',
          `bonsai help ${command}`,
        )
  }
  const format = text('output') ?? (enabled('json') ? 'json' : enabled('plain') ? 'plain' : 'auto')
  if (!['auto', 'human', 'plain', 'json'].includes(format))
    throw new CliError(
      `Unknown output format '${format}'`,
      'USAGE',
      'Use --output auto, human, plain, or json',
    )
  if (
    (enabled('json') && enabled('plain')) ||
    (text('output') &&
      ((enabled('json') && format !== 'json') || (enabled('plain') && format !== 'plain')))
  )
    throw new CliError(
      'Output formats conflict',
      'USAGE',
      'Use one of --json, --plain, or --output',
    )
  json = format === 'json'
  if (enabled('pretty') && !json)
    throw new CliError(
      '--pretty needs JSON output',
      'USAGE',
      `bonsai ${command || 'help'} --json --pretty`,
    )
  if (enabled('markdown') && (!helpRequest || json || format === 'plain'))
    throw new CliError(
      '--markdown needs help without a machine output mode',
      'USAGE',
      'Use bonsai help --markdown or bonsai help --json',
    )
  const jsonText = (data: unknown) =>
    JSON.stringify(data, null, enabled('pretty') || process.stdout.isTTY ? 2 : undefined)
  if (helpRequest) {
    if (helpTarget && !Object.hasOwn(commands, helpTarget))
      throw new CliError(
        `Unknown command '${helpTarget}'`,
        'USAGE',
        `${suggest(helpTarget, Object.keys(commands))} Run bonsai --help`,
      )
    if (
      command === 'help' &&
      operands.length > 1 &&
      !(
        operands.length === 2 &&
        ((operands[0] === 'config' && operands[1] === 'show') ||
          (operands[0] === 'explain' && operands[1] === 'objective'))
      )
    )
      throw new CliError('Help accepts one command', 'USAGE', 'bonsai help check')
    const target = helpTarget as CommandName | undefined
    if (enabled('markdown')) write(markdownHelp())
    else if (json) write(jsonText(helpData(target)))
    else {
      const concise =
        wantsHelp &&
        !preliminary.tokens.some(
          (token) => token.kind === 'option' && token.name === 'help' && token.rawName === '--help',
        )
      write(
        process.stdout.isTTY
          ? renderHelp(target, concise, {
              width: width(),
              color: colorEnabled(process.stdout.isTTY, noColor),
              ascii: ascii(),
            })
          : helpText(target, concise),
      )
    }
    return
  }
  if (text('report') !== undefined && enabled('no-report'))
    throw new CliError(
      "Can't combine --report with --no-report",
      'USAGE',
      'Use --report PATH to choose a file or --no-report to skip it',
    )
  const engine = text('engine') ?? 'rust'
  if (engine !== 'rust')
    throw new CliError(
      engine === 'typescript'
        ? 'The TypeScript engine is no longer available. Omit --engine to use the Rust checker'
        : `Unknown source engine '${engine}'. Bonsai uses the Rust checker`,
      'USAGE',
      'bonsai help check',
    )
  const quiet = enabled('quiet') && !enabled('verbose')
  const human = format === 'human' || (format === 'auto' && Boolean(process.stdout.isTTY))
  let checkHeaderShown = false
  const emit = async (
    data: unknown,
    plain: string[],
    rendered: HumanLine[],
    diagnostic = false,
  ) => {
    checkDeadline()
    if (json) await writeReport(jsonText(data))
    else if (!quiet || enabled('plain') || format === 'plain') {
      if (human) {
        const stream = diagnostic ? process.stderr : process.stdout
        await writeReport(
          renderHuman(command as CommandName, rendered, {
            header: !checkHeaderShown && Boolean(stream.isTTY),
            width: width(stream),
            color: colorEnabled(stream.isTTY, noColor),
            ascii: ascii(),
          }),
          stream,
        )
      } else if (plain.length) await writeReport(plain.join('\n'))
    }
  }
  const source = (key: string, env: string) =>
    text(key) !== undefined ? `--${key}` : process.env[env] !== undefined ? env : 'default'
  if (command === 'version') {
    if (operands.length) throw new CliError('Version takes no arguments', 'USAGE', 'bonsai version')
    if (json) write(jsonText({ name: 'bonsai', version }))
    else write(`bonsai ${version}`)
    return
  }
  if (command === 'completion') {
    if (operands.length !== 1 || !['bash', 'zsh', 'fish', 'powershell'].includes(operands[0]))
      throw new CliError(
        `Unknown or missing shell '${operands.join(' ')}'`,
        'USAGE',
        'Use bonsai completion bash, zsh, fish, or powershell',
      )
    const script = completion(operands[0])
    if (json) await emit({ shell: operands[0], script }, [], [])
    else write(script)
    return
  }
  if (text('timeout') !== undefined) {
    const timeout = Number(text('timeout')) * 1000
    if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 2147483647)
      throw new CliError(
        `Invalid timeout '${text('timeout')}'`,
        'USAGE',
        'Use --timeout with positive seconds, such as --timeout 30',
      )
    expiresAt = invokedAt + timeout
    checkDeadline()
    deadline = setTimeout(
      () =>
        stop(
          new CliError('Command deadline expired', 'TIMEOUT', 'Rerun with a longer --timeout', 1),
        ),
      Math.max(0, expiresAt - Date.now()),
    )
  }
  const limit = text('limit') === undefined ? 20 : Number(text('limit'))
  if (
    (text('limit') !== undefined && !/^\d+$/.test(text('limit')!)) ||
    !Number.isSafeInteger(limit) ||
    limit < 0
  )
    throw new CliError(
      `Invalid limit '${text('limit')}'`,
      'USAGE',
      'Use --limit with a non-negative integer, or --limit 0 for all results',
    )
  const scopePlan = text('scope-plan')
  if (
    scopePlan !== undefined &&
    ((scopePlan !== 'isolated' && scopePlan !== 'serial') ||
      operands.length ||
      !text('intent-base')?.trim())
  )
    throw new CliError(
      '--scope-plan needs isolated or serial, an explicit --intent-base, and no targets',
      'USAGE',
      'bonsai explain --scope-plan isolated --intent-base origin/main',
    )
  let prompted = false
  if (
    command === 'explain' &&
    scopePlan === undefined &&
    !operands.length &&
    process.stdin.isTTY &&
    process.stderr.isTTY &&
    !enabled('no-input') &&
    (!process.env.CI || enabled('interactive')) &&
    (!json || enabled('interactive'))
  ) {
    const prompt = createInterface({ input: process.stdin, output: process.stderr })
    try {
      operands = [
        (await prompt.question('File or component: ', { signal: cancellation.signal })).trim(),
      ]
    } finally {
      prompt.close()
    }
    prompted = Boolean(operands[0])
  }
  if (command === 'explain' && scopePlan === undefined && (!operands.length || !operands[0]))
    throw new CliError(
      'Missing file or component',
      'USAGE',
      'Use bonsai explain <file-or-component> or pipe targets into bonsai explain -',
    )
  if (
    ((command === 'check' || command === 'init') && operands.length) ||
    (command === 'explain' &&
      scopePlan === undefined &&
      operands.length !== 1 &&
      !(operands.length === 2 && operands[0] === 'objective' && operands[1]?.trim())) ||
    (command === 'impact' && (operands.length !== 1 || !operands[0])) ||
    (command === 'config' && (operands.length !== 1 || operands[0] !== 'show'))
  )
    throw new CliError(`Invalid arguments for ${command}`, 'USAGE', `bonsai help ${command}`)
  if (command === 'history') {
    const policyPath = text('policy')
    const budgetPath = text('budget')
    const revision = text('revision')
    if (policyPath !== undefined && budgetPath !== undefined)
      throw new CliError(
        "Can't combine --policy with --budget",
        'USAGE',
        'Use --policy for full-config replay or --budget for budget-only replay',
      )
    const inputsFromStdin =
      operands.filter((path) => path === '-').length + Number((policyPath ?? budgetPath) === '-')
    if (
      !operands.length ||
      (revision !== undefined && operands.length !== 1) ||
      inputsFromStdin > 1
    )
      throw new CliError(
        'History needs saved reports or checkpoints, with at most one stdin input',
        'USAGE',
        'bonsai help history',
      )
    const { readCheckpoints, readRetainedBudget, retainedHistory } = await import('./history.ts')
    const { readConfig } = await import('./project.ts')
    const read = async (path: string) => (path === '-' ? await stdin() : readFileSync(path, 'utf8'))
    let history: ReturnType<typeof retainedHistory>
    try {
      const inputs = await Promise.all(
        operands.map(async (path) =>
          readCheckpoints(path === '-' ? await stdinBytes() : readFileSync(path), revision),
        ),
      )
      const proposed =
        policyPath !== undefined
          ? readConfig(process.cwd(), policyPath, await read(policyPath))
          : budgetPath !== undefined
            ? { mode: 'budget-only' as const, budget: readRetainedBudget(await read(budgetPath)) }
            : undefined
      history = retainedHistory(inputs.flat(), proposed)
    } catch (error) {
      if (error instanceof CliError) throw error
      throw new CliError(
        `Can't read retained history · ${error instanceof Error ? error.message : String(error)}`,
        'HISTORY_INPUT',
        'Use a saved bonsai check --json report or a bonsai history --json checkpoint',
      )
    }
    const rows: string[] = []
    const lines: HumanLine[] = []
    if (history.comparison)
      lines.push({ text: `Advisory comparison · ${history.comparison.mode}`, role: 'heading' })
    for (const [index, checkpoint] of history.checkpoints.entries()) {
      const subject = checkpoint.revision ?? checkpoint.fingerprint
      const { actual } = checkpoint
      const unit = actual.allowanceUnit ? 'cost units' : 'tokens'
      const charged = actual.allowanceUnit ? actual.retainedCost?.units : actual.retained
      rows.push(
        [
          'observed',
          subject,
          actual.status,
          actual.retained,
          charged ?? '',
          actual.ceiling,
          actual.allowanceUnit ?? 'tokens',
          actual.surface,
        ].join('\t'),
      )
      lines.push(
        { text: subject, role: 'heading' },
        `  Observed ${actual.status} · ${charged ?? 'unknown'} / ${actual.ceiling} ${unit}`,
        `  Raw inventory · ${actual.retained} tokens`,
      )
      if (checkpoint.observedAt)
        lines.push({ text: `  Observed at · ${checkpoint.observedAt}`, role: 'detail' })
      const change = history.changes[index - 1]
      if (change) {
        lines.push(`  Change · ${change.changeKind}`)
        for (const { dimension, status } of change.discontinuities)
          lines.push({ text: `    ${dimension} · ${status}`, role: 'detail' })
      }
      const projection = history.comparison?.records[index]
      if (!projection) continue
      if ('unavailable' in projection) {
        rows.push(`unavailable\t${subject}\t${plainField(projection.unavailable)}`)
        lines.push({
          text: `  △ Projection unavailable · ${projection.unavailable}`,
          role: 'warning',
        })
      } else {
        rows.push(
          [
            'projected',
            subject,
            projection.retained,
            projection.allowance,
            projection.units,
            projection.overage,
          ].join('\t'),
        )
        lines.push(
          `  Projected budget fit · ${projection.retained} / ${projection.allowance} ${projection.units === 'tokens' ? 'tokens' : 'cost units'}`,
        )
      }
    }
    await emit(history, rows, lines)
    return
  }
  const rootValue = text('root') ?? process.env.BONSAI_ROOT ?? '.'
  if (!rootValue.trim() || rootValue === '-')
    throw new CliError('--root needs a project directory', 'USAGE', 'Use --root examples/checkout')
  const root = resolve(rootValue)
  if (command === 'init') {
    const { initialize } = await import('./init.ts')
    let result: ReturnType<typeof initialize>
    try {
      result = initialize(root, checkDeadline)
    } catch (error) {
      if (error instanceof CliError) throw error
      const errno = (error as NodeJS.ErrnoException).code
      throw new CliError(
        `Can't initialize ${root}: ${error instanceof Error ? error.message : String(error)}`,
        'INIT',
        `Check directory permissions and run bonsai init --root ${shellWord(root)}`,
        errno === 'EACCES' || errno === 'EPERM' ? 3 : 2,
      )
    }
    await emit(
      result,
      [
        ...result.created.map((path) => `created\t${join(root, path)}`),
        ...result.next.map((step) => `next\t${step}`),
      ],
      [
        `${symbol('✓', '+')} Initialized ${result.file}`,
        ...result.created.map((path) => `  ${symbol('├─', '|-')} Created ${path}`),
        `  ${symbol('└─', "'-")} Maintained: ${result.config.maintained.join(', ')}`,
        ...(result.excluded.length ? [`Excluded paths: ${result.excluded.join(', ')}`] : []),
        '',
        ...result.next.slice(0, -1),
        `Next ${symbol('→', '->')} ${result.next.at(-1)}`,
      ],
    )
    return
  }
  const { readConfig, snapshot: collectSnapshot, CollectorError } = await import('./project.ts')
  const { InventoryError } = await import('./inventory.ts')
  const snapshot = async (...parameters: Parameters<typeof collectSnapshot>) => {
    try {
      return await collectSnapshot(...parameters)
    } catch (error) {
      if (error instanceof InventoryError) {
        const policySource =
          policyValue === '-'
            ? 'the policy supplied on stdin'
            : policyValue
              ? 'the selected policy'
              : 'bonsai.json'
        const repair =
          parameters[0] === temporary
            ? `Missing from base '${baseValue}'. Select a ${baseFlag} revision that contains this input`
            : baseValue && !policyValue
              ? 'Restore the path required by the selected base'
              : `Restore the path or update the maintained setting in ${policySource}`
        throw new CliError(
          `${error.message}\n${repair}`,
          'INVENTORY',
          invocation(['config', 'show']),
        )
      }
      if (error instanceof CollectorError) {
        const problem = new CliError(error.message, error.code, error.run, error.exitCode)
        problem.stack += `\nCaused by: ${error.stack ?? error.message}`
        throw problem
      }
      throw error
    }
  }
  const intentBaseValue = text('intent-base')
  if (intentBaseValue !== undefined && text('base') !== undefined)
    throw new CliError(
      '--base and --intent-base cannot be combined',
      'USAGE',
      `bonsai help ${command}`,
    )
  const baseFlag = intentBaseValue !== undefined ? '--intent-base' : '--base'
  const baseOrigin = intentBaseValue !== undefined ? baseFlag : source('base', 'BONSAI_BASE')
  const baseValue = intentBaseValue ?? text('base') ?? process.env.BONSAI_BASE
  const policyValue = text('policy') ?? process.env.BONSAI_POLICY
  if (baseValue !== undefined && !baseValue.trim())
    throw new CliError(
      'Base revision is empty',
      'USAGE',
      intentBaseValue !== undefined
        ? 'Set --intent-base to a Git revision'
        : 'Set BONSAI_BASE or --base to a Git revision',
    )
  if (policyValue !== undefined && !policyValue.trim())
    throw new CliError(
      'Policy path is empty',
      'USAGE',
      'Set BONSAI_POLICY or --policy to a policy file',
    )
  checkDeadline()
  if (!quiet && !json && process.stderr.isTTY) {
    if (command === 'check') {
      const progress: HumanLine[] = [
        { text: 'i Checking contracts, source, and evidence', role: 'info' },
      ]
      if (root !== process.cwd()) progress.push({ text: `  └─ Root: ${root}`, role: 'detail' })
      write(
        renderHuman('check', progress, {
          header: true,
          width: width(process.stderr),
          color: colorEnabled(process.stderr.isTTY, noColor),
          ascii: ascii(),
        }),
        process.stderr,
      )
      write('', process.stderr)
      checkHeaderShown = true
    } else write(`Reading ${root}`, process.stderr)
  }
  const invocation = (words: string[], selectedBase = baseValue) => {
    const positional =
      words[0] === 'explain' && words[1]?.startsWith('-') && words[1] !== '-'
        ? [words[0], `./${words[1]}`, ...words.slice(2)]
        : words
    const selection =
      text('engine') !== undefined && ['check', 'explain', 'impact'].includes(words[0])
        ? ['--engine', engine]
        : []
    const execution =
      flags.serial.scope.includes(words[0] ?? '') && enabled('serial') ? ['--serial'] : []
    return [
      'bonsai',
      ...positional,
      '--root',
      root,
      ...(selectedBase ? [baseFlag, selectedBase] : []),
      ...(policyValue ? ['--policy', policyValue === '-' ? '-' : resolve(policyValue)] : []),
      ...selection,
      ...execution,
    ]
      .map(shellWord)
      .join(' ')
  }
  if (prompted)
    write(`Next ${symbol('→', '->')} ${invocation(['explain', operands[0]])}`, process.stderr)
  if (policyValue === '-' && command === 'explain' && operands[0] === '-')
    throw new CliError(
      'Policy and targets can’t both read stdin',
      'USAGE',
      'Use a policy file with --policy when piping targets',
    )
  const loadConfig = (projectRoot: string, file?: string, input?: string) => {
    try {
      return readConfig(projectRoot, file, input)
    } catch (error) {
      const path = file ?? resolve(projectRoot, 'bonsai.json')
      const errno = (error as NodeJS.ErrnoException).code
      throw new CliError(
        errno === 'ENOENT'
          ? `Configuration not found: ${path}`
          : `Can't read ${path}: ${error instanceof Error ? error.message : String(error)}`,
        'CONFIG',
        errno === 'ENOENT' && !file && !temporary && existsSync(root)
          ? ['bonsai', 'init', '--root', root].map(shellWord).join(' ')
          : `Check ${path} or use --root and --policy to select the project`,
        errno === 'EACCES' ? 3 : 2,
      )
    }
  }
  let configFile = policyValue
    ? policyValue === '-'
      ? 'stdin'
      : resolve(policyValue)
    : resolve(root, 'bonsai.json')
  let baseSha: string | undefined
  if (baseValue) {
    checkTimer?.start(intentBaseValue !== undefined ? 'base-revision' : 'base-archive')
    const repository = await git(root, ['rev-parse', '--show-toplevel'], baseFlag)
    if (realpathSync(repository) !== realpathSync(root))
      throw new CliError(
        `${baseFlag} needs the Git repository root`,
        'USAGE',
        `Use --root ${repository}`,
      )
    baseSha = await git(
      root,
      [
        '--no-replace-objects',
        'rev-parse',
        '--verify',
        '--end-of-options',
        `${baseValue}^{commit}`,
      ],
      baseFlag,
    )
    if (intentBaseValue === undefined) {
      temporary = mkdtempSync(join(tmpdir(), 'bonsai-base-'))
      try {
        const archive = await tool('git', ['--no-replace-objects', '-C', root, 'archive', baseSha])
        await tool('tar', ['-x', '-C', temporary], archive)
      } catch (error) {
        if (error instanceof CliError) throw error
        throw new CliError(
          `Can't read base '${baseValue}'`,
          'GIT_BASE',
          'Check the base revision and that Git and tar are installed',
        )
      }
    }
    if (!policyValue) configFile = `git:${baseSha}:bonsai.json`
  }
  const intentBaseSha = intentBaseValue === undefined ? undefined : baseSha
  const decodeBase = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  const readBaseBlob = async (file: string): Promise<string> => {
    try {
      const bytes = await tool('git', [
        '--no-replace-objects',
        '-C',
        root,
        'cat-file',
        'blob',
        `${intentBaseSha}:${file}`,
      ])
      return decodeBase.decode(bytes)
    } catch (error) {
      if (error instanceof CliError) throw error
      throw new CliError(
        `Can't read ${file} from base '${baseValue}'`,
        'BASE_INCOMPLETE',
        'Select a Git revision with the reviewed inputs using --intent-base',
      )
    }
  }
  checkTimer?.start('configuration')
  const config =
    policyValue === '-'
      ? loadConfig(root, 'stdin', await stdin())
      : policyValue
        ? loadConfig(root, resolve(policyValue))
        : intentBaseSha
          ? loadConfig(root, configFile, await readBaseBlob('bonsai.json'))
          : loadConfig(temporary ?? root)
  if (command === 'explain' && operands.length === 2) {
    const { objectiveHistory } = await import('./intent.ts')
    const id = operands[1]!
    const result = objectiveHistory(config.intent, id)
    if (!result)
      throw new CliError(
        `Objective not found · ${id}`,
        'NOT_FOUND',
        invocation(['config', 'show', '--json']),
        4,
      )
    const { objective, experiments, linkedCommitments = [] } = result
    const shown = limit ? experiments.slice(0, limit) : experiments
    const linked = limit ? linkedCommitments.slice(0, limit) : linkedCommitments
    await emit(
      result,
      [
        ['objective', objective.id, objective.outcome, objective.metric],
        ...experiments.map(({ id, state, title, hypothesis, review, evidence }) => [
          'experiment',
          id,
          state,
          title,
          hypothesis,
          review,
          evidence?.status ?? '',
          evidence?.source ?? '',
          evidence?.limitations ?? '',
        ]),
      ].map((row) => row.map(plainField).join('\t')),
      [
        { text: `Objective ${objective.id} · ${objective.outcome}`, role: 'heading' },
        { text: `  Metric definition · ${objective.metric}`, role: 'detail' },
        '',
        { text: 'Past experiments', role: 'heading' },
        ...shown.flatMap<HumanLine>(
          ({ id, state, title, hypothesis, review, evidence, guardrail }) => [
            `  ${id} · ${state} · ${title}`,
            { text: `    Hypothesis · ${hypothesis}`, role: 'detail' },
            { text: `    Review · ${review}`, role: 'detail' },
            evidence
              ? { text: `    Evidence ${evidence.status} · ${evidence.source}`, role: 'detail' }
              : { text: '    No product finding recorded', role: 'detail' },
            ...(evidence?.limitations
              ? [{ text: `    Evidence limits · ${evidence.limitations}`, role: 'detail' as const }]
              : []),
            ...(guardrail ? [guardrailLine(guardrail, '    ')] : []),
          ],
        ),
        ...(experiments.length ? [] : ['  No established or retired experiments recorded']),
        ...(shown.length < experiments.length
          ? [`  Showing ${shown.length} of ${experiments.length}. Use --limit 0 to show all`]
          : []),
        ...(linked.length
          ? [
              '',
              { text: 'Linked commitments', role: 'heading' as const },
              ...linked.flatMap<HumanLine>((entry) => [
                `  ${entry.id} · ${entry.state} · ${entry.title}`,
                ...(entry.hypothesis ? [`    Hypothesis · ${entry.hypothesis}`] : []),
                ...(entry.review ? [`    Review · ${entry.review}`] : []),
                ...(entry.reviewBy ? [`    Review by ${entry.reviewBy} UTC`] : []),
                ...(entry.flag ? [`    Rollout flag · ${entry.flag}`] : []),
                ...productEvidenceLines(entry.evidence, '    '),
                ...(entry.guardrail ? [guardrailLine(entry.guardrail, '    ')] : []),
                ...(entry.obligation
                  ? [
                      {
                        text: `    Active obligation · ${entry.obligation}`,
                        role: 'warning' as const,
                      },
                    ]
                  : []),
                ...(entry.retirement ? [`    Migration plan · ${entry.retirement}`] : []),
                ...upstreamReviewLines(entry.upstream, '    '),
              ]),
              ...(linked.length < linkedCommitments.length
                ? [
                    `  Showing ${linked.length} of ${linkedCommitments.length}. Use --limit 0 to show all`,
                  ]
                : []),
            ]
          : []),
      ],
    )
    return
  }
  if (config.bindings.endsWith('.py') && text('engine') !== undefined)
    throw new CliError(
      '--engine rust selects the TypeScript checker and cannot analyze Python bindings',
      'USAGE',
      'Omit --engine to select the installed Python adapter from the .py binding file',
    )
  if (command === 'config') {
    const intent = config.intent
    const policyEntries = Object.entries(config.policy).map(([key, value]) => [
      key,
      typeof value === 'object' ? JSON.stringify(value) : String(value),
    ])
    const result = {
      root,
      base: baseSha ?? null,
      file: configFile,
      origin: {
        root: source('root', 'BONSAI_ROOT'),
        base: baseOrigin,
        policy:
          source('policy', 'BONSAI_POLICY') === 'default'
            ? baseSha
              ? 'base'
              : 'project'
            : source('policy', 'BONSAI_POLICY'),
      },
      config,
    }
    await emit(
      result,
      [
        `root\t${root}`,
        `policy\t${configFile}`,
        `bindings\t${config.bindings}`,
        ...config.maintained.map((path) => `maintained\t${path}`),
        ...(config.exclude ?? []).map((pattern) => `exclude\t${pattern}`),
        ...Object.entries(result.origin).map(([key, value]) => `origin.${key}\t${value}`),
        ...policyEntries.map(([key, value]) => `${key}\t${value}`),
      ],
      [
        `Policy: ${configFile}`,
        `Origin: ${result.origin.policy}`,
        ...(result.base ? [`Historical revision: ${result.base}`] : []),
        `Root: ${root}`,
        `Maintained: ${config.maintained.join(', ')}`,
        `Exclusions: ${config.exclude?.length ?? 0} saved patterns (use --json to inspect)`,
        `Bindings: ${config.bindings}`,
        `Product intent: ${intent?.mode === 'review' ? 'review (advisory)' : (intent?.mode ?? 'unconfigured')}`,
        ...(intent
          ? [
              `Purpose: ${intent.purpose}`,
              `Commitments: ${
                Object.entries(intent.commitments)
                  .map(([id, commitment]) => `${id} (${commitment.state})`)
                  .join(', ') || 'none'
              }`,
              ...(intent.mode === 'enforce'
                ? [
                    `Scenarios in approved plan: ${intent.approved.length}`,
                    ...(intent.transition
                      ? [`Scenarios in transition plan: ${intent.transition.length}`]
                      : []),
                  ]
                : []),
            ]
          : []),
        ...policyEntries.map(([key, value]) => `${key}: ${value}`),
      ],
    )
    return
  }
  const requestedReport =
    command === 'check' && !enabled('no-report')
      ? (text('report') ?? '.bonsai/report.html')
      : undefined
  let reportDestination: string | undefined
  let validateReportPath: ((path: string) => string) | undefined
  if (requestedReport !== undefined) {
    const { resolveReportDestination } = await import('./report/output.ts')
    validateReportPath = (path) => {
      const destination = resolveReportDestination(root, config, path)
      if (
        isAbsolute(configFile) &&
        existsSync(configFile) &&
        existsSync(destination) &&
        realpathSync(configFile) === realpathSync(destination)
      )
        throw new Error('HTML report overlaps the effective policy file')
      if (isAbsolute(configFile) && resolve(configFile) === resolve(destination))
        throw new Error('HTML report overlaps the effective policy file')
      return destination
    }
    try {
      reportDestination = validateReportPath(requestedReport)
    } catch (error) {
      throw new CliError(
        error instanceof Error ? error.message : String(error),
        'REPORT_PATH',
        'Choose an excluded directory with --report PATH or skip HTML with --no-report',
        (error as NodeJS.ErrnoException).code === 'EACCES' ? 3 : 2,
      )
    }
  }
  const { ceiling, evaluate, measureRetainedCost, retained, unboundActionProblems } = await import(
    './policy.ts'
  )
  const { explain } = await import('./retention.ts')
  let base: Snapshot | undefined
  let historicalIntent: Contracts | undefined
  if (temporary) {
    checkTimer?.start('base')
    if (checkTimer) baseTimer = new Timer()
    base = await snapshot(temporary, config, false, cancellation.signal, baseTimer, {
      historical: true,
    })
    if (base.contracts.problems.length)
      throw new CliError(
        `Can't compile base contracts: ${base.contracts.problems.join(', ')}`,
        'BASE_INCOMPLETE',
        'Fix the base contracts or select another --base revision',
      )
    if (base.analysis?.status !== 'complete')
      throw new CliError(
        `Rust checker can't check base '${baseValue}': ${base.source.problems.join(', ')}`,
        'BASE_INCOMPLETE',
        'Fix the reported source form or select a base supported by the native checker',
      )
  } else if (intentBaseSha) {
    checkTimer?.start('base')
    try {
      const { collectHistoricalContracts } = await import('./historical-contracts.ts')
      const tree = await tool('git', [
        '--no-replace-objects',
        '-C',
        root,
        'ls-tree',
        '-rzt',
        '--full-tree',
        intentBaseSha,
      ])
      historicalIntent = await collectHistoricalContracts(
        root,
        config,
        decodeBase.decode(tree),
        readBaseBlob,
      )
      if (scopePlan === undefined && historicalIntent.problems.length)
        throw new Error(historicalIntent.problems.join('\n'))
    } catch (error) {
      if (error instanceof CliError) throw error
      throw new CliError(
        `Can't compile intent plan from base '${baseValue}'\n${error instanceof Error ? error.message : String(error)}`,
        'BASE_INCOMPLETE',
        'Select a Git revision with the reviewed bindings and feature files using --intent-base',
      )
    }
  }
  const inputQueries =
    command === 'explain' && operands[0] === '-'
      ? (await stdin()).split(/\r?\n/).filter(Boolean)
      : operands
  checkDeadline()
  checkTimer?.start('candidate')
  if (checkTimer) {
    candidateTimer = new Timer()
    feedbackLimitMs = config.policy.maxFeedbackMs
  }
  const candidate = await snapshot(
    root,
    config,
    command === 'check',
    cancellation.signal,
    candidateTimer,
    {
      serial: enabled('serial') || scopePlan === 'serial',
      intentBase: historicalIntent ?? base?.contracts,
    },
  )
  candidateTiming = candidate.timing
  if (stopping) return
  checkDeadline()
  if (scopePlan !== undefined && intentBaseSha && historicalIntent) {
    const { matchesReviewedBase, reviewIntentPlan } = await import('./intent.ts')
    const profile = scopePlan === 'serial' ? 'in-process-v1' : 'isolated-scenarios-v1'
    const review = reviewIntentPlan(historicalIntent, candidate.contracts, profile)
    const context = { base: intentBaseSha, profile }
    const problems = {
      base: [...historicalIntent.problems],
      candidate: [
        ...candidate.contracts.problems,
        ...candidate.source.problems,
        ...(candidate.analysis?.status !== 'complete' && !candidate.source.problems.length
          ? ['Candidate source analysis is incomplete']
          : []),
        ...new Set(unboundActionProblems(candidate)),
      ],
    }
    if (
      review.status === 'complete' &&
      config.intent?.mode === 'enforce' &&
      !matchesReviewedBase(config.intent, review.before, profile)
    )
      problems.base.push('The selected base matches neither reviewed intent plan in this profile')
    if (problems.base.length || problems.candidate.length || review.status === 'incomplete') {
      const entries = [
        ...problems.base.map((problem) => ['base', problem] as const),
        ...problems.candidate.map((problem) => ['candidate', problem] as const),
      ]
      const shown = limit ? entries.slice(0, limit) : entries
      const lines: HumanLine[] = [
        { text: '△ Scope plan review incomplete', role: 'warning' },
        ...shown.map<HumanLine>(([side, problem]) => ({
          text: `  ${side} · ${problem}`,
          role: 'warning',
        })),
        ...(shown.length < entries.length ? ['  Use --limit 0 to show all problems'] : []),
      ]
      await emit(
        { ...context, status: 'incomplete', problems },
        [
          `incomplete\t${context.base}\t${profile}`,
          ...entries.map(([side, problem]) => `problem\t${side}\t${plainField(problem)}`),
        ],
        lines,
        true,
      )
      if (quiet && !json)
        await writeReport(
          renderHuman('explain', lines, {
            width: width(process.stderr),
            color: colorEnabled(process.stderr.isTTY, noColor),
            ascii: ascii(),
          }),
          process.stderr,
        )
      process.exitCode = 2
      return
    }
    const groups = [
      ['removed', review.removed],
      ['added', review.added],
      ['reordered', review.reordered],
    ] as const
    await emit(
      { ...review, ...context },
      [
        `complete\t${context.base}\t${profile}`,
        ...groups.flatMap(([label, entries]) =>
          entries.map((entry) => `${label}\t${JSON.stringify(entry)}`),
        ),
      ],
      [
        { text: `Scope plan comparison · ${profile}`, role: 'heading' },
        ...groups.flatMap<HumanLine>(([label, entries]) => {
          if (!entries.length) return []
          const shown = limit ? entries.slice(0, limit) : entries
          return [
            `  ${entries.length} ${label}`,
            ...shown.map((entry) =>
              'position' in entry
                ? `    ${entry.position} · ${entry.name}`
                : `    ${entry.from} → ${entry.to} · ${entry.name}`,
            ),
            ...(shown.length < entries.length ? ['    Use --limit 0 to show all'] : []),
          ]
        }),
        ...(groups.every(([, entries]) => !entries.length) ? ['  No executable plan changes'] : []),
        { text: '  Use --json to inspect exact steps and fingerprints', role: 'detail' },
      ],
    )
    return
  }
  if (command === 'impact') {
    const id = operands[0]!
    const { withdrawalImpact } = await import('./intent.ts')
    const result = config.intent && withdrawalImpact(config.intent, candidate, id)
    if (!result)
      throw new CliError(
        `Product commitment not found: ${id}`,
        'NOT_FOUND',
        invocation(['config', 'show']),
        4,
      )
    const { unresolved, ...projection } = result
    const measurement = measureRetainedCost(candidate, config.policy)
    const problems = [
      ...candidate.source.problems,
      ...candidate.contracts.problems,
      ...new Set(unboundActionProblems(candidate)),
      ...measurement.problems,
      ...(candidate.intent?.problems ?? []),
      ...(candidate.intent?.violations ?? []),
      ...unresolved.map((tag) => `Unresolved commitment link ${tag}`),
    ]
    if (problems.length)
      throw new CliError(
        `Can't project withdrawal\n${problems.join('\n')}`,
        'IMPACT_INCOMPLETE',
        invocation(['check']),
      )
    const impact = {
      ...projection,
      verificationProfile: enabled('serial') ? 'in-process-v1' : 'isolated-scenarios-v1',
      retained: retained(candidate),
      ...(measurement.cost && {
        retainedCost: measurement.cost,
        allowanceUnit: 'cost-units' as const,
      }),
      ceiling: ceiling(projection.surface, config.policy),
      remainingCeiling: ceiling(projection.remainingSurface, config.policy),
    }
    const flag = impact.rolloutFlag
    const sharedFlag = Boolean(flag?.otherCommitments.length)
    const groups: [string, string, (string | string[])[]][] = [
      [
        'rollout-flag-commitment',
        'Other commitments declaring this flag',
        flag?.otherCommitments.map(({ id, state }) => [id, state]) ?? [],
      ],
      [
        'dependent-commitment',
        'Declared dependent commitments',
        impact.dependentCommitments.map(({ id, state }) => [id, state]),
      ],
      ['withdrawn-action', 'Actions losing their last contract', impact.withdrawnActions],
      ['shared-action', 'Actions with remaining contracts', impact.sharedActions],
      [
        'observation',
        'Withdrawn observations',
        impact.withdrawnObservations.map(
          (check) =>
            `${check.file}:${check.line} · ${check.action} / ${check.selector} · expected ${JSON.stringify(check.expected)}`,
        ),
      ],
      [
        'without-ancestry',
        'Production components losing ancestry',
        impact.components.withoutAncestry,
      ],
      [
        'shared-component',
        'Production components with remaining ancestry',
        impact.components.shared,
      ],
    ]
    const lines: HumanLine[] = [
      { text: `${impact.commitment.title} (${id})`, role: 'text' },
      ...(impact.commitment.obligation
        ? [{ text: `Active obligation: ${impact.commitment.obligation}`, role: 'warning' as const }]
        : []),
      ...(impact.commitment.retirement
        ? [{ text: `Migration plan · ${impact.commitment.retirement}`, role: 'detail' as const }]
        : []),
      ...(flag
        ? [
            {
              text: `${sharedFlag ? '△ Shared rollout flag declaration' : 'Declared rollout flag'} · ${flag.reference}`,
              role: sharedFlag ? ('warning' as const) : ('text' as const),
            },
          ]
        : []),
      {
        text: `Global allowance after withdrawal: ${impact.remainingCeiling} ${impact.allowanceUnit ? 'cost units' : 'tokens'} (currently ${impact.ceiling})`,
        role: 'text',
      },
      {
        text: `${impact.retained} tokens currently retained. Review and verify any actual change.`,
        role: 'detail',
      },
    ]
    for (const [, heading, entries] of groups) {
      if (!entries.length) continue
      const shown = limit ? entries.slice(0, limit) : entries
      lines.push({ text: heading, role: 'text' })
      for (const entry of shown) {
        const detail = typeof entry === 'string' ? entry : entry.join(' · ')
        lines.push({ text: `  ${detail}`, role: 'detail' })
      }
      if (shown.length < entries.length)
        lines.push({
          text: `  Showing ${shown.length} of ${entries.length}. Use --limit 0 to show all`,
          role: 'detail',
        })
    }
    await emit(
      { fingerprint: candidate.fingerprint, ...impact },
      [
        `commitment\t${id}`,
        `profile\t${impact.verificationProfile}`,
        `allowance\t${impact.ceiling}\t${impact.remainingCeiling}`,
        ...(impact.retainedCost ? [`retained-cost\t${impact.retainedCost.units}\tcost-units`] : []),
        ...(flag ? [`rollout-flag\t${flag.reference}`] : []),
        ...groups.flatMap(([kind, , entries]) =>
          entries.map((entry) => [kind, entry].flat().join('\t')),
        ),
      ],
      lines,
    )
    return
  }
  if (command === 'explain') {
    const normalize = (query: string) => {
      if (
        candidate.source.components.some(
          (component) => component.id === query || component.file === query,
        )
      )
        return query
      return relative(root, resolve(root, query)).split(sep).join('/')
    }
    const queries = inputQueries.map(normalize)
    const components = [
      ...new Map(
        queries
          .flatMap((query) => explain(candidate, query, config.intent))
          .map((component) => [component.id, component]),
      ).values(),
    ]
    for (const query of queries)
      if (!explain(candidate, query).length)
        throw new CliError(
          `Component or file not found: ${query}`,
          'NOT_FOUND',
          invocation(['config', 'show']),
          4,
        )
    const rows = components.map(
      (component) =>
        `${component.id}\t${component.tokens}\t${component.contracts.length}\t${component.file}:${component.line}`,
    )
    const shown = human && limit ? components.slice(0, limit) : components
    const intentLines: HumanLine[] = []
    const assessment = candidate.intent
    if (assessment) {
      const { cases, mode, problems, violations } = assessment
      if (mode === 'enforce')
        intentLines.push({
          text: `Reviewed scope · ${cases.filter((entry) => entry.authorized).length} of ${cases.length} authored scenarios authorized`,
          role: 'text',
        })
      const findings = [
        ...problems.map(
          (text) => `${mode === 'enforce' ? 'Approval finding' : 'Review advisory'} · ${text}`,
        ),
        ...violations.map((text) => `Scope rejection · ${text}`),
      ]
      for (const text of limit ? findings.slice(0, limit) : findings)
        intentLines.push({ text: `  ${symbol('△', '!')} ${text}`, role: 'warning' })
      if (limit && findings.length > limit)
        intentLines.push({
          text: `Showing ${limit} of ${findings.length} intent findings. Use --limit 0 to show all`,
          role: 'detail',
        })
      if (intentLines.length && shown.length) intentLines.push('')
    }
    const componentLines: HumanLine[] = shown.flatMap((component) => {
      const details: Exclude<HumanLine, string>[] = [
        { text: `${component.tokens} tokens`, role: 'text' },
        {
          text: `${component.contracts.length} ${assessment?.mode === 'enforce' ? 'authored' : 'required'} checks`,
          role: 'text',
        },
      ]
      const paths = limit ? component.contractPaths.slice(0, limit) : component.contractPaths
      for (const path of paths) {
        const check = component.checks.find((check) => check.id === path.check)!
        details.push(
          {
            text: `Contract: ${check.action} / ${check.selector} · ${check.file}:${check.line}${enabled('verbose') ? ` · expected ${JSON.stringify(check.expected)}` : ''}`,
            role: 'text',
          },
          {
            text: `${path.registry ? 'Registry' : path.subject ? 'Path to subject' : 'Path'}: ${path.components.join(` ${symbol('→', '->')} `)}`,
            role: 'text',
          },
        )
      }
      if (paths.length < component.contractPaths.length)
        details.push({
          text: `Showing ${paths.length} of ${component.contractPaths.length} contract paths. Use --limit 0 to show all`,
          role: 'detail',
        })
      const intent = component.intent ?? []
      const visibleIntent = limit ? intent.slice(0, limit) : intent
      for (const path of visibleIntent) {
        if (path.status === 'unlinked')
          details.push({ text: 'Some contracts have no product commitment link', role: 'warning' })
        else if (!path.commitment)
          details.push({
            text: `Unknown product commitment ${JSON.stringify(path.tag)}`,
            role: 'warning',
          })
        else
          details.push({
            text: `Commitment ${path.commitment.id} · ${path.commitment.title} (${path.commitment.state})`,
            role: 'text',
          })
        if (path.authorizedChecks)
          details.push({
            text: `${path.authorizedChecks.length} of ${path.checks.length} checks authorized`,
            role: path.authorizedChecks.length === path.checks.length ? 'detail' : 'warning',
          })
        if (!path.commitment) continue
        if (path.commitment.obligation)
          details.push({ text: `Obligation · ${path.commitment.obligation}`, role: 'text' })
        if (path.commitment.retirement)
          details.push({ text: `Retirement · ${path.commitment.retirement}`, role: 'text' })
        const bet = enabled('verbose') ? path.commitment.bet : undefined
        const evidence = bet?.evidence
        if (bet) details.push({ text: `Hypothesis: ${bet.hypothesis}`, role: 'text' })
        if (evidence) {
          details.push(
            {
              text: `Evidence status: ${evidence.status}`,
              role: evidence.status === 'supported' ? 'text' : 'warning',
            },
            { text: `Evidence source: ${evidence.source}`, role: 'text' },
          )
          if (evidence.limitations)
            details.push({ text: `Evidence limitations: ${evidence.limitations}`, role: 'text' })
        }
        for (const job of path.jobs)
          details.push({ text: `Job ${job.id} · ${job.title}`, role: 'text' })
        for (const job of path.missingJobs)
          details.push({
            text: `Unknown user job ${job} in ${path.commitment.id}`,
            role: 'warning',
          })
        for (const finding of path.review ?? []) {
          if (evidence && finding.status === 'contradicted') continue
          details.push({
            text:
              evidence && finding.status === 'supported'
                ? `Review condition: ${finding.review}`
                : lifecycleMessage(finding),
            role:
              finding.status === 'due' || finding.status === 'contradicted' ? 'warning' : 'detail',
          })
        }
      }
      const purpose = visibleIntent.find((path) => path.commitment)?.purpose
      if (purpose) details.push({ text: `Purpose · ${purpose}`, role: 'text' })
      if (limit && intent.length > limit)
        details.push({
          text: `Showing ${limit} of ${intent.length} intent paths. Use --limit 0 to show all`,
          role: 'detail',
        })
      const subjects = limit
        ? component.verificationSubjects.slice(0, limit)
        : component.verificationSubjects
      for (const subject of subjects) {
        details.push(
          { text: `Static test subject: ${subject.subject}`, role: 'text' },
          {
            text: `References: ${subject.references.join(` ${symbol('→', '->')} `)}`,
            role: 'text',
          },
        )
        if (subject.support.length > 1)
          details.push({
            text: `Support: ${subject.support.join(` ${symbol('→', '->')} `)}`,
            role: 'text',
          })
      }
      if (subjects.length < component.verificationSubjects.length)
        details.push({
          text: `Showing ${subjects.length} of ${component.verificationSubjects.length} test subjects. Use --limit 0 to show all`,
          role: 'detail',
        })
      if (enabled('verbose')) {
        const relationships = limit
          ? component.relationships.slice(0, limit)
          : component.relationships
        for (const edge of relationships)
          details.push({ text: `${edge.from} ${symbol('→', '->')} ${edge.to}`, role: 'detail' })
        if (relationships.length < component.relationships.length)
          details.push({
            text: `Showing ${relationships.length} of ${component.relationships.length} relationships. Use --limit 0 to show all`,
            role: 'detail',
          })
      }
      return [
        { text: component.id, role: 'text' } as const,
        ...details.map((detail, index) => ({
          ...detail,
          text: `  ${index === details.length - 1 ? symbol('└─', "'-") : symbol('├─', '|-')} ${detail.text}`,
        })),
      ]
    })
    const lines = [...intentLines, ...componentLines]
    if (shown.some((component) => component.verificationSubjects.length))
      lines.push({ text: "Explain doesn't run handlers or supporting tests", role: 'detail' })
    if (shown.length < components.length)
      lines.push(
        `Showing ${shown.length} of ${components.length} components. Use --limit 0 to show all`,
      )
    await emit(
      {
        fingerprint: candidate.fingerprint,
        components,
        problems: candidate.source.problems,
        ...(candidate.intent && { intent: candidate.intent }),
        ...(candidate.analysis ? { analysis: candidate.analysis } : {}),
      },
      rows,
      lines.length ? lines : ['No targets provided'],
    )
    if (candidate.source.problems.length) {
      process.exitCode = 2
      if (!json)
        for (const problem of candidate.source.problems)
          write(`Incomplete analysis: ${problem}`, process.stderr)
    }
    return
  }
  checkTimer?.start('evaluation')
  const decision = evaluate(base, candidate, config.policy, config.intent, historicalIntent)
  const passed = candidate.evidence?.checks.filter((check) => check.status === 'passed').length ?? 0
  const rows = [
    [
      decision.status,
      decision.retained,
      decision.ceiling,
      decision.requiredReduction,
      decision.surface,
      passed,
      candidate.contracts.checks.length,
      candidate.unrooted.length,
    ].join('\t'),
    ...(decision.allowanceUnit
      ? [`retained-cost\t${decision.retainedCost?.units ?? ''}\tcost-units`]
      : []),
  ]
  checkTimer?.start('report')
  const productReview = projectProductReview(config.intent, candidate.intent)
  const report = json
    ? undefined
    : checkReport(candidate, decision, {
        bindings: config.bindings,
        intent: config.intent,
        productReview,
        verbose: enabled('verbose'),
        limit,
        invocation,
      })
  checkTimer?.finish()
  const timing = commandTiming()!
  const policyReference =
    baseSha && !policyValue ? { revision: baseSha, path: 'bonsai.json' } : undefined
  checkTimer?.start('output')
  await emit(
    {
      decision,
      snapshot: candidate,
      timing,
      observedAt: new Date().toISOString(),
      ...(productReview && { productReview }),
      ...(policyReference && { policyReference }),
    },
    rows,
    report ? withTiming(report.lines, timing, enabled('verbose')) : [],
    decision.status !== 'pass',
  )
  if (report && decision.status !== 'pass' && (!human || quiet)) {
    await writeReport(
      renderHuman('check', report.problems, {
        width: width(process.stderr),
        color: colorEnabled(process.stderr.isTTY, noColor),
        ascii: ascii(),
      }),
      process.stderr,
    )
  }
  checkTimer?.finish()
  const gateExitCode = decision.status === 'pass' ? 0 : decision.status === 'reject' ? 1 : 2
  process.exitCode = gateExitCode
  let reportSaved = false
  if (reportDestination) {
    try {
      const { writeHtmlReport } = await import('./report/output.ts')
      checkDeadline()
      const { renderHtmlReport } = await import('./report/render.ts')
      const html = renderHtmlReport(
        { decision, snapshot: candidate, timing },
        {
          config,
          root,
          configFile,
          origin: {
            root: source('root', 'BONSAI_ROOT'),
            base: baseOrigin,
            policy:
              source('policy', 'BONSAI_POLICY') === 'default'
                ? baseSha
                  ? 'base'
                  : 'project'
                : source('policy', 'BONSAI_POLICY'),
          },
          ...(baseSha && { base: baseSha }),
          ...(policyValue !== '-' && { rerun: invocation(['check'], baseSha) }),
          project: basename(resolve(root)) || root,
          generatedAt: new Date(invokedAt).toISOString(),
        },
      )
      await writeHtmlReport(reportDestination, html, {
        signal: cancellation.signal,
        checkDeadline,
        validatePath: validateReportPath,
      })
      reportSaved = true
      checkDeadline()
    } catch (error) {
      if (stopping) return
      if (error instanceof CliError && error.code === 'TIMEOUT') {
        stop(new CliError(error.message, error.code, error.run, gateExitCode || error.exitCode))
        return
      }
      const errno = (error as NodeJS.ErrnoException).code
      reportError(
        new CliError(
          `Can't save HTML report '${reportDestination}': ${error instanceof Error ? error.message : String(error)}`,
          'REPORT_WRITE',
          'Choose a writable --report PATH or use --no-report. Any previous report was preserved',
          gateExitCode || (errno === 'EACCES' || errno === 'EPERM' ? 3 : 1),
        ),
      )
    }
  }
  if (reportSaved && human && !quiet) {
    const hint = `HTML report: ${reportDestination}`
    await writeReport(
      process.stderr.isTTY
        ? renderHuman('check', [{ text: hint, role: 'text' }], {
            width: width(process.stderr),
            color: colorEnabled(process.stderr.isTTY, noColor),
            ascii: ascii(),
          })
        : hint,
      process.stderr,
    )
  }
}

main()
  .catch((error) => {
    if (!stopping) {
      if (error instanceof CliError && error.code === 'TIMEOUT') stop(error)
      else reportError(error)
    }
  })
  .finally(clean)
