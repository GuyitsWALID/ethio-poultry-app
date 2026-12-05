import {readDesk} from "@/lib/governance-desk-route.server";
export function GET(request:Request){return readDesk(request,true)}
