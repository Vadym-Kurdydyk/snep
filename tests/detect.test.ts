import { expect, test } from 'claude-code/testing'

import { gitDoes, outcome, runsTests } from '../hooks/detect'

test('knows a test command', () => {
  for (const c of [
    'pytest', 'pytest -q tests/', 'python3 -m pytest', 'python -m unittest discover -s tests', 'npm test',
    'npm run test:unit', 'npx vitest run', 'cd app && cargo test', 'CI=1 yarn test', 'go test ./...', 'make -j4 test',
    'timeout 60 pytest -x', 'uv run pytest', 'node --test', 'pytest 2>&1 | tail -5', 'claude plugin test ~/snep',
  ]) expect([c, runsTests(c)]).toEqual([c, true])
})

test('is not fooled by commands that only mention tests', () => {
  for (const c of [
    'ls tests', 'cat test_app.py', 'git commit -m "fix npm test"', "echo 'x && pytest'", 'pip install pytest', 'npm install',
    'grep -r pytest .', "cat > a.md <<'E'\npytest\nE", 'pytest --version', 'make latest', 'npm run testimony',
  ]) expect([c, runsTests(c)]).toEqual([c, false])
})

test('reads how it went', () => {
  const cases: [string, string, boolean, 'pass' | 'fail' | null][] = [
    ['pytest', '12 passed in 0.3s', false, 'pass'],
    ['pytest', '1 failed, 11 passed', true, 'fail'],
    ['pytest | tail -3', '1 failed, 11 passed', false, 'fail'],
    ['pytest | tail -3', '12 passed', false, 'pass'],
    ['pytest | tail -1', 'bye', false, null],
    ['python3 -m unittest', 'Ran 43 tests in 1s\n\nOK', false, 'pass'],
    ['python3 -m unittest 2>&1 | tail', 'FAILED (failures=2)', false, 'fail'],
    ['cargo test | tail', 'test result: ok. 5 passed; 0 failed;', false, 'pass'],
    ['node --test | tail', '# pass 4\n# fail 0', false, 'pass'],
    ['node --test | tail', '# pass 4\n# fail 1', false, 'fail'],
    ['npm test', 'handles 3 errors nicely', false, 'pass'],
    ['make test', '', false, 'pass'],
    ['python3 -m pytest', 'No module named pytest', true, null],
    ['npm test', 'Missing script: "test"', true, null],
    ['go test ./...', '?  app  [no test files]', false, null],
    ['npm test && npm run lint', '4 passed\nlint: bad', true, null],
    ['ls', '3 failed', true, null],
  ]
  for (const [c, out, err, want] of cases) expect([c, out, outcome(c, out, err)]).toEqual([c, out, want])
})

test('knows a commit and a push, and not the mere mention of one', () => {
  for (const command of ['git commit -m "x"', 'git add . && git commit -qm "push it"', 'git -C /app commit --amend'])
    expect(gitDoes(command)).toBe('commit')
  for (const command of ['git push', 'git commit -m x && git push origin main', 'git -C /app push -u origin x'])
    expect(gitDoes(command)).toBe('push')
  for (const command of ['git status', 'echo "git push"', 'git push --dry-run', 'git log --grep commit', 'git stash push'])
    expect(gitDoes(command)).toBe(null)
})
