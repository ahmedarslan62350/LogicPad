# LogicPad

LogicPad is a visual programming editor for building programs as flowcharts. Add blocks, run a program step by step, and inspect the equivalent code.

## Run locally

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000 in your browser.

## In the editor

- Use **Upload** to open a LogicPad `.json` project and **Download** to save one.
- For an array, check **Store a list of values**, enter its size, then type comma-separated **Array values** such as `10, 20, 30`. Use quotes for text values, such as `"red", "blue"`.
- Use **Create function** to name reusable steps and add blocks to its **On call** branch. A **Function call** block runs those steps by name. Optional inputs are comma-separated names in the definition and values in the call.
- A **Do / While loop** runs its body once, then repeats while its condition is true.
