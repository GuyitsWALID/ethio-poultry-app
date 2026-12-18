import {z} from "zod";
import {accessJson, getAccessContext, governanceAdmin, isAccessResponse} from "@/lib/access-context";
import {recordAuditEvent} from "@/lib/audit-ledger";
import {passwordPolicyError} from "@/lib/password-policy";

const managerInput = z.object({
  full_name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(40).optional(),
  password: z.string().max(128),
}).strict();

export async function POST(request: Request) {
  const ctx = await getAccessContext({tenant: true});
  if (isAccessResponse(ctx)) return ctx;
  if (ctx.role !== "ceo" || ctx.supportSessionId || ctx.orgId !== ctx.homeOrgId) {
    return accessJson({code: "FORBIDDEN"}, 403);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return accessJson({code: "INVALID"}, 415);
  }
  const input = managerInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return accessJson({code: "INVALID"}, 400);
  const {email, password, full_name, phone} = input.data;
  if (passwordPolicyError(password)) return accessJson({code: "PASSWORD"}, 400);

  const auth = governanceAdmin.auth.admin;
  const created = await auth.createUser({
    email, password, email_confirm: true, user_metadata: {full_name, role: "farm_manager"},
  }).catch(() => null);
  if (!created) return accessJson({code: "CHECK_ACCOUNT"}, 503);
  if (created.error || !created.data.user) {
    const code = created.error?.code;
    if (code === "email_exists" || code === "user_already_exists") return accessJson({code: "EMAIL_UNAVAILABLE"}, 409);
    if (code === "weak_password") return accessJson({code: "PASSWORD"}, 400);
    return accessJson({code: "FAILED"}, 502);
  }

  const id = created.data.user.id;
  const profile = {id, full_name, phone: phone || null, role: "farm_manager" as const, is_active: true};
  // Auth and Postgres are separate services. Only compensate a confirmed new login,
  // never an existing email or a profile write whose outcome is unknown.
  async function undoLogin() {
    const result = await auth.deleteUser(id).catch(() => null);
    return accessJson({code: result && !result.error ? "FAILED" : "CHECK_ACCOUNT"}, 503);
  }
  try {
    await recordAuditEvent(ctx, {
      eventType: "tenant_user.login_created", operation: "insert", entityTable: "profiles", entityId: id,
      reason: "Created a Farm Manager login pending organization profile and separate farm assignment.",
      metadata: {role: "farm_manager"},
    });
  } catch {
    return undoLogin();
  }
  try {
    const {error} = await governanceAdmin.from("profiles").insert({...profile, org_id: ctx.orgId});
    if (!error) return accessJson({profile}, 201);
    if (error.code.startsWith("23") && error.code !== "23505") return undoLogin();
  } catch {
    // A lost response does not prove that the insert failed.
  }
  try {
    const result = await governanceAdmin.from("profiles").select("org_id,role,is_active").eq("id", id).maybeSingle();
    if (!result.error && result.data?.org_id === ctx.orgId && result.data.role === "farm_manager" && result.data.is_active) {
      return accessJson({profile}, 201);
    }
    if (!result.error && !result.data) return undoLogin();
  } catch {
    // Leave an uncertain account for administrator review.
  }
  return accessJson({code: "CHECK_ACCOUNT"}, 503);
}
