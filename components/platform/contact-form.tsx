"use client";

import * as React from "react";
import { saveContact } from "@/app/actions/platform";
import { Checkbox, Field, FormDialog, NativeSelect, TextArea, TextInput } from "@/components/platform/form-controls";

export type ContactRow = {
  id: string;
  clientId: string;
  clientName: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string | null;
  isPrimary: boolean;
  marketingOptIn: boolean;
  notes: string | null;
};

export function ContactFormDialog({
  trigger,
  clients,
  contact,
  fixedClientId,
}: {
  trigger: React.ReactElement;
  clients: { id: string; name: string }[];
  contact?: ContactRow;
  fixedClientId?: string;
}) {
  return (
    <FormDialog trigger={trigger} title={contact ? "Edit contact" : "Add contact"} action={saveContact} success={contact ? "Contact updated" : "Contact added"}>
      {contact ? <input type="hidden" name="id" value={contact.id} /> : null}
      {fixedClientId ? (
        <input type="hidden" name="clientId" value={fixedClientId} />
      ) : (
        <Field label="Client">
          <NativeSelect name="clientId" required defaultValue={contact?.clientId ?? ""} placeholder="Choose a client" options={clients.map((c) => ({ value: c.id, label: c.name }))} />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="First name">
          <TextInput name="firstName" required defaultValue={contact?.firstName} />
        </Field>
        <Field label="Last name">
          <TextInput name="lastName" required defaultValue={contact?.lastName} />
        </Field>
      </div>
      <Field label="Job title">
        <TextInput name="jobTitle" defaultValue={contact?.jobTitle ?? ""} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Email">
          <TextInput name="email" type="email" defaultValue={contact?.email ?? ""} />
        </Field>
        <Field label="Phone">
          <TextInput name="phone" defaultValue={contact?.phone ?? ""} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-5">
        <Checkbox name="isPrimary" label="Primary contact" defaultChecked={contact?.isPrimary} />
        <Checkbox name="marketingOptIn" label="Opted in to marketing" defaultChecked={contact?.marketingOptIn} />
      </div>
      <Field label="Notes">
        <TextArea name="notes" defaultValue={contact?.notes ?? ""} />
      </Field>
    </FormDialog>
  );
}
