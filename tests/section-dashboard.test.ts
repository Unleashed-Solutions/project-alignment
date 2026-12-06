import assert from "node:assert/strict";
import test from "node:test";
import { deskDashboardMetrics, deskResponseWork, projectDashboardMetrics } from "../lib/section-dashboard-metrics";
import { dashboardPreview } from "../lib/dashboard-preview";
import { masterTestCopy, masterTestLabel } from "../lib/master-test-presentation";
import { serviceTicketPage } from "../lib/service-desk";
test("ticket paging sorts the complete filtered set before applying the 25-row boundary, with stable ties and no lost rows",()=>{
  const rows=Array.from({length:72},(_,n)=>({id:String(n).padStart(3,"0"),createdAt:new Date(Date.UTC(2026,11,1,0,n)).toISOString()})).reverse();
  const newest=serviceTicketPage(rows),oldest=serviceTicketPage(rows,"oldest"),second=serviceTicketPage(rows,"newest",2),last=serviceTicketPage(rows,"newest",3);
  assert.equal(newest.items.length,25);assert.equal(newest.items[0].id,"071");assert.equal(oldest.items[0].id,"000");
  assert.equal(second.items[0].id,"046");assert.equal(last.items.length,22);
  assert.equal(new Set([...newest.items,...second.items,...last.items].map(r=>r.id)).size,72);
  assert.equal(serviceTicketPage(rows,"newest",999).page,3);
  assert.equal(serviceTicketPage([]).items.length,0);
  assert.deepEqual(serviceTicketPage([{id:"b",createdAt:rows[0].createdAt},{id:"a",createdAt:rows[0].createdAt}]).items.map(r=>r.id),["a","b"]);
});
test("dashboard previews cap visible rows, never mutate full totals and explicitly retain full-register access",()=>{
  const rows=Array.from({length:17},(_,id)=>({id}));
  assert.equal(dashboardPreview(rows).length,5);
  assert.equal(rows.length,17);
  assert.deepEqual(dashboardPreview(rows,true),rows);
  assert.deepEqual(dashboardPreview(rows.slice(0,2)),rows.slice(0,2));
});
test("MASTER TEST display labels do not alter another Client or strip internal prose / identifiers",()=>{
  assert.equal(masterTestLabel("align-iq-master-test","DEMO Technical Contact"),"Technical Contact");
  assert.equal(masterTestLabel("other-client","DEMO Technical Contact"),"DEMO Technical Contact");
  assert.equal(masterTestLabel("align-iq-master-test","Keep DEMO in quoted text"),"Keep DEMO in quoted text");
  assert.equal(masterTestCopy("DEMO: fictional test data only. No real contact, contract, certification, communication or financial posting.\nDEMO review coverage."),"review coverage.");
});
test("assigned response work includes paused / untriaged tickets, excludes closed and never confuses assignment with response",()=>{
  const base={engineerKey:"engineer",firstResponseAt:null,status:"TRIAGED",sla:{state:"PAUSED",dueAt:"2026-12-07T10:00:00Z"}};
  const rows=[{...base,id:"paused"},{...base,id:"overdue",sla:{state:"BREACHED",dueAt:"2026-12-04T10:00:00Z"}},{...base,id:"not-started",sla:{state:"UNTRIAGED",dueAt:null}},{...base,id:"responded",firstResponseAt:"2026-12-04T09:01:00Z"},{...base,id:"unassigned",engineerKey:null},{...base,id:"closed",status:"CLOSED"}];
  const work=deskResponseWork(rows);
  assert.deepEqual(work.assigned.map(t=>t.id),["overdue","paused","not-started"]);
  assert.deepEqual(work.responded.map(t=>t.id),["responded"]);
  assert.deepEqual(work.unassigned.map(t=>t.id),["unassigned"]);
  assert.equal(new Set([...work.assigned,...work.responded,...work.unassigned].map(t=>t.id)).size,5);
});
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
