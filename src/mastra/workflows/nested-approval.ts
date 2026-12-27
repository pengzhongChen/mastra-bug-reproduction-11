import { createWorkflow, createStep } from '@mastra/core/workflows';
import { z } from 'zod';

/** Every step invocation, in call order. */
export const calls: string[] = [];

/** The step that suspends. Its `resumeSchema` requires `who` to be a string. */
const ask = createStep({
  id: 'ask',
  inputSchema: z.any(),
  outputSchema: z.any(),
  suspendSchema: z.object({ q: z.string() }),
  resumeSchema: z.object({ who: z.string() }),
  execute: async ({ resumeData, suspend }) => {
    if (!resumeData) {
      calls.push('ask:suspend');
      await suspend({ q: 'x' }, { resumeLabel: 'approve' });
      return { who: 'none' };
    }
    calls.push(`ask<-${resumeData.who}`);
    return { who: resumeData.who };
  },
});

/** `ask` as a top-level step, for the control. */
export const flatWorkflow = createWorkflow({
  id: 'flat',
  inputSchema: z.any(),
  outputSchema: z.any(),
})
  .then(ask)
  .commit();

/** The same step inside a nested workflow. */
export const childWorkflow = createWorkflow({
  id: 'child',
  inputSchema: z.any(),
  outputSchema: z.any(),
})
  .then(ask)
  .commit();

export const parentWorkflow = createWorkflow({
  id: 'parent',
  inputSchema: z.object({ n: z.number() }),
  outputSchema: z.any(),
})
  .then(childWorkflow)
  .commit();
