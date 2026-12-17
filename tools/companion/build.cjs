'use strict';
const path = require('node:path');
const fs = require('node:fs');
process.chdir(path.resolve(__dirname, '../..'));
fs.mkdirSync('dist/offline', {recursive: true});
require('./pack');
require('./guide');
