import fs from 'node:fs';
import path from 'node:path';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {z} from 'zod';
import {
  evalCameraRig3D,
  type CamMove3D,
  type CameraBase3D,
} from '@open-mograph/engine/camera3d';
import {compareQaFrames, qaFramePlan} from '@open-mograph/engine/frame-qa';
import {migrateComposition} from '@open-mograph/engine/composition-versioning';
import {inspectRenderer, RENDERER_IDS} from '@open-mograph/engine/renderer-contract';
import {validateComposition} from '@open-mograph/engine/composition';
import {validateStoryboard, type StoryboardDoc} from '@open-mograph/engine/storyboard';
import {verifySceneTimeline} from '@open-mograph/engine/verifier';
import {
  analyzeAudioBeats,
  exportGif,
  formatQaReport,
  generateSfxFile, designSfx,
  renderPreflightStills,
  renderVideoSmart,
  runQaAudit,
  scaffoldProject,
  TEMPLATE_STYLE_ID,
  type ScaffoldTemplate,
} from '@open-mograph/cli';

const BLUEPRINT_FILES: Record<string, string> = {
  '01': '01-os-bento-ui.md',
  '02': '02-kinetic-type-lyric.md',
  '03': '03-3d-commercial-product.md',
  '04': '04-swiss-brutalist-grid.md',
  '05': '05-data-viz-vox-maps.md',
  '06': '06-saas-repo-launch.md',
  '07': '07-vertical-shorts-reels.md',
  '08': '08-editorial-collage-halation.md',
  '09': '09-ae-lyric-ui-edit.md',
  '10': '10-logo-animation.md',
  '11': '11-loop-gif-mograph.md',
  '12': '12-anime-amv-edit.md',
  '13': '13-sports-broadcast-package.md',
  '14': '14-explainer-isometric.md',
};

const resourceFile = (repoRoot: string, relPath: string): string => {
  const local = path.join(repoRoot, relPath);
  return fs.existsSync(local) ? local : path.join(import.meta.dirname, 'resources', relPath);
};

const readRepoText = (repoRoot: string, relPath: string): string => {
  const full = resourceFile(repoRoot, relPath);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : `Resource not found: ${relPath}`;
};

export const createOpenMographMcpServer = (
  repoRoot = path.resolve(import.meta.dirname, '../../..')
): McpServer => {
  const server = new McpServer({
    name: 'open-mograph',
    version: '2.0.0',
  });

  // --- Resources: core skill, style blueprints, storyboard schema ---
  server.registerResource(
    'core-skill',
    'open-mograph://skill/core',
    {
      description: 'Core open-mograph SKILL.md production laws and 5-phase workflow',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: readRepoText(repoRoot, 'skills/open-mograph/SKILL.md'),
          mimeType: 'text/markdown',
        },
      ],
    })
  );

  server.registerResource(
    'production-team-skill',
    'open-mograph://skill/production-team',
    {
      description:
        'Production team SKILL.md: producer, director, storyboard, motion, 3D, sound, editor, and QA roles with ordered gate verdicts',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: readRepoText(repoRoot, 'skills/open-mograph-production-team/SKILL.md'),
          mimeType: 'text/markdown',
        },
      ],
    })
  );

  for (const [name, description] of Object.entries({
    intent: 'Interpret the request, preserve copy and resolve missing essentials.',
    'designer-workflow': 'Route inspection, existing AEP changes, presets, new creative work and maintenance; preserve source and report evidence.',
    'composition-schema': 'Versioned composition data contract, validation, and limitations.',
    'motion-path': 'Arc-length travel, tangent orientation and path following; numeric model, not native desktop editing.',
    'layer-management': 'Atomic validated JSON structural edits and editorial layer metadata; not native AEP or rendered visibility.',
    'transform-hierarchy': 'Read-only affine local/world matrices and explicit nested instance clocks; no renderer execution.',
    'keyframe-edit': 'Non-destructive key edits and retiming of graph v1, not native AEP or a timeline UI.',
    'keyframe-graph': 'Versioned scalar/vector keyframes and sampled speed/value curves; numeric model, not desktop editing.',
    'frame-qa': 'Aligned sampled-frame numeric and RGB regression comparison, not a renderer.',
    'composition-versioning': 'Validated version dispatch, canonical copies and migration policy.',
    'renderer-contract': 'Read-only numeric mapping reports and unsupported diagnostics for five backends.',
    'time-coordinate-contract': 'Shared composition v1 clock, coordinates, pixel aspect and color conventions.',
    'capability-matrix': 'Evidence-backed scope and limitations by renderer; check before offering an operation.',
    'finished-video-starters': 'Adapt and verify product, kinetic type, data and vertical Remotion starters.',
    'creative-direction': 'Refine the prompt and choose typography, palette, motion and sound before scaffolding.',
  })) {
    server.registerResource(name, 'open-mograph://skill/' + name, {description, mimeType: 'text/markdown'},
      async uri => ({contents: [{
        uri: uri.href, mimeType: 'text/markdown',
        text: readRepoText(repoRoot, 'skills/open-mograph/references/' + name + '.md'),
      }]}));
  }

  // The guide's image and local tool links resolve against open-mograph://skill/vfx-cgi.
  for (const [name, key, file, mimeType, description] of [
    ['composition-guide-link', 'composition-schema.md', 'references/composition-schema.md', 'text/markdown',
      'Composition v1 guide (relative link)'],
    ['time-coordinate-guide-link', 'time-coordinate-contract.md', 'references/time-coordinate-contract.md', 'text/markdown',
      'Time and coordinate guide (relative link)'],
    ['motion-path-guide-link', 'motion-path.md', 'references/motion-path.md', 'text/markdown', 'Advanced motion path guide (relative link)'],
    ['layer-management-guide-link', 'layer-management.md', 'references/layer-management.md', 'text/markdown', 'Layer management guide (relative link)'],
    ['layer-management-example', 'layer-management-example.json', 'references/layer-management-example.json', 'application/json', 'Original layer stack regression fixture'],
    ['transform-hierarchy-guide-link', 'transform-hierarchy.md', 'references/transform-hierarchy.md', 'text/markdown', 'Transform hierarchy guide (relative link)'],
    ['transform-hierarchy-example', 'transform-hierarchy-example.json', 'references/transform-hierarchy-example.json', 'application/json', 'Original hierarchy regression fixture'],
    ['keyframe-edit-guide-link', 'keyframe-edit.md', 'references/keyframe-edit.md', 'text/markdown', 'Keyframe editing guide (relative link)'],
    ['keyframe-edit-example', 'keyframe-edit-example.json', 'references/keyframe-edit-example.json', 'application/json', 'Original keyframe edit regression fixture'],
    ['keyframe-graph-guide-link', 'keyframe-graph.md', 'references/keyframe-graph.md', 'text/markdown', 'Keyframe graph guide (relative link)'],
    ['keyframe-graph-example', 'keyframe-graph-example.json', 'references/keyframe-graph-example.json', 'application/json', 'Original spatial cubic graph fixture'],
    ['frame-qa-guide-link', 'frame-qa.md', 'references/frame-qa.md', 'text/markdown', 'Frame QA guide (relative link)'],
    ['qa-golden', 'qa-golden.json', 'references/qa-golden.json', 'application/json', 'Original MIT-licensed frame QA reference'],
    ['qa-tolerances', 'qa-tolerances.json', 'references/qa-tolerances.json', 'application/json', 'Explicit QA fixture tolerances'],
    ['versioning-guide-link', 'composition-versioning.md', 'references/composition-versioning.md', 'text/markdown', 'Composition versioning (relative link)'],
    ['renderer-guide-link', 'renderer-contract.md', 'references/renderer-contract.md', 'text/markdown', 'Renderer contract (relative link)'],
    ['renderer-example', 'renderer-example.json', 'references/renderer-example.json', 'application/json', 'Original numeric pivot mapping example'],
    ['composition-example', 'composition-example.json', 'references/composition-example.json', 'application/json',
      'Original unified composition v1 example'],
    ['vfx-cgi', 'vfx-cgi', 'references/vfx-cgi.md', 'text/markdown',
      'Keying, tracking, lighting and CG integration in After Effects and Open Mograph'],
    ['vfx-studies', 'assets/vfx-studies.jpg', 'assets/vfx-studies.jpg', 'image/jpeg',
      'Three matched inputs, isolated passes and outputs'],
    ['inspect-shot', 'scripts/inspect-shot.jsx', 'scripts/inspect-shot.jsx', 'text/plain',
      'Read-only After Effects report on composition settings, lights, sources and mattes'],
    ['screen-key', 'scripts/screen-key.html', 'scripts/screen-key.html', 'text/html',
      'Standalone browser tool for sampling a screen and exporting a matte'],
    ['light-map', 'scripts/light-map.mjs', 'scripts/light-map.mjs', 'text/plain',
      'Generate a Radiance HDR environment from rectangular sources with Node.js'],
    ['studio-lights', 'scripts/studio-lights.json', 'scripts/studio-lights.json', 'application/json',
      'Editable six-light example for image-based lighting'],
    ['vfx-kit', 'scripts/kit/vfx.ts', 'scripts/kit/vfx.ts', 'text/plain',
      'Linear compositing and keying helpers'],
    ['three-stage', 'scripts/kit/three/ThreeStage.tsx', 'scripts/kit/three/ThreeStage.tsx', 'text/plain',
      'Remotion stage with optional shadows and transparent background'],
    ['three-guide', 'threejs-3d-pipeline.md', 'references/threejs-3d-pipeline.md', 'text/markdown',
      'Three.js model, camera and lighting workflow'],
  ] as const) {
    server.registerResource(name, `open-mograph://skill/${key}`, {description, mimeType}, async (uri) => {
      const data = fs.readFileSync(resourceFile(repoRoot, 'skills/open-mograph/' + file));
      const payload = mimeType === 'image/jpeg' ? {blob: data.toString('base64')} : {text: data.toString('utf8')};
      return {contents: [{uri: uri.href, mimeType, ...payload}]};
    });
  }

  for (const [id, file] of Object.entries(BLUEPRINT_FILES)) {
    server.registerResource(
      `blueprint-${id}`,
      `open-mograph://blueprints/${id}`,
      {
        description: `Style Blueprint ${id}: ${file}`,
        mimeType: 'text/markdown',
      },
      async (uri) => ({
        contents: [
          {
            uri: uri.href,
            text: readRepoText(repoRoot, `skills/open-mograph/references/styles/${file}`),
            mimeType: 'text/markdown',
          },
        ],
      })
    );
  }

  server.registerResource(
    'storyboard-schema',
    'open-mograph://schema/storyboard',
    {
      description: 'JSON Schema for open-mograph Storyboard IR',
      mimeType: 'application/schema+json',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: readRepoText(repoRoot, 'packages/engine/src/storyboard.schema.json'),
          mimeType: 'application/schema+json',
        },
      ],
    })
  );

  server.registerResource('composition-json-schema', 'open-mograph://schema/composition',
    {description: 'JSON Schema for unified composition v1 (data, not renderer support)', mimeType: 'application/schema+json'},
    async uri => ({contents: [{uri: uri.href, mimeType: 'application/schema+json',
      text: readRepoText(repoRoot, 'packages/engine/src/composition.schema.json')}]}));

  server.registerTool('validate_composition', {
    description: 'Validate composition v1 shape, identity and graph relations without rendering or evaluating expressions.',
    inputSchema: {composition: z.unknown()},
  }, async ({composition}) => {
    const res = validateComposition(composition);
    return {content: [{type: 'text', text: JSON.stringify(res, null, 2)}], isError: !res.valid};
  });

  server.registerTool('migrate_composition', {
    description: 'Validate and return canonical composition JSON for an explicit supported target version. No files are written; v1 to v1 only.',
    inputSchema: {composition: z.unknown(), targetVersion: z.number().int().optional()},
  }, async ({composition, targetVersion}) => {
    const res = migrateComposition(composition, targetVersion);
    // The canonical JSON is the authoritative detached copy; avoid returning it twice.
    const report = res.valid ? {valid: res.valid, sourceVersion: res.sourceVersion, targetVersion: res.targetVersion,
      steps: res.steps, canonicalJson: res.canonicalJson, errors: res.errors} : res;
    return {content: [{type: 'text', text: JSON.stringify(report, null, 2)}], isError: !res.valid};
  });

  server.registerTool('plan_qa_frames', {
    description: 'Plan deterministic displayed frame indices for a duration and sample count.',
    inputSchema: {durationInFrames: z.number().int(), sampleCount: z.number().int()},
  }, async ({durationInFrames, sampleCount}) => {
    try {
      return {content: [{type: 'text', text: JSON.stringify(qaFramePlan(durationInFrames,sampleCount))}]};
    } catch (error) {
      return {content: [{type: 'text', text: (error as Error).message}], isError: true};
    }
  });
  server.registerTool('compare_qa_frames', {
    description: 'Compare aligned opaque RGB frame sets and stable numeric sample IDs using explicit tolerances. No files or rendering.',
    inputSchema: {reference: z.unknown(), candidate: z.unknown(), tolerances: z.unknown()},
  }, async ({reference,candidate,tolerances}) => {
    const report = compareQaFrames(reference,candidate,tolerances);
    return {content: [{type: 'text', text: JSON.stringify(report,null,2)}], isError: !report.passed};
  });

  server.registerTool('inspect_renderer', {
    description: 'Read-only numeric renderer mapping and unsupported diagnostics; never renders or edits source.',
    inputSchema: {composition: z.unknown(), renderer: z.enum(RENDERER_IDS), strict: z.boolean().optional()},
  }, async ({composition, renderer, strict}) => {
    const res = inspectRenderer(composition, renderer);
    return {content: [{type: 'text', text: JSON.stringify(res, null, 2)}],
      isError: !res.valid || (strict === true && res.diagnostics.length > 0)};
  });

  // --- Tools ---
  server.registerTool(
    'get_style_blueprint',
    {
      description: 'Fetch one of the 14 studio style blueprints ("01".."14") or the Zero-Install HTML Canvas skill guide ("html-canvas").',
      inputSchema: {
        styleId: z.enum(['html-canvas', ...Object.keys(BLUEPRINT_FILES)]),
      },
    },
    async ({styleId}) => {
      const text =
        styleId === 'html-canvas'
          ? readRepoText(repoRoot, 'skills/open-mograph-web-canvas/SKILL.md')
          : readRepoText(repoRoot, `skills/open-mograph/references/styles/${BLUEPRINT_FILES[styleId]}`);
      return {content: [{type: 'text', text}]};
    }
  );

  server.registerTool(
    'validate_storyboard',
    {
      description: 'Validate storyboard, timing, palette and sound. For new work read open-mograph://skill/creative-direction first and set requireDirection. Supply a prior board via compareWith to review repeated choices.',
      inputSchema: {
        storyboard: z.record(z.string(), z.unknown()),
        requireDirection: z.boolean().optional(),
        compareWith: z.record(z.string(), z.unknown()).optional(),
      },
    },
    async ({storyboard, requireDirection, compareWith}) => {
      const res = validateStoryboard(storyboard as unknown as StoryboardDoc, {
        requireDirection,
        compareWith: compareWith as unknown as StoryboardDoc | undefined,
      });
      return {
        content: [{type: 'text', text: JSON.stringify(res, null, 2)}],
        isError: !res.valid,
      };
    }
  );

  server.registerTool(
    'verify_viewport_bounds',
    {
      description: 'Project focal bounding boxes through CameraRig3D perspective math across multiple frames to catch off-screen or edge-clipped lyrics/headlines before rendering.',
      inputSchema: {
        viewportWidth: z.number().int().positive(),
        viewportHeight: z.number().int().positive(),
        safeMarginPx: z.number().nonnegative().default(32),
        base: z.record(z.string(), z.number()).default({}),
        moves: z.array(
          z.object({
            s: z.number(),
            e: z.number(),
            dx: z.number().optional(),
            dy: z.number().optional(),
            dz: z.number().optional(),
            drx: z.number().optional(),
            dry: z.number().optional(),
            drz: z.number().optional(),
            zoomFactor: z.number().optional(),
            dLogZoom: z.number().optional(),
          })
        ),
        targets: z.array(
          z.object({
            label: z.string(),
            frames: z.array(z.number()),
            rect: z.object({
              x: z.number(),
              y: z.number(),
              z: z.number().optional(),
              width: z.number().positive(),
              height: z.number().positive(),
            }),
          })
        ),
      },
    },
    async ({viewportWidth, viewportHeight, safeMarginPx, base, moves, targets}) => {
      const checks = targets.flatMap((t) =>
        t.frames.map((frame) => {
          const cam = evalCameraRig3D(frame, moves as CamMove3D[], base as CameraBase3D);
          return {
            label: `${t.label}@f${frame}`,
            frame,
            rect: t.rect,
            camera: cam.state,
          };
        })
      );
      const report = verifySceneTimeline(
        checks,
        {width: viewportWidth, height: viewportHeight},
        safeMarginPx
      );
      return {
        content: [{type: 'text', text: JSON.stringify(report, null, 2)}],
        isError: !report.passed,
      };
    }
  );

  server.registerTool(
    'scaffold_project',
    {
      description: 'Scaffold a Remotion project with the kit. Choose blank for original briefs. Omitting template selects the commercial example.',
      inputSchema: {
        targetDir: z.string(),
        template: z.enum(Object.keys(TEMPLATE_STYLE_ID)).default('commercial'),
        style: z.string().trim().min(1).optional().describe('Video starters only. Describe the look or choose studio, editorial, signal or terminal.'),
        styleRef: z.string().trim().min(1).optional().describe('Local tokens.json or PNG/JPEG palette reference for a video starter.'),
      },
    },
    async ({targetDir, template, style, styleRef}) => {
      const res = scaffoldProject(targetDir, template as ScaffoldTemplate, repoRoot, {style, styleRef});
      return {content: [{type: 'text', text: JSON.stringify(res, null, 2)}]};
    }
  );

  server.registerTool(
    'analyze_audio_beats',
    {
      description: 'Extract BPM, 3-band bass/mid/high energy, onsetFrames, and strongBeatFrames from any audio/video file.',
      inputSchema: {
        inputPath: z.string(),
        outAudioPath: z.string(),
        outJsonPath: z.string(),
        fps: z.number().int().positive().default(60),
      },
    },
    async ({inputPath, outAudioPath, outJsonPath, fps}) => {
      const report = analyzeAudioBeats(inputPath, outAudioPath, outJsonPath, fps);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                bpm: report.bpm,
                durationSec: report.durationSec,
                totalFrames: report.totalFrames,
                onsetCount: report.onsetFrames.length,
                strongBeatCount: report.strongBeatFrames.length,
                outJsonPath,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerTool(
    'design_sfx',
    {
      description: 'Compile frame-anchored accents from a premium morph storyboard.',
      inputSchema: {storyboardPath: z.string(), outPath: z.string()},
    },
    async ({storyboardPath, outPath}) => ({
      content: [{type: 'text', text: JSON.stringify(designSfx(storyboardPath, outPath))}],
    }),
  );

  server.registerTool(
    'generate_sfx_track',
    {
      description:
        'Synthesize deterministic 48kHz stereo effects including paper, water, wood, chime and ui_tap from a cue sheet. Optionally duck effects under the supplied lead.',
      inputSchema: {
        cuesJsonPath: z.string(),
        fps: z.number().positive().optional(),
        outWavPath: z.string(),
        durationSec: z.number().positive().optional(),
        mixMusicPath: z.string().optional(),
        outMixedPath: z.string().optional(),
      },
    },
    async ({cuesJsonPath, outWavPath, fps, durationSec, mixMusicPath, outMixedPath}) => {
      const res = generateSfxFile(cuesJsonPath, outWavPath, {
        fps,
        durationSec,
        mixMusicPath,
        outMixedPath,
      });
      return {content: [{type: 'text', text: JSON.stringify(res, null, 2)}]};
    },
  );

  server.registerTool(
    'render_preflight_stills',
    {
      description: 'Render dual-timestamp (early + late frame) pre-flight stills for every storyboard scene and assemble preflight-grid.png.',
      inputSchema: {
        entry: z.string(),
        compId: z.string(),
        storyboardPath: z.string(),
        outDir: z.string().default('out/preflight'),
        cwd: z.string().optional(),
      },
    },
    async ({entry, compId, storyboardPath, outDir, cwd}) => {
      const res = renderPreflightStills(entry, compId, storyboardPath, outDir, cwd);
      return {content: [{type: 'text', text: JSON.stringify(res, null, 2)}]};
    }
  );

  server.registerTool(
    'render_video',
    {
      description: 'Render a Remotion composition using auto-chunked H.264 rendering, --gl=auto detection, optional draft mode, and automatic music+SFX muxing.',
      inputSchema: {
        entry: z.string(),
        compId: z.string(),
        outMp4: z.string(),
        cwd: z.string().optional(),
        gl: z.enum(['auto', 'vulkan', 'angle', 'swangle']).default('auto'),
        draft: z.boolean().default(false),
        resume: z.boolean().default(true),
        audioPath: z.string().optional(),
        sfxCuesPath: z.string().optional(),
        masterSfx:z.boolean().optional(),
      },
    },
    async ({entry, compId, outMp4, cwd, gl, draft, resume, audioPath, sfxCuesPath, masterSfx}) => {
      const res = renderVideoSmart(entry, compId, outMp4, {
        cwd,
        gl,
        chunks: 'auto',
        draft,
        resume,
        audioPath,
        sfxCuesPath, masterSfx,
      });
      return {content: [{type: 'text', text: JSON.stringify(res, null, 2)}]};
    }
  );

  server.registerTool(
    'run_qa_benchmark',
    {
      description: 'Audit a rendered MP4 for full-frame motion, declared holds, dead-stop runs, black flashes, edge bleeds, beat-sync correlation, and 0-100 Open-Mograph Score.',
      inputSchema: {
        videoPath: z.string(),
        sampleFps: z.number().positive().default(15),
        storyboardPath: z.string().optional(),
        beatSyncPath: z.string().optional(),
        minScore: z.number().min(0).max(100).default(80),
      },
    },
    async ({videoPath, sampleFps, storyboardPath, beatSyncPath, minScore}) => {
      const report = runQaAudit(videoPath, {sampleFps, storyboardPath, beatSyncPath, minScore});
      return {
        content: [
          {
            type: 'text',
            text: `${formatQaReport(report)}\n\n${JSON.stringify(report, null, 2)}`,
          },
        ],
        isError: report.status !== 'PASS',
      };
    }
  );

  server.registerTool(
    'export_preview_gif',
    {
      description: 'Convert an MP4 into an infinite-loop 2-pass palette-dithered GIF (< 8 MB) suitable for GitHub READMEs.',
      inputSchema: {
        videoIn: z.string(),
        outGif: z.string(),
        width: z.number().int().positive().default(800),
        fps: z.number().int().positive().default(24),
        maxMb: z.number().positive().default(8),
      },
    },
    async ({videoIn, outGif, width, fps, maxMb}) => {
      const res = exportGif(videoIn, outGif, {width, fps, maxMb});
      return {content: [{type: 'text', text: JSON.stringify(res, null, 2)}]};
    }
  );

  return server;
};
