import {getAccessContext,isAccessResponse} from "@/lib/access-context";
import {loadCeoDashboard,ceoReadError} from "@/lib/ceo-dashboard.server";

const headers={"Cache-Control":"private, no-store, max-age=0","CDN-Cache-Control":"no-store",Vary:"Cookie, Authorization"};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers});

export async function GET(request:Request) {
  try {
    const access=await getAccessContext({tenant:true});
    if(isAccessResponse(access)){
      if(access.status>=500)return json({error:"The command center could not be loaded.",code:"CEO_ACCESS_FAILED"},access.status);
      Object.entries(headers).forEach(([key,value])=>access.headers.set(key,value));
      return access;
    }
    if(access.role!=="ceo"&&!access.supportSessionId)return json({error:"Executive access required",code:"ROLE_NOT_ALLOWED"},403);
    return json(await loadCeoDashboard(access,new URL(request.url).searchParams));
  }
  catch(error){const result=ceoReadError(error);return json({error:result.message,code:result.code},result.status);}
}
