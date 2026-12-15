import fs from 'node:fs';
import path from 'node:path';
import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);

const resolveShowcaseRoot = (): string => {
  const cwd = process.cwd();
  if (fs.existsSync(path.resolve(cwd, 'src/commercial/CommercialAd.tsx'))) {
    return cwd;
  }
  if (fs.existsSync(path.resolve(cwd, 'showcase/package.json'))) {
    return path.resolve(cwd, 'showcase');
  }
  return cwd;
};

Config.overrideWebpackConfig((currentConfiguration) => {
  const showcaseRoot = resolveShowcaseRoot();
  const engineSrc = path.resolve(showcaseRoot, '../packages/engine/src');
  const nmLocal = path.resolve(showcaseRoot, 'node_modules');
  const nmRoot = path.resolve(showcaseRoot, '../node_modules');

  return {
    ...currentConfiguration,
    resolve: {
      ...currentConfiguration.resolve,
      alias: {
        ...(currentConfiguration.resolve?.alias ?? {}),
        '@open-mograph': engineSrc,
      },
      modules: [
        nmLocal,
        nmRoot,
        ...(currentConfiguration.resolve?.modules ?? ['node_modules']),
      ],
    },
  };
});
