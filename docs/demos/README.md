# Terminal recordings

These GIFs capture commands running against the synthetic fixtures in this checkout. Node.js 22.13+ is enough to repeat the experiments. The `--live` flag streams local observer events. All four processes share a machine.

## Challenge a replacement

```sh
node research/witness-demo.mjs --live
```

![The sender compares a three-signature certificate with two different histories. The replacement contradicts the receipt at index 2.](witness.gif)

The decision label comes from the synthetic sender. Observers sign commitments. Each displayed digest is the first ten hexadecimal characters of the message hash. The verifier compares the complete digest and checks all three retained signatures. Fresh keys and timestamps change the prefixes on each run.

The second entry has index `02`. The same receipt returns `MATCH` on the original and `CONTRADICTION` on the replacement. All four observers refuse the replacement. See [the full dispute](../witnessing.md#try-a-concrete-dispute) to inspect the public evidence files.

## Delete a slot

```sh
node research/omissions.mjs --omit 3
node research/omissions.mjs --summary
```

![Removing the third slot leaves 11 of 12 opportunities. The verifier rejects the record. None of the shortened records pass.](omissions.gif)

This separate fixture has 12 opportunities numbered from one. The selected sum turns positive but fails `ROW_COUNT`. Try slot 4 to remove a pass instead. The money stays the same and the verifier still rejects the missing slot. [Inspect all 4,095 outcomes](../../research/data/masks.csv).

## Make new recordings

From the repository root, use [VHS](https://github.com/charmbracelet/vhs) v2.0.0, FFmpeg and Bash. The [terminal settings](terminal.tape) use Menlo. If needed, substitute a local monospace font. Use a clean shell without personal startup output and review the GIFs before sharing.

```sh
vhs docs/demos/witness.tape
vhs docs/demos/omissions.tape
```

The tapes type the commands, wait for their output and pause for reading. Each loop starts on the result so the first frame also works as a still. The recording environment hides Node's experimental SQLite warning. No timings are derived from playback.

[Back to Seer Proof](../../README.md)
