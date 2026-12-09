# Open Source Tools

Small, local-first utilities for creators and developers. The first tool is an offline subtitle checker for short-form video editors.

## SRT Check

A dependency-free Node.js command-line tool for checking SubRip (.srt) captions before publishing a video. It checks malformed timestamps, reversed cue durations, missing text, non-sequential numbering, overlapping or out-of-order cues and reading speed. Files are read locally; nothing is uploaded.

### Quick start

Requires Node.js 18 or newer. No npm install is needed.

```sh
git clone https://github.com/sjcroy033/open-source-tools.git
cd open-source-tools
node srt-check.cjs captions.srt
```

Options:

- `--max-cps 18`: flag cues above 18 characters per second (default: 20).
- `--json`: output machine-readable results.
- `--strict`: treat warnings as a failed check.
- `--self-test`: run the nine bundled regression checks.
- `--help`: display usage.

```sh
node srt-check.cjs example.srt --max-cps 18 --strict
node srt-check.cjs --self-test
```

Exit status: 0 for a successful check, 1 for validation errors (or warnings in strict mode), 2 for command-line or file-read errors.

### Limitations

This tool checks standard SRT timestamp lines without optional positioning metadata. It estimates reading speed using Unicode code points and ignores common HTML-style formatting tags. Overlaps can be intentional, and a low reading speed does not guarantee readability. It does not evaluate caption accuracy or video synchronization.

### Contributing

Bug reports and small, well-tested improvements are welcome. Include a minimal reproducible subtitle sample without personal or copyrighted material. Run the self-tests before submitting changes.

Licensed under the MIT License. Initial implementation created with AI assistance.
