import type { StructuralPolicy, ControlDepthFacts } from './control-depth.ts'
import type { ExecutionIdentity } from './identity.ts'
import type { RunnerRequirement, RunnerEvidence } from './runners.ts'
import type { DomainStepDefinition } from './domain-steps.ts'
import type { HttpRoutes } from './http-routes.ts'
import type { OnePages } from './one-pages.ts'
import type { JourneyChallenge, OnePageEvidence, OnePageJourneys } from './one-page-journey.ts'
import type { JigRouteFact, JigRouteReceipt } from './jig-evidence.ts'
import type { IntentAssessment, IntentConfig } from './intent.ts'
import type {
  RetainedCostPolicy,
  RetainedInventory,
  RetainedMeasurement,
  WeightedRetainedCost,
} from './retained-cost.ts'

export type Reference = { file: string; line: number }
export type Component = Reference & {
  id: string
  name: string
  kind: 'production' | 'test' | 'binding'
  tokens: number
}
export type Relationship = {
  from: string
  to: string
  kind: 'reference' | 'entry-point' | 'module-initialization' | 'verification'
  origin: 'static'
  runtime?: false
  sourceRef: Reference
}
export type Check = Reference & {
  id: string
  action: string
  selector: string
  expected: unknown
  definitionRefs?: Reference[]
}
export type ContractCase = { id: string; name: string; steps: Step[]; intent?: string[] }
export type Step =
  | { kind: 'action'; action: string; input: unknown; definitionRefs?: Reference[] }
  | { kind: 'observation'; check: Check }
export type Contracts = {
  pairs: string[]
  checks: Check[]
  cases: ContractCase[]
  problems: string[]
}
export type Source = {
  files: { file: string; tokens: number; executable?: boolean; kind?: Component['kind'] }[]
  components: Component[]
  relationships: Relationship[]
  actions: Record<string, string>
  registry?: string
  stepRegistry?: string
  stepDefinitions?: DomainStepDefinition[]
  jigRoutes?: JigRouteFact[]
  onePageJourneys?: OnePageJourneys
  bindingImports?: (Reference & {
    from: string
    adapter: 'project-bindings-v1'
    bindings: string
  })[]
  controlDepth?: ControlDepthFacts
  problems: string[]
}
export type Policy = {
  structural?: StructuralPolicy
  retainedCost?: RetainedCostPolicy
  bootstrap: number
  bootstrapSurface: number
  perDoubling: number
  hardLimit: number
  maxFeedbackMs: number
}
export type Verification = { profile: 'in-process-v1' | 'isolated-scenarios-v1'; workers: number }
export type Config = {
  maintained: string[]
  exclude?: string[]
  bindings: string
  httpRoutes?: HttpRoutes
  onePages?: OnePages
  policy: Policy
  runners?: RunnerRequirement[]
  intent?: IntentConfig
}
export type Evidence = {
  schema: 'bonsai-evidence-v2'
  identity: ExecutionIdentity
  fingerprint: string
  profile: Verification['profile']
  complete: boolean
  elapsedMs: number
  bindingImport?: { adapter: 'project-bindings-v1'; file: string; fingerprint: string }
  jigRoutes?: JigRouteReceipt[]
  onePageJourneys?: OnePageEvidence
  checks: {
    id: string
    status: 'passed' | 'failed' | 'missing'
    error?: string
    response?: string
  }[]
}
export type TimingStage = {
  name: string
  elapsedMs: number | null
  status: 'completed' | 'running' | 'interrupted' | 'skipped'
  stages?: TimingStage[]
}
export type Timing = { elapsedMs: number; stages: TimingStage[] }
export type CheckTiming = Timing & { feedback?: { elapsedMs: number; limitMs: number } }
export type Snapshot = {
  schema: 'bonsai-snapshot-v1'
  fingerprint: string
  identity?: ExecutionIdentity
  contracts: Contracts
  intent?: IntentAssessment
  source: Source
  retainedInventory?: RetainedInventory
  ancestry: Record<string, string[]>
  unrooted: string[]
  jigRouteRequirements?: JigRouteFact[]
  evidence?: Evidence
  runners?: RunnerRequirement[]
  runnerEvidence?: RunnerEvidence[]
  verification?: Verification
  timing?: CheckTiming
  analysis?:
    | {
        engine: 'rust'
        backend: 'tsrs'
        validation: 'native-diagnostics'
        status: 'complete' | 'unsupported'
        version: string
      }
    | {
        engine: 'rust'
        backend: 'rust-analyzer'
        validation: 'rust-analyzer'
        status: 'complete' | 'unsupported'
        version: string
      }
    | {
        engine: 'python'
        backend: 'python-ast'
        validation: 'python-ast'
        status: 'complete' | 'unsupported'
        version: string
      }
}
export type Decision = {
  status: 'pass' | 'reject' | 'incomplete'
  retained: number
  allowanceUnit?: 'cost-units'
  retainedCost?: WeightedRetainedCost
  retainedMeasurement?: RetainedMeasurement
  ceiling: number
  requiredReduction: number
  surface: number
  violations: string[]
  capacity?: { enduringSurface: number; enduringCeiling: number; temporaryAllowance: number }
  base?: {
    retained: number
    surface: number
    additionalCapacity: number
    retainedChange: number
    costChange?: number
  }
}

/** Selected application facts crossing the private runtime channel. */
export type ActionSelection = { selector: string; keys: string[] }
export type ActionRequest = {
  kind: 'invoke'
  id: number
  action: string
  input: unknown
  journey?: JourneyChallenge
  selections: ActionSelection[]
}
export type ActionResult = {
  kind: 'result'
  id: number
  action: string
  observations?: { selector: string; value?: unknown; error?: string }[]
  preview?: string
  error?: string
}
