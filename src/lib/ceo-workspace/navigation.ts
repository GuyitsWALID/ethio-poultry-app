export const ceoPrimary = [
  {id:"commandCenter", href:"/app/ceo", navigationKey:"ceoStatus"},
  {id:"alerts", href:"/app/alerts", navigationKey:"ceoAttention"},
  {id:"reports", href:"/app/reports", navigationKey:"performance"},
  {id:"governance", href:"/app/governance", navigationKey:"approvals"},
] as const;

export function ceoPrimaryLabel(path: string) {
  return ceoPrimary.find(item=>item.href===(path==="/app/analytics"?"/app/reports":path))?.navigationKey;
}
