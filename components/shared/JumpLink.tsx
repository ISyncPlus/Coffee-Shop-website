'use client';
import type { ComponentProps } from 'react';
import type { Section } from '@/lib/stage';
import { useStage } from './StageProvider';

/** A link to a section of the page. It is a normal anchor, so it still works before JavaScript loads. */
export function JumpLink({ to, onClick, ...props }: Omit<ComponentProps<'a'>, 'href'> & { to: Section }) {
  const stage = useStage();
  return <a {...props} href={`#${to}`} onClick={event => {
    onClick?.(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault(); stage.jump(to);
  }}/>;
}
