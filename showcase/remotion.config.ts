import fs from 'node:fs';
import path from 'node:path';
import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);

const resolveShowcaseRoot = (): string => {
  const cwd = process.cwd();
  if (fs.existsSync(path.resolve(cwd, '../skills/open-mograph/scripts/kit'))) {
    return cwd;
  }
  if (fs.existsSync(path.resolve(cwd, 'showcase/package.json'))) {
    return path.resolve(cwd, 'showcase');
  }
  return cwd;
};

Config.overrideWebpackConfig((currentConfiguration) => {
  const showcaseRoot = resolveShowcaseRoot();
  const kitPath = path.resolve(showcaseRoot, '../skills/open-mograph/scripts/kit');
  const nmPath = path.resolve(showcaseRoot, 'node_modules');

  return {
    ...currentConfiguration,
    resolve: {
      ...currentConfiguration.resolve,
      alias: {
        ...(currentConfiguration.resolve?.alias ?? {}),
        '@open-mograph': kitPath,
      },
      modules: [
        nmPath,
        ...(currentConfiguration.resolve?.modules ?? ['node_modules']),
      ],
    },
  };
});
