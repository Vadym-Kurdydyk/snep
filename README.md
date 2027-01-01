# snep

A snow leopard that lives above your Claude Code prompt. Its tail grows when your tests pass.

![A pixel art snow leopard swishes its tail, bites it, then curls up and sleeps](assets/snep.gif)

## What it looks like

| | |
|---|---|
| **Awake**<br>Working with you, no tests since it woke up<br>![The snep with open green eyes, swishing its tail](assets/awake.png) | **Tests pass**<br>Happy, and the tail grows<br>![The snep with happy closed eyes and pink cheeks](assets/happy.png) |
| **Tests fail**<br>Bites its tail until they pass again<br>![The snep holding its own tail in its mouth](assets/nom.png) | **Nothing for 10 minutes**<br>Curls up and sleeps, tail round its nose<br>![The snep curled up asleep](assets/asleep.png) |

The tail after 1, 12 and 60 passing runs:

![Three sneps with longer and longer tails](assets/tail.png)

Each project has its own snep, and it keeps its tail between sessions. A failed test never makes the tail shorter.

It blinks and swishes its tail now and then. It holds still when the window is not in use, or when reduced motion is on.

## Psnep

Psnep is not a snep. It is something small and dark under an old blanket, and the P is silent. Type `/snep psnep` to switch, and `/snep snep` to go back to the real one.

![Psnep looks about, hops, loses its button eye, then sleeps in a heap](assets/psnep.gif)

| | |
|---|---|
| **Awake**<br>One button eye, and a thread where the other was<br>![Psnep under its blanket, with two green eyes below the hem](assets/psnep-awake.png) | **Tests pass**<br>Hops, and nearly loses the blanket<br>![Psnep in the air, with more of what is underneath showing](assets/psnep-happy.png) |
| **Tests fail**<br>The button comes off, and something looks out<br>![Psnep with a hole where its button eye was](assets/psnep-nom.png) | **Nothing for 10 minutes**<br>Sleeps in a heap, toes out<br>![Psnep asleep, flat under its blanket](assets/psnep-asleep.png) |

Its tail is odd socks sewn end to end. After 1, 12 and 60 passing runs:

![Three Psneps with longer and longer sock tails](assets/psnep-tail.png)

Both share one count, so the tail stays the same length when you switch.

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

The snep is drawn in `hooks/draw.ts`, and Psnep in `hooks/psnep.ts`.

## License

[MIT](LICENSE)
