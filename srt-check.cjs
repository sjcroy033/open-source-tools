#!/usr/bin/env node
'use strict';
// Offline SRT subtitle timing checker. No external dependencies.
const fs = require('node:fs');

function parseTime(value) {
  const match = /^(\d{2,}):([0-5]\d):([0-5]\d),(\d{3})$/.exec(value);
  if (!match) return null;
  const [, h, m, s, ms] = match;
  const total = ((Number(h) * 60 + Number(m)) * 60 + Number(s)) * 1000 + Number(ms);
  return Number.isSafeInteger(total) ? total : null;
}

function checkSrt(source, maxCps = 20) {
  const normalized = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
  const errors = [], warnings = [];
  if (!normalized) return { cues: 0, errors: ["No subtitle cues found"], warnings };
  const blocks = normalized.split(/\n[ \t]*\n+/);
  let previousStart = -1, latestEnd = -1;
  for (const [index, block] of blocks.entries()) {
    const lines = block.split("\n");
    const label = `Cue ${index + 1}`;
    if (!/^\d+$/.test(lines[0].trim())) errors.push(`${label}: missing numeric index`);
    else if (Number(lines[0]) !== index + 1) warnings.push(`${label}: non-sequential index`);
    const times = /^\s*(\S+)\s+-->\s+(\S+)\s*$/.exec(lines[1] || "");
    if (!times) { errors.push(`${label}: invalid timestamp line`); continue; }
    const start = parseTime(times[1]), end = parseTime(times[2]);
    if (start === null || end === null) { errors.push(`${label}: invalid SRT timestamp`); continue; }
    if (end <= start) { errors.push(`${label}: end must be after start`); continue; }
    if (start < previousStart) warnings.push(`${label}: starts before previous cue`);
    if (start < latestEnd) warnings.push(`${label}: overlaps or precedes an earlier cue`);
    previousStart = start;
    latestEnd = Math.max(latestEnd, end);
    const body = lines.slice(2).join(" ").replace(/<\/?(?:b|i|u|font)(?:\s[^>]*)?>/gi, "").replace(/\s+/g, " ").trim();
    if (!body) errors.push(`${label}: missing subtitle text`);
    else {
      const cps = Array.from(body).length / ((end - start) / 1000);
      if (cps > maxCps) warnings.push(`${label}: ${cps.toFixed(1)} characters/sec (limit ${maxCps})`);
    }
  }
  return { cues: blocks.length, errors, warnings };
}

function selfTest() {
  const cases = [
    ["valid", "1\n00:00:00,000 --> 00:00:02,000\nHello", 0, 0],
    ["empty", "", 1, 0],
    ["bad timestamp", "1\n00:62:00,000 --> 00:00:02,000\nHello", 1, 0],
    ["reversed", "1\n00:00:02,000 --> 00:00:01,000\nHello", 1, 0],
    ["overlap", "1\n00:00:00,000 --> 00:00:02,000\nHello\n\n2\n00:00:01,000 --> 00:00:03,000\nWorld", 0, 1],
    ["speed", "1\n00:00:00,000 --> 00:00:00,100\nHello", 0, 1],
    ["BOM and CRLF", "\uFEFF1\r\n00:00:00,000 --> 00:00:02,000\r\n<i>Hello</i>", 0, 0],
    ["missing text", "1\n00:00:00,000 --> 00:00:02,000", 1, 0],
    ["back-to-back", "1\n00:00:00,000 --> 00:00:01,000\nHi\n\n2\n00:00:01,000 --> 00:00:02,000\nBye", 0, 0]
  ];
  for (const [name, input, errors, warnings] of cases) {
    const result = checkSrt(input);
    if (result.errors.length !== errors || result.warnings.length !== warnings)
      throw new Error(`${name} failed: ${JSON.stringify(result)}`);
  }
  return `${cases.length} tests passed`;
}

function main(args) {
  if (args.length === 1 && args[0] === '--self-test') {
    console.log(selfTest());
    return 0;
  }
  if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
    console.log('Usage: node srt-check.cjs FILE.srt [--max-cps NUMBER] [--json] [--strict]\n       node srt-check.cjs --self-test');
    return 0;
  }
  let file, maxCps = 20, json = false, strict = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--max-cps') {
      maxCps = Number(args[++i]);
      if (!Number.isFinite(maxCps) || maxCps <= 0) throw new Error('--max-cps requires a positive number');
    } else if (arg === '--json') json = true;
    else if (arg === '--strict') strict = true;
    else if (!arg.startsWith('-') && !file) file = arg;
    else throw new Error('Unknown or duplicate argument: ' + arg);
  }
  if (!file) throw new Error('Supply an SRT file or use --help');
  const result = checkSrt(fs.readFileSync(file, 'utf8'), maxCps);
  if (json) console.log(JSON.stringify(result, null, 2));
  else {
    console.log(result.cues + ' cues; ' + result.errors.length + ' errors; ' + result.warnings.length + ' warnings');
    for (const error of result.errors) console.log('ERROR: ' + error);
    for (const warning of result.warnings) console.log('WARNING: ' + warning);
  }
  return result.errors.length || (strict && result.warnings.length) ? 1 : 0;
}
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 2; }
}
module.exports = { parseTime, checkSrt, selfTest };
