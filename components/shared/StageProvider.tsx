'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Stage } from '@/lib/stage';

const StageContext = createContext<Stage | null>(null);

/** Shares one scroll reading with every component that moves. */
export function StageProvider({ children }: { children: ReactNode }) {
  const [stage] = useState(() => new Stage());
  useEffect(() => stage.connect(), [stage]);
  return <StageContext value={stage}>{children}</StageContext>;
}

export function useStage() {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('useStage needs a StageProvider above it.');
  return stage;
}
