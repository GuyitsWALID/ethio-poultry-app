import "server-only";
import { accessJson,getAccessContext,isAccessResponse } from "@/lib/access-context";
import { loadGovernanceDesk } from "@/lib/governance-workflow";
import {parseGovernancePage} from "@/lib/governance-pagination";
import {ZodError} from "zod";

export async function readDesk(request:Request, supportAllowed:boolean){
  const ctx=await getAccessContext({tenant:true});if(isAccessResponse(ctx))return ctx;
  if(ctx.role!=="ceo"&&ctx.role!=="farm_manager"&&!(supportAllowed&&ctx.supportSessionId))return accessJson({error:"Operational access is required."},403);
  try{return accessJson(await loadGovernanceDesk(ctx,parseGovernancePage(new URL(request.url).searchParams)))}
  catch(error){
    const invalid=error instanceof ZodError||error instanceof SyntaxError;
    return accessJson({error:invalid?"Invalid approval link or cursor.":"Governance desk could not load."},invalid?400:500);
  }
}
