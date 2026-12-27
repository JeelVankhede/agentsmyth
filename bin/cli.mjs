#!/usr/bin/env node
const command = process.argv[2];
if (command === 'verify') process.exit(await (await import('./lib/verify.mjs')).main(process.argv.slice(3)));
else await import('./agentsmyth.mjs');
