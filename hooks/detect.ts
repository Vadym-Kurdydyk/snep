// Works out from a Bash command and its output whether tests ran, and how they went.

const RUNNER = new RegExp(
  '^(?:' +
    [
      'pytest|py\\.test|tox|nox|jest|vitest|mocha|ava|rspec|phpunit|ctest',
      'python[\\d.]*\\s+(?:-\\S+\\s+)*-m\\s+(?:pytest|unittest)',
      '(?:npm|pnpm|yarn|bun)\\s+(?:run\\s+)?(?:test|t)(?::\\S+)?',
      '(?:cargo|go|dotnet|mix|deno|swift|zig\\s+build|claude\\s+plugin)\\s+(?:test|nextest)',
      'node\\s+(?:\\S+\\s+)*--test',
      'make\\s+(?:\\S+\\s+)*(?:test|check)',
      '(?:mvn|\\./mvnw|gradle|\\./gradlew)\\s+(?:\\S+\\s+)*test',
      'playwright\\s+test',
    ].join('|') +
    ')(?=\\s|$)',
)

const PREFIX =
  /^(?:\w+=\S*\s+|(?:sudo|time|env|npx|bunx|pnpm exec|uv run|poetry run|pipenv run|bundle exec|timeout\s+\S+)\s+)+/

const FAILED =
  /\b[1-9]\d*\s+(?:tests?\s+)?(?:failed|failing|failures?|errors?)\b|\b(?:failures|errors|fail)[=:]?\s*[1-9]\d*\b|^(?:FAIL|FAILED|--- FAIL)\b|test result: FAILED/im
const PASSED =
  /\b[1-9]\d*\s+(?:tests?\s+)?(?:passed|passing|pass)\b|^(?:OK|PASS)\b|^ok\s+\S+|^\W*pass\s+[1-9]\d*\b|test result: ok|BUILD SUCCESS|tests passed/im
const NEVER_RAN = /command not found|No module named|Missing script|No such file or directory|no tests? (?:ran|files|found)|No rule to make target/i

/** Drops heredocs and quoted text, so a commit message about tests is not a test run. */
function bare(command: string): string {
  return command
    .replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2(?=\n|$)/g, '')
    .replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, 'Q')
}

export function runsTests(command: string): boolean {
  return bare(command)
    .split(/&&|\|\||[;|\n&()]/)
    .map(part => part.trim().replace(PREFIX, ''))
    .some(part => RUNNER.test(part) && !/\s--(?:help|version|collect-only)\b/.test(part))
}

/** Whether a command commits or pushes with git. Pushing counts for more. */
export function gitDoes(command: string): 'commit' | 'push' | null {
  const does = bare(command)
    .split(/&&|\|\||[;|\n&()]/)
    .map(part => part.trim().replace(PREFIX, ''))
    .filter(part => !/\s(?:--dry-run|--help|-h)\b/.test(part))
    .map(part => /^git\s+(?:-[cC]\s+\S+\s+|--?[\w-]+(?:=\S+)?\s+)*(commit|push)(?=\s|$)/.exec(part)?.[1])
  return does.includes('push') ? 'push' : does.includes('commit') ? 'commit' : null
}

/** `null` means it cannot tell, and then the snep does nothing. */
export function outcome(command: string, output: string, isError: boolean): 'pass' | 'fail' | null {
  if (!runsTests(command)) return null

  const hasFailed = FAILED.test(output)
  const hasPassed = PASSED.test(output)
  if (!hasFailed && !hasPassed && NEVER_RAN.test(output)) return null

  if (isError) return hasPassed && !hasFailed ? null : 'fail' // null: something after the tests broke
  // `pytest | tail` ends with tail's exit code, so there only the output can tell.
  const isMasked = /[;|\n]/.test(bare(command).trim())
  if (!isMasked) return 'pass'
  return hasFailed ? 'fail' : hasPassed ? 'pass' : null
}
