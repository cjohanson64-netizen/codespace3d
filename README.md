# CodeSpace 3D

## Project Overview

CodeSpace 3D is a static analysis and visualization tool that parses JavaScript source code into a semantic graph and renders it as an interactive dependency model.

The project explores how program structure can be visualized spatially for instructional and analytical purposes.

---

## Problem Statement

Most code editors:

- Display source linearly
- Hide structural relationships
- Obscure dependency impact

This project investigates:

- Visual graph-based code comprehension
- Safe simulated pruning
- Impact analysis of structural mutations
- Educational visualization of program architecture

---

## Architecture Summary

### Analysis Pipeline

Source Code  
↓  
Acorn AST Parsing  
↓  
Semantic Graph Construction  
↓  
Impact Classification  
↓  
Graph Rendering (React Flow + Dagre)

Core architectural modules:

- `analyze.js` — AST → semantic graph
- `prune.js` — dependency impact analysis
- `layout.js` — deterministic layout engine
- `history.js` — undo/redo state management

Single authoritative model state drives all lenses.

---

## Key Features

### Static Code Analysis

- Function binding resolution
- Call-site linking
- Expression tracking

### Graph Visualization

- Node-based semantic graph
- Relationship edges (`calls`, `declares`, `assigns`)
- Deterministic layout with drag preservation

### Pruning System

- Reversible simulated deletion
- Severity classification:
  - Broken
  - Warning
  - Unreachable
- Undo/Redo support

### Multi-Lens System

- Graph View
- Code Preview
- Comments Lens
- Semantic Outline
- DOM Snapshot Simulation

---

## Tech Stack

- React
- React Flow
- Dagre (layout)
- Acorn (AST parsing)
- Zustand (state management)
- Monaco Editor
- Vite

---

## Running Locally

```bash
npm install
npm run dev
```

---

## Future Roadmap

- Multi-file analysis
- TypeScript parsing support
- Import graph resolution
- Performance optimization for large codebases
- Exportable graph snapshots

---

## Status

Beta Freeze v0.1.0  
Portfolio demo stable.  
No behavioral refactors planned.
