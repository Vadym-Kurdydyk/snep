import type { Elements } from 'claude-code'

import type { Run } from './draw'

export function picture({ Box, Text }: Pick<Elements['terminal'], 'Box' | 'Text'>, rows: Run[][]) {
  return (
    <Box flexDirection="column">
      {rows.map(runs => (
        <Text mono wrap="clip">
          {runs.map(({ text, isNote, ...colors }) => (
            <Text dimColor={isNote} {...colors}>
              {text}
            </Text>
          ))}
        </Text>
      ))}
    </Box>
  )
}
