# Deny Everything: The Golden Retriever Sofa Cushion Contest

[![Make.fun](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)
[![Rank](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/Jhoni1098/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/rank.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)
[![Reward](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/Jhoni1098/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/reward.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)

One editorial cartoon, drawn entirely by code (Node.js standard library
only, no downloads, no image assets): a golden retriever sits proudly in
the exploded remains of a sofa cushion — stuffing everywhere, a popped
spring, torn fabric flaps, a fluff wig he cannot explain — one paw raised
in solemn oath, insisting: "I HAVE NEVER SEEN THIS SOFA BEFORE."

## How it works

`main.ts` contains a small supersampled rasterizer (filled polygons,
ellipses, capsule strokes, scalloped stuffing clouds, a hand-drawn stroke
font for the speech bubble) that renders the scene at 2048x2048, box
downsamples to 1024x1024 for clean edges, and encodes the PNG by hand
(zlib deflate + CRC32 chunks). It validates the output is exactly
1024x1024 and under 1 MiB, then writes `/output/entry.png`.

## Run

```sh
node main.ts
```
