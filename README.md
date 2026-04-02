# AI Estimator WebGL App

React + TypeScript + Three.js application for electrical drawing estimating workflows.

## Features

- Upload PDF drawing sets
- Run AI Quantify for fixture/device counts and cost summaries
- Run AI Generate for branch routing and wire sizing
- Download mock export deliverables
- Track async job progress, timeline events, cancel/retry, and failure simulation

## Tech Stack

- React
- TypeScript
- Vite
- Three.js

## Getting Started

### Prerequisites

- Node.js 20+
- npm

### Install

```bash
npm install
```

### Run Development Server

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## Mock API Notes

The mock backend runs inside the Vite dev server (`vite.config.ts`) and provides:

- Job lifecycle endpoints
- Cancel/retry endpoints
- Persisted jobs in `.mock-jobs.json`
- Failure simulation controls (fail-next by job type)

