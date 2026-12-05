import "server-only";
import {governanceAdmin, type AccessContext} from "../access-context";
import {allAlertRows} from "../alert-pagination";

export async function ceoQueueScope(ctx:AccessContext, farm?:string, branch?:string) {
  const farms=await allAlertRows<{id:string;branch_id:string}>((from,to)=>{
    let query=governanceAdmin.from("farms").select("id,branch_id").eq("org_id",ctx.orgId);
    if(farm)query=query.eq("id",farm);
    if(branch)query=query.eq("branch_id",branch);
    return query.order("id").range(from,to);
  },100,100);
  const farmIds=farms.map(row=>row.id);
  const branches=[...new Set(farms.map(row=>row.branch_id))];
  if(branch&&!farm&&!branches.length)branches.push(branch);
  const stores=[...(farmIds.length?[`farm_id.in.(${farmIds.join(",")})`]:[]),
    ...(branches.length?[`and(farm_id.is.null,branch_id.in.(${branches.join(",")}))`]:[])];
  const warehouses=stores.length?await allAlertRows<{id:string}>((from,to)=>governanceAdmin.from("warehouses").select("id").eq("org_id",ctx.orgId).or(stores.join(",")).order("id").range(from,to),150,150):[];
  return {farms:new Set(farmIds),warehouses:new Set(warehouses.map(row=>row.id))};
}
