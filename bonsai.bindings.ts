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
  inspectHistory,
} from './features/support/actions.ts'

export const actions = {
  check: checkProject,
  'jiggy/bonsai': githubAction,
  'config-show': inspectConfiguration,
  explain: explainComponent,
  impact: inspectImpact,
  history: inspectHistory,
  init: initializeProject,
  help: showHelp,
  completion: generateCompletion,
  version: showVersion,
}
