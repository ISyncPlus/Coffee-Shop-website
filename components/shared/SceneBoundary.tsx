'use client';
import { Component, type ReactNode } from 'react';

/** If a 3D scene fails on some device, only that scene goes. The page carries on. */
export class SceneBoundary extends Component<{ children: ReactNode; onFail?: () => void; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail?.(); }
  render() { return this.state.failed ? this.props.fallback ?? null : this.props.children; }
}
