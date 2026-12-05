export const ceoPrimary = [
  {id:"commandCenter", href:"/app/ceo", navigationKey:"ceoStatus"},
  {id:"alerts", href:"/app/alerts", navigationKey:"ceoAttention"},
  {id:"reports", href:"/app/reports", navigationKey:"performance"},
  {id:"governance", href:"/app/governance", navigationKey:"approvals"},
] as const;

export function ceoPrimaryLabel(path: string) {
  return ceoPrimary.find(item=>item.href===(path==="/app/analytics"?"/app/reports":path))?.navigationKey;
}

export function ceoQueueHref(kind:"attention"|"approvals", scope:{farmId?:string;branchId?:string}={}, onlyWaiting=false) {
  const query=new URLSearchParams({filter_view:"1"});
  if(scope.farmId)query.set("queue_farm",scope.farmId);
  if(scope.branchId)query.set("queue_branch",scope.branchId);
  if(onlyWaiting)query.set(kind==="attention"?"queue_overdue":"filter_page_status",kind==="attention"?"1":"pending");
  return `${kind==="attention"?"/app/alerts":"/app/governance"}?${query}`;
}

export const ceoActionHref=(id:string)=>`/app/alerts?action_id=${encodeURIComponent(id)}#action-${encodeURIComponent(id)}`;

export function safeCeoReturn(value:string|null) {
  if(!value||value.length>6000||!value.startsWith("/app/ceo?"))return null;
  const url=new URL(value,"https://local.invalid");
  return url.pathname==="/app/ceo"&&!url.hash ? url.pathname+url.search:null;
}

export function withCeoReturn(href:string, returnTo?:string) {
  if(!returnTo||!safeCeoReturn(returnTo))return href;
  const match=/^(\/app\/[a-zA-Z0-9/_-]+)(\?[^#]*)?(#.*)?$/.exec(href);
  if(!match)return href;
  const query=new URLSearchParams(match[2]);
  query.set("ceo_return",returnTo);
  return `${match[1]}?${query}${match[3]??""}`;
}

export function ceoInspectionHref(farm:string, target:{house?:string;flock?:string}={}) {
  const query=new URLSearchParams({ceo_farm:farm,ceo_detail_farm_id:farm});
  if(target.house)query.set("ceo_house",target.house);
  if(target.flock)query.set("ceo_flock",target.flock);
  return `/app/ceo?${query}`;
}
