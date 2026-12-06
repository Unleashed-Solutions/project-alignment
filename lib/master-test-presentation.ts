const clientId = "align-iq-master-test";
export function masterTestLabel(id: string | null, value: string) {
  return id === clientId ? value.replace(/^DEMO(?: ONLY)?[:\s-]+/i, "") : value;
}
export function masterTestCopy(value: string) {
  const cleaned = value.replace(/^DEMO: fictional test data only\. No real contact, contract, certification, communication or financial posting\.\s*/i, "")
    .replace(/^DEMO(?: ONLY)?[:\s-]+/gim, "");
  return cleaned === value ? value : cleaned.trim() || "Evidence / review notes not yet attached.";
}
