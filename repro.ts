import { mastra } from './src/mastra';
import { parentWorkflow, flatWorkflow, calls } from './src/mastra/workflows/nested-approval';

const RUN_ID = process.env.RUN_ID ?? 'schema-1';

const store = (await mastra.getStorage()!.getStore('workflows')) as any;
const parent = () => store.loadWorkflowSnapshot({ workflowName: 'parent', runId: RUN_ID });

await (await parentWorkflow.createRun({ runId: RUN_ID })).start({ inputData: { n: 1 } });

const before = await parent();
const nestedRunId = before?.context?.child?.suspendPayload?.__workflow_meta?.runId;
console.log('parent before  =', before?.status, JSON.stringify(before?.suspendedPaths));

// `who` must be a string. The suspended step lives in the nested workflow, so the parent
// validates `resumeData` against `child`'s own resumeSchema — which it does not have.
const result = await (await parentWorkflow.createRun({ runId: RUN_ID })).resume({
  step: ['child', 'ask'],
  resumeData: { who: 12345 },
});

console.log('core version   =', (await import('@mastra/core/package.json', { with: { type: 'json' } })).default.version);
console.log('resume status  =', result.status, '(no error thrown to the caller)');
console.log('calls          =', JSON.stringify(calls), '<- no step ran');

const after = await parent();
console.log('parent after   =', after?.status, JSON.stringify(after?.suspendedPaths));
console.log('child after    =', (await store.loadWorkflowSnapshot({ workflowName: 'child', runId: nestedRunId }))?.status);

console.log('--- recovery: the same call with valid resumeData ---');
try {
  const r = await (await parentWorkflow.createRun({ runId: RUN_ID })).resume({
    step: ['child', 'ask'],
    resumeData: { who: 'BOB' },
  });
  console.log('  status      =', r.status);
} catch (e: any) {
  console.log('  THREW       =', (e?.message ?? String(e)).split('\n')[0]);
}

console.log('--- control: the same bad resumeData on a top-level step ---');
const FLAT = `${RUN_ID}-flat`;
await (await flatWorkflow.createRun({ runId: FLAT })).start({ inputData: { n: 1 } });
console.log('  flat before =', (await store.loadWorkflowSnapshot({ workflowName: 'flat', runId: FLAT }))?.status);
try {
  const r = await (await flatWorkflow.createRun({ runId: FLAT })).resume({ resumeData: { who: 12345 } });
  console.log('  flat status =', r.status);
} catch (e: any) {
  console.log('  flat THREW  =', (e?.message ?? String(e)).split('\n')[0]);
}
const flatAfter = await store.loadWorkflowSnapshot({ workflowName: 'flat', runId: FLAT });
console.log('  flat after  =', flatAfter?.status, JSON.stringify(flatAfter?.suspendedPaths));
try {
  const r = await (await flatWorkflow.createRun({ runId: FLAT })).resume({ resumeData: { who: 'BOB' } });
  console.log('  flat retry  =', r.status, '<- still resumable');
} catch (e: any) {
  console.log('  flat retry THREW =', (e?.message ?? String(e)).split('\n')[0]);
}

process.exit(0);
