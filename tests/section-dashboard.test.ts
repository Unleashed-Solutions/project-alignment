import assert from "node:assert/strict";
import test from "node:test";
import { deskDashboardMetrics, projectDashboardMetrics } from "../lib/section-dashboard-metrics";
test("desk hub keeps Change exclusive, counts current versus historical misses and workload on open tickets only",()=>{
  const base={kind:"INCIDENT",supportLine:"FIRST",engineerKey:"demo-engineer",engineerLabel:"Demo engineer"};
  const m=deskDashboardMetrics([
    {...base,status:"IN_PROGRESS",sla:{state:"BREACHED",breachedAt:"2026-12-04T10:00:00Z"}},
    {...base,status:"CLOSED",sla:{state:"RESPONDED",breachedAt:"2026-12-04T10:00:00Z"}},
    {...base,kind:"CHANGE",supportLine:null,status:"TRIAGED",engineerKey:null,engineerLabel:null,sla:{state:"RUNNING",breachedAt:null}},
    {...base,status:"CUSTOMER_CONTACTED",sla:{state:"RESPONDED",breachedAt:null}},
  ]);
  assert.equal(m.open.length,3);
  assert.equal(m.routes.FIRST,2);
  assert.equal(m.routes.CHANGE,1);
  assert.equal(m.currentOverdue,1);
  assert.equal(m.missed,2);
  assert.equal(m.unassigned,1);
  assert.equal(m.workload.find(w=>w.key==="demo-engineer")!.open,2);
});
test("project hub distinguishes planned allocation from unknown estimates and real delivery status",()=>{
  const m=projectDashboardMetrics([
    {status:"ACTIVE",startDate:new Date("2026-12-01"),endDate:null,tasks:[{status:"DONE",assignee:"Demo engineer",plannedHours:4},{status:"IN_PROGRESS",assignee:null,plannedHours:null}]},
    {status:"PLANNED",startDate:null,endDate:null,tasks:[{status:"TODO",assignee:null,plannedHours:0}]},
  ]);
  assert.equal(m.active,1);assert.equal(m.planned,1);assert.equal(m.tasks,3);assert.equal(m.done,1);
  assert.equal(m.inProgress,1);assert.equal(m.unassigned,2);assert.equal(m.knownHours,4);assert.equal(m.unknownHours,1);assert.equal(m.dated,1);
});
