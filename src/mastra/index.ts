import { Mastra } from '@mastra/core';
import { InMemoryStore } from '@mastra/core/storage';
import { parentWorkflow, childWorkflow, flatWorkflow } from './workflows/nested-approval';

export const mastra = new Mastra({
  workflows: { parent: parentWorkflow, child: childWorkflow, flat: flatWorkflow },
  storage: new InMemoryStore(),
});
