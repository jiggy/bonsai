import {
  checkProject,
  githubAction,
  inspectConfiguration,
  explainComponent,
  inspectImpact,
  initializeProject,
  showHelp,
  generateCompletion,
  showVersion,
} from './features/support/actions.ts'
import { trialRule } from './features/support/trial-rule.ts'

export const actions = {
  check: checkProject,
  'jiggy/bonsai': githubAction,
  'config-show': inspectConfiguration,
  explain: explainComponent,
  impact: inspectImpact,
  init: initializeProject,
  help: showHelp,
  completion: generateCompletion,
  version: showVersion,
  'trial-rule': trialRule,
}
