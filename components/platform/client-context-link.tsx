"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ReactNode } from "react";
export function ClientContextLink({href,clientId,currentClientId,children,className}:{href:string;clientId:string;currentClientId:string|null;children:ReactNode;className?:string}) {
  const router=useRouter();
  return <Link href={href} className={className} onClick={async event=>{
    if(clientId===currentClientId||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    try { const response=await fetch("/api/current-client",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({clientId})});if(!response.ok)throw new Error("Client context could not be selected; navigation was not changed.");router.push(href);router.refresh(); }
    catch(error){toast.error(error instanceof Error?error.message:"Client selection failed.");}
  }}>{children}</Link>;
}
