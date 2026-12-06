import { PrismaClient } from "@prisma/client";
import { masterTestCopy, masterTestLabel } from "../lib/master-test-presentation";
import { PROPOSAL_FIELD, readNativeProposal } from "../lib/proposal";

const clientId = "align-iq-master-test", db = new PrismaClient();
const label = (value: string) => masterTestLabel(clientId, value);
const optional = (value: string | null) => value === null ? null : masterTestCopy(value);
const ticketTitles: Record<string,[string,string]> = {
 "new":["New ticket - not triaged","Unable to access shared folders"],
 "p1":["P1 overdue email issue","Email delivery failure"],
 "p2":["P2 paused countdown - resumes Monday","Network connectivity interruption"],
 "p3":["P3 on-time human response","Device encryption policy assistance"],
 "p4":["P4 waiting for response","Software access request"],
 "late":["closed ticket with retained late response","Mailbox sign-in issue"],
 "change":["Change - not a support line","Endpoint policy change request"],
 "resolution-closed":["internal resolution missed / closed","Application availability restored"],
 "resolution-reopened":["internal resolution missed / reopened","Recurring application availability issue"],
};
const projectTitles: Record<string,string>={"FLAGGED":"Endpoint resilience review","LIVE_PROJECT":"Network modernisation","QUOTING":"Managed support uplift","FORECAST":"Identity hardening","WON":"Recovery readiness delivery","CLOSED_LOST":"Collaboration platform review"};
function editableCopy(value: unknown): unknown {
  if (typeof value === "string") return masterTestCopy(value);
  if (Array.isArray(value)) return value.map(editableCopy);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) =>
    [key, ["quote", "id", "quoteIndex", "version", "masterHash", "source", "actor", "ownerLabel"].includes(key) || key.endsWith("Id") || key.endsWith("Key") ? entry : editableCopy(entry)]));
}
function content(value: string) {
  const parsed: unknown = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid editable fixture content; nothing was changed.");
  const result = Object.fromEntries(Object.entries(parsed).map(([key, entry]) => {
    if (key !== PROPOSAL_FIELD) return [key, editableCopy(entry)];
    if (typeof entry !== "string") throw new Error("Invalid native proposal fixture.");
    const proposal = JSON.stringify(editableCopy(JSON.parse(entry)));
    readNativeProposal(proposal);
    return [key, proposal];
  }));
  return JSON.stringify(result);
}
async function main() {
  if (!process.argv.includes("--clean-master-test-presentation") || !process.env.DATABASE_URL?.startsWith("file:"))
    throw new Error("Explicit --clean-master-test-presentation and local DATABASE_URL are required.");
  let changed = 0;
  await db.$transaction(async tx => {
    const matches = await tx.client.findMany({where:{OR:[{id:clientId},{name:"MASTER TEST"}]}});
    const parent = await tx.parentAccount.findUnique({where:{name:"Test Parent"}});
    const account = matches[0];
    if (matches.length!==1 || account?.id!==clientId || account.name!=="MASTER TEST" ||
      !account.notes?.includes("ALIGN_IQ_MASTER_TEST_V1") || !parent?.isMultiSite || account.parentAccountId!==parent.id)
      throw new Error("Guarded MASTER TEST / Test Parent required; no other records may be changed.");
    const owned = {clientId, id:{startsWith:clientId+"-"}};
    const changedFields = (row: object, data: object) => Object.entries(data).some(([key,value])=>Reflect.get(row,key)!==value);
    const accountData = {contact: optional(account.contact), address:optional(account.address)};
    if(changedFields(account,accountData)){await tx.client.update({where:{id:clientId},data:accountData});changed++;}
    for(const row of await tx.site.findMany({where:owned})){
      const data={name:label(row.name),address:optional(row.address)};
      if(changedFields(row,data)){await tx.site.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.contact.findMany({where:owned})){
      const parts=row.lastName.split(" ");
      const data={firstName:row.firstName==="DEMO" ? parts[0] : label(row.firstName),lastName:row.firstName==="DEMO" ? parts.slice(1).join(" ")||"Contact" : label(row.lastName),jobTitle:optional(row.jobTitle)};
      if(changedFields(row,data)){await tx.contact.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.dataInfraAsset.findMany({where:owned})){
      const data={serverName:label(row.serverName),manufacturer:optional(row.manufacturer),model:optional(row.model),roleWorkload:optional(row.roleWorkload)};
      if(changedFields(row,data)){await tx.dataInfraAsset.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.networkAsset.findMany({where:owned})){
      const data={name:label(row.name),manufacturer:optional(row.manufacturer)};
      if(changedFields(row,data)){await tx.networkAsset.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.clientComputeAsset.findMany({where:owned})){
      const data={manufacturer:optional(row.manufacturer),model:optional(row.model),ownerDepartment:optional(row.ownerDepartment)};
      if(changedFields(row,data)){await tx.clientComputeAsset.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.softwareAsset.findMany({where:owned})){
      const data={softwareSystem:label(row.softwareSystem),supplier:optional(row.supplier)};
      if(changedFields(row,data)){await tx.softwareAsset.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.clientService.findMany({where:owned})){
      const data={vendor:optional(row.vendor),product:optional(row.product)};
      if(changedFields(row,data)){await tx.clientService.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.cyberControl.findMany({where:owned})){
      const data={solutionSupplier:optional(row.solutionSupplier),coverage:optional(row.coverage),actionsRequired:optional(row.actionsRequired)};
      if(changedFields(row,data)){await tx.cyberControl.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.runbook.findMany({where:owned})){
      const data={title:label(row.title)};
      if(changedFields(row,data)){await tx.runbook.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.migrationReadinessItem.findMany({where:owned})){
      const data={area:label(row.area),checkName:optional(row.checkName)};
      if(changedFields(row,data)){await tx.migrationReadinessItem.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.clientLicence.findMany({where:owned})){
      const data={licenceType:label(row.licenceType)};
      if(changedFields(row,data)){await tx.clientLicence.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.project.findMany({where:owned})){
      const current=label(row.name), name=current===`${row.pipelineStage} project` ? projectTitles[row.pipelineStage]??current : current==="native proposal / seven standard quote items" ? "Technology and security improvement proposal" : current;
      const data={name,owner:optional(row.owner)};
      if(changedFields(row,data)){await tx.project.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.projectTask.findMany({where:{id:{startsWith:clientId+"-"},project:{clientId}}})){
      const data={title:label(row.title),groupName:optional(row.groupName)};
      if(changedFields(row,data)){await tx.projectTask.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.serviceTicket.findMany({where:owned})){
      const known=ticketTitles[row.id.replace(`${clientId}-ticket-`,"")],current=label(row.subject);
      const data={subject:known&&current===known[0] ? known[1] : current,contactName:optional(row.contactName)};
      if(changedFields(row,data)){await tx.serviceTicket.update({where:{id:row.id},data:{...data,revision:{increment:1}}});changed++;}
    }
    for(const row of await tx.serviceProblem.findMany({where:owned})){
      const data={title:label(row.title)};
      if(changedFields(row,data)){await tx.serviceProblem.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.activity.findMany({where:owned})){
      const data={subject:label(row.subject),owner:optional(row.owner)};
      if(changedFields(row,data)){await tx.activity.update({where:{id:row.id},data});changed++;}
    }
    for(const row of await tx.marketingDraft.findMany({where:{...owned,status:"DRAFT"}})){
      const data={title:label(row.title),projectLabel:optional(row.projectLabel),content:content(row.content)};
      if(changedFields(row,data)){await tx.marketingDraft.update({where:{id:row.id},data:{...data,revision:{increment:1}}});changed++;}
    }
    for(const row of await tx.scopeOfWork.findMany({where:{...owned,status:"DRAFT",handedOverAt:null}})){
      const data={title:label(row.title),content:content(row.content)};
      if(changedFields(row,data)){await tx.scopeOfWork.update({where:{id:row.id},data:{...data,revision:{increment:1}}});changed++;}
    }
  },{timeout:60000});
  console.log(JSON.stringify({clientId,changed,immutableSnapshotsUntouched:true,otherClientsUntouched:true}));
}
main().catch(error=>{console.error(error instanceof Error ? error.message : "MASTER TEST presentation update failed.");process.exitCode=1;}).finally(()=>db.$disconnect());
