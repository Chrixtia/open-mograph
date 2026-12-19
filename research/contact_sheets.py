"""Measure the reference ZIP offline. Requires NumPy and Pillow."""
import csv
import io
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image


def measure(image):
    w, h = image.size
    cols, rows = {736: (3, 3), 976: (3, 4), 1300: (4, 3), 1460: (4, 3),
                  1557: (6, 4), 1947: (8, 6), 1948: (6, 5 if h in (854, 924) else 4)}[w]
    gap = 3 if w in (1557, 1947) else 4
    dx, dy = (w-gap)//cols, (h-gap)//rows
    assert dx*cols+gap == w and dy*rows+gap == h, (w,h)
    scale = 160 / max(dx-gap, dy-gap)
    size = (round((dx-gap)*scale), round((dy-gap)*scale))
    tiles = []
    for y in range(0, h-gap, dy):
        for x in range(0, w-gap, dx):
            # Inset two pixels to suppress JPEG ringing at the gutter.
            tile = image.crop((x+gap+2, y+gap+2, x+dx-2, y+dy-2))
            tiles.append(np.asarray(tile.resize(size), dtype=float))
    rgb = np.stack(tiles)
    a = rgb @ [0.299, 0.587, 0.114]
    std = a.std((1, 2))
    def quarters(data, axis):
        return np.split(data, [(data.shape[axis]*i+3)//4 for i in (1, 2, 3)], axis=axis)

    local = np.stack([block.std((1, 2)) for strip in quarters(a, 1)
                      for block in quarters(strip, 2)], axis=1)
    peak = local.max(axis=1)
    edges = np.hypot(np.diff(a, axis=1)[:, :, :-1], np.diff(a, axis=2)[:, :-1, :])
    mass = edges.sum((1, 2))
    cx, cy = [weights @ ((np.arange(weights.shape[1])+.5)/weights.shape[1]) /
              np.maximum(mass, 1e-6) for weights in (edges.sum(1), edges.sum(2))]
    valid = (mass > 0) & (peak >= 12)
    pairs = valid[1:] & valid[:-1]
    drift = np.hypot(np.diff(cx), np.diff(cy))
    delta = np.abs(np.diff(rgb, axis=0)).mean((1, 2, 3))
    per_cell = []
    for i in range(len(a)):
        per_cell.append(dict(cell=i+1, row=i//cols+1, column=i%cols+1,
                             luma=a[i].mean(), global_sd=std[i], peak_sd=peak[i],
                             peak_row=local[i].argmax()//4+1, peak_col=local[i].argmax()%4+1,
                             chroma=np.ptp(rgb[i], axis=2).mean(),
                             edge_percent=100*(edges[i] >= 20).mean(),
                             edge_x=cx[i] if valid[i] else None, edge_y=cy[i] if valid[i] else None,
                             rgb_change=delta[i-1] if i else None,
                             drift=drift[i-1] if i and pairs[i-1] else None))
    return per_cell, dict(columns=cols, rows=rows, cells=len(a), dark_cells=int((a.mean((1, 2)) < 5).sum()),
                median_luma=np.median(a.mean((1, 2))), median_std=np.median(std),
                median_peak=np.median(peak), low_global=int((std < 28).sum()),
                local_detail=int(((std < 28) & (peak >= 28)).sum()),
                weak=int((np.maximum(peak, std) < 12).sum()),
                edge_percent=100*(edges >= 20).mean(),
                chroma=np.ptp(rgb, axis=3).mean(),
                median_rgb_change=np.median(delta), largest_change_after_cell=delta.argmax()+1,
                max_change=delta.max(), tracked_pairs=pairs.sum(),
                stable_pairs=((drift <= .1) & pairs).sum(),
                stable_with_change=((drift <= .1) & pairs & (delta >= 30)).sum(),
                large_change_pairs=((delta >= 30) & pairs).sum(),
                median_drift=np.median(drift[pairs]) if pairs.any() else None,
                old_contrast=min(10, std.mean()/2.8),
                new_contrast=np.minimum(10, np.maximum(std, peak)/2.8).mean())


def main(archive, output):
    records, cells = [], []
    with zipfile.ZipFile(archive) as z:
        for name in sorted(z.namelist()):
            if name.lower().endswith('.jpg'):
                image = Image.open(io.BytesIO(z.read(name))).convert('RGB')
                samples, summary = measure(image)
                records.append(dict(sheet=name, **summary))
                cells.extend(dict(sheet=name, **cell) for cell in samples)
    write_csv(output, records)
    write_csv(Path(output).with_suffix('.cells.csv'), cells)
    summarize(records)


def write_csv(output, records):
    with Path(output).open('w', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=records[0])
        writer.writeheader()
        for row in records:
            writer.writerow({k: round(v, 4) if isinstance(v, float) else v for k, v in row.items()})


def summarize(records):
    print("style sheets cells low_global local_detail weak tracked stable large_change stable_large",
          "edges_pct rgb_change old_contrast new_contrast")
    for group in sorted({r['sheet'][:2] for r in records}) + ['']:
        batch = [r for r in records if r['sheet'].startswith(group)]
        print(group or 'All', len(batch), *(sum(r[k] for r in batch) for k in
              ('cells', 'low_global', 'local_detail', 'weak', 'tracked_pairs', 'stable_pairs',
               'large_change_pairs', 'stable_with_change')), *(round(np.median([r[k] for r in batch]), 2)
              for k in ('edge_percent', 'median_rgb_change', 'old_contrast', 'new_contrast')))


if __name__ == '__main__':
    main(*sys.argv[1:])
