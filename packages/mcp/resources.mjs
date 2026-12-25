import {chmodSync, cpSync} from 'node:fs';
import {resources} from './resource-files.mjs';

chmodSync('dist/server.js', 0o755);
for (const item of resources) cpSync('../../' + item, 'dist/resources/' + item);
