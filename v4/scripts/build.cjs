'use strict'

// Validate or import a local official CSV. It must be outside the public files.
const fs = require('node:fs')
const args=process.argv.slice(2),check=args.includes('--check')
const [source]=args.filter(arg=>arg!=='--check')
if(!source || args.length!==(check?2:1))throw Error('Supply a local CSV path and optionally --check')
require('./refresh.cjs').refresh(fs.readFileSync(source,'utf8'),check?'check':'update')
