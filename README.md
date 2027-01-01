# snep

A snow leopard that lives above your Claude Code prompt. Its tail grows when your tests pass.

![A pixel art snow leopard swishes its tail, bites it, then curls up and sleeps](assets/snep.gif)

- **Tests pass:** happy, and the tail grows
- **Tests fail:** bites its tail until they pass again
- **Nothing for 10 minutes:** curls up and sleeps, with its tail round its nose

Each project has its own snep, and it keeps its tail between sessions. A failed test never makes the tail shorter.

It blinks and swishes its tail now and then. It holds still when the window is not in use, or when reduced motion is on.

## Install

In a Claude Code terminal session:

    /plugin install snep --marketplace Vadym-Kurdydyk/snep

It was made with Claude Code 2.1.358 and has only been tried on Linux. It is drawn in coloured half-blocks, five rows tall, so it needs a terminal with full colour.

Type `/snep` to turn it off in every project, and `/snep` again to turn it back on. While it is off it draws nothing and counts nothing.

## How it knows

It watches the Bash commands Claude runs, and knows the common test runners (pytest, unittest, npm test, jest, vitest, cargo test, go test, make test and others). It looks at the exit code, or at the output when a pipe hides the exit code. When it cannot tell, it does nothing.

It does not see tests you run yourself in another terminal, or tests that run in the background.

It adds nothing to Claude's instructions and sends nothing anywhere. It stores the number of passing runs and the last result for each project folder, in Claude Code's own plugin storage on your computer.

## Development

    git clone https://github.com/Vadym-Kurdydyk/snep
    claude --plugin-dir ./snep
    claude plugin validate ./snep
    claude plugin test ./snep

The snep is drawn in `hooks/draw.ts`.

## License

[MIT](LICENSE)
